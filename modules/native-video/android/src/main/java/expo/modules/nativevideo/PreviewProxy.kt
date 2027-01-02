package expo.modules.nativevideo

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import expo.modules.kotlin.Promise
import java.io.File
import kotlin.math.abs
import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

@UnstableApi
internal class PreviewProxy {
  private class Request(val key: String, val edge: Int) {
    val clients = mutableMapOf<String, Promise>()
    var job: Job? = null
  }

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private var active: Request? = null
  private var foreground = true

  fun setForeground(value: Boolean) {
    scope.launch {
      foreground = value
      if (!value) cancelAll()
    }
  }

  // Requests and all Media3 operations run on the main looper.
  fun prepare(context: Context, key: String, edge: Int, token: String, promise: Promise) {
    if (!foreground || !proxySource.matches(key) || edge !in listOf(360,540,720) ||
      token.isBlank() || ExportJob.engine.status()["state"] == "running") {
      promise.resolve()
      return
    }
    active?.let {
      if (it.key == key && it.edge == edge && token !in it.clients) it.clients[token] = promise
      else promise.resolve()
      return
    }
    val request = Request(key, edge)
    active = request
    request.clients[token] = promise
    request.job = scope.launch {
      var result: String? = null
      try {
        result = gate.withLock {
          withTimeout(30 * 60_000L) { generate(context, key, edge) }
        }
      } catch (_: Exception) {
        // The original file remains usable if storage, codecs or app state change.
      } finally {
        if (active === request) active = null
        request.clients.values.forEach { it.resolve(result) }
      }
    }
  }

  fun cancel(token: String) {
    val request = active ?: return
    request.clients.remove(token)?.resolve()
    if (request.clients.isEmpty()) cancelAll()
  }

  fun cancelAll() {
    val request = active ?: return
    active = null
    request.job?.cancel()
  }

  private data class Info(val width: Int, val height: Int, val duration: Long, val audio: Boolean)
  private fun info(file: File): Info {
    val reader = MediaMetadataRetriever()
    try {
      reader.setDataSource(file.path)
      fun number(field: Int) = reader.extractMetadata(field)?.toIntOrNull() ?: 0
      val w = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
      val h = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
      val rotate = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION) % 180 != 0
      return Info(if (rotate) h else w, if (rotate) w else h,
        number(MediaMetadataRetriever.METADATA_KEY_DURATION).toLong(),
        reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == "yes")
    } finally {
      reader.release()
    }
  }

  private suspend fun generate(context: Context, key: String, edge: Int): String? = withContext(Dispatchers.IO) {
    val root = File(context.filesDir, "ngeklip-imports").canonicalFile
    val source = File(root, key.removePrefix("local:")).canonicalFile
    if (source.parentFile != root || !source.isFile) return@withContext null
    val stamp = proxyStamp(source)
    val src = info(source)
    val plan = proxyPlan(src.width, src.height, src.duration, edge) ?: return@withContext null
    val dir = File(context.cacheDir, "preview-proxies")
    if (!dir.isDirectory && !dir.mkdirs()) return@withContext null
    val destination = File(dir, "$stamp-$edge.mp4")
    fun valid(file: File) = file.length() in 1..PROXY_LIMIT && runCatching {
      val out = info(file)
      abs(out.duration - src.duration) <= 100 && out.audio == src.audio &&
        out.width == plan.width && out.height == plan.height
    }.getOrDefault(false)
    if (valid(destination)) {
      destination.setLastModified(System.currentTimeMillis())
      return@withContext Uri.fromFile(destination).toString()
    }
    if (destination.exists() && !destination.delete()) return@withContext null
    val budget = pruneProxies(dir,root,destination,plan.estimate)
    if (budget < plan.estimate) return@withContext null
    ensureActive()
    val temp = File.createTempFile("proxy-", ".part", dir)
    try {
      withContext(Dispatchers.Main.immediate) { encode(context, source, temp, plan, budget) }
      ensureActive()
      if (temp.length() > budget || dir.usableSpace < PROXY_RESERVE || !valid(temp) ||
        !source.isFile || proxyStamp(source) != stamp || !temp.renameTo(destination)) return@withContext null
      Uri.fromFile(destination).toString()
    } finally {
      temp.delete()
    }
  }

  private suspend fun encode(context: Context, source: File, temp: File, plan: ProxyPlan, budget: Long) {
    val done = CompletableDeferred<Boolean>()
    val listener = object : Transformer.Listener {
      override fun onCompleted(composition: Composition, exportResult: ExportResult) {
        done.complete(true)
      }
      override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
        done.complete(false)
      }
    }
    val encoder = DefaultEncoderFactory.Builder(context)
      .setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(plan.bitrate).build())
      .build()
    val transformer = Transformer.Builder(context)
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .setEncoderFactory(encoder)
      .setPortraitEncodingEnabled(true)
      .addListener(listener)
      .build()
    val resize = Presentation.createForWidthAndHeight(plan.width, plan.height, Presentation.LAYOUT_SCALE_TO_FIT)
    val item = EditedMediaItem.Builder(MediaItem.fromUri(Uri.fromFile(source)))
      .setEffects(Effects(emptyList(), listOf(resize))).build()
    try {
      transformer.start(item, temp.path)
      while (!done.isCompleted) {
        withTimeoutOrNull(1000) { done.await() }
        withContext(Dispatchers.IO) {
          check(temp.length() <= budget && temp.parentFile!!.usableSpace >= PROXY_RESERVE)
        }
      }
      check(done.await())
    } finally {
      if (!done.isCompleted) runCatching { transformer.cancel() }
    }
  }

  companion object {
    private val gate = Mutex()
  }
}
