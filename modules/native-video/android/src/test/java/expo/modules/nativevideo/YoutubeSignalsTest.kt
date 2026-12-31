package expo.modules.nativevideo

import java.io.File
import org.junit.Assert.*
import org.junit.Test
import org.junit.Rule
import org.junit.rules.TemporaryFolder

class YoutubeSignalsTest {
  @get:Rule val tmp = TemporaryFolder()
  @Test fun skipCopyOnlyAfterConsecutiveMissesForTheCurrentStream() {
    val cache = YoutubeStreamInfo()
    val id = "aqz-KE-bpKQ"
    File(tmp.root,"streams.json").writeText("""{"id":"$id","availability":"public","is_live":false,"formats":[{}]}""")
    cache.save(id,tmp.root,100)
    cache.recordCopy(id,false)
    cache.recordCopy(id,true)
    cache.recordCopy(id,false)
    assertFalse(cache.preferPrecise(id,200))
    cache.recordCopy(id,false)
    assertTrue(cache.preferPrecise(id,200))
    assertFalse(cache.preferPrecise("wZ2rybeozdg",200))
    assertFalse(cache.preferPrecise(id,1200100))
    cache.clear()
    assertFalse(cache.preferPrecise(id,300))
  }

  @Test fun reuseOnlyAValidatedPublicStreamForTheSameVideo() {
    val cache = YoutubeStreamInfo()
    val f = File(tmp.root,"streams.json")
    val json = """{"id":"aqz-KE-bpKQ","availability":"public","is_live":false,"formats":[{}]}"""
    for (bad in listOf(json.replace("public","private"), json.replace("false","true"), "{}")) {
      f.writeText(bad)
      cache.save("aqz-KE-bpKQ",tmp.root,100)
      assertNull(cache.load("aqz-KE-bpKQ",tmp.root,200))
    }
    f.writeText(json)
    cache.save("aqz-KE-bpKQ",tmp.root,100)
    assertFalse(f.exists())
    assertNull(cache.load("wZ2rybeozdg",tmp.root,200))
    assertEquals(json,cache.load("aqz-KE-bpKQ",tmp.root,200)?.readText())
    assertNull(cache.load("aqz-KE-bpKQ",tmp.root,1200100))
  }

  @Test fun stopAfterFirstCaptionOrProviderError() {
    val calls = mutableListOf<String>()
    val ok = mapOf("status" to "ok", "cues" to listOf(listOf(0,1,"Halo")))
    assertEquals(ok,selectCaption("auto") { calls.add(it); ok })
    assertEquals(listOf("auto"),calls)
    calls.clear()
    assertEquals(ok,selectCaption("auto") {
      calls.add(it)
      if (it == "id") ok else mapOf("status" to "ok")
    })
    assertEquals(listOf("auto","id"),calls)
    calls.clear()
    val rate = youtubeFailure("HTTP Error 429: Too Many Requests")
    assertEquals("rate",rate)
    assertEquals(rate,selectCaption("auto") { calls.add(it); mapOf("status" to rate) }["status"])
    assertEquals(listOf("auto"),calls)
    assertEquals("en", selectCaption("en") { mapOf("status" to it) }["status"])
  }

  @Test fun onlyCaptionsAndReplayMetadata() {
    val args = signalArguments(tmp.root,"auto")
    assertEquals(".*-orig", args[args.indexOf("--sub-langs")+1])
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
