package expo.modules.nativevideo

import java.net.SocketTimeoutException
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import org.json.JSONObject

private class HttpFailure(val status: String) : Exception()

// The endpoint and credential alias come from the same validated provider.
// The response/time budgets cover all pages of the request, including decompression.
private class ProviderRequest(
  private val provider: AiProvider,
  private val secret: String?,
  private var remaining: Int
) {
  private val deadline = System.nanoTime() + 30_000_000_000L

  private fun timeout(max: Int): Int {
    val limit = (deadline - System.nanoTime()) / 1_000_000L
    if (limit <= 0) throw SocketTimeoutException()
    return minOf(limit.toInt(), max)
  }

  fun get(url: String): JSONObject {
    val connection = URL(url).openConnection() as HttpsURLConnection
    try {
      connection.instanceFollowRedirects = false
      connection.useCaches = false
      connection.connectTimeout = timeout(8000)
      connection.readTimeout = timeout(10000)
      connection.setRequestProperty("Accept", "application/json")
      connection.setRequestProperty("Cache-Control", "no-store")
      if (secret != null) {
        val prefix = if (provider == AiProvider.GEMINI) "" else "Bearer "
        connection.setRequestProperty(provider.header, prefix + secret)
      }
      val code = connection.responseCode
      if (code == 429) throw rateFailure(connection)
      if (code != 200) throw HttpFailure(checkStatus(code))
      return connection.inputStream.bufferedReader(Charsets.UTF_8).use { reader ->
        val buffer = CharArray(4096)
        val body = StringBuilder()
        while (true) {
          timeout(10000)
          val count = reader.read(buffer)
          if (count < 0) break
          remaining -= count
          require(remaining >= 0)
          body.append(buffer, 0, count)
        }
        parseProviderJson(body.toString())
      }
    } finally { connection.disconnect() }
  }
}

// Bound nested input before Android's recursive JSONObject parser sees a custom endpoint.
internal fun parseProviderJson(raw: String): JSONObject {
  var depth = 0
  var quoted = false
  var escaped = false
  for (ch in raw) {
    if (quoted) {
      if (escaped) escaped = false
      else if (ch == '\\') escaped = true
      else if (ch == '"') quoted = false
    } else when (ch) {
      '"' -> quoted = true
      '{', '[' -> require(++depth <= 40)
      '}', ']' -> require(--depth >= 0)
      '/', '#', '\'' -> throw IllegalArgumentException()
    }
  }
  require(!quoted && depth == 0)
  return JSONObject(raw)
}

private fun failureStatus(error: Exception) = when (error) {
  is SpeechFailure -> error.code
  is HttpFailure -> error.status
  is SocketTimeoutException -> "timeout"
  is java.io.IOException -> "network"
  else -> "failed"
}

internal fun fetchCatalog(provider: AiProvider, task: String, token: ByteArray): Map<String, Any> {
  return try {
    val secret = String(token, Charsets.US_ASCII)
    val request = ProviderRequest(provider, secret, 4 * 1024 * 1024)
    collectCatalog(provider, task, secret, request::get)
  } catch (error: SpeechFailure) {
    catalogResult(error.code) + error.details
  } catch (error: Exception) {
    catalogResult(failureStatus(error))
  }
}

internal fun testEndpoint(provider: AiProvider, token: ByteArray): String {
  return try {
    if (provider.id == OPEN_CODE_ID) {
      val status = fetchCatalog(provider, "analysis", token).getValue("status") as String
      return if (status == "ok") "verified" else status
    }
    val json = ProviderRequest(provider, String(token, Charsets.US_ASCII), 524288)
      .get(provider.checkUrl)
    val valid = when (provider) {
      AiProvider.ROUTER -> json.optJSONObject("data") != null
      AiProvider.GEMINI -> json.optJSONArray("models") != null
      else -> json.optJSONArray("data") != null
    }
    if (valid) checkStatus(200) else "failed"
  } catch (error: Exception) {
    failureStatus(error)
  }
}
