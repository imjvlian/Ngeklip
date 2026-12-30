package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class FrameClockTest {
  private fun count(source: Int, target: Int): Int {
    val clock = FrameClock(target)
    return (0 until source * 10).count { clock.accept(4_567_000L + it * 1_000_000L / source) }
  }

  @Test fun capsWithoutDrift() {
    assertEquals(300, count(60, 30))
    assertEquals(240, count(30, 24))
    assertEquals(240, count(60, 24))
  }

  @Test fun keepsSlowSourcesAndRejectsDuplicates() {
    assertEquals(240, count(24, 60))
    val clock = FrameClock(30)
    assertEquals(listOf(0L, 33_333L, 101_000L),
      listOf(0L, 0L, 12_000L, 33_333L, 101_000L, 110_000L).filter(clock::accept))
  }
}
