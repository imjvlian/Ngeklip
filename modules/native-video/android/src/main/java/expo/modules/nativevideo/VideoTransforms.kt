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

internal fun JSONObject.keyframe() = Keyframe(
  optDouble("x", 0.5).toFloat(),
  optDouble("y", 0.5).toFloat(),
  optDouble("scale", 1.0).toFloat(),
  optDouble("rotation", 0.0).toFloat()
)

internal class VideoMotion(transform: JSONObject?) {
  val from = transform?.keyframe() ?: Keyframe()
  val to = transform?.optJSONObject("end")?.keyframe()
  val crop = transform?.optDouble("crop", 0.0)?.toFloat() ?: 0f

  init {
    require(crop in 0f..0.4f)
  }

  fun at(elapsedMs: Long, durationMs: Long) =
    from.interpolate(to, elapsedMs.toFloat() / durationMs)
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
internal class FadeToBlack(private val offsetMs: Long, private val durationMs: Long) : RgbMatrix {
  private val values = FloatArray(16).apply { this[15] = 1f }
  override fun getMatrix(presentationTimeUs: Long, useHdr: Boolean): FloatArray {
    val level = edgeBrightness(presentationTimeUs / 1000 - offsetMs, durationMs)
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
      .setScale(frame.scale, frame.scale)
      .setRotationDegrees(-frame.rotation)
      .build()
  }
}
