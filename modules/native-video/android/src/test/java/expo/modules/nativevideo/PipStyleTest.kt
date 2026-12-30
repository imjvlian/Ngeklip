package expo.modules.nativevideo

import org.junit.Assert.assertTrue
import org.junit.Assert.assertFalse
import org.junit.Test

class PipStyleTest {
  @Test fun onlyVisibleEffectsEnableBlend() {
    assertFalse(PipStyle("none",0.5,"normal").active)
    assertTrue(PipStyle("square",1.0,"normal").active)
    assertTrue(PipStyle("none",1.0,"screen").active)
  }

  @Test(expected = IllegalArgumentException::class)
  fun invalidSize() { PipStyle("circle", Double.NaN, "normal") }

  @Test(expected = IllegalArgumentException::class)
  fun invalidMode() { PipStyle("none",1.0,"invalid") }
}
