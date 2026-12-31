package expo.modules.nativevideo

import android.content.Context
import android.media.MediaMetadataRetriever
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.fixedRateTimer

internal class YoutubeRanges {
  val enabled = true
  private val streams = YoutubeStreamInfo()

  private fun usableVideo(file: File, wanted: Long): Long? {
    if (!file.isFile || file.length() <= 16) return null
    val reader = MediaMetadataRetriever()
    return try {
      reader.setDataSource(file.path)
      val duration = reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: return null
      if (duration <= 0 || kotlin.math.abs(duration - wanted) > 250 ||
          reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) != "yes") return null
      val frame = reader.getFrameAtTime(0L, MediaMetadataRetriever.OPTION_CLOSEST) ?: return null
      frame.recycle()
      duration
    } catch (_: RuntimeException) { null }
    finally { reader.release() }
  }
  private class Job(val id: String) {
    @Volatile var stopped: String? = null
  }
  private val active = AtomicReference<Job?>()
  fun cancel(id: String? = null): Boolean {
    val job = active.get() ?: return false
    if (id != null && id != job.id) return false
    job.stopped = "cancelled"
    return true
  }

  fun fetch(context: Context, id: String, video: String, start: Long, end: Long, audio: Boolean = false, language: String? = null, section: Boolean = false): Map<String, Any> {
    val job = Job(id)
    fun fail(reason: String) = mapOf("status" to reason)
    if (!id.matches(Regex("[a-zA-Z0-9_-]{1,80}")) ||
        !(if (section) audio && validYoutubeRange(video,0,1) && start >= 0 &&
          end in (start+1)..604800000L && end-start <= 3600000 else validYoutubeRange(video,start,end))) return fail("invalid")
    if (!active.compareAndSet(null,job)) return fail("busy")
    val root = File(context.cacheDir, "ngeklip-youtube")
    val work = File(root, UUID.randomUUID().toString())
    val deadline = android.os.SystemClock.elapsedRealtime() + 600_000
    val timer = fixedRateTimer("youtube-stop", true, 500L, 500L) {
      if (job.stopped == null && android.os.SystemClock.elapsedRealtime() >= deadline) job.stopped = "timeout"
      if (job.stopped != null) runCatching { YoutubeDL.destroyProcessById(id) }
    }
    try {
      root.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 3600000 }?.forEach { it.deleteRecursively() }
      if (!work.mkdirs() || work.usableSpace < 256L * 1024 * 1024) return fail("space")
      // The wrapper extracts its zipapp only once, including across APK upgrades.
      val binary = File(context.noBackupFilesDir, "youtubedl-android/yt-dlp/yt-dlp")
      val prefs = context.getSharedPreferences("yt-runtime", Context.MODE_PRIVATE)
      val version = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
      if (prefs.getLong("installed", -1L) != version && binary.exists()) check(binary.delete())
      try {
        YoutubeDL.init(context)
      } catch (e: Exception) {
        return fail(if (youtubeFailure(e.message.orEmpty()) == "space") "space" else "runtime")
      }
      prefs.edit().putLong("installed", version).apply()
      job.stopped?.let { return fail(it) }
      val file = File(work, if (audio) "speech.m4a" else "segment.mp4")
      val request = YoutubeDLRequest("https://www.youtube.com/watch?v=$video")
      if (language != null) return selectCaption(language) { track ->
        job.stopped?.let { return@selectCaption fail(it) }
        val folder = File(work, "captions-" + UUID.randomUUID())
        if (!folder.mkdir()) return@selectCaption fail("space")
        val probe = YoutubeDLRequest("https://www.youtube.com/watch?v=$video")
        probe.addCommands(signalArguments(folder,track))
        val failure = try {
          YoutubeDL.execute(probe,id)
          null
        } catch (e: Exception) { youtubeFailure(e.message.orEmpty()) }
        job.stopped?.let { return@selectCaption fail(it) }
        runCatching { streams.save(video, folder, android.os.SystemClock.elapsedRealtime()) }
        val result = readSignals(folder)
        when {
          result.containsKey("cues") -> result
          failure != null -> result + ("status" to failure)
          !result.containsKey("duration") && (result["heat"] as? List<*>)?.isEmpty() == true -> fail("metadata")
          else -> result
        }
      }
      FFmpeg.init(context)
      var reused = false
      var precise = false
      val duration = if (!audio) {
        precise = streams.preferPrecise(video, android.os.SystemClock.elapsedRealtime())
        fun cut(): Long? {
          job.stopped?.let { return null }
          val input = streams.load(video, work, android.os.SystemClock.elapsedRealtime())
          val part = if (input == null) {
            YoutubeDLRequest("https://www.youtube.com/watch?v=$video").addCommands(captureStreams(work))
          } else {
            reused = true
            YoutubeDLRequest(emptyList<String>()).addOption("--load-info-json", input.absolutePath)
          }
          part.addCommands(youtubeArguments(start, end, file.absolutePath, precise))
          try {
            YoutubeDL.execute(part, id)
          } finally {
            input?.delete()
            if (input == null) streams.save(video, work, android.os.SystemClock.elapsedRealtime())
          }
          return if (job.stopped == null) usableVideo(file, end - start) else null
        }
        fun resetOutput() {
          work.listFiles()?.filter { it.name.startsWith("segment.") }?.forEach { check(it.delete()) }
        }
        var length = try { cut() } catch (e: Exception) {
          job.stopped?.let { return fail(it) }
          if (!reused || youtubeFailure(e.message.orEmpty()) in setOf("space", "login", "restricted")) throw e
          streams.clear()
          reused = false
          resetOutput()
          cut()
        }
        job.stopped?.let { return fail(it) }
        if (!precise) streams.recordCopy(video, length != null)
        if (length == null && !precise) {
          precise = true
          resetOutput()
          length = cut()
        }
        length ?: return fail(job.stopped ?: "duration")
      } else {
        request.addCommands(if (section) youtubeSectionAudio(file.absolutePath,start,end)
          else youtubeAudioArguments(file.absolutePath))
        YoutubeDL.execute(request, id)
        job.stopped?.let { return fail(it) }
        if (!file.isFile || file.length() <= 16 || file.length() > 128L * 1024 * 1024) return fail("audio")
        val reader = MediaMetadataRetriever()
        try {
          reader.setDataSource(file.path)
          if (reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) != "yes") return fail("format")
          reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: return fail("format")
        } finally { reader.release() }
      }
      if (duration <= 0 || (if (audio && !section) duration > 3600000 else kotlin.math.abs(duration - (end-start)) > 250)) return fail("duration")
      job.stopped?.let { return fail(it) }
      val folder = if (audio) File(context.cacheDir,"ngeklip-speech") else File(context.filesDir,"ngeklip-imports")
      folder.mkdirs()
      if (audio) folder.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000L }?.forEach { it.delete() }
      val dest = File(folder,"yt-${UUID.randomUUID()}.mp4")
      if (!file.renameTo(dest)) return fail("space")
      return mapOf("status" to "ok", "uri" to (if (audio) "speech:${dest.name}" else "local:${dest.name}"), "duration" to duration.toDouble(), "reused" to reused, "precise" to precise)
    } catch (_: LinkageError) {
      return fail(job.stopped ?: "runtime")
    } catch(e: Exception) {
      return fail(job.stopped ?: youtubeFailure(e.message.orEmpty()))
    } finally {
      timer.cancel()
      active.compareAndSet(job,null)
      work.deleteRecursively()
    }
  }
}
