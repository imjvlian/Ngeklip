package expo.modules.nativevideo

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PipCutoutTest {
  @Test fun chromaKeyPreservesRgbOrderAndHardEdges() {
    val key = PipCutout("chroma", "#00fF80", 0.3, 0.0)
    assertFalse(key.person)
    assertArrayEquals(floatArrayOf(0f, 1f, 128f / 255f), key.rgb, 0.00001f)
    assertArrayEquals(floatArrayOf(0.3f, 0.301f), key.bounds, 0.00001f)
    assertTrue(PipStyle("none", 1.0, "normal", key).active)
  }

  @Test fun personMaskDoesNotRequireAnotherEffect() {
    val mask = PipCutout("person", "#00FF00", 0.3, 0.1)
    assertTrue(mask.person)
    assertTrue(PipStyle("none", 1.0, "normal", mask).active)
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectUnknownMode() { PipCutout("other", "#FFFFFF", 0.3, 0.1) }

  @Test(expected = IllegalArgumentException::class)
  fun rejectInvalidColor() { PipCutout("chroma", "#1122GG", 0.3, 0.1) }

  @Test(expected = IllegalArgumentException::class)
  fun rejectNonFiniteThreshold() { PipCutout("chroma", "#FFFFFF", Double.NaN, 0.1) }

  @Test(expected = IllegalArgumentException::class)
  fun rejectNegativeSoftness() { PipCutout("chroma", "#FFFFFF", 0.3, -0.5) }
}
