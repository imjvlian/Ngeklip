package expo.modules.nativevideo

import android.graphics.Matrix
import androidx.media3.common.OverlaySettings
import androidx.media3.common.VideoCompositorSettings
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.MatrixTransformation
import androidx.media3.effect.RgbMatrix
import androidx.media3.effect.StaticOverlaySettings
import org.json.JSONObject

// Normalized edges in layer coordinates, before rotation and scale.
internal class FrameCrop(json: JSONObject) {
  val left = json.getDouble("left").toFloat()
  val top = json.getDouble("top").toFloat()
  val right = json.getDouble("right").toFloat()
  val bottom = json.getDouble("bottom").toFloat()

  init {
    require(left in 0f..1f && top in 0f..1f && right in 0f..1f && bottom in 0f..1f)
    require(right - left >= .04999f && bottom - top >= .04999f)
  }

  fun clip(canvas: android.graphics.Canvas, halfWidth: Float, halfHeight: Float) {
    canvas.clipRect((2*left-1)*halfWidth, (2*top-1)*halfHeight, (2*right-1)*halfWidth, (2*bottom-1)*halfHeight)
  }
}

internal fun JSONObject.keyframe() = Keyframe(
  optDouble("x", 0.5).toFloat(),
  optDouble("y", 0.5).toFloat(),
  optDouble("scale", 1.0).toFloat(),
  optDouble("rotation", 0.0).toFloat(),
  optDouble("opacity", 1.0).toFloat()
)

internal class VideoMotion(transform: JSONObject?, val animation: LayerMotion? = null, private val offset: Long = 0) {
  val from = transform?.keyframe() ?: Keyframe()
  val to = transform?.optJSONObject("end")?.keyframe()
  val points = transform?.optJSONArray("points")?.let { array ->
    List(array.length()) { array.getJSONObject(it).run { getInt("at") to keyframe() } }
  }.orEmpty()
  val hasOpacity = animation?.fades == true || from.opacity != 1f || (to?.opacity ?: 1f) != 1f || points.any { it.second.opacity != 1f }
  val crop = transform?.optDouble("crop", 0.0)?.toFloat() ?: 0f
  val frameCrop = transform?.optJSONObject("frameCrop")?.let(::FrameCrop)

  init {
    require(points.all { it.first in 1..99 } && points.zipWithNext().all { it.first.first < it.second.first })
    require(crop in 0f..0.4f)
  }

  fun at(elapsedMs: Long, durationMs: Long): Keyframe {
    val base = interpolatePoints(from, points, to, elapsedMs * 100f / durationMs)
    val frame = animation?.at(elapsedMs, durationMs, offset) ?: return base
    return base.copy(
      y = (base.y + frame.y - .5f).coerceIn(0f, 1f),
      rotation = base.rotation + frame.rotation,
      scale = base.scale * frame.scale,
      opacity = base.opacity * frame.opacity
    )
  }
}

@UnstableApi
internal class FrameMotion(
  private val motion: VideoMotion,
  private val durationMs: Long,
  private val offsetMs: Long
) : MatrixTransformation {
  private val matrix = Matrix()
  private val values = FloatArray(9)
  override fun getMatrix(presentationTimeUs: Long): Matrix {
    motion.at(presentationTimeUs / 1000 - offsetMs, durationMs).writeMatrix(values)
    matrix.setValues(values)
    return matrix
  }
}

@UnstableApi
internal class FadeToBlack(private val offsetMs: Long, private val durationMs: Long, private val fade: Boolean, private val motion: VideoMotion) : RgbMatrix {
  private val values = FloatArray(16).apply { this[15] = 1f }
  override fun getMatrix(presentationTimeUs: Long, useHdr: Boolean): FloatArray {
    val elapsed = presentationTimeUs / 1000 - offsetMs
    val level = motion.at(elapsed, durationMs).opacity * (if (fade) edgeBrightness(elapsed, durationMs) else 1f)
    values[0] = level
    values[5] = level
    values[10] = level
    return values
  }
}

@UnstableApi
internal class PipCompositor(private val width: Int, private val overlays: List<PictureInPicture>) :
  VideoCompositorSettings {
  private val normal = StaticOverlaySettings.Builder().build()
  private val hidden = StaticOverlaySettings.Builder().setAlphaScale(0f).build()
  override fun getOutputSize(inputSizes: List<Size>) = Size(width, width * 16 / 9)

  override fun getOverlaySettings(inputId: Int, presentationTimeUs: Long): OverlaySettings {
    val pip = overlays.getOrNull(inputId) ?: return normal
    val ms = presentationTimeUs / 1000
    if (!pip.span.isVisible(ms)) return hidden
    val frame = pip.motion.at(ms - pip.span.offset, pip.span.source.duration)
    return StaticOverlaySettings.Builder()
      .setBackgroundFrameAnchor(2 * frame.x - 1, 1 - 2 * frame.y)
      .setAlphaScale(frame.opacity)
      .setScale(frame.scale, frame.scale)
      .setRotationDegrees(-frame.rotation)
      .build()
  }
}
