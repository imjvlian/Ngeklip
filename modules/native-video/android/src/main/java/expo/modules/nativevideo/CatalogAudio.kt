package expo.modules.nativevideo

import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.net.URL
import java.security.MessageDigest
import javax.net.ssl.HttpsURLConnection

internal fun verifyCatalogAudio(input: InputStream, bytes: Int, sha: String, output: OutputStream? = null) {
  require(bytes in 46..24*1024*1024 && sha.matches(Regex("[0-9a-f]{64}")))
  val digest = MessageDigest.getInstance("SHA-256")
  val buffer = ByteArray(32768)
  var total = 0
  while (true) {
    val count = input.read(buffer)
    if (count < 0) break
    total += count
    require(total <= bytes)
    digest.update(buffer, 0, count)
    output?.write(buffer, 0, count)
  }
  require(total == bytes && digest.digest().joinToString("") { "%02x".format(it) } == sha)
}

// Keep one replaceable preview. Only verified bytes reach the media player.
@Synchronized
internal fun catalogAudio(cache: File, root: String, sha: String, bytes: Int, ext: String = "wav"): String {
  require(ext in setOf("wav","png","gif","json"))
  val folder = if (ext == "wav") "audio" else "visual"
  if (ext != "wav") require(bytes <= if (ext == "json") 262144 else 4194304)
  require(sha.matches(Regex("[0-9a-f]{64}")) && bytes in 46..24*1024*1024)
  val base = URL(root)
  require(base.protocol == "https" && base.host.isNotBlank() && base.userInfo == null &&
    base.query == null && base.ref == null && root.endsWith("/"))
  val dir = File(cache,"ngeklip-catalog-$folder").apply { mkdirs() }
  val file = File(dir, "$sha.$ext")
  if (file.isFile) {
    if (runCatching { file.inputStream().use { verifyCatalogAudio(it,bytes,sha) } }.isSuccess)
      return android.net.Uri.fromFile(file).toString()
    file.delete()
  }
  val connection = URL(base,"$folder/$sha.$ext").openConnection() as HttpsURLConnection
  val part = File.createTempFile("fetch-", ".part", dir)
  try {
    connection.instanceFollowRedirects = false
    connection.connectTimeout = 10000
    connection.readTimeout = 15000
    connection.setRequestProperty("Accept-Encoding","identity")
    require(connection.responseCode == 200 && connection.contentLength in listOf(-1,bytes))
    connection.inputStream.use { input ->
      part.outputStream().use { output -> verifyCatalogAudio(input,bytes,sha,output) }
    }
    check(part.renameTo(file))
    dir.listFiles()?.filter { it != file && it.isFile }?.forEach { it.delete() }
    return android.net.Uri.fromFile(file).toString()
  } finally {
    part.delete()
    connection.disconnect()
  }
}
