package expo.modules.nativevideo

import org.json.JSONArray

internal enum class VideoPreset(val id: String) {
  VHS("vhs"), GRAIN("grain"), OLD_TV("oldTv"),
  GLITCH("glitch"), RGB_SPLIT("rgbSplit"), PIXELATE("pixelate"),
  SHAKE("shake"), PULSE("pulse"), ZOOM_PUNCH("zoomPunch"),
  BLOOM("bloom"), VIGNETTE("vignette"), BARS("bars"),
  FLASH("flash"), HIT_SHAKE("hitShake"), SPEED_LINES("speedLines"),
  BLUR("blur"), MOTION_BLUR("motionBlur")
}

internal data class VideoEffectWindow(
  val preset: VideoPreset,
  val start: Long,
  val end: Long,
  val intensity: Float
) {
  fun active(ms: Long) = ms >= start && ms < end

  // Keep the original start and duration across cuts, seeks and trim boundaries.
  fun uniforms(ms: Long, out: FloatArray) {
    val elapsed = (ms - start).coerceIn(0L, end - start)
    out[0] = intensity
    out[1] = elapsed / 1000f
    out[2] = elapsed.toFloat() / (end - start).toFloat()
    out[3] = preset.ordinal.toFloat()
  }
}

internal fun videoEffects(rows: JSONArray?): List<VideoEffectWindow> {
  if (rows == null) return emptyList()
  require(rows.length() <= 32)
  val effects = List(rows.length()) { i ->
    val row = rows.getJSONObject(i)
    val kind = row.getString("kind")
    val preset = requireNotNull(VideoPreset.values().firstOrNull { it.id == kind })
    val start = row.getLong("start")
    val end = row.getLong("end")
    val amount = row.getDouble("intensity")
    require(start >= 0 && end > start && amount in 0.0..1.0)
    VideoEffectWindow(preset, start, end, amount.toFloat())
  }
  // Half-open windows allow a new layer to start at another layer's end.
  require(effects.all { effect -> effects.count { it.active(effect.start) } <= 4 })
  return effects.filter { it.intensity > 0f }
}

// A GPU pass serves the nth currently active layer in editor order. Build at
// most four passes, even when a clip contains many disjoint effects.
internal fun videoEffectPasses(windows: List<VideoEffectWindow>): List<Set<VideoPreset>> {
  val passes = mutableListOf<MutableSet<VideoPreset>>()
  for (time in windows.flatMap { listOf(it.start, it.end) }) {
    var slot = 0
    for (window in windows) if (window.active(time)) {
      if (slot == passes.size) passes.add(mutableSetOf())
      passes[slot++].add(window.preset)
    }
  }
  return passes
}

internal fun List<VideoEffectWindow>.effectAt(slot: Int, ms: Long): VideoEffectWindow? {
  var index = 0
  for (window in this) if (window.active(ms) && index++ == slot) return window
  return null
}
