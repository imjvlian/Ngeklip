package expo.modules.nativevideo

import org.json.JSONArray
import org.json.JSONObject

internal fun protocolFor(provider: AiProvider, model: String, requested: String): String {
  if (provider.id == OPEN_CODE_ID) {
    require(requested in setOf("", "responses", "messages", "generate-content"))
    return requested
  }
  require(requested.isEmpty())
  return if (provider == AiProvider.ROUTER && model.matches(Regex("openrouter/fusion(-[a-z0-9-]+)?(:[a-z0-9-]+)?"))) "responses" else ""
}

internal fun momentEndpoint(provider: AiProvider, model: String, requested: String = "", route: String = ""): String {
  require(model.matches(Regex("[A-Za-z0-9~][A-Za-z0-9._:/@+~-]{0,191}")))
  val protocol = protocolFor(provider, model, requested)
  if (route.isNotEmpty()) {
    require(provider.id == OPEN_CODE_ID && workspaceRoute.matches(route))
    val suffix = when (protocol) {
      "responses" -> "/responses"
      "messages" -> "/messages"
      "generate-content" -> {
        require(model.matches(Regex("[A-Za-z0-9][A-Za-z0-9._-]*")))
        "/models/$model:generateContent"
      }
      else -> "/chat/completions"
    }
    return "https://opencode.ai/inference/$route$suffix"
  }
  when (protocol) {
    "responses" -> return if (provider == AiProvider.ROUTER) "https://openrouter.ai/api/v1/responses"
      else "https://opencode.ai/inference/openai/v1/responses"
    "messages" -> return "https://opencode.ai/inference/anthropic/v1/messages"
    "generate-content" -> {
      require(model.matches(Regex("[A-Za-z0-9][A-Za-z0-9._-]*")))
      return "https://opencode.ai/inference/google/v1beta/models/$model:generateContent"
    }
  }
  return when (provider) {
    AiProvider.GEMINI -> {
      require(model.matches(Regex("[A-Za-z0-9][A-Za-z0-9._-]*")))
      "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent"
    }
    AiProvider.ROUTER -> "https://openrouter.ai/api/v1/chat/completions"
    else -> provider.checkUrl.removeSuffix("/models") + "/chat/completions"
  }
}

internal fun momentBody(provider: AiProvider, model: String, prompt: String, requested: String = ""): JSONObject {
  // A complete timed transcript can exceed the legacy per-batch input cap.
  require(prompt.length in 1..240000)
  val protocol = protocolFor(provider, model, requested)
  if (protocol == "responses") {
    val body = JSONObject().put("model", model).put("input", prompt).put("store", false)
    if (provider.id == OPEN_CODE_ID) body.put("max_output_tokens", 2048)
    return body
  }
  if (provider == AiProvider.GEMINI || protocol == "generate-content") {
    val parts = JSONArray().put(JSONObject().put("text", prompt))
    return JSONObject().put("contents", JSONArray().put(JSONObject().put("parts", parts)))
      .put("generationConfig", JSONObject().put("maxOutputTokens", 2048).put("responseMimeType", "application/json"))
  }
  val message = JSONObject().put("role", "user").put("content", prompt)
  return JSONObject().put("model", model).put("messages", JSONArray().put(message))
    .put(if (provider == AiProvider.OPENAI) "max_completion_tokens" else "max_tokens", 2048)
}

private fun textBlocks(blocks: JSONArray, type: String) = buildString {
  for (i in 0 until blocks.length()) {
    val block = blocks.getJSONObject(i)
    if (block.optString("type") == type) append(block.getString("text"))
  }
}

internal fun generatedText(json: JSONObject, gemini: Boolean, protocol: String): String {
  val text = if (protocol == "responses") {
    require(json.optString("status", "completed") == "completed")
    val output = json.getJSONArray("output")
    val message = (output.length() - 1 downTo 0).map { output.getJSONObject(it) }
      .first { it.optString("type") == "message" && it.optString("role", "assistant") == "assistant" }
    textBlocks(message.getJSONArray("content"), "output_text")
  } else if (protocol == "messages") {
    textBlocks(json.getJSONArray("content"), "text")
  } else if (gemini || protocol == "generate-content") {
    val parts = json.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts")
    buildString {
      for (i in 0 until parts.length()) {
        val part = parts.getJSONObject(i)
        if (!part.optBoolean("thought")) append(part.getString("text"))
      }
    }
  } else json.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content")
  require(text.length in 1..24000)
  return text
}

internal fun momentResponse(json: JSONObject, gemini: Boolean, secret: String, protocol: String = ""): Map<String, Any> {
  val text = generatedText(json, gemini, protocol)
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
  val reply = mutableMapOf<String,Any>("status" to "ok", "rows" to result)
  (json.optJSONObject("usage")?.opt("is_byok") as? Boolean)?.let { reply["byok"] = it }
  return reply
}
