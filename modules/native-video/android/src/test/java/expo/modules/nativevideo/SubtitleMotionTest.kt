package expo.modules.nativevideo

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class SubtitleMotionTest {
  private fun motion(effect:String): SubtitleMotion {
    val samples = JSONArray()
    for (i in 0..60) samples.put(JSONObject().put("scale",1).put("alpha",i/60.0)
      .put("p",i/60.0).put("y",0).put("glow",0))
    val data = JSONObject("""{"duration":400,"accent":"#FF76B5","beats":[200,800]}""")
      .put("effect",effect).put("samples",samples)
    if (effect == "type") data.put("letters", JSONArray("[[2,3,4]]"))
    if (effect in listOf("highlight","karaoke")) data.put("words",JSONArray("[[[0,0,3],[350,4,8]]]"))
    return SubtitleMotion(data)
  }
  @Test fun fadeFitsShortCueAndSeeksBackwards() {
    val f = motion("fade")
    assertEquals(listOf(0.0,1.0,0.5,0.5), listOf(50L,150L,200L,100L).map{f.at(0,50,250,it).progress})
  }
  @Test fun wordAndCharacterOffsets() {
    assertEquals(4,motion("highlight").at(0,0,600,350).from)
    assertEquals(3,motion("highlight").at(0,0,600,349).to)
    assertEquals(0,motion("karaoke").at(0,0,600,350).from)
    assertEquals(2,motion("type").at(0,0,600,0).length)
    assertEquals(4,motion("type").at(0,0,600,400).length)
  }
  @Test fun beatUsesOutputClock() {
    val f = motion("beat")
    assertEquals(listOf(1.0,0.0,0.5,0.0),listOf(0L,200L,400L,800L).map{f.at(0,0,1000,it).progress})
  }
}