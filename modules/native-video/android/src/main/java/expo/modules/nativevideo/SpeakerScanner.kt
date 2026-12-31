package expo.modules.nativevideo

import android.content.Context
import android.media.MediaMetadataRetriever
import android.os.Build
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import com.google.mlkit.vision.face.FaceLandmark
import java.io.File
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.abs
import kotlin.math.hypot
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

// Only samples from the local import directory. Discard each bitmap and all
// landmarks after measuring mouth movement relative to the width of the mouth.
internal class SpeakerScanner {
  private val active = AtomicReference<String?>()

  fun cancel(token: String) {
    val running = active.get()
    if (running == token) active.compareAndSet(running, null)
  }

  suspend fun scan(context: Context, key: String, start: Long, end: Long, token: String): Map<String,Any> {
    require(Build.VERSION.SDK_INT >= 27)
    require(Regex("local:[a-zA-Z0-9_-]{1,128}\\.mp4").matches(key))
    val root = File(context.filesDir, "ngeklip-imports").canonicalFile
    val file = File(root, key.removePrefix("local:")).canonicalFile
    require(file.parentFile == root && file.isFile)
    require(start >= 0 && end - start in 500L..120000L)
    val media = MediaMetadataRetriever()
    active.set(token)
    try {
      media.setDataSource(file.path)
      val duration = media.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
      require(duration != null && end <= duration + 100)
      val detector = FaceDetection.getClient(FaceDetectorOptions.Builder()
        .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL)
        .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
        .setMinFaceSize(.075f)
        .build())
      val samples = mutableListOf<Map<String,Any>>()
      var aspect = 0.0
      try {
        // Use actual frames instead of keyframes so lip motion remains visible.
        // Bound decode work to 240 frames even on long clips.
        val step = maxOf(200L, (end-start+239)/240)
        for (ms in start until end step step) {
          currentCoroutineContext().ensureActive()
          check(active.get() == token)
          val frame = media.getScaledFrameAtTime(ms*1000, MediaMetadataRetriever.OPTION_CLOSEST, 768, 768)
          val faces = mutableListOf<List<Double>>()
          if (frame != null) try {
            aspect = frame.width.toDouble()/frame.height
            val input = InputImage.fromBitmap(frame, 0)
            for (face in Tasks.await(detector.process(input)).sortedByDescending { it.boundingBox.width() }.take(6)) {
              val box = face.boundingBox
              val left = face.getLandmark(FaceLandmark.MOUTH_LEFT)?.position
              val right = face.getLandmark(FaceLandmark.MOUTH_RIGHT)?.position
              val lip = face.getLandmark(FaceLandmark.MOUTH_BOTTOM)?.position
              val opening = if (left != null && right != null && lip != null) {
                val dx = (right.x - left.x).toDouble()
                val dy = (right.y - left.y).toDouble()
                // Perpendicular distance to the mouth line divided by mouth width.
                if (hypot(dx,dy) < 6) -1.0 else
                  (abs(dx*(lip.y-left.y) - dy*(lip.x-left.x))/(dx*dx+dy*dy)).coerceAtMost(1.0)
              } else -1.0
              faces.add(listOf(
                (box.exactCenterX().toDouble()/frame.width).coerceIn(0.0,1.0),
                (box.exactCenterY().toDouble()/frame.height).coerceIn(0.0,1.0),
                (box.width().toDouble()/frame.width).coerceIn(0.0,1.0),
                opening
              ))
            }
          } finally {
            frame.recycle()
          }
          samples.add(mapOf("ms" to ms.toDouble(), "faces" to faces))
        }
      } finally {
        detector.close()
      }
      return mapOf("aspect" to aspect, "samples" to samples)
    } finally {
      active.compareAndSet(token, null)
      media.release()
    }
  }
}
