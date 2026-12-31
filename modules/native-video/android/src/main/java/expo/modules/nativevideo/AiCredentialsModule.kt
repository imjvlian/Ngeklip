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
  private var pendingCode: ByteArray? = null
  private fun forgetCode() { pendingCode?.fill(0); pendingCode = null }

  private val modelJob = java.util.concurrent.atomic.AtomicReference<java.util.concurrent.atomic.AtomicBoolean?>()

  override fun definition() = ModuleDefinition {
    Name("AiCredentials")
    AsyncFunction("selectKeyAccount") Coroutine { uid: String ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) { AccountKeys.select(context,uid) }
    }
    AsyncFunction("restoreAccountKeys") Coroutine { uid: String, password: String, rows: List<Map<String,String>> ->
      withContext(Dispatchers.IO) { AccountKeys.restore(uid,password,rows) }
    }
    AsyncFunction("sealLocalKey") Coroutine { uid: String, id: String ->
      val context = requireNotNull(appContext.reactContext)
      withContext(Dispatchers.IO) {
        AiVault(context,requireNotNull(AiProvider.find(id))).sealLocal(uid)
      }
    }
    AsyncFunction("promptAccountKey") { uid: String, id: String, dark: Boolean, promise: Promise ->
      showPrompt(AiProvider.find(id),dark,promise,account=uid)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("sealTransfer") { id: String, account: String, promise: Promise ->
      forgetCode()
      val context = requireNotNull(appContext.reactContext).applicationContext
      val code = KeyTransfer.newCode()
      pendingCode = code.copyOf()
      worker.execute {
        val payload = runCatching {
          AiVault(context,requireNotNull(AiProvider.find(id))).prepareTransfer(account,code)
        }.getOrNull()
        code.fill(0)
        promise.resolve(payload)
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("clearTransferCode") { forgetCode() }.runOnQueue(Queues.MAIN)
    AsyncFunction("displayTransfer") { dark: Boolean, promise: Promise ->
      val code = pendingCode
      val activity = appContext.currentActivity
      if (code == null || activity == null || activity.isFinishing || dialog != null) {
        forgetCode()
        promise.resolve(false)
      } else {
        val text = KeyTransfer.hex(code).uppercase().chunked(4).joinToString(" ")
        forgetCode()
        val prompt = AlertDialog.Builder(activity, if(dark) android.R.style.Theme_Material_Dialog_Alert else android.R.style.Theme_Material_Light_Dialog_Alert)
          .setTitle("Kode transfer pribadi")
          .setMessage("$text\n\nPada HP kedua, masuk ke akun yang sama dan pilih Terima untuk penyedia yang sama. Berlaku 10 menit sejak dikirim. Jangan bagikan kode ini.")
          .setPositiveButton("Tutup",null).create()
        dialog=prompt
        prompt.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        val hide = Runnable { if (prompt.isShowing) prompt.dismiss() }
        val view = prompt.window?.decorView
        prompt.setOnDismissListener {
          view?.removeCallbacks(hide)
          prompt.setMessage("")
          dialog=null
          promise.resolve(true)
        }
        prompt.show()
        prompt.findViewById<android.widget.TextView>(android.R.id.message)?.typeface=android.graphics.Typeface.MONOSPACE
        view?.postDelayed(hide,600000L)
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("enterTransfer") { id: String, dark: Boolean, promise: Promise ->
      forgetCode()
      showPrompt(AiProvider.find(id),dark,promise,true)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("receiveTransfer") { id: String, account: String, data: String, promise: Promise ->
      val code=pendingCode
      pendingCode=null
      val context=appContext.reactContext?.applicationContext
      if (code==null || context==null) {
        code?.fill(0)
        promise.resolve(false)
      } else worker.execute {
        val ok=try {
          AiVault(context,requireNotNull(AiProvider.find(id))).receiveTransfer(account,code,data)
          true
        } catch(_:Exception) { false } finally { code.fill(0) }
        promise.resolve(ok)
      }
    }.runOnQueue(Queues.MAIN)
    Constant("workspaceCatalog") { true }
    Function("speechMemory") {
      val context = requireNotNull(appContext.reactContext)
      val manager = context.getSystemService(android.content.Context.ACTIVITY_SERVICE) as android.app.ActivityManager
      val memory = android.app.ActivityManager.MemoryInfo()
      manager.getMemoryInfo(memory)
      mapOf("totalMiB" to (memory.totalMem / 1048576).toInt(),
        "availableMiB" to (memory.availMem / 1048576).toInt(),
        "low" to (memory.lowMemory || manager.isLowRamDevice))
    }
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
      val cancelled = java.util.concurrent.atomic.AtomicBoolean()
      modelJob.getAndSet(cancelled)?.set(true)
      try {
        withContext(Dispatchers.IO) {
          val bytes = speechAudio(context,source,start,end) { check(!cancelled.get()) }
            ?: return@withContext ""
          try {
            check(!cancelled.get())
            val temp = java.io.File.createTempFile("ngeklip-speech-", ".wav", context.cacheDir)
            try {
              temp.writeBytes(bytes)
              check(!cancelled.get())
              temp.absolutePath
            } catch (e: Exception) { temp.delete(); throw e }
          } finally { bytes.fill(0) }
        }
      } finally { modelJob.compareAndSet(cancelled, null) }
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
    OnActivityEntersBackground { forgetCode(); dialog?.dismiss() }
    OnDestroy {
      forgetCode()
      dialog?.dismiss()
      speech.get()?.cancel()
      worker.shutdown()
    }
  }

  private fun showPrompt(provider: AiProvider?, dark: Boolean, promise: Promise, receiving: Boolean = false, account: String? = null) {
    val activity = appContext.currentActivity
    if (provider == null || activity == null || activity.isFinishing || dialog != null) {
      promise.resolve("failed")
      return
    }
    val builder = AlertDialog.Builder(activity, if (dark) android.R.style.Theme_Material_Dialog_Alert
      else android.R.style.Theme_Material_Light_Dialog_Alert)
    val input = EditText(builder.context).apply {
      hint = if(receiving) "Kode transfer" else "API key"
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
      .setMessage(if(receiving) "Masukkan 32 karakter kode dari HP asal. Kunci akan disimpan lokal untuk ${provider.checkUrl} dan tetap tersedia setelah keluar akun. Hanya lanjutkan pada HP pribadi."
        else if (account != null) "Simpan kunci untuk " + provider.checkUrl + " dalam akun Ngeklip. Kunci dienkripsi di HP dan dipulihkan saat masuk di HP lain."
        else if (provider.id.startsWith("custom:"))
        "Tujuan uji koneksi\n" + provider.checkUrl +
          "\n\nGunakan hanya kunci khusus layanan ini. Periksa alamat sebelum menyimpan."
        else "Masukkan kunci pribadi untuk " + provider.label +
        ". Kunci disimpan terenkripsi di perangkat ini. Uji koneksi dilakukan terpisah.")
      .setNegativeButton("Batal", null)
      .setPositiveButton(if(receiving)"Terima" else "Simpan", null)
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
      if (receiving && !submitted) {
        val code = runCatching { KeyTransfer.readCode(input.text) }.getOrNull()
        if(code==null) {
          input.error="Masukkan 32 karakter kode transfer."
          return@setOnClickListener
        }
        submitted=true
        input.text.clear()
        prompt.dismiss()
        pendingCode=code
        promise.resolve("ready")
      } else if (!validToken(input.text)) {
        input.error = "Gunakan 8–1024 karakter tanpa spasi."
      } else if (!submitted) {
        submitted = true
        val bytes = ByteArray(input.length()) { input.text[it].code.toByte() }
        input.text.clear()
        prompt.dismiss()
        worker.execute {
          val result = try {
            if(account != null) AccountKeys.seal(account,provider,bytes)
            else {
              AiVault(activity.applicationContext, provider).save(bytes)
              "saved"
            }
          } catch (_: Exception) { "failed" }
          finally { bytes.fill(0) }
          promise.resolve(result)
        }
      }
    }
  }
}
