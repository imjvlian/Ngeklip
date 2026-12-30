package expo.modules.nativevideo

import java.net.HttpURLConnection

// Never forward response text, raw headers, account identifiers or echoed prompts.
internal fun limitDetails(body: String, now: Long, header: (String) -> String?): Map<String,Any> {
  val error = runCatching { parseProviderJson(body).optJSONObject("error") }.getOrNull()
  val meta = error?.optJSONObject("metadata")
  val source = meta?.optString("limit_source").orEmpty()
  val message = error?.optString("message").orEmpty().lowercase()
  val kind = when {
    source in setOf("openrouter_free_tier_per_day","openrouter_free_tier_daily") ||
      "free-models-per-day" in message || "requests per day" in message -> "daily"
    source == "openrouter_free_tier_per_minute" || "free-models-per-min" in message ||
      "requests per minute" in message -> "minute"
    source == "openrouter_new_account" -> "newAccount"
    source == "upstream_provider_shared_pool" -> "shared"
    source == "upstream_provider_byok" -> "byok"
    source.startsWith("upstream_provider") || "rate-limited upstream" in message ||
      meta?.optString("provider_name").orEmpty().isNotBlank() -> "upstream"
    header("X-Should-Retry").equals("false",true) -> "tooLarge"
    header("X-Ratelimit-Remaining-Tokens") == "0" || "tokens per minute" in message -> "tokens"
    header("X-Ratelimit-Remaining-Requests") == "0" -> "requests"
    "overloaded" in message || "at capacity" in message -> "capacity"
    else -> "unknown"
  }
  val details = mutableMapOf<String,Any>("limitKind" to kind)
  val retry = header("Retry-After")?.trim()?.toLongOrNull()
  val reset = header("X-RateLimit-Reset")?.toLongOrNull()?.let {
    val epoch = if (it in 1000000000L..9999999999L) it*1000 else it
    if (epoch > now) (epoch-now+999)/1000 else null
  }
  if (kind != "tooLarge") (retry ?: reset)?.takeIf { it in 1L..604800L }?.let { details["retrySeconds"]=it.toInt() }
  return details
}

internal fun rateFailure(connection: HttpURLConnection): SpeechFailure {
  val body = runCatching {
    connection.errorStream?.bufferedReader()?.use { r ->
      val buffer = CharArray(16384)
      var size = 0
      while (size < buffer.size) {
        val n = r.read(buffer,size,buffer.size-size)
        if (n <= 0) break
        size += n
      }
      String(buffer,0,size)
    }
  }.getOrNull().orEmpty()
  return SpeechFailure("limited",limitDetails(body,System.currentTimeMillis(),connection::getHeaderField))
}
