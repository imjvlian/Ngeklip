package expo.modules.nativevideo

import org.json.JSONObject
import kotlin.math.cos
import kotlin.math.sin

internal data class MotionStep(val kind: String, val duration: Long, val strength: Float) {
  init {
    require(duration in 100L..3000L && strength in 0.1f..1f)
  }
}

// Mirror layerFrame in layer-motion.ts. Elapsed time is measured after edits,
// while beat markers use the output clock shared by all visual layers.
internal class LayerMotion(
  private val enter: MotionStep?,
  private val exit: MotionStep?,
  private val loop: MotionStep?,
  private val beats: LongArray
) {
  val fades = enter?.kind == "fade" || exit?.kind == "fade"

  fun at(elapsed: Long, length: Long, start: Long): Keyframe {
    val t = elapsed.coerceIn(0, length)
    val edges = (enter?.duration ?: 0L) + (exit?.duration ?: 0L)
    val factor = minOf(1f, length.toFloat() / maxOf(1L, edges))
    var scale = 1f
    var rotation = 0f
    var dy = 0f
    var alpha = 1f
    val entering = enter != null && t < factor * enter.duration
    val step = if (entering) enter else exit
    val distance = if (entering) t else length - t
    if (step != null && distance < step.duration * factor) {
      val p = distance / (step.duration * factor)
      val r = (1f-p)*(1f-p)*step.strength
      when (step.kind) {
        "fade" -> alpha *= 1f-r
        "rise" -> dy += .12f*r
        "fall" -> dy -= .12f*r
        "zoom" -> scale *= 1f-.6f*r
        "pop" -> scale *= 1f+(2.8f*p-.55f)*r
        "spin" -> rotation += 90f*r
      }
    }
    if (loop != null) {
      val phase = 2*Math.PI*(t%loop.duration)/loop.duration
      val k = loop.strength
      when (loop.kind) {
        "pulse" -> scale *= 1f+.09f*k*(1f-cos(phase).toFloat())
        "float" -> dy += .045f*k*sin(phase).toFloat()
        "sway" -> rotation += 12f*k*sin(phase).toFloat()
        "beat" -> {
          val position = beats.binarySearch(start+t)
          val index = if (position < 0) -position-2 else position
          if (index >= 0 && beats[index] >= start) {
            val delta = start+t-beats[index]
            if (delta < loop.duration) {
              val v = 1f - delta.toFloat()/loop.duration
              scale *= 1f+.24f*k*v*v
            }
          }
        }
      }
    }
    return Keyframe(y=.5f+dy, scale=scale, rotation=rotation, opacity=alpha)
  }
}

internal fun JSONObject.layerMotion(beats: LongArray): LayerMotion? {
  val data = optJSONObject("layerMotion") ?: return null
  fun step(name: String) = data.optJSONObject(name)?.let {
    MotionStep(it.getString("kind"), it.getLong("duration"), it.getDouble("intensity").toFloat())
  }
  return LayerMotion(step("enter"), step("exit"), step("loop"), beats)
}
