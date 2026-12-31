package expo.modules.nativevideo

import android.content.Context
import java.io.File
import java.net.URL
import java.security.MessageDigest

// Only the public model URL is requested. No project metadata or credentials.
internal object LocalSpeech {
  private const val sha = "818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7"
  private const val size = 32152673L
  fun file(context: Context) = File(context.noBackupFilesDir,"whisper-tiny-q5-1.bin")
  private fun valid(file: File): Boolean {
    if (file.length() != size) return false
    val hash = MessageDigest.getInstance("SHA-256")
    file.inputStream().buffered().use { input ->
      val buffer = ByteArray(65536)
      while (true) {
        val n = input.read(buffer)
        if (n < 0) break
        hash.update(buffer,0,n)
      }
    }
    return hash.digest().joinToString("") { "%02x".format(it) } == sha
  }
  @Synchronized fun prepare(context: Context, download: Boolean): String {
    val target = file(context)
    if (valid(target)) return target.absolutePath
    if (!download) return ""
    val tmp = File(target.parentFile,"whisper-tiny.download")
    try {
      val conn = URL("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny-q5_1.bin?download=true").openConnection()
      conn.connectTimeout = 15000
      conn.readTimeout = 30000
      conn.useCaches = false
      conn.getInputStream().use { input ->
        tmp.outputStream().use { out ->
          val buffer = ByteArray(65536)
          var total = 0L
          while (true) {
            val n = input.read(buffer)
            if (n < 0) break
            total += n
            check(total <= size)
            out.write(buffer,0,n)
          }
        }
      }
      check(valid(tmp) && tmp.renameTo(target))
      return target.absolutePath
    } finally { tmp.delete() }
  }
}
