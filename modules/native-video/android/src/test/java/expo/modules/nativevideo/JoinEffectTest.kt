package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class JoinEffectTest {
  private fun window(effect: String, half: Int = 200) =
    JoinWindow(JSONObject().put("effect", effect).put("cut", 1000).put("half", half))

  @Test fun fadeIsSymmetricAndLeavesOtherFramesAlone() {
    val fade = window("fade")
    assertNull(fade.at(800))
    assertEquals(.5f, fade.at(900)!!.mix, .0001f)
    assertEquals(1f, fade.at(1000)!!.mix, .0001f)
    assertEquals(.5f, fade.at(1100)!!.mix, .0001f)
    assertNull(fade.at(1200))
  }

  @Test fun slideAndWipeChangeSidesAtTheCut() {
    assertEquals(-.5f, window("slide").at(900)!!.x, .0001f)
    assertEquals(.5f, window("slide").at(1100)!!.x, .0001f)
    assertEquals(-.5f, window("wipe").at(900)!!.wipe, .0001f)
    assertEquals(.5f, window("wipe").at(1100)!!.wipe, .0001f)
  }

  @Test(expected = IllegalArgumentException::class)
  fun invalidDurationIsRejected() { window("zoom",0) }

  @Test(expected = IllegalArgumentException::class)
  fun invalidPresetIsRejected() { window("unknown") }
}
