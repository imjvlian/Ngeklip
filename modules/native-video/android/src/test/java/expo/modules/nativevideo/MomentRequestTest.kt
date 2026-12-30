package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class MomentRequestTest {
  private val answer = """{"moments":[{"first":0,"last":1,"score":85,"hook":"Senja","reason":"Jelas"}]}"""
  private fun chat(text: String) = JSONObject("""{"choices":[{"message":{"content":${JSONObject.quote(text)}}}]}""")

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
