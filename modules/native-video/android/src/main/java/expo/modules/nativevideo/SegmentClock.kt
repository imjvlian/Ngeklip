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
internal class SegmentClock(private val clips: List<ClipRange>) {
  private val boundaries = LongArray(clips.size)
  init {
    require(clips.isNotEmpty())
    var cursor = 0L
    clips.forEachIndexed { index, clip ->
      cursor = Math.addExact(cursor, clip.duration)
      boundaries[index] = cursor
    }
  }

  val durationMs get() = boundaries.last()

  fun sourceMs(outputMs: Long): Long {
    val time = outputMs.coerceIn(0L, boundaries.last() - 1)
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
