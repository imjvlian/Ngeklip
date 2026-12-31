package expo.modules.nativevideo

import android.app.AlertDialog
import android.os.Build
import android.text.InputFilter
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.Executors

class AiCredentialsModule : Module() {
  private val speech = java.util.concurrent.atomic.AtomicReference<SpeechJob?>()
  private var dialog: AlertDialog? = null
  private val worker = Executors.newSingleThreadExecutor()

  private val modelJob = java.util.concurrent.atomic.AtomicReference<java.util.concurrent.atomic.AtomicBoolean?>()

  override fun definition() = ModuleDefinition {
    Name("AiCredentials")
    Constant("workspaceCatalog") { true }
    Function("modelProgress") { LocalSpeech.progress }
    Function("stopModel") { modelJob.get()?.set(true) }
    AsyncFunction("prepareSpeechModel") Coroutine { id: String, download: Boolean ->
      val context = requireNotNull(appContext.reactContext)
      val cancelled = java.util.concurrent.atomic.AtomicBoolean()
      modelJob.getAndSet(cancelled)?.set(true)
      try {
        withContext(Dispatchers.IO) { LocalSpeech.prepare(context, id, download, cancelled) }
      } finally { modelJob.compareAndSet(cancelled, null) }
    }
    AsyncFunction("localWav") Coroutine { source: String, start: Long, end: Long ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        val bytes = speechAudio(context,source,start,end) {}
        if (bytes == null) "" else {
          val temp = java.io.File.createTempFile("ngeklip-speech-", ".wav", context.cacheDir)
          try {
            temp.writeBytes(bytes)
            temp.absolutePath
          } catch (e: Exception) { temp.delete(); throw e }
          finally { bytes.fill(0) }
        }
      }
    }
    AsyncFunction("statuses") Coroutine { ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        AiProvider.values().associate { it.id to AiVault(context, it).status() }
      }
    }
    AsyncFunction("customStatus") { id: String ->
      val provider = AiProvider.find(id)
      if (!id.startsWith("custom:") || provider == null) "invalid"
      else AiVault(requireNotNull(appContext.reactContext), provider).status()
    }
    AsyncFunction("check") Coroutine { id: String ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        AiProvider.find(id)?.let { AiVault(context, it).test() } ?: "failed"
      }
    }
    AsyncFunction("models") Coroutine { id: String, task: String ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        val provider = AiProvider.find(id)
        when (provider) {
          null -> catalogResult("failed")
          else -> AiVault(context, provider).models(task)
        }
      }
    }
    AsyncFunction("cancelSpeech") { id: String ->
      speech.get()?.takeIf { it.id == id }?.cancel()
      true
    }
    AsyncFunction("analyzeMoments") Coroutine { raw: String ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        val spec = org.json.JSONObject(raw)
        val job = SpeechJob(spec.getString("id"))
        if (!speech.compareAndSet(null, job)) return@withContext mapOf<String,Any>("status" to "busy")
        try {
          val provider = requireNotNull(AiProvider.find(spec.getString("provider")))
          val model = spec.getString("model")
          val route = spec.optString("route", "")
          val protocol = spec.optString("protocol", "")
          require(spec.getString("destination") == momentEndpoint(provider, model, protocol, route))
          AiVault(context, provider).analyze(job, model, spec.getString("prompt"), protocol, route, spec.optBoolean("freeOnly"), spec.optBoolean("allowFallbacks"), spec.optBoolean("structured"))
        } catch (e: SpeechFailure) { e.result() }
          catch (_: Exception) { mapOf<String,Any>("status" to "failed") }
          finally { speech.compareAndSet(job, null) }
      }
    }
    AsyncFunction("transcribe") Coroutine { raw: String ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        val spec = org.json.JSONObject(raw)
        val job = SpeechJob(spec.getString("id"))
        if (!speech.compareAndSet(null,job)) return@withContext mapOf<String,Any>("status" to "busy")
        try {
          val provider = requireNotNull(AiProvider.find(spec.getString("provider")))
          val route = spec.optString("route", "")
          val chat = if (spec.optBoolean("audioChat")) AudioChat(provider,spec.getString("model"),route,
            spec.optString("protocol",""),spec.optBoolean("nimAudio"),spec.optBoolean("freeOnly"),
            spec.getLong("end") - spec.getLong("start"), spec.optBoolean("structured")) else null
          require(spec.getString("destination") == (chat?.endpoint ?: speechEndpoint(provider, route)))
          val wav = speechAudio(context, spec.getString("uri"), spec.getLong("start"),
            spec.getLong("end"), job::checkActive)
          if (wav == null) mapOf<String,Any>("status" to "silent")
          else try {
            job.checkActive()
            AiVault(context,provider).transcribe(job,spec.getString("model"),spec.getString("timing"),wav,route,chat)
          } finally { wav.fill(0) }
        } catch (e: SpeechFailure) { e.result() }
          catch (_: Exception) { mapOf<String,Any>("status" to "decode") }
          finally { speech.compareAndSet(job,null) }
      }
    }
    AsyncFunction("remove") { id: String ->
      val provider = requireNotNull(AiProvider.find(id))
      AiVault(requireNotNull(appContext.reactContext), provider).remove()
    }
    AsyncFunction("prompt") { id: String, dark: Boolean, promise: Promise ->
      showPrompt(AiProvider.find(id), dark, promise)
    }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground { dialog?.dismiss() }
    OnDestroy {
      dialog?.dismiss()
      speech.get()?.cancel()
      worker.shutdown()
    }
  }

  private fun showPrompt(provider: AiProvider?, dark: Boolean, promise: Promise) {
    val activity = appContext.currentActivity
    if (provider == null || activity == null || activity.isFinishing || dialog != null) {
      promise.resolve("failed")
      return
    }
    val builder = AlertDialog.Builder(activity, if (dark) android.R.style.Theme_Material_Dialog_Alert
      else android.R.style.Theme_Material_Light_Dialog_Alert)
    val input = EditText(builder.context).apply {
      hint = "API key"
      setSingleLine(true)
      inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD or
        InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
      isSaveEnabled = false
      filters = arrayOf(InputFilter.LengthFilter(1025))
      if (Build.VERSION.SDK_INT >= 26) {
        importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        imeOptions = EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
      }
      if (Build.VERSION.SDK_INT >= 29) importantForContentCapture = View.IMPORTANT_FOR_CONTENT_CAPTURE_NO
    }
    val margin = (24 * activity.resources.displayMetrics.density).toInt()
    var submitted = false
    val prompt = builder.setTitle(provider.label)
      .setMessage(if (provider.id.startsWith("custom:"))
        "Tujuan uji koneksi\n" + provider.checkUrl +
          "\n\nGunakan hanya kunci khusus layanan ini. Periksa alamat sebelum menyimpan."
        else "Masukkan kunci pribadi untuk " + provider.label +
        ". Kunci disimpan terenkripsi di perangkat ini. Uji koneksi dilakukan terpisah.")
      .setNegativeButton("Batal", null)
      .setPositiveButton("Simpan", null)
      .create()
    prompt.setView(input, margin, 0, margin, 0)
    dialog = prompt
    prompt.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    prompt.setOnDismissListener {
      input.text.clear()
      dialog = null
      if (!submitted) promise.resolve("cancelled")
    }
    prompt.show()
    prompt.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
      if (!validToken(input.text)) {
        input.error = "Gunakan 8–1024 karakter tanpa spasi."
      } else if (!submitted) {
        submitted = true
        val bytes = ByteArray(input.length()) { input.text[it].code.toByte() }
        input.text.clear()
        prompt.dismiss()
        worker.execute {
          val result = try {
            AiVault(activity.applicationContext, provider).save(bytes)
            "saved"
          } catch (_: Exception) { "failed" }
          finally { bytes.fill(0) }
          promise.resolve(result)
        }
      }
    }
  }
}
