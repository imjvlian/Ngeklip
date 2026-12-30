package expo.modules.nativevideo

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import java.util.concurrent.Executors
import kotlin.math.roundToInt
import kotlin.math.sqrt

// Sample the player texture without touching the source file. Only one inference
// may be in flight per PiP. Paused frames reuse the most recent result.
internal class PreviewMask(private val host: ViewGroup) {
  private val main = Handler(Looper.getMainLooper())
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG).apply {
    xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
  }
  private var session: Session? = null
  var alpha: Bitmap? = null
    private set

  fun draw(canvas: Canvas, bitmap: Bitmap) {
    canvas.drawBitmap(bitmap, null, Rect(0,0,host.width,host.height),paint)
  }

  fun stop() {
    session?.close()
    session = null
    alpha = null
    host.invalidate()
  }

  fun update(key: PipCutout?, grade: ColorGrade?, json: String, values: List<Double>) {
    if (session?.json == json && session?.values == values) return
    if (session != null) stop()
    if (key != null && host.isAttachedToWindow) {
      val next = Session(key,grade,json,values)
      session = next
      main.post(next)
    }
  }

  private fun texture(view: View): TextureView? {
    if (view is TextureView) return view
    if (view is ViewGroup) for (i in 0 until view.childCount) {
      texture(view.getChildAt(i))?.let { return it }
    }
    return null
  }

  private inner class Session(
    val key: PipCutout, val grade: ColorGrade?, val json: String, val values: List<Double>
  ): Runnable {
    private val worker = Executors.newSingleThreadExecutor()
    private var model: PersonMask? = null
    private var lastStamp = Long.MIN_VALUE
    private val pixels = IntArray(144 * 256)

    fun close() {
      main.removeCallbacks(this)
      worker.execute { model?.close() }
      worker.shutdown()
    }

    override fun run() {
      if (session !== this) return
      val video = texture(host)
      val stamp = video?.surfaceTexture?.timestamp
      if (video == null || !host.isShown || stamp == null || stamp == lastStamp ||
          video.width <= 0 || video.height <= 0 || host.width <= 0 || host.height <= 0) {
        main.postDelayed(this, 65)
        return
      }
      // PlayerView uses center-crop. Its TextureView may extend past the PiP viewport.
      val w = (144f * video.width / host.width).roundToInt().coerceIn(144,1024)
      val h = (256f * video.height / host.height).roundToInt().coerceIn(256,1024)
      val raw = try { video.getBitmap(w,h) } catch (_: IllegalStateException) { null }
      if (raw == null) {
        main.postDelayed(this, 100)
        return
      }
      lastStamp = stamp
      worker.execute {
        val result = try {
          val frame = Bitmap.createBitmap(raw,(w-144)/2,(h-256)/2,144,256)
          try { buildAlpha(frame) } finally { if (frame !== raw) frame.recycle() }
        } catch (_: Exception) { null } finally { raw.recycle() }
        main.post {
          if (session !== this) {
            result?.recycle()
          } else {
            if (result != null) {
              alpha = result
              host.invalidate()
            } else lastStamp = Long.MIN_VALUE
            main.postDelayed(this,if (result == null) 500L else 32L)
          }
        }
      }
    }

    private fun buildAlpha(frame: Bitmap): Bitmap {
      val source = if (key.person) {
        val detector = model ?: PersonMask().also { model = it }
        detector.process(frame)
      } else frame
      try { source.getPixels(pixels,0,144,0,0,144,256) }
      finally { if (source !== frame) source.recycle() }
      val threshold = if (key.person) .35f else key.tolerance.toFloat()
      val softness = if (key.person) .30f else maxOf(.001f,key.softness.toFloat())
      for (i in pixels.indices) {
        val value = if (key.person) Color.red(pixels[i])/255f else distance(pixels[i])
        val t = ((value-threshold)/softness).coerceIn(0f,1f)
        pixels[i] = (255 * t * t * (3 - 2*t)).roundToInt() shl 24
      }
      return Bitmap.createBitmap(pixels,144,256,Bitmap.Config.ARGB_8888)
    }

    private fun distance(pixel: Int): Float {
      val r = Color.red(pixel)/255f
      val g = Color.green(pixel)/255f
      val b = Color.blue(pixel)/255f
      var sum = 0f
      for (i in 0..2) {
        val row = grade?.rows?.get(i)
        val channel = if (row == null) when (i) { 0 -> r; 1 -> g; else -> b }
          else (row[0]*r + row[1]*g + row[2]*b + row[3]).coerceIn(0f,1f)
        val delta = channel - key.rgb[i]
        sum += delta * delta
      }
      return sqrt(sum/3f)
    }
  }
}
