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

internal fun momentBody(provider: AiProvider, model: String, prompt: String, requested: String = "", structured: Boolean = false): JSONObject {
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
    .apply {
      if (structured && provider == AiProvider.ROUTER) {
        val schema = JSONObject("""{
          "type":"object","additionalProperties":false,"required":["moments"],
          "properties":{"moments":{"type":"array","items":{
            "type":"object","additionalProperties":false,
            "required":["first","last","score","hook","reason"],
            "properties":{"first":{"type":"integer"},"last":{"type":"integer"},
              "score":{"type":"integer"},"hook":{"type":"string"},"reason":{"type":"string"}}
          }}}
        }""")
        put("response_format",JSONObject().put("type","json_schema").put("json_schema",
          JSONObject().put("name","highlights").put("strict",true).put("schema",schema)))
      }
    }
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

// Keep failure categories, never the provider's raw response.
internal fun checkedMoments(json: JSONObject, gemini: Boolean, secret: String, protocol: String): Map<String,Any> {
  val choice = json.optJSONArray("choices")?.optJSONObject(0)
  val finish = choice?.optString("finish_reason")
  if (finish == "length" || json.optString("stop_reason") == "max_tokens" ||
      json.optJSONObject("incomplete_details")?.optString("reason") == "max_output_tokens" ||
      json.optJSONArray("candidates")?.optJSONObject(0)?.optString("finishReason") == "MAX_TOKENS")
    return mapOf("status" to "truncated")
  if (finish == "content_filter" || choice?.optJSONObject("message")?.optString("refusal")?.let { it.isNotBlank() && it != "null" } == true)
    return mapOf("status" to "refused")
  return try { momentResponse(json,gemini,secret,protocol) }
  catch (_: IllegalArgumentException) { mapOf("status" to "momentFields") }
  catch (_: Exception) { mapOf("status" to "momentJson") }
}

internal fun momentResponse(json: JSONObject, gemini: Boolean, secret: String, protocol: String = ""): Map<String, Any> {
  val text = generatedText(json, gemini, protocol)
  val clean = text.trim().removePrefix("```json").removePrefix("```").removeSuffix("```").trim()
  val rows = if (clean.startsWith("[")) parseProviderJson("""{"moments":$clean}""").getJSONArray("moments")
    else parseProviderJson(clean.substring(clean.indexOf('{'),clean.lastIndexOf('}') + 1)).getJSONArray("moments")
  require(rows.length() <= 10)
  val result = (0 until rows.length()).mapNotNull { i ->
    val row = rows.optJSONObject(i) ?: return@mapNotNull null
    fun field(name: String) = (row.opt(name) as? String)?.trim()?.takeIf {
      it.length in 1..240 && !it.contains(secret, ignoreCase = true)
    }
    fun number(name: String, max: Int = 40000): Int? {
      val n = when(val raw = row.opt(name)) {
        is Number -> raw.toDouble()
        is String -> raw.trim().toIntOrNull()?.toDouble()
        else -> null
      } ?: return null
      return if (n >= 0 && n <= max && n % 1.0 == 0.0) n.toInt() else null
    }
    val first = number("first") ?: return@mapNotNull null
    val last = number("last") ?: return@mapNotNull null
    if (last < first) return@mapNotNull null
    mapOf<String, Any>("first" to first, "last" to last,
      "score" to (number("score",100) ?: return@mapNotNull null),
      "hook" to (field("hook") ?: return@mapNotNull null),
      "reason" to (field("reason") ?: return@mapNotNull null))
  }
  require(rows.length() == 0 || result.isNotEmpty())
  val reply = mutableMapOf<String,Any>("status" to "ok", "rows" to result)
  (json.optJSONObject("usage")?.opt("is_byok") as? Boolean)?.let { reply["byok"] = it }
  return reply
}
