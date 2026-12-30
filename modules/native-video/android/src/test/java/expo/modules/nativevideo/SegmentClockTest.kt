package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class SegmentClockTest {
  @Test fun variableRateMapsJoinedSourceAndCaptions() {
    val speed = SpeedMap(2000, listOf(Rate(0, 2.0), Rate(1000, 0.5)))
    val clock = SegmentClock(listOf(ClipRange(100, 1100), ClipRange(2000, 3000)), speed)
    assertEquals(2500L, clock.durationMs)
    assertEquals(500L, speed.outputAt(1000))
    assertEquals(1098L, clock.sourceMs(499))
    assertEquals(2000L, clock.sourceMs(500))
    assertEquals(2500L, clock.sourceMs(1500))
  }

  @Test fun middlePointControlsOpacityAndRotation() {
    val points = listOf(50 to Keyframe(rotation = 90f, opacity = 0f))
    val pose = interpolatePoints(Keyframe(), points, Keyframe(), 75f)
    assertEquals(45f, pose.rotation, 0.001f)
    assertEquals(0.5f, pose.opacity, 0.001f)
  }

  @Test fun endTimestampUsesSelectedTimeWithoutFrameRounding() {
    val clock = SegmentClock(listOf(ClipRange(0, 3000), ClipRange(6000, 9000)))
    assertEquals(6_000_000L, videoEndUs(clock.durationMs))
    val tail = SegmentClock(listOf(ClipRange(293_180, 299_417)))
    assertEquals(6_237_000L, videoEndUs(tail.durationMs))
    assertEquals(3_600_000_000L, videoEndUs(3_600_000L))
  }

  @Test(expected = ArithmeticException::class)
  fun rejectOverflowingVideoEnd() { videoEndUs(Long.MAX_VALUE) }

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
