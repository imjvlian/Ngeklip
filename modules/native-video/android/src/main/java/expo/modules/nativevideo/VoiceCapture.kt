package expo.modules.nativevideo

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import java.io.File

/** One foreground take. Late cleanup from a previous screen cannot stop a new take. */
internal class VoiceCapture {
  private data class Take(val id: String, val recorder: MediaRecorder, val file: File)
  private var active: Take? = null
  private var foreground = true

  @Synchronized
  fun pause() {
    foreground = false
    active?.let { finish(it.id, false) }
  }

  @Synchronized
  fun resume() {
    foreground = true
  }

  @Synchronized
  @Suppress("DEPRECATION")
  fun start(context: Context, id: String) {
    check(foreground && active == null)
    check(context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
    val recorder = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(context) else MediaRecorder()
    var output: File? = null
    try {
      val file = File.createTempFile("voice-", ".m4a", context.cacheDir)
      output = file
      recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
      recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
      recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
      recorder.setAudioChannels(1)
      recorder.setAudioSamplingRate(44100)
      recorder.setAudioEncodingBitRate(96000)
      recorder.setOutputFile(file.absolutePath)
      recorder.setOnErrorListener { _, _, _ -> finish(id, false) }
      recorder.prepare()
      recorder.start()
      active = Take(id, recorder, file)
    } catch (error: Exception) {
      runCatching { recorder.release() }
      output?.delete()
      throw error
    }
  }

  @Synchronized
  fun finish(id: String, save: Boolean): String {
    val take = active?.takeIf { it.id == id } ?: return ""
    active = null
    var keep = false
    try {
      if (!save) return ""
      // stop() may throw if Android hasn't received any samples yet.
      take.recorder.stop()
      check(take.file.length() > 0)
      keep = true
      return Uri.fromFile(take.file).toString()
    } finally {
      runCatching { take.recorder.release() }
      if (!keep) take.file.delete()
    }
  }
}
