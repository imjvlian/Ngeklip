package expo.modules.nativevideo

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.URL
import java.net.SocketTimeoutException
import javax.net.ssl.HttpsURLConnection

class NativeVideoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NativeVideo")
    AsyncFunction("probeRange") { uri: String ->
      val connection = URL(uri).openConnection() as HttpsURLConnection
      try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 10000
        connection.readTimeout = 10000
        connection.setRequestProperty("Range", "bytes=0-11")
        connection.setRequestProperty("Accept-Encoding", "identity")
        val status = connection.responseCode
        val length = connection.getHeaderField("Content-Length")
        // One extra byte detects servers that ignore the requested bound.
        val prefix = mutableListOf<Int>()
        if (status == 206 && (length == null || length == "12")) {
          connection.inputStream.use { input ->
            while (prefix.size < 13) {
              val byte = input.read()
              if (byte == -1) break
              prefix.add(byte)
            }
          }
        }
        mapOf(
          "status" to status,
          "range" to connection.getHeaderField("Content-Range"),
          "length" to length,
          "encoding" to connection.getHeaderField("Content-Encoding"),
          "type" to connection.getHeaderField("Content-Type"),
          "bytes" to prefix
        )
      } catch (_: SocketTimeoutException) {
        mapOf("status" to 408)
      } finally {
        connection.disconnect()
      }
    }
  }
}
