package expo.modules.nativevideo

import kotlin.math.sqrt

// Streaming onset detector. Energy is measured in 10 ms windows across all channels.
// A short cooldown prevents echoes of a single hit from generating extra cuts.
internal class BeatDetector {
  private var window = 0
  private var target = 0
  private var samples = 0
  private var sum = 0.0
  private var elapsed = 0L
  private var baseline = 0.0
  private var previous = 0.0
  private var last = -200L
  private val hits = ArrayList<Long>()

  fun configure(rate: Int, channels: Int) {
    require(rate > 0 && channels > 0)
    window = rate * channels
    target = windowSize()
  }

  private fun windowSize() = ((elapsed + 1) * window / 100 - elapsed * window / 100).toInt()

  fun sample(value: Int) {
    sum += value.toDouble() * value
    samples++
    // Alternate window sizes for sample rates not divisible by 100.
    if (samples >= target) finishWindow()
  }

  private fun finishWindow() {
    val energy = sqrt(sum / samples)
    val ms = elapsed * 10
    if (energy > 110 && energy > baseline * 1.55 && energy > previous * 1.22 &&
      ms - last >= 180 && hits.size < 20000) {
      hits.add(ms)
      last = ms
    }
    baseline += (energy - baseline) * 0.065
    previous = energy
    samples = 0
    sum = 0.0
    elapsed++
    target = windowSize()
  }

  fun result(durationMs: Long): List<Long> {
    if (samples > 0) finishWindow()
    return hits.takeWhile { it < durationMs }
  }
}
