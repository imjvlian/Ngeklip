package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class LayerMotionTest {
  private fun step(kind: String) = MotionStep(kind, 400L, 1f)

  @Test fun shortLayerCompressesEdges() {
    val animation = LayerMotion(step("fade"), step("zoom"), null, longArrayOf())
    assertEquals(.75f, animation.at(50,200,900).opacity, .0001f)
    assertEquals(Keyframe(), animation.at(100,200,900))
    assertEquals(.85f, animation.at(150,200,900).scale, .0001f)
  }

  @Test fun pulseFollowsAbsoluteOutputClock() {
    val animation = LayerMotion(null, null, step("beat"), longArrayOf(100,600,1600))
    assertEquals(1f, animation.at(50,1800,200).scale, .0001f)
    assertEquals(1.24f, animation.at(400,1800,200).scale, .0001f)
    assertEquals(1.06f, animation.at(600,1800,200).scale, .0001f)
  }
}
