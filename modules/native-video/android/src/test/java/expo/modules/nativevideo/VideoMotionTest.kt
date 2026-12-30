package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class VideoMotionTest {
  @Test fun interpolateKeyframesWithoutExtrapolation() {
    val start = Keyframe()
    val end = Keyframe(1f, 0f, 2f, 90f)
    assertEquals(start, start.interpolate(end, -0.1f))
    assertEquals(end, start.interpolate(end, 1.2f))
    assertEquals(Keyframe(0.75f, 0.25f, 1.5f, 45f), start.interpolate(end, 0.5f))
  }

  @Test fun viewportUsesClockwiseDegreesAndNormalizedCenter() {
    val result = FloatArray(9)
    Keyframe(0.25f, 0.75f, 2f, 90f).writeMatrix(result)
    assertEquals(-0.5f, result[2], 0.0001f)
    assertEquals(-0.5f, result[5], 0.0001f)
    assertEquals(-2f * 9 / 16, result[3], 0.0001f)
    assertEquals(2f * 16 / 9, result[1], 0.0001f)
  }

  @Test fun fadeDurationShrinksForShortClips() {
    assertEquals(0f, edgeBrightness(0, 2000))
    assertEquals(1f, edgeBrightness(300, 2000))
    assertEquals(0.5f, edgeBrightness(1850, 2000))
    assertEquals(1f, edgeBrightness(100, 200))
    assertEquals(0f, edgeBrightness(200, 200))
  }

  @Test fun overlaysAreMutedOutsideTheirWindowAndTrimToComposition() {
    val pip = OverlaySpan(2000, ClipRange(100, 900))
    assertNull(pip.clipped(2000))
    val trimmed = checkNotNull(pip.clipped(2500))
    assertEquals(ClipRange(100, 600), trimmed.source)
    assertFalse(trimmed.isVisible(1999))
    assertTrue(trimmed.isVisible(2000))
    assertTrue(trimmed.isVisible(2499))
    assertFalse(trimmed.isVisible(2500))
  }
}
