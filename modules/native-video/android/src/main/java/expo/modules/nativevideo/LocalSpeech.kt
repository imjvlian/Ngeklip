package expo.modules.nativevideo

import android.content.Context
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

internal object LocalSpeech {
  private data class Model(val id: String, val size: Long, val sha: String)
  private val models = listOf(
    Model("large-v3-q5_0", 1081140203L, "d75795ecff3f83b5faa89d1900604ad8c780abd5739fae406de19f23ecd98ad1"),
    Model("small-q5_1", 190085487L, "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb"),
    Model("tiny-q5_1", 32152673L, "818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7")
  ).associateBy { it.id }

  @Volatile var progress = 0
    private set

  // Only private, atomically installed models can reuse a check in this process.
  private data class Stamp(val inode: Long, val size: Long, val modified: Long, val changed: Long)
  private val verified = mutableMapOf<String, Stamp>()
  private fun stamp(file: File): Stamp? = runCatching {
    val stat = android.system.Os.stat(file.path)
    Stamp(stat.st_ino, stat.st_size, file.lastModified(), stat.st_ctime)
  }.getOrNull()

  private fun installed(file: File, model: Model, cancelled: AtomicBoolean): Boolean {
    check(!cancelled.get())
    val before = stamp(file)
    if (before != null && before.size == model.size && verified[model.id] == before) return true
    verified.remove(model.id)
    if (!valid(file, model, cancelled)) return false
    if (before != null && before == stamp(file)) verified[model.id] = before
    return true
  }

  private fun valid(file: File, model: Model, cancelled: AtomicBoolean): Boolean {
    if (file.length() != model.size) return false
    val hash = MessageDigest.getInstance("SHA-256")
    file.inputStream().buffered().use { input ->
      val buffer = ByteArray(131072)
      while (true) {
        check(!cancelled.get())
        val n = input.read(buffer)
        if (n < 0) break
        hash.update(buffer,0,n)
      }
    }
    return hash.digest().joinToString("") { "%02x".format(it) } == model.sha
  }

  internal fun resumeOffset(status: Int, range: String?, offset: Long, size: Long): Long {
    if (status == 200) return 0L
    check(status == 206 && range == "bytes $offset-${size - 1}/$size")
    return offset
  }

  @Synchronized fun prepare(context: Context, id: String, download: Boolean, cancelled: AtomicBoolean): String {
    val model = models.getValue(id)
    val target = File(context.noBackupFilesDir, "whisper-${id.replace('_','-')}.bin")
    progress = 0
    if (installed(target, model, cancelled)) return target.absolutePath
    if (!download) return ""
    val tmp = File(context.noBackupFilesDir, "whisper-$id.download")
    if (tmp.length() > model.size) check(tmp.delete())
    val offset = tmp.length()
    if (offset < model.size) {
      check(!cancelled.get())
      val conn = URL("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-$id.bin?download=true").openConnection() as HttpURLConnection
      try {
        conn.connectTimeout = 15000
        conn.readTimeout = 30000
        conn.useCaches = false
        conn.setRequestProperty("Accept-Encoding", "identity")
        if (offset > 0) conn.setRequestProperty("Range", "bytes=$offset-")
        var total = resumeOffset(conn.responseCode, conn.getHeaderField("Content-Range"), offset, model.size)
        conn.inputStream.use { input ->
          java.io.FileOutputStream(tmp, total > 0).buffered().use { out ->
            val buffer = ByteArray(131072)
            while (true) {
              check(!cancelled.get())
              val n = input.read(buffer)
              if (n < 0) break
              total += n
              check(total <= model.size)
              out.write(buffer,0,n)
              progress = (total * 100 / model.size).toInt()
            }
          }
        }
      } finally { conn.disconnect() }
    }
    check(tmp.length() == model.size)
    progress = 100
    if (!valid(tmp, model, cancelled)) {
      tmp.delete()
      error("Invalid model")
    }
    check(!cancelled.get())
    check(tmp.renameTo(target))
    stamp(target)?.let { verified[model.id] = it }
    return target.absolutePath
  }
}
