package expo.modules.nativevideo

/** Trim in source time, then place on the edited video's output clock. */
internal fun audibleSpan(
  start: Long, length: Long, from: Long, to: Long, outputDuration: Long,
  muted: Boolean, volume: Double
): ClipRange? {
  require(start >= 0 && from >= 0 && from < to && to <= length)
  if (muted || volume <= 0.0 || start >= outputDuration) return null
  return ClipRange(start, start + minOf(to - from, outputDuration - start))
}

internal class AudioEnvelope(
  private val volume: Double,
  private val intro: Long,
  private val outro: Long,
  private val duration: Long,
  private val start: Long,
  private val voices: List<ClipRange>
) {
  val bypass = volume == 1.0 && intro == 0L && outro == 0L && voices.isEmpty()

  fun gain(localMs: Double): Float {
    val fadeIn = if (intro > 0) localMs / intro else 1.0
    val fadeOut = if (outro > 0) (duration - localMs) / outro else 1.0
    val level = volume * minOf(1.0, fadeIn, fadeOut).coerceAtLeast(0.0)
    val time = start + localMs
    var factor = 1.0
    // Overlapping voices share one attenuation, including attack and release.
    for (i in voices.indices) {
      val span = voices[i]
      val distance = when {
        time < span.start -> (span.start - time) / 150.0
        time > span.end -> (time - span.end) / 300.0
        else -> return (level * 0.3).toFloat()
      }
      if (distance < 1.0) factor = minOf(factor, 0.3 + 0.7 * distance)
    }
    return (level * factor).toFloat()
  }
}
