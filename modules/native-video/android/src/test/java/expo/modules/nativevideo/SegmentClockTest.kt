package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class SegmentClockTest {
  @Test fun contiguousSplitsMergeWithoutBridgingGapsOrChangingOrder() {
    val clips = listOf(ClipRange(10, 20), ClipRange(20, 22), ClipRange(22, 30), ClipRange(40, 60), ClipRange(1, 10))
    val merged = joinAdjacent(clips)
    assertEquals(listOf(ClipRange(10, 30), ClipRange(40, 60), ClipRange(1, 10)), merged)
    val before = SegmentClock(clips)
    val after = SegmentClock(merged)
    for (time in 0L..49L) assertEquals(before.sourceMs(time), after.sourceMs(time))
  }

  @Test fun trimStartsAtOriginalSourceTime() {
    val clock = SegmentClock(listOf(ClipRange(1000, 1500)))
    assertEquals(1000L, clock.sourceMs(0))
    assertEquals(1200L, clock.sourceMs(200))
    assertEquals(1499L, clock.sourceMs(500))
  }

  @Test fun splitOrderAndRepeatedSourceUseHalfOpenIntervals() {
    val clock = SegmentClock(listOf(ClipRange(900, 1100), ClipRange(200, 230), ClipRange(900, 1100)))
    assertEquals(1099L, clock.sourceMs(199))
    assertEquals(200L, clock.sourceMs(200))
    assertEquals(229L, clock.sourceMs(229))
    assertEquals(900L, clock.sourceMs(230))
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectEmptyClip() { ClipRange(1, 1) }

  @Test(expected = IllegalArgumentException::class)
  fun rejectNegativeTime() { ClipRange(-1, 1) }
}
