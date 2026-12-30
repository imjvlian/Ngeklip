package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class AudioChatTest {
  private val router = AudioChat(AiProvider.ROUTER,"vendor/m:free","","",false,true,20000)
  private val oc = AiProvider.find(OPEN_CODE_ID)!!
  private fun result(segments: String): JSONObject {
    val text = JSONObject.quote("""{"segments":[$segments]}""")
    return JSONObject("""{"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":$text}]}]}""")
  }

  @Test fun routesAudioAndCapsFreeRequests() {
    val body = router.body("TEST")
    assertEquals("https://openrouter.ai/api/v1/responses",router.endpoint)
    assertFalse(body.getJSONObject("provider").getBoolean("allow_fallbacks"))
    assertEquals(0,body.getJSONObject("provider").getJSONObject("max_price").getInt("completion"))
    assertEquals("TEST",body.getJSONArray("input").getJSONObject(0).getJSONArray("content")
      .getJSONObject(1).getJSONObject("input_audio").getString("data"))
    val nim = AudioChat(oc,"vendor/m","custom/conn_123","",true,false,2000)
    assertEquals("https://opencode.ai/inference/custom/conn_123/chat/completions",nim.endpoint)
    assertEquals("data:audio/wav;base64,TEST",nim.body("TEST").getJSONArray("messages").getJSONObject(0)
      .getJSONArray("content").getJSONObject(1).getJSONObject("audio_url").getString("url"))
    val google = AudioChat(oc,"gemini","","generate-content",false,false,2000)
    assertTrue(google.body("TEST").getJSONArray("contents").getJSONObject(0).getJSONArray("parts").getJSONObject(1).has("inlineData"))
    assertThrows(IllegalArgumentException::class.java) { router.copy(duration=20001) }
    assertThrows(IllegalArgumentException::class.java) { router.copy(protocol="messages") }
  }

  @Test fun validatesActualClipRangeAndRejectsOverlaps() {
    val first = """{"start":120,"end":800,"text":"Hai"}"""
    val reply = router.parse(result(first),"dummy")
    assertEquals("segment",reply["timing"])
    assertEquals("silent",router.parse(result(""),"dummy")["status"])
    for (bad in listOf("$first,$first",first.replace("800","20001"),first.replace("120","0.2"),
        first.replace("120","-1"),first.replace("Hai","dummy"),first.replace("800","120"))) {
      assertTrue(runCatching { router.parse(result(bad),"dummy") }.isFailure)
    }
  }

  @Test fun workspacePreservesWavAndSeparateAudioFees() {
    val row = JSONObject("""{"id":"m","type":"chat","modalities":{"input":["audio/wav","text"],"output":["text"]},
      "api":{"chat-completions":{}},"cost":{"text":{"input":{"price":0},"output":{"price":0}},"audio":{"input":{"price":1}}}}""")
    val model = catalogModel(oc,row,"dummy")!!
    assertEquals(listOf("text","audio"),model["input"])
    assertEquals("paid",model["audioCharge"])
    val or = JSONObject("""{"id":"m","architecture":{"input_modalities":["audio","text"],"output_modalities":["text"]},"pricing":{"audio":"0"}}""")
    assertEquals("zero",catalogModel(AiProvider.ROUTER,or,"dummy")!!["audioCharge"])
  }
}
