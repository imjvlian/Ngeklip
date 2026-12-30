package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class SubtitleTrackTest {
  private fun track(rows: String) = SubtitleTrack(JSONObject("""{"style":{},"cues":$rows}"""))
  @Test fun seekAndGaps() {
    val t = track("""[[5,10,"a"],[10,20,"b"],[25,30,"c"]]""")
    assertEquals(listOf(-1,0,1,-1,2,-1,0), listOf(4L,5L,10L,20L,29L,30L,9L).map(t::indexAt))
  }
  @Test(expected = IllegalArgumentException::class)
  fun rejectOverlap() { track("""[[0,10,"a"],[9,20,"b"]]""") }
}
