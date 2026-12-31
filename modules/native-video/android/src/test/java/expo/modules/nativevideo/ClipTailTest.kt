package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class ClipTailTest {
  @Test fun senjaFourSecondsKeepsAll96FramesInDisplayOrder() {
    val tail = ClipTail(0, 4_000_000)
    val packets = (0..92).toList() + listOf(96, 94, 93, 95, 100, 98, 97, 99)
    val displayed = packets.map { tail.timestamp(it * 1_000_000L / 24) }
      .filter { it in 0L until 4_000_000L }.sorted().filter(FrameClock(30)::accept)
    assertEquals((0..95).map { it * 1_000_000L / 24 }, displayed)
  }

  @Test fun variableFrameTimesAndNonZeroTrimArePreserved() {
    val tail = ClipTail(700_000, 900_000)
    val pts = listOf(630_000L, 703_001L, 811_002L, 940_000L, 890_100L, 899_999L)
    assertEquals(listOf(703_001L, 811_002L, 890_100L, 899_999L),
      pts.map { tail.timestamp(it) }.filter { it in 700_000L until 900_000L })
  }

  @Test fun boundsDecodeOnlyPacketsAndDoesNotCountPeeks() {
    val tail = ClipTail(0, 1_000_000)
    repeat(20) { assertEquals(-1L, tail.timestamp(1_000_000, true)) }
    repeat(16) { assertEquals(-1L - it, tail.timestamp(1_000_000)) }
    assertEquals(1_000_000L, tail.timestamp(1_000_000))
    tail.reset()
    assertEquals(-1L, tail.timestamp(1_000_000))
    assertEquals(2_000_000L, tail.timestamp(2_000_000))
  }
}
