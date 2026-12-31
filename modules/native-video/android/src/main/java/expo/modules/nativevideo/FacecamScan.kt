package expo.modules.nativevideo

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.os.Build
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import java.io.File
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.roundToInt

// Compare the centre of the scene, excluding both margins where a streamer
// might be visible. Return aggregate motion and detail, never the pixels.
private fun gameplayGrid(frame: Bitmap): IntArray {
  return IntArray(64 * 48) { i ->
    val x = frame.width * (32 + i % 64) / 128
    val y = frame.height * (4 + i / 64) / 56
    val c = frame.getPixel(x, y)
    (((c shr 16) and 255) + 2 * ((c shr 8) and 255) + (c and 255)) / 4
  }
}

internal fun scanFacecam(context: Context, key: String, start: Long, end: Long): Map<String, Any>? {
  if (Build.VERSION.SDK_INT < 27 || !Regex("local:[a-zA-Z0-9_-]{1,128}\\.mp4").matches(key)) return null
  val root = File(context.filesDir, "ngeklip-imports").canonicalFile
  val source = File(root, key.removePrefix("local:")).canonicalFile
  require(source.parentFile == root && source.isFile)
  val media = MediaMetadataRetriever()
  try {
    media.setDataSource(source.path)
    fun metadata(field: Int) = media.extractMetadata(field)?.toLongOrNull() ?: 0L
    val duration = metadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
    val length = (if (end > 0) min(duration, end) else duration) - start
    if (start < 0 || length < 1500 || metadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION) % 180 != 0L) return null
    val width = metadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
    val height = metadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
    val aspect = width.toDouble() / height
    if (aspect !in 1.45..2.6 || width < 480) return null
    val sampleWidth = min(960, width.toInt())
    val samples = mutableListOf<Map<String,Any>>()
    var previous: IntArray? = null
    val detector = FaceDetection.getClient(FaceDetectorOptions.Builder()
      .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
      .setMinFaceSize(0.035f)
      .build())
    try {
      for (percent in listOf(10, 30, 50, 70, 90)) {
        val time = (start + length * percent / 100) * 1000
        val mode = if (length < 12000) MediaMetadataRetriever.OPTION_CLOSEST else MediaMetadataRetriever.OPTION_CLOSEST_SYNC
        val frame = media.getScaledFrameAtTime(time, mode,
          sampleWidth, (sampleWidth / aspect).roundToInt()) ?: continue
        try {
          val grid = gameplayGrid(frame)
          val last = previous
          val movement = if (last == null) 0 else grid.indices.count { abs(grid[it] - last[it]) >= 24 }
          val detail = grid.indices.count { it % 64 != 0 && abs(grid[it] - grid[it-1]) >= 32 }
          previous = grid
          val faces = Tasks.await(detector.process(InputImage.fromBitmap(frame, 0))).map {
            val box = it.boundingBox
            listOf(box.exactCenterX().toDouble() / frame.width, box.exactCenterY().toDouble() / frame.height,
              box.width().toDouble() / frame.width, box.height().toDouble() / frame.height)
          }
          samples.add(mapOf("movement" to movement.toDouble()/grid.size, "detail" to detail.toDouble()/grid.size, "faces" to faces))
          // A stable corner needs three independent detections in five samples.
          if (samples.size == 3 && samples.none { (it["faces"] as List<*>).isNotEmpty() }) return null
        } finally {
          frame.recycle()
        }
      }
    } finally {
      detector.close()
    }
    return mapOf("duration" to duration.toDouble(), "aspect" to aspect, "samples" to samples)
  } finally {
    media.release()
  }
}
