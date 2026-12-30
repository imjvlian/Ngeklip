package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class MomentRequestTest {
  @Test fun acceptsOneLongTranscriptButBoundsInput() {
    val prompt = "x".repeat(240000)
    val body = momentBody(AiProvider.ROUTER, "vendor/model:free", prompt)
    val messages = body.getJSONArray("messages")
    assertEquals(1, messages.length())
    assertEquals(prompt, messages.getJSONObject(0).getString("content"))
    assertThrows(IllegalArgumentException::class.java) {
      momentBody(AiProvider.ROUTER, "vendor/model:free", prompt + "x")
    }
  }

  private val answer = """{"moments":[{"first":0,"last":1,"score":85,"hook":"Senja","reason":"Jelas"}]}"""
  private fun chat(text: String) = JSONObject("""{"choices":[{"message":{"content":${JSONObject.quote(text)}}}]}""")

  @Test fun strictOutputOnlyWhenAdvertised() {
    val body = momentBody(AiProvider.ROUTER,"vendor/model:free","test",structured=true)
      .protectFreeRoute(AiProvider.ROUTER,true)
    assertTrue(body.getJSONObject("response_format").getJSONObject("json_schema").getBoolean("strict"))
    assertEquals(0,body.getJSONObject("provider").getJSONObject("max_price").getInt("request"))
    assertFalse(momentBody(AiProvider.ROUTER,"vendor/model:free","test").has("response_format"))
  }

  @Test fun preserveValidRowsAndReportFailureTypes() {
    fun read(text: String) = checkedMoments(chat(text),false,"dummy-key","")
    val mixed = answer.replace("[{","[{},{" ).replace(":85",":\"85\"")
    assertEquals(read(answer),read("Result: $mixed"))
    assertEquals(read(answer),read(JSONObject(answer).getJSONArray("moments").toString()))
    assertEquals("momentJson",read("bad")["status"])
    assertEquals("momentFields",read(answer.replace("Senja","dummy-key"))["status"])
    val cut = chat("{")
    cut.getJSONArray("choices").getJSONObject(0).put("finish_reason","length")
    assertEquals("truncated",checkedMoments(cut,false,"dummy-key","")["status"])
  }

  @Test fun workspaceRoutesAndOutputs() {
    val oc = AiProvider.find(OPEN_CODE_ID)!!
    assertEquals("https://openrouter.ai/api/v1/responses",momentEndpoint(AiProvider.ROUTER,"openrouter/fusion"))
    assertEquals("ask",momentBody(AiProvider.ROUTER,"openrouter/fusion","ask").getString("input"))
    assertEquals("https://opencode.ai/inference/custom/conn_123/messages",momentEndpoint(oc,"claude","messages","custom/conn_123"))
    assertEquals("https://opencode.ai/inference/go/openai/v1/responses",momentEndpoint(oc,"m","responses","go/openai/v1"))
    assertEquals("https://opencode.ai/inference/google/v1beta/models/gemini:generateContent",momentEndpoint(oc,"gemini","generate-content"))
    assertTrue(runCatching { momentEndpoint(oc,"m","messages","custom/conn_a/../b") }.isFailure)
    assertTrue(runCatching { momentEndpoint(AiProvider.ROUTER,"m","messages") }.isFailure)
    val expected = momentResponse(chat(answer),false,"dummy-key")
    val messages = JSONObject("""{"content":[{"type":"thinking"},{"type":"text","text":${JSONObject.quote(answer)}}]}""")
    val responses = JSONObject("""{"output":[{"type":"reasoning"},{"type":"message","content":[{"type":"output_text","text":${JSONObject.quote(answer)}}]}]}""")
    assertEquals(expected,momentResponse(messages,false,"dummy-key","messages"))
    assertEquals(expected,momentResponse(responses,false,"dummy-key","responses"))
    assertTrue(runCatching { momentResponse(responses.put("status","incomplete"),false,"dummy-key","responses") }.isFailure)
  }
  @Test fun freeTextAllowsProviderFallbackWithoutRemovingCaps() {
    val body = momentBody(AiProvider.ROUTER,"vendor/model:free","test")
      .protectFreeRoute(AiProvider.ROUTER,true,true).getJSONObject("provider")
    assertTrue(body.getBoolean("allow_fallbacks"))
    for (key in listOf("prompt","completion","request"))
      assertEquals(0,body.getJSONObject("max_price").getInt(key))
    val reply = chat(answer).put("usage",JSONObject().put("is_byok",true).put("private","secret"))
    val result = momentResponse(reply,false,"dummy-key")
    assertEquals(true,result["byok"])
    assertFalse(result.toString().contains("secret"))
  }
  @Test fun routesAndPayloads() {
    assertEquals("https://openrouter.ai/api/v1/chat/completions", momentEndpoint(AiProvider.ROUTER,"vendor/text"))
    assertEquals("https://opencode.ai/inference/openai/v1/chat/completions",
      momentEndpoint(AiProvider.find("custom:https://opencode.ai/inference/openai/v1")!!,"gpt-oss-20b"))
    assertEquals("https://api.groq.com/openai/v1/chat/completions", momentEndpoint(AiProvider.GROQ,"llama"))
    assertEquals("https://generativelanguage.googleapis.com/v1beta/models/gemini-2:generateContent",
      momentEndpoint(AiProvider.GEMINI,"gemini-2"))
    assertEquals(2048, momentBody(AiProvider.OPENAI,"gpt-4","test").getInt("max_completion_tokens"))
    assertEquals("test",momentBody(AiProvider.GEMINI,"gemini-2","test").getJSONArray("contents")
      .getJSONObject(0).getJSONArray("parts").getJSONObject(0).getString("text"))
    assertTrue(runCatching { momentEndpoint(AiProvider.GEMINI, "models/other") }.isFailure)
  }
  @Test fun parsesBothFormatsAndRejectsEcho() {
    val gemini = JSONObject("""{"candidates":[{"content":{"parts":[{"thought":true,"text":"skip"},{"text":${JSONObject.quote(answer)}}]}}]}""")
    val data = momentResponse(chat(answer),false,"dummy-key")
    assertEquals("ok",data["status"])
    assertEquals(data,momentResponse(gemini,true,"dummy-key"))
    assertTrue(runCatching { momentResponse(chat(answer.replace("Senja","dummy-key")),false,"dummy-key") }.isFailure)
    assertTrue(runCatching { momentResponse(chat(answer.replace("85","85.1")),false,"dummy-key") }.isFailure)
  }
  @Test fun errorsAndCancellation() {
    assertEquals("invalid",checkStatus(401))
    assertEquals("limited",checkStatus(429))
    assertEquals("unavailable",checkStatus(503))
    val job = SpeechJob("test")
    job.cancel()
    assertTrue(runCatching { job.checkActive() }.exceptionOrNull() is SpeechFailure)
  }
}
