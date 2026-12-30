package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class BeatDetectorTest {
  @Test fun stereoPulseTrainAndEcho() {
    val d = BeatDetector()
    d.configure(44100, 2)
    repeat(44100 * 3) { frame ->
      val cycle = frame % 22050
      d.sample(if (cycle < 500 || cycle in 4410..4499) -20000 else 0)
      d.sample(0)
    }
    assertEquals(listOf(0L,500L,1000L,1500L,2000L,2500L),d.result(3000))
  }

  @Test fun silenceAndConstantSignalDontRepeat() {
    val d = BeatDetector()
    d.configure(48000,1)
    repeat(24000) { d.sample(0) }
    repeat(96000) { d.sample(5000) }
    assertEquals(listOf(500L),d.result(2500))
  }

  @Test fun fractionalWindowAndDurationBoundary() {
    val d = BeatDetector()
    d.configure(22050,1)
    repeat(22050 * 2) { d.sample(if (it % 11025 < 100) 15000 else 0) }
    assertEquals(listOf(0L,500L,1000L),d.result(1500))
  }
}
