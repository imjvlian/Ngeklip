package expo.modules.nativevideo

import java.net.SocketTimeoutException
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import org.json.JSONObject

// No arbitrary host, URL, request body, provider response or exception crosses the bridge.
internal fun testEndpoint(provider: AiProvider, token: ByteArray): String {
  return try {
    val connection = URL(provider.checkUrl).openConnection() as HttpsURLConnection
    try {
      connection.instanceFollowRedirects = false
      connection.useCaches = false
      connection.connectTimeout = 8000
      connection.readTimeout = 10000
      connection.setRequestProperty("Accept", "application/json")
      connection.setRequestProperty("Cache-Control", "no-store")
      val prefix = if (provider == AiProvider.GEMINI) "" else "Bearer "
      connection.setRequestProperty(provider.header, prefix + String(token, Charsets.US_ASCII))
      val code = connection.responseCode
      if (code != 200) return checkStatus(code)
      val json = connection.inputStream.bufferedReader().use { reader ->
        val buffer = CharArray(4096)
        val body = StringBuilder()
        while (true) {
          val count = reader.read(buffer)
          if (count < 0) break
          if (body.length + count > 524288) return "failed"
          body.append(buffer, 0, count)
        }
        JSONObject(body.toString())
      }
      val valid = when (provider) {
        AiProvider.ROUTER -> json.optJSONObject("data") != null
        AiProvider.GEMINI -> json.optJSONArray("models") != null
        else -> json.optJSONArray("data") != null
      }
      if (valid) checkStatus(code) else "failed"
    } finally { connection.disconnect() }
  } catch (_: SocketTimeoutException) { "timeout" }
    catch (_: java.io.IOException) { "network" }
    catch (_: Exception) { "failed" }
}
