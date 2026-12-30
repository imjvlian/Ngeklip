package expo.modules.nativevideo

import android.graphics.Bitmap
import androidx.annotation.WorkerThread
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.Segmentation
import com.google.mlkit.vision.segmentation.selfie.SelfieSegmenterOptions
import java.nio.ByteOrder
import kotlin.math.roundToInt

// One segmenter per video stream. ML Kit uses preceding frames for temporal smoothing.
internal class PersonMask : AutoCloseable {
  private val segmenter = Segmentation.getClient(
    SelfieSegmenterOptions.Builder()
      .setDetectorMode(SelfieSegmenterOptions.STREAM_MODE)
      .build()
  )
  private var pixels = IntArray(0)
  private var closed = false

  // Supply a small upright frame. The caller owns both bitmaps. Store confidence
  // in RGB with opaque alpha to avoid premultiplication during texture upload.
  @WorkerThread
  @Synchronized
  fun process(frame: Bitmap): Bitmap {
    check(!closed)
    val mask = Tasks.await(segmenter.process(InputImage.fromBitmap(frame, 0)))
    val width = mask.width
    val height = mask.height
    check(width == frame.width && height == frame.height)
    val size = width * height
    if (pixels.size != size) pixels = IntArray(size)
    val confidence = mask.buffer.order(ByteOrder.nativeOrder())
    confidence.rewind()
    for (index in pixels.indices) {
      val gray = (confidence.float * 255f).roundToInt().coerceIn(0, 255)
      pixels[index] = 0xff000000.toInt() or (gray * 0x010101)
    }
    return Bitmap.createBitmap(pixels, width, height, Bitmap.Config.ARGB_8888)
  }

  @Synchronized
  override fun close() {
    if (closed) return
    closed = true
    pixels = IntArray(0)
    segmenter.close()
  }
}
