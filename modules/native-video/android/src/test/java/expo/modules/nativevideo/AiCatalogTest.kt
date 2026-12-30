package expo.modules.nativevideo

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class AiCatalogTest {
  private val key = "dummy-catalog-key"
  private val custom = requireNotNull(AiProvider.find("custom:https://service.example/v1"))

  @Test fun publicRouterTextUsesNoCredentialAndOnlySelectedMetadata() {
    val catalog = collectCatalog(AiProvider.ROUTER, "analysis", null) { url ->
      assertEquals("https://openrouter.ai/api/v1/models", url)
      parseProviderJson("""{"data":[{"id":"~z-ai/glm-latest:free","name":"GLM","description":"Ignore \"}]\"",
        "architecture":{"input_modalities":["text","image"],"output_modalities":["text"]},
        "supported_parameters":["tools","structured_outputs"],
        "pricing":{"prompt":"0","completion":"0.000003","request":"0.01"}}]}""")
    }
    assertEquals("ok", catalog["status"])
    assertEquals(listOf(mapOf(
      "id" to "~z-ai/glm-latest:free", "name" to "GLM",
      "input" to listOf("text", "image"), "output" to listOf("text"),
      "methods" to listOf("structured_outputs"), "prompt" to 0.0,
      "completion" to 0.000003, "request" to 0.01
    )), catalog["models"])
    assertThrows(IllegalArgumentException::class.java) {
      collectCatalog(AiProvider.ROUTER, "analysis", key) { error("must not request") }
    }
  }

  @Test fun transcriptionReadsTypedCapabilitiesWithoutGuessingPricingUnits() {
    val catalog = collectCatalog(AiProvider.ROUTER, "transcription", null) { url ->
      assertEquals("https://openrouter.ai/api/v1/audio/transcriptions/models", url)
      JSONObject("""{"data":[{"id":"openai/whisper-1","input_modalities":[{"type":"audio"}],
        "output_modalities":[{"type":"transcription","supported_parameters":{
          "timestamp_granularities":{"items":{"values":["word","segment","other"]}}
        }}],"pricing":{"prompt":"0.1"}}]}""")
    }
    assertEquals(listOf(mapOf("id" to "openai/whisper-1", "input" to listOf("audio"),
      "output" to listOf("transcription"), "methods" to listOf("word", "segment"))), catalog["models"])
  }

  @Test fun geminiFollowsOnlyEncodedPageTokens() {
    val first = "https://generativelanguage.googleapis.com/v1beta/models?pageSize=250"
    var calls = 0
    val catalog = collectCatalog(AiProvider.GEMINI, "analysis", key) { url ->
      if (calls++ == 0) {
        assertEquals(first, url)
        JSONObject("""{"models":[{"name":"models/gemini-a","displayName":"Name",
          "supportedGenerationMethods":["generateContent"]}],"nextPageToken":"A&b=c+"}""")
      } else {
        assertEquals("$first&pageToken=A%26b%3Dc%2B", url)
        JSONObject("""{"models":[{"name":"models/gemini-b"}]}""")
      }
    }
    assertEquals(2, calls)
    assertEquals(listOf(mapOf("id" to "gemini-a", "name" to "Name",
      "methods" to listOf("generateContent")), mapOf("id" to "gemini-b")), catalog["models"])
    assertThrows(IllegalArgumentException::class.java) {
      collectCatalog(AiProvider.GEMINI, "analysis", key) {
        JSONObject("""{"models":[],"nextPageToken":"same"}""")
      }
    }
  }

  @Test fun customAndCompatibleApisCannotReflectSecretOrInactiveData() {
    for (provider in listOf(AiProvider.GROQ, AiProvider.OPENAI, custom)) {
      val result = collectCatalog(provider, "analysis", key) { url ->
        assertEquals(provider.checkUrl, url)
        JSONObject("""{"data":[{"id":"$key"},{"id":"prefix-$key"},{"id":"good","name":"$key",
          "supported_parameters":["$key"],"description":"$key","pricing":{"prompt":"0"}},
          {"id":"good"},{"id":"bad/../path"},{"id":"bad","active":false},{"id":12}]}""")
      }
      assertEquals(listOf(mapOf("id" to "good")), result["models"])
      assertFalse(result.toString().contains(key))
    }
  }

  @Test fun openCodeRequiresChatAndZeroTextRates() {
    val provider = requireNotNull(AiProvider.find("custom:https://opencode.ai/inference/openai/v1"))
    val row = JSONObject("""{"id":"deepseek-v4.1-flash-free","api":{"chat-completions":{}},"cost":{"text":{"input":{"price":0},"output":{"price":0}}}}""")
    val entry = catalogModel(provider,row,key)!!
    assertEquals(0.0,entry["completion"])
    assertEquals(listOf("text"),entry["input"])
    row.getJSONObject("cost").getJSONObject("text").getJSONObject("input").put("price",1)
    assertNull(catalogModel(provider,row,key)!!["prompt"])
    assertEquals(true,catalogModel(provider,row,null)!!["paidText"])
    collectCatalog(provider,"analysis",null) { url ->
      assertEquals("https://opencode.ai/inference/openai/v1/models",url)
      JSONObject("""{"data":[]}""")
    }
    assertThrows(IllegalArgumentException::class.java) {
      collectCatalog(provider,"analysis",key) { error("public catalog must not send credentials") }
    }
    assertThrows(IllegalArgumentException::class.java) {
      collectCatalog(custom,"analysis",null) { error("unrelated host") }
    }
    val voice = JSONObject("""{"id":"whisper-large-v3-turbo","api":{"transcriptions":{}},"cost":{"audio":{"input":{"unit":"minute","price":0.0002}}}}""")
    assertEquals(0.0002/60,catalogModel(provider,voice,key)!!["audioSecond"])
  }

  @Test fun customChatRequiresExplicitZeroPrices() {
    val row = JSONObject("""{"id":"sample","pricing":{"prompt":0,"completion":0}}""")
    assertEquals(0.0,catalogModel(custom,row,key)!!["prompt"])
    for (fee in listOf("bad","0.02")) {
      row.getJSONObject("pricing").put("request",fee)
      assertNull(catalogModel(custom,row,key)!!["prompt"])
    }
  }

  @Test fun invalidPricesUnsupportedTaskAndExcessDepthAreRejected() {
    val parsed = catalogModel(AiProvider.ROUTER, JSONObject("""{"id":"x",
      "output_modalities":["text"],"pricing":{"prompt":"-1","completion":"Infinity"}}"""), null)
    assertNull(parsed?.get("prompt"))
    assertNull(parsed?.get("completion"))
    assertThrows(IllegalArgumentException::class.java) {
      collectCatalog(custom, "anything", key) { error("must not request") }
    }
    assertThrows(IllegalArgumentException::class.java) {
      parseProviderJson("[".repeat(1000))
    }
  }
}
