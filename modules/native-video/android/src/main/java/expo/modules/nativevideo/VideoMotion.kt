package expo.modules.nativevideo

import kotlin.math.cos
import kotlin.math.sin

internal data class Keyframe(
  val x: Float = 0.5f,
  val y: Float = 0.5f,
  val scale: Float = 1f,
  val rotation: Float = 0f,
  val opacity: Float = 1f
) {
  init {
    require(opacity in 0f..1f)
    require(x.isFinite() && y.isFinite() && scale.isFinite() && scale > 0 && rotation.isFinite())
  }

  fun interpolate(end: Keyframe?, fraction: Float): Keyframe {
    if (end == null) return this
    val f = fraction.coerceIn(0f, 1f)
    return Keyframe(
      x + (end.x - x) * f,
      y + (end.y - y) * f,
      scale + (end.scale - scale) * f,
      rotation + (end.rotation - rotation) * f,
      opacity + (end.opacity - opacity) * f
    )
  }

  // React Native uses clockwise angles in a y-down viewport. Media3 transforms
  // use a y-up square, so undo the aspect ratio before rotating and restore it after.
  fun writeMatrix(out: FloatArray) {
    val radians = Math.toRadians(rotation.toDouble())
    val c = cos(radians).toFloat() * scale
    val s = sin(radians).toFloat() * scale
    out[0] = c
    out[1] = s * 16 / 9
    out[2] = 2 * x - 1
    out[3] = -s * 9 / 16
    out[4] = c
    out[5] = 1 - 2 * y
    out[6] = 0f
    out[7] = 0f
    out[8] = 1f
  }
}

internal fun edgeBrightness(elapsedMs: Long, durationMs: Long): Float {
  val fadeMs = minOf(300f, durationMs / 2f)
  return (minOf(elapsedMs, durationMs - elapsedMs) / fadeMs).coerceIn(0f, 1f)
}

internal data class OverlaySpan(val offset: Long, val source: ClipRange) {
  init { require(offset >= 0) }

  fun clipped(outputDuration: Long): OverlaySpan? {
    if (offset >= outputDuration) return null
    val length = minOf(source.duration, outputDuration - offset)
    return copy(source = ClipRange(source.start, source.start + length))
  }

  fun isVisible(time: Long) = time >= offset && time - offset < source.duration
}

internal fun interpolatePoints(from: Keyframe, points: List<Pair<Int, Keyframe>>, to: Keyframe?, at: Float): Keyframe {
  var previous = from
  var start = 0
  for ((stop, next) in points) {
    if (at < stop) return previous.interpolate(next, (at - start) / (stop - start))
    previous = next
    start = stop
  }
  return previous.interpolate(to, (at - start) / (100 - start))
}
