package expo.modules.nativevideo

internal data class ClipRange(val start: Long, val end: Long) {
  init { require(start >= 0 && end > start) }
  val duration get() = end - start
}

internal fun videoEndUs(durationMs: Long): Long {
  require(durationMs > 0L)
  return Math.multiplyExact(durationMs, 1000L)
}

// Composition effects see the joined output clock. Legacy captions use original source times.
internal data class Rate(val start: Long, val speed: Double)
internal class SpeedMap(val length: Long, val rates: List<Rate>) {
  private val output = DoubleArray(rates.size)
  val duration: Long
  init {
    require(rates.size in 1..16 && rates.first().start == 0L)
    var elapsed = 0.0
    rates.forEachIndexed { i, r ->
      val end = rates.getOrNull(i + 1)?.start ?: length
      require(end > r.start && r.speed in 0.5..2.0)
      output[i] = elapsed
      elapsed += (end - r.start) / r.speed
    }
    duration = maxOf(1L, Math.round(elapsed))
  }
  fun sourceAt(ms: Long): Long {
    val i = output.indexOfLast { it <= ms }.coerceAtLeast(0)
    return Math.round(rates[i].start + (ms - output[i]) * rates[i].speed).coerceIn(0L, length - 1)
  }
  fun outputAt(ms: Long): Long {
    val i = rates.indexOfLast { it.start <= ms }.coerceAtLeast(0)
    return Math.round(output[i] + (ms - rates[i].start) / rates[i].speed)
  }
}

internal class SegmentClock(private val clips: List<ClipRange>, private val speed: SpeedMap? = null) {
  private val boundaries = LongArray(clips.size)
  init {
    require(clips.isNotEmpty())
    var cursor = 0L
    clips.forEachIndexed { index, clip ->
      cursor = Math.addExact(cursor, clip.duration)
      boundaries[index] = cursor
    }
  }

  val durationMs get() = speed?.duration ?: boundaries.last()

  fun sourceMs(outputMs: Long): Long {
    val time = speed?.sourceAt(outputMs) ?: outputMs.coerceIn(0L, boundaries.last() - 1)
    val match = boundaries.binarySearch(time)
    val index = if (match < 0) -match - 1 else match + 1
    return clips[index].start + time - boundaries.getOrElse(index - 1) { 0L }
  }
}

// Adjacent pieces need no second decoder seek after a split.
internal fun joinAdjacent(clips: List<ClipRange>): List<ClipRange> {
  val result = mutableListOf<ClipRange>()
  for (clip in clips) {
    val previous = result.lastOrNull()
    if (previous != null && previous.end == clip.start) {
      result[result.lastIndex] = ClipRange(previous.start, clip.end)
    } else {
      result.add(clip)
    }
  }
  return result
}
