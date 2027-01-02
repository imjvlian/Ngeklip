package expo.modules.nativevideo

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.functions.Coroutine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.media3.common.util.UnstableApi
import java.net.URL
import java.net.SocketTimeoutException
import javax.net.ssl.HttpsURLConnection

@UnstableApi
class NativeVideoModule : Module() {
  private val exporter = ExportJob.engine
  private val voice = VoiceCapture()
  private val sound = SoundPreview()
  private val speakers = SpeakerScanner()
  private val previewProxy = PreviewProxy()
  private val vod = YoutubeRanges()
  override fun definition() = ModuleDefinition {
    Name("NativeVideo")
    Function("notificationsAllowed") {
      appContext.reactContext?.getSystemService(android.app.NotificationManager::class.java)
        ?.areNotificationsEnabled() == true
    }
    AsyncFunction("catalogAudio") Coroutine { root: String, sha: String, bytes: Int ->
      val cache = requireNotNull(appContext.reactContext).cacheDir
      withContext(Dispatchers.IO) { catalogAudio(cache, root, sha, bytes) }
    }
    AsyncFunction("catalogVisual") Coroutine { root: String, sha: String, bytes: Int, ext: String ->
      val cache = requireNotNull(appContext.reactContext).cacheDir
      require(ext in setOf("gif","png","json"))
      withContext(Dispatchers.IO) { catalogAudio(cache, root, sha, bytes, ext) }
    }
    AsyncFunction("scanSpeakers") Coroutine { key: String, start: Double, end: Double, token: String ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { speakers.scan(context, key, start.toLong(), end.toLong(), token) }
    }
    AsyncFunction("stopSpeakers") { token: String -> speakers.cancel(token) }
    AsyncFunction("preparePreviewProxy") { key: String, shortEdge: Int, token: String, promise: expo.modules.kotlin.Promise ->
      previewProxy.prepare(requireNotNull(appContext.reactContext).applicationContext, key, shortEdge, token, promise)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("cancelPreviewProxy") { token: String -> previewProxy.cancel(token) }.runOnQueue(Queues.MAIN)
    AsyncFunction("scanFacecam") Coroutine { key: String, start: Double, end: Double ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { scanFacecam(context, key, start.toLong(), end.toLong()) }
    }
    Constant("supportsMultitrack") { true }
    Constant("supportsSound") { true }
    AsyncFunction("syncSound") { id: String, uri: String, settings: String, time: Double, rate: Double, gain: Double, playing: Boolean ->
      sound.sync(requireNotNull(appContext.reactContext).applicationContext, id, uri, settings, time.toLong(), rate.toFloat(), gain.toFloat(), playing)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("releaseSound") { id: String -> sound.release(id) }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground { voice.pause(); sound.setForeground(false); previewProxy.setForeground(false) }
    OnActivityEntersForeground { voice.resume(); sound.setForeground(true); previewProxy.setForeground(true) }
    OnDestroy { voice.pause(); sound.setForeground(false); vod.cancel(); previewProxy.setForeground(false) }
    Constant("supportsYtDlp") { vod.enabled }
    AsyncFunction("cancelYoutube") { id: String -> vod.cancel(id) }
    AsyncFunction("youtubeSignals") Coroutine { id: String, video: String, language: String ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) {
        // Avoid converting thousands of mixed-type caption rows individually across the bridge.
        org.json.JSONObject(vod.fetch(context, id, video, 0L, 1L, language = language)).toString()
      }
    }
    AsyncFunction("youtubeSectionAudio") Coroutine { id: String, video: String, start: Double, end: Double ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { vod.fetch(context,id,video,start.toLong(),end.toLong(),audio=true,section=true) }
    }
    AsyncFunction("youtubeAudio") Coroutine { id: String, video: String ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { vod.fetch(context, id, video, 0L, 1L, audio = true) }
    }
    AsyncFunction("fetchYoutube") Coroutine { id: String, video: String, start: Double, end: Double ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { vod.fetch(context, id, video, start.toLong(), end.toLong()) }
    }
    AsyncFunction("startVoice") { id: String ->
      voice.start(requireNotNull(appContext.reactContext).applicationContext, id)
    }
    AsyncFunction("finishVoice") { id: String, save: Boolean ->
      voice.finish(id, save)
    }
    AsyncFunction("creatorImage") Coroutine { kind: String, value: String ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { creatorImage(context,kind,value) }
    }
    Constant("supportsCutout") { true }
    Constant("supportsPipBlend") { true }
    Constant("supportsColor") { true }
    Constant("supportsVideoEffects") { true }
    Constant("supportsLayerMotion") { true }
    Constant("supportsEffectPreview") { android.os.Build.VERSION.SDK_INT >= 33 }
    Constant("supportsJoins") { true }
    View(ColorVideoView::class) {
      GroupView<ColorVideoView> {}
      Prop("cutoutJson") { view: ColorVideoView, json: String -> view.cutoutJson = json }
      Prop("values") { view: ColorVideoView, values: List<Double> -> view.values = values }
      Prop("effectsJson") { view: ColorVideoView, value: String -> view.effectsJson = value }
      Prop("effectTimeMs") { view: ColorVideoView, value: Double -> view.effectTimeMs = value.toLong() }
      Prop("joinFrame") { view: ColorVideoView, value: String ->
        view.joinFrame = value.takeIf { it.isNotEmpty() }?.let {
          val row = org.json.JSONArray(it)
          JoinFrame(row.getString(0), row.getDouble(1).toFloat())
        }
      }
      // React Native clears layer effects when it applies base props.
      OnViewDidUpdateProps { view -> view.applyGrade() }
    }
    Constant("supportsMotionSpeed") { true }
    Constant("supportsOutputTiming") { true }
    Constant("supportsAnimatedSubtitles") { true }
    Constant("supportsSubtitles") { true }
    Constant("supportsImages") { true }
    AsyncFunction("startExport") { request: String ->
      previewProxy.cancelAll()
      val context = requireNotNull(appContext.reactContext).applicationContext
      ExportJob.start(context, request)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("exportStatus") { exporter.status() }.runOnQueue(Queues.MAIN)
    AsyncFunction("cancelExport") { exporter.cancel() }.runOnQueue(Queues.MAIN)
    AsyncFunction("interrupted") { ExportJob.interrupted(requireNotNull(appContext.reactContext)) }.runOnQueue(Queues.MAIN)
    AsyncFunction("retryExport") {
      previewProxy.cancelAll()
      ExportJob.retry(requireNotNull(appContext.reactContext).applicationContext)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("discardExport") { ExportJob.discard(requireNotNull(appContext.reactContext)) }.runOnQueue(Queues.MAIN)
    AsyncFunction("analyzeMotion") Coroutine { request: String ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.Default) { analyzeMotion(context, org.json.JSONObject(request)) }
    }
    AsyncFunction("inspectAudio") Coroutine { uri: String, extract: Boolean ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      withContext(Dispatchers.IO) { inspectAudio(context, uri, extract) }
    }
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
