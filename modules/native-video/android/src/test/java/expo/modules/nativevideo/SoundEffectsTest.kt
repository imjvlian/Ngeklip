package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class SoundEffectsTest {
  @Test fun dryAndZeroMixDoNotChangeAudio() {
    for (preset in listOf("clean", "echo", "phone", "clarity", "bass", "room")) {
      val settings = SoundSettings(preset, 0f, "off")
      assertTrue(!settings.active)
      val channel = SoundChannel(settings, 48000)
      for (value in listOf(0.6f, 0.8f, -1f, 0f)) assertEquals(value, channel.process(value), 0f)
    }
  }

  @Test fun suppressesQuietNoiseButLetsSpeechLevelThrough() {
    fun last(noise: String, amplitude: Float): Float {
      val filter = SoundChannel(SoundSettings("clean", 1f, noise), 48000)
      repeat(4800) { filter.process(if (it % 2 == 0) amplitude else -amplitude) }
      return abs(filter.process(amplitude))
    }
    assertTrue(last("strong", 0.002f) < last("soft", 0.002f))
    assertTrue(last("soft", 0.002f) < 0.001f)
    assertTrue(last("strong", 0.5f) > 0.45f)
  }

  @Test fun delayFollowsSampleRateAndStaysInItsOwnChannel() {
    for (rate in listOf(44100, 48000)) {
      val settings = SoundSettings("echo", 1f, "off")
      val left = SoundChannel(settings, rate)
      val right = SoundChannel(settings, rate)
      left.process(1f)
      repeat(rate * 240 / 1000 - 1) { assertEquals(0f, left.process(0f), 0f) }
      assertEquals(0.45f, left.process(0f), 0.001f)
      assertEquals(0f, right.process(0f), 0f)
    }
  }

  @Test fun channelsStayBoundedAndRespondToTheSelectedPreset() {
    for (preset in listOf("echo", "room", "bass", "clarity", "phone")) {
      val channel = SoundChannel(SoundSettings(preset, 1f, "off"), 48000)
      assertTrue(channel.process(0.25f) != 0.25f)
      repeat(60000) { assertTrue(channel.process(if (it % 10 < 5) 1f else -1f) in -1f..1f) }
    }
  }
}
