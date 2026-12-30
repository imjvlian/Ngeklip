package expo.modules.nativevideo

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import org.json.JSONObject
import java.io.File
import java.io.IOException
import kotlin.concurrent.thread

@UnstableApi
internal class VideoExport {
  private val main = Handler(Looper.getMainLooper())
  private var transformer: Transformer? = null
  private var application: Context? = null
  private var output: File? = null
  private var state = "idle"
  private var progress = 0.0
  private var uri: String? = null
  private var error: String? = null
  private var saving = false
  @Volatile private var cancelled = false

  // All Transformer calls, including polling, run on the same application looper.
  fun start(context: Context, input: String) {
    check(state != "running") { "Ekspor masih berlangsung." }
    val plan = ExportPlan(JSONObject(input))
    val composition = plan.composition()
    val file = File.createTempFile("ngeklip-render-", ".mp4", context.cacheDir)
    application = context.applicationContext
    output = file
    state = "running"
    progress = 0.0
    uri = null
    error = null
    cancelled = false
    try {
      val listener = object : Transformer.Listener {
        override fun onCompleted(composition: Composition, exportResult: ExportResult) {
          if (output !== file) return
          transformer = null
          progress = 0.95
          saving = true
          thread(name = "NgeklipMediaStore") {
            val result = runCatching { publish(context, file) }
            main.post {
              saving = false
              result.fold({ saved ->
                uri = saved.toString()
                progress = 1.0
                finish("done")
              }, { cause ->
                when {
                  cancelled -> finish("cancelled")
                  cause is SecurityException -> finish("error", "Izinkan akses penyimpanan untuk menyimpan video.")
                  else -> finish("error", "Video gagal disimpan ke galeri. Periksa ruang kosong.")
                }
              })
            }
          }
        }

        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
          if (output !== file) return
          finish("error", "Ekspor gagal (${exportException.errorCode}). Periksa sumber atau coba 720p.")
        }
      }
      val engine = plan.transformer(context, listener)
      transformer = engine
      engine.start(composition, file.absolutePath)
    } catch (e: Exception) {
      runCatching { transformer?.cancel() }
      finish("error", "Ekspor tidak dapat dimulai.")
      throw e
    }
  }

  fun status(): Map<String, Any?> {
    transformer?.let { engine ->
      val holder = ProgressHolder()
      if (engine.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
        progress = maxOf(progress, holder.progress.coerceIn(0, 100) * 0.0095)
      }
    }
    return mapOf("state" to state, "progress" to progress, "uri" to uri, "error" to error)
  }

  fun cancel() {
    if (state != "running") return
    cancelled = true
    if (saving) return
    try {
      transformer?.cancel()
    } finally {
      finish("cancelled")
    }
  }

  private fun finish(finalState: String, message: String? = null) {
    transformer = null
    output?.delete()
    output = null
    application?.let { ExportJob.finished(it) }
    state = finalState
    error = message
  }

  private fun publish(context: Context, file: File): Uri {
    check(file.length() > 0L && !cancelled)
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.Video.Media.DISPLAY_NAME, "Ngeklip_${System.currentTimeMillis()}.mp4")
      put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
      if (Build.VERSION.SDK_INT >= 29) {
        put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/Ngeklip")
        put(MediaStore.Video.Media.IS_PENDING, 1)
      }
    }
    val target = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
      ?: throw IOException("MediaStore insert failed")
    try {
      val stream = resolver.openOutputStream(target) ?: throw IOException("MediaStore open failed")
      stream.use { destination ->
        file.inputStream().use { source ->
          val block = ByteArray(128 * 1024)
          while (!cancelled) {
            val count = source.read(block)
            if (count < 0) break
            destination.write(block, 0, count)
          }
        }
      }
      check(!cancelled)
      if (Build.VERSION.SDK_INT >= 29) {
        values.clear()
        values.put(MediaStore.Video.Media.IS_PENDING, 0)
        check(resolver.update(target, values, null, null) == 1)
      }
      return target
    } catch (e: Throwable) {
      runCatching { resolver.delete(target, null, null) }
      throw e
    }
  }
}
