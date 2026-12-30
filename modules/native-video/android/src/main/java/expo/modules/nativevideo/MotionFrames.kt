package expo.modules.nativevideo

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.ImageFormat
import android.graphics.Paint
import android.graphics.RectF
import android.media.Image
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import androidx.annotation.WorkerThread

private const val WIDTH = 144
private const val HEIGHT = 256
private const val FPS = 15

// A consumer may retain the previous luma frame. Never hand out a decoder buffer.
@WorkerThread
internal fun sampleMotionFrames(
  context: Context, uri: String, startMs: Long, endMs: Long, fit: String,
  consume: (Long, ByteArray) -> Unit
) {
  val source = Uri.parse(uri)
  require(source.scheme == "file" || source.scheme == "content")
  require(startMs >= 0 && endMs > startMs && endMs <= Long.MAX_VALUE / 1000)
  require(fit == "cover" || fit == "contain")
  var emitted = false
  try {
    decodeMotion(context, source, startMs * 1000, endMs * 1000, fit) { time, pixels ->
      emitted = true
      consume(time, pixels)
    }
  } catch (error: Exception) {
    // Some decoders only expose a Surface. Do not replay a partially analysed
    // stream or swallow an exception thrown by the tracking algorithm.
    if (emitted || error is java.util.concurrent.CancellationException) throw error
  }
  if (!emitted) retrieveMotion(context, source, startMs, endMs, fit, consume)
}

private fun decodeMotion(
  context: Context, source: Uri, startUs: Long, endUs: Long, fit: String,
  consume: (Long, ByteArray) -> Unit
) {
  val reader = MediaExtractor()
  try {
    reader.setDataSource(context, source, null)
    val index = (0 until reader.trackCount).first {
      reader.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("video/") == true
    }
    reader.selectTrack(index)
    reader.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
    val format = reader.getTrackFormat(index)
    val rotation = if (format.containsKey(MediaFormat.KEY_ROTATION)) format.getInteger(MediaFormat.KEY_ROTATION) else 0
    format.setInteger(MediaFormat.KEY_ROTATION, 0)
    format.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
    val codec = MediaCodec.createDecoderByType(requireNotNull(format.getString(MediaFormat.KEY_MIME)))
    try {
      codec.configure(format, null, null, 0)
      codec.start()
      val info = MediaCodec.BufferInfo()
      var ended = false
      var stalled = 0
      var nextUs = 0L
      while (true) {
        check(stalled++ < 500) { "Dekoder video tidak merespons." }
        if (!ended) {
          val input = codec.dequeueInputBuffer(5000)
          if (input >= 0) {
            val size = reader.readSampleData(requireNotNull(codec.getInputBuffer(input)), 0)
            if (size < 0) {
              codec.queueInputBuffer(input, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              ended = true
            } else {
              codec.queueInputBuffer(input, 0, size, reader.sampleTime, 0)
              reader.advance()
            }
          }
        }
        val output = codec.dequeueOutputBuffer(info, 5000)
        if (output < 0) continue
        stalled = 0
        try {
          val time = info.presentationTimeUs - startUs
          if (info.presentationTimeUs >= endUs) break
          if (info.size > 0 && time >= 0 && time + 500 >= nextUs) {
            val pixels = requireNotNull(codec.getOutputImage(output)).use { luma(it, rotation, fit) }
            consume(if (nextUs == 0L) 0L else time / 1000, pixels)
            // Anchor sample slots to the trim start to avoid accumulating drift on VFR footage.
            nextUs = ((time + 500) * FPS / 1_000_000 + 1) * 1_000_000 / FPS
          }
        } finally {
          codec.releaseOutputBuffer(output, false)
        }
        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
      }
    } finally {
      codec.release()
    }
  } finally {
    reader.release()
  }
}

private fun scaleFor(width: Int, height: Int, fit: String): Float {
  val x = WIDTH.toFloat() / width
  val y = HEIGHT.toFloat() / height
  return if (fit == "cover") maxOf(x, y) else minOf(x, y)
}

private fun luma(image: Image, rotation: Int, fit: String): ByteArray {
  require(image.format == ImageFormat.YUV_420_888)
  val plane = image.planes[0]
  val data = plane.buffer
  val crop = image.cropRect
  val row = plane.rowStride
  val pixel = plane.pixelStride
  val origin = data.position() + crop.top * row + crop.left * pixel
  val w = crop.width()
  val h = crop.height()
  val sideways = rotation == 90 || rotation == 270
  val width = if (sideways) h else w
  val height = if (sideways) w else h
  val scale = scaleFor(width, height, fit)
  val result = ByteArray(WIDTH * HEIGHT)
  for (y in 0 until HEIGHT) {
    val v = (y + .5f - HEIGHT / 2f) / scale + height / 2f
    if (v < 0 || v >= height) continue
    val iy = v.toInt()
    for (x in 0 until WIDTH) {
      val u = (x + .5f - WIDTH / 2f) / scale + width / 2f
      if (u < 0 || u >= width) continue
      val ix = u.toInt()
      val offset = when (rotation) {
        90 -> iy * pixel + (h - 1 - ix) * row
        180 -> (w - 1 - ix) * pixel + (h - 1 - iy) * row
        270 -> (w - 1 - iy) * pixel + ix * row
        else -> ix * pixel + iy * row
      }
      result[y * WIDTH + x] = data.get(origin + offset)
    }
  }
  return result
}

// Retriever bitmaps are already upright. Keep one scaled bitmap and recycle
// every retrieved image as soon as it has been drawn into the portrait canvas.
private fun retrieveMotion(
  context: Context, source: Uri, startMs: Long, endMs: Long, fit: String,
  consume: (Long, ByteArray) -> Unit
) {
  val reader = MediaMetadataRetriever()
  val target = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
  try {
    reader.setDataSource(context, source)
    val pixels = IntArray(WIDTH * HEIGHT)
    val canvas = Canvas(target)
    val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    val option = MediaMetadataRetriever.OPTION_CLOSEST
    var sample = 0L
    while (true) {
      val ms = sample++ * 1000 / FPS
      if (ms >= endMs - startMs) break
      val timeUs = (startMs + ms) * 1000
      val bitmap = if (Build.VERSION.SDK_INT >= 27) {
        reader.getScaledFrameAtTime(timeUs, option, 512, 512)
      } else reader.getFrameAtTime(timeUs, option)
      checkNotNull(bitmap) { "Bingkai video tidak dapat dibaca." }
      try {
        val scale = scaleFor(bitmap.width, bitmap.height, fit)
        val left = (WIDTH - bitmap.width * scale) / 2
        val top = (HEIGHT - bitmap.height * scale) / 2
        target.eraseColor(0)
        canvas.drawBitmap(bitmap, null, RectF(left, top, WIDTH - left, HEIGHT - top), paint)
      } finally {
        bitmap.recycle()
      }
      target.getPixels(pixels, 0, WIDTH, 0, 0, WIDTH, HEIGHT)
      consume(ms, ByteArray(pixels.size) { i ->
        val rgb = pixels[i]
        val r = (rgb shr 16) and 255
        val g = (rgb shr 8) and 255
        val b = rgb and 255
        ((77 * r + 150 * g + 29 * b) shr 8).toByte()
      })
    }
  } finally {
    target.recycle()
    reader.release()
  }
}
