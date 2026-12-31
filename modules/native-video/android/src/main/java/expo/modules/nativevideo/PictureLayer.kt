package expo.modules.nativevideo

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import org.json.JSONObject

// Share the caption canvas. Keep only active images decoded, at most once per interval.
internal class PictureLayer(json: JSONObject, private val motion: LayerMotion? = null) {
  private val path = requireNotNull(Uri.parse(json.getString("uri")).path)
  private val start = json.getLong("start")
  private val end = json.getLong("end")
  private val x = json.getDouble("x").toFloat()
  private val y = json.getDouble("y").toFloat()
  private val width = json.getDouble("width").toFloat()
  private val rotation = json.getDouble("rotation").toFloat()
  private val crop = json.optJSONObject("frameCrop")?.let(::FrameCrop)
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
  private var bitmap: Bitmap? = null
  private var frame: Keyframe? = null

  fun update(timeMs: Long): Boolean {
    val show = timeMs in start until end
    val next = if (show) motion?.at(timeMs-start, end-start, start) else null
    val changed = frame != next
    frame = next
    if (show == (bitmap != null)) return changed
    if (show) {
      bitmap = requireNotNull(BitmapFactory.decodeFile(path))
    } else {
      bitmap?.recycle()
      bitmap = null
    }
    return true
  }

  fun draw(canvas: Canvas) {
    val image = bitmap ?: return
    val w = width * canvas.width / 2
    val h = w * image.height / image.width
    canvas.save()
    val step = frame
    val dy = (step?.y ?: .5f) - .5f
    canvas.translate(x * canvas.width, (y + dy) * canvas.height)
    canvas.rotate(rotation + (step?.rotation ?: 0f))
    if (step != null) {
      canvas.scale(step.scale, step.scale)
      paint.alpha = (255 * step.opacity).toInt()
    }
    crop?.clip(canvas, w, h)
    canvas.drawBitmap(image, null, RectF(-w, -h, w, h), paint)
    canvas.restore()
  }
}
