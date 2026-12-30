package expo.modules.nativevideo

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.URL
import javax.net.ssl.HttpsURLConnection

class NativeVideoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NativeVideo")
    AsyncFunction("probe") { uri: String ->
      val connection = URL(uri).openConnection() as HttpsURLConnection
      try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 10000
        connection.readTimeout = 10000
        connection.setRequestProperty("Range", "bytes=0-11")
        connection.setRequestProperty("Accept-Encoding", "identity")
        val status = connection.responseCode
        when {
          status == 200 -> "range"
          status != 206 -> "http"
          connection.getHeaderField("Content-Range")?.startsWith("bytes 0-11/") != true -> "range"
          else -> {
            val header = ByteArray(12)
            java.io.DataInputStream(connection.inputStream).use { it.readFully(header) }
            if (String(header, 4, 4, Charsets.US_ASCII) == "ftyp") "ok" else "format"
          }
        }
      } finally {
        connection.disconnect()
      }
    }
  }
}
