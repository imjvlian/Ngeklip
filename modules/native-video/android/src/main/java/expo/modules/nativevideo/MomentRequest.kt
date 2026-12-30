package expo.modules.nativevideo

import org.json.JSONArray
import org.json.JSONObject

internal fun momentEndpoint(provider: AiProvider, model: String): String {
  require(model.matches(Regex("[A-Za-z0-9~][A-Za-z0-9._:/@+~-]{0,191}")))
  return when (provider) {
    AiProvider.GEMINI -> {
      require(model.matches(Regex("[A-Za-z0-9][A-Za-z0-9._-]*")))
      "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent"
    }
    AiProvider.ROUTER -> "https://openrouter.ai/api/v1/chat/completions"
    else -> provider.checkUrl.removeSuffix("/models") + "/chat/completions"
  }
}

internal fun momentBody(provider: AiProvider, model: String, prompt: String): JSONObject {
  require(prompt.length in 1..24000)
  if (provider == AiProvider.GEMINI) {
    val parts = JSONArray().put(JSONObject().put("text", prompt))
    return JSONObject().put("contents", JSONArray().put(JSONObject().put("parts", parts)))
      .put("generationConfig", JSONObject().put("maxOutputTokens", 2048).put("responseMimeType", "application/json"))
  }
  val message = JSONObject().put("role", "user").put("content", prompt)
  return JSONObject().put("model", model).put("messages", JSONArray().put(message))
    .put(if (provider == AiProvider.OPENAI) "max_completion_tokens" else "max_tokens", 2048)
}

internal fun momentResponse(json: JSONObject, gemini: Boolean, secret: String): Map<String, Any> {
  val text = if (gemini) {
    val parts = json.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts")
    buildString {
      for (i in 0 until parts.length()) {
        val part = parts.getJSONObject(i)
        if (!part.optBoolean("thought")) append(part.getString("text"))
      }
    }
  } else json.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content")
  require(text.length in 1..24000)
  val clean = text.trim().removePrefix("```json").removePrefix("```").removeSuffix("```").trim()
  val rows = parseProviderJson(clean).getJSONArray("moments")
  require(rows.length() <= 10)
  val result = (0 until rows.length()).map { i ->
    val row = rows.getJSONObject(i)
    fun field(name: String): String {
      val value = (row.get(name) as String).trim()
      require(value.length in 1..240 && !value.contains(secret, ignoreCase = true))
      return value
    }
    fun number(name: String) = (row.get(name) as Number).toDouble().also {
      require(it in 0.0..40000.0 && it % 1.0 == 0.0)
    }.toInt()
    mapOf<String, Any>("first" to number("first"), "last" to number("last"),
      "score" to number("score"), "hook" to field("hook"), "reason" to field("reason"))
  }
  return mapOf("status" to "ok", "rows" to result)
}
