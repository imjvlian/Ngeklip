package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AudioEnvelopeTest {
  private val voice = ClipRange(1000, 1600)
  private val envelope = AudioEnvelope(1.0, 0, 0, 3000, 0, listOf(voice))

  @Test fun trimmedVoiceFitsOutput() {
    assertEquals(voice, audibleSpan(1000, 5000, 2300, 2900, 3000, false, 0.8))
    assertEquals(voice, audibleSpan(1000, 5000, 2300, 4000, 1600, false, 0.8))
  }

  @Test fun inaudibleTracksCannotTriggerDucking() {
    assertNull(audibleSpan(0, 5000, 0, 5000, 3000, true, 1.0))
    assertNull(audibleSpan(0, 5000, 0, 5000, 3000, false, 0.0))
    assertNull(audibleSpan(3000, 5000, 0, 5000, 3000, false, 1.0))
  }

  @Test(expected = IllegalArgumentException::class)
  fun invalidTrimIsRejected() { audibleSpan(0, 5000, 1000, 5001, 3000, false, 1.0) }

  @Test fun duckingRampsSurroundVoice() {
    assertFalse(envelope.bypass)
    assertEquals(1f, envelope.gain(850.0), 0.0001f)
    assertEquals(0.65f, envelope.gain(925.0), 0.0001f)
    assertEquals(0.3f, envelope.gain(1000.0), 0.0001f)
    assertEquals(0.3f, envelope.gain(1600.0), 0.0001f)
    assertEquals(0.65f, envelope.gain(1750.0), 0.0001f)
    assertEquals(1f, envelope.gain(1900.0), 0.0001f)
  }

  @Test fun overlappingVoicesAndRampsUseStrongestAttenuationOnly() {
    val mix = AudioEnvelope(1.0, 0, 0, 3000, 0, listOf(voice, ClipRange(1400, 1800), ClipRange(2025, 2500)))
    assertEquals(0.3f, mix.gain(1500.0), 0.0001f)
    assertEquals(0.65f, mix.gain(1950.0), 0.0001f)
    assertEquals(0.475f, mix.gain(1987.5), 0.0001f)
  }

  @Test fun fadesAreLocalAndDuckingUsesOutputTime() {
    val music = AudioEnvelope(0.8, 400, 200, 800, 800, listOf(voice))
    assertEquals(0.12f, music.gain(200.0), 0.0001f)
    assertEquals(0.24f, music.gain(400.0), 0.0001f)
    assertEquals(0.12f, music.gain(700.0), 0.0001f)
    assertEquals(0f, music.gain(800.0), 0.0001f)
    assertTrue(AudioEnvelope(1.0, 0, 0, 800, 800, emptyList()).bypass)
  }
}
