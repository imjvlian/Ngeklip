package expo.modules.nativevideo

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.Typeface
import android.os.Build
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.CanvasOverlay
import org.json.JSONObject
import kotlin.math.ceil

internal class Caption(json: JSONObject) {
  val outputTiming = json.optString("timing") == "output"
  val start = json.getLong("start")
  val end = json.getLong("end")
  private val text = json.getString("caption")
  private val color = Color.parseColor(json.getString("color"))
  private val x = json.optDouble("x", 0.5).toFloat()
  private val y = json.optDouble("y", when (json.optString("position")) {
    "Atas" -> 0.15
    "Bawah" -> 0.85
    else -> 0.5
  }).toFloat()
  private val size = json.getDouble("size").toFloat()
  private val rotation = json.optDouble("rotation", 0.0).toFloat()
  private val scale = json.optDouble("scale", 1.0).toFloat()
  private val background = json.optBoolean("background", true)
  private val shadow = json.optBoolean("shadow")
  private val stroke = json.optBoolean("stroke")
  private val font = json.optString("font", "sans-serif")
  private var cachedWidth = 0
  private var layout: StaticLayout? = null

  init {
    require(start >= 0 && end > start && text.length <= 80)
    require(x in 0f..1f && y in 0f..1f && scale > 0 && rotation.isFinite())
  }

  private fun makeLayout(canvas: Canvas, unit: Float): StaticLayout {
    val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      typeface = if (Build.VERSION.SDK_INT >= 28) {
        Typeface.create(Typeface.create(font, Typeface.NORMAL), 900, false)
      } else {
        Typeface.create(font, Typeface.BOLD)
      }
      textSize = size * unit
    }
    val contentWidth = (0.92f * canvas.width - 8 * unit).toInt().coerceAtLeast(1)
    val width = ceil(Layout.getDesiredWidth(text, paint)).toInt().coerceIn(1, contentWidth)
    return StaticLayout.Builder.obtain(text, 0, text.length, paint, width)
      .setAlignment(Layout.Alignment.ALIGN_CENTER)
      .setIncludePad(false)
      .build()
  }

  fun draw(canvas: Canvas) {
    val unit = canvas.height / 360f
    if (layout == null || cachedWidth != canvas.width) {
      layout = makeLayout(canvas, unit)
      cachedWidth = canvas.width
    }
    val lines = checkNotNull(layout)
    val paint = lines.paint
    canvas.save()
    canvas.translate(x * canvas.width, y * canvas.height)
    canvas.rotate(rotation)
    canvas.scale(scale, scale)
    canvas.translate(-lines.width / 2f, -lines.height / 2f)
    paint.clearShadowLayer()
    if (background) {
      paint.color = 0xCC000000.toInt()
      val padding = 4 * unit
      canvas.drawRoundRect(-padding, -padding, lines.width + padding, lines.height + padding,
        5 * unit, 5 * unit, paint)
    }
    if (stroke) {
      paint.color = Color.BLACK
      paint.style = Paint.Style.STROKE
      paint.strokeJoin = Paint.Join.ROUND
      paint.strokeWidth = 2 * unit
      lines.draw(canvas)
    }
    paint.style = Paint.Style.FILL
    paint.color = color
    if (shadow) paint.setShadowLayer(3 * unit, unit, 2 * unit, Color.BLACK)
    lines.draw(canvas)
    canvas.restore()
  }
}

@UnstableApi
internal class CaptionOverlay(
  private val layers: List<Caption>,
  private val clock: SegmentClock,
  private val images: List<PictureLayer>,
  private val subtitles: SubtitleTrack?
) : CanvasOverlay(true) {
  private var previousSubtitle: Caption? = null
  private val visible = BooleanArray(layers.size)
  private var previousCanvas: Canvas? = null

  // Reuse the same bitmap and GL texture until the set of visible captions changes.
  override fun onDraw(canvas: Canvas, presentationTimeUs: Long) {
    val outputMs = presentationTimeUs / 1000
    val time = if (outputMs < clock.durationMs) clock.sourceMs(outputMs) else -1L
    val subtitle = subtitles?.at(outputMs)
    var changed = previousCanvas !== canvas || subtitle !== previousSubtitle
    previousSubtitle = subtitle
    for (image in images) if (image.update(outputMs)) changed = true
    layers.forEachIndexed { index, layer ->
      val timestamp = if (layer.outputTiming) outputMs else time
      val show = timestamp >= layer.start && timestamp < layer.end
      if (visible[index] != show) changed = true
      visible[index] = show
    }
    if (!changed) return
    canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR)
    images.forEach { it.draw(canvas) }
    layers.forEachIndexed { index, layer -> if (visible[index]) layer.draw(canvas) }
    subtitle?.draw(canvas)
    previousCanvas = canvas
  }
}
