package expo.modules.nativevideo

import java.io.File
import org.junit.Assert.*
import org.junit.Test
import org.junit.Rule
import org.junit.rules.TemporaryFolder

class YoutubeSignalsTest {
  @get:Rule val tmp = TemporaryFolder()
  @Test fun onlyCaptionsAndReplayMetadata() {
    val args = signalArguments(tmp.root,"auto")
    assertTrue("--skip-download" in args && "--write-auto-subs" in args && "--write-subs" in args)
    assertTrue(args.none { it.contains("cookie") })
    assertThrows(IllegalArgumentException::class.java) { signalArguments(tmp.root,"all") }
    val audio = youtubeSectionAudio("speech.m4a",3600005,3610000)
    assertTrue("*3600.005-3610.000" in audio)
    assertThrows(IllegalArgumentException::class.java) { youtubeSectionAudio("x",0,3600001) }
  }
  @Test fun captionAndHeatAreIndependent() {
    File(tmp.root,"signals.json").writeText("""{"duration":6.1,"heatmap":[{"start_time":0,"end_time":3,"value":0.6},{"value":9}]}""")
    assertEquals(listOf(listOf(0.0,3000.0,0.6)),readSignals(tmp.root)["heat"])
    val file=File(tmp.root,"track.id-orig.json3")
    file.writeText("""{"events":[{"tStartMs":25,"dDurationMs":1400,"segs":[{"utf8":"Halo"},{"utf8":" dunia"}]},{"tStartMs":1500,"segs":[] }]}""")
    val result=readSignals(tmp.root)
    assertEquals(6100.0,result["duration"])
    assertEquals("id-orig",result["language"])
    assertEquals(listOf(listOf(25.0,1425.0,"Halo dunia")),result["cues"])
    file.writeText("not json")
    assertFalse(readSignals(tmp.root).containsKey("cues"))
  }
}
