package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FrameCropTest {
  private fun window(left: Double = 0.1, right: Double = 0.8) =
    JSONObject().put("left", left).put("right", right).put("top", 0.2).put("bottom", 0.95)

  @Test fun legacyZoomDoesNotCreateClipWindow() {
    val motion = VideoMotion(JSONObject().put("crop", 0.2))
    assertNull(motion.frameCrop)
    assertEquals(0.2f, motion.crop, 0.00001f)
  }

  @Test fun independentEdgesPreserveTransformAndMinimumWidth() {
    val motion = VideoMotion(JSONObject().put("frameCrop", window(0.9, 0.95)).put("rotation", 15))
    val crop = requireNotNull(motion.frameCrop)
    assertEquals(0.05f, crop.right - crop.left, 0.00001f)
    assertEquals(0.2f, crop.top, 0.00001f)
    assertEquals(0.95f, crop.bottom, 0.00001f)
    assertEquals(15f, motion.from.rotation, 0.00001f)
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectsInvertedEdges() { FrameCrop(window(0.8, 0.1)) }

  @Test(expected = IllegalArgumentException::class)
  fun rejectsOutsideLayer() { FrameCrop(window(-0.1, 0.5)) }

  @Test(expected = IllegalArgumentException::class)
  fun rejectsDegenerateHeight() { FrameCrop(window().put("bottom", 0.22)) }
}
