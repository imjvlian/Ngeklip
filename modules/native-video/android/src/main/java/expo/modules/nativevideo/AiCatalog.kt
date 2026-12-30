package expo.modules.nativevideo

import java.net.URLEncoder
import org.json.JSONArray
import org.json.JSONObject

internal const val OPEN_CODE_ID = "custom:https://opencode.ai/inference/openai/v1"
internal val workspaceRoute = Regex("custom/conn_[A-Za-z0-9_-]{1,120}|go/(openai/v1|google/v1beta|anthropic/v1|v1)")
private const val MAX_MODELS = 2000
private const val MAX_PAGES = 10
private val modelId = Regex("[A-Za-z0-9~][A-Za-z0-9._:/@+~-]{0,191}")
private val namePattern = Regex("[\\p{L}\\p{N}\\p{M} .,:/@_()\\[\\]+&'~-]{1,120}")
private val modalities = setOf("audio", "text", "transcription", "image", "video", "file", "embedding")
private val methods = setOf("generateContent", "embedContent", "generateMessage", "generateText",
  "predict", "word", "segment", "timestamp_granularities")

internal fun catalogResult(status: String, models: List<Map<String, Any>> = emptyList()) =
  mapOf<String, Any>("status" to status, "models" to models)

private fun JSONArray?.items() = sequence {
  if (this@items != null) {
    for (i in 0 until minOf(this@items.length(), 64)) yield(this@items.opt(i))
  }
}

private fun JSONArray?.modalities() = items().mapNotNull {
  if (it is JSONObject) it.opt("type") as? String else it as? String
}.filter { it in modalities }.distinct().toList()

private fun JSONObject.price(key: String): Double? {
  val raw = opt(key)?.toString() ?: return null
  if (raw.length > 32) return null
  return raw.toDoubleOrNull()?.takeIf { it.isFinite() && it >= 0 }
}

// Only these fields may cross the bridge. Discard credentials reflected in IDs or display names.
internal fun catalogModel(provider: AiProvider, row: JSONObject, secret: String?): Map<String, Any>? {
  if (row.opt("active") == false) return null
  fun safe(value: String) = secret == null || !value.contains(secret, ignoreCase = true)
  val gemini = provider == AiProvider.GEMINI
  val id = (if (gemini) (row.opt("name") as? String)?.removePrefix("models/")
    else row.opt("id") as? String) ?: return null
  if (!modelId.matches(id) || id.split('/').any { it.isEmpty() || it == "." || it == ".." } ||
    !safe(id)) return null
  val model = mutableMapOf<String, Any>("id" to id)
  val name = row.opt(if (gemini) "displayName" else "name") as? String
  if (name != null && namePattern.matches(name) && name.isNotBlank() &&
      safe(name)) model["name"] = name

  val architecture = row.optJSONObject("architecture") ?: row
  val input = architecture.optJSONArray("input_modalities").modalities().filter(::safe)
  val output = architecture.optJSONArray("output_modalities")
  val outputs = output.modalities().filter(::safe)
  if (input.isNotEmpty()) model["input"] = input
  val prices = row.optJSONObject("pricing")
  if ("audio" in input && "text" in outputs && prices != null) {
    val keys = listOf("audio", "input_audio", "audio_input").filter { prices.has(it) }
    if (keys.isNotEmpty()) {
      val fees = keys.mapNotNull { prices.price(it) }
      model["audioCharge"] = when {
        fees.any { it > 0 } -> "paid"
        fees.size == keys.size -> "zero"
        else -> "unknown"
      }
    }
  }
  if (outputs.isNotEmpty()) model["output"] = outputs

  val supported = mutableSetOf<String>()
  row.optJSONArray("supportedGenerationMethods").items()
    .filterIsInstance<String>().filter { it in methods }.forEach { supported.add(it) }
  row.optJSONArray("supported_parameters").items().filterIsInstance<String>()
    .filter { it == "timestamp_granularities" || it == "structured_outputs" }
    .forEach { supported.add(it) }
  for (item in output.items().filterIsInstance<JSONObject>()) {
    if (item.opt("type") != "transcription") continue
    val timestamps = item.optJSONObject("supported_parameters")
      ?.optJSONObject("timestamp_granularities") ?: continue
    val granularities = timestamps.optJSONObject("items")?.optJSONArray("values")
      .items().filterIsInstance<String>().filter { it == "word" || it == "segment" }.toList()
    if (granularities.isEmpty()) supported.add("timestamp_granularities")
    else supported.addAll(granularities)
  }
  // Workspace lists can expose only a modality string, without timing metadata.
  if (provider == AiProvider.ROUTER && output.items().any { it == "transcription" } &&
      supported.none { it in setOf("word", "segment", "timestamp_granularities") }) {
    supported.add("transcriptions")
  }
  supported.filter(::safe).takeIf { it.isNotEmpty() }?.let { model["methods"] = it }

  if (provider.id == OPEN_CODE_ID) {
    val api = row.optJSONObject("api")
    val cost = row.optJSONObject("cost")
    val kind = row.optString("type")
    val formats = listOf("chat-completions", "responses", "messages", "interactions", "generate-content")
    val format = (listOf(row.optString("recommended_api")) + formats)
      .firstOrNull { it in formats && api?.optJSONObject(it) != null }
    val media = row.optJSONObject("modalities")
    fun textAllowed(key: String) = media?.has(key) != true ||
      media.optJSONArray(key).items().any { it == "text" }
    if ((kind == "chat" || kind.isEmpty()) && format != null &&
        textAllowed("input") && textAllowed("output")) {
      if (format != "chat-completions") {
        model["protocol"] = if (format == "interactions") "generate-content" else format
      }
      if (kind == "chat" && media?.optJSONArray("input") == null) model["unverified"] = true
      val audioInput = media?.optJSONArray("input").items().filterIsInstance<String>()
        .any { it in setOf("audio","audio/wav","audio/x-wav","audio/wave") }
      model["input"] = if (audioInput) listOf("text","audio") else listOf("text")
      if (audioInput) {
        val fee = cost?.optJSONObject("audio")?.optJSONObject("input")?.price("price")
        model["audioCharge"] = when (fee) {
          null -> "unknown"
          0.0 -> "zero"
          else -> "paid"
        }
      }
      model["output"] = listOf("text")
      val features = api?.optJSONObject(format)?.optJSONObject("capabilities")
      if (features?.optJSONObject("structured_outputs")?.optBoolean("supported") == true ||
          row.optJSONObject("capabilities")?.optJSONObject("structured_outputs")?.optBoolean("supported") == true)
        model["methods"] = listOf("structured_outputs")
      val text = cost?.optJSONObject("text")
      val inputRate = text?.optJSONObject("input")?.price("price")
      val outputRate = text?.optJSONObject("output")?.price("price")
      val fee = if (text?.has("request") == true) text.optJSONObject("request")?.price("price") else 0.0
      if (listOfNotNull(inputRate, outputRate, fee).any { it > 0.0 }) {
        model["paidText"] = true
        if (kind == "chat" && inputRate != null && outputRate != null && fee != null) {
          model["prompt"] = inputRate / 1e6
          model["completion"] = outputRate / 1e6
          model["request"] = fee
        }
      } else if (inputRate == 0.0 && outputRate == 0.0 && fee == 0.0) {
        model["prompt"] = 0.0
        model["completion"] = 0.0
      }
    } else if ((kind == "transcription" || kind.isEmpty()) && api?.optJSONObject("transcriptions") != null) {
      model["input"] = listOf("audio")
      model["output"] = listOf("transcription")
      model["methods"] = listOf("transcriptions")
      val audio = cost?.optJSONObject("audio")?.optJSONObject("input")
      if (audio?.optString("unit") == "minute") audio.price("price")?.let { model["audioSecond"] = it / 60 }
    } else model["unsupportedApi"] = true
  } else if (provider.id.startsWith("custom:")) {
    if (input.isEmpty() && outputs.isEmpty()) model["unverified"] = true
    val price = row.optJSONObject("pricing")
    if (price?.price("prompt") == 0.0 && price.price("completion") == 0.0 &&
        (!price.has("request") || price.price("request") == 0.0)) {
      model["prompt"] = 0.0
      model["completion"] = 0.0
    }
  }
  // The dedicated STT catalog has no guaranteed billing unit. Never infer seconds from token rates.
  if (provider == AiProvider.ROUTER && "text" in outputs && "transcription" !in outputs) {
    if (prices?.has("request") != true || prices.price("request") != null) prices?.price("prompt")?.let { model["prompt"] = it }
    prices?.price("completion")?.let { model["completion"] = it }
    prices?.price("request")?.let { model["request"] = it }
  }
  return model
}

internal fun collectCatalog(
  provider: AiProvider,
  task: String,
  secret: String?,
  request: (String) -> JSONObject
): Map<String, Any> {
  require(task == "transcription" || task == "analysis")
  requireNotNull(secret)
  val models = linkedMapOf<String, Map<String, Any>>()
  if (provider.id == OPEN_CODE_ID) {
    val workspace = request("https://opencode.ai/console/api/v1/models")
    var count = 0
    for (source in workspace.keys()) {
      if (source !in setOf("opencode", "opencode-go") && !source.matches(Regex("console-[A-Za-z0-9_-]{1,100}"))) continue
      if (source.contains(secret, ignoreCase = true)) continue
      val rows = workspace.optJSONObject(source)?.optJSONObject("models") ?: continue
      for (id in rows.keys()) {
        require(++count <= MAX_MODELS)
        val row = rows.optJSONObject(id) ?: continue
        val model = catalogModel(provider, row, secret)?.toMutableMap() ?: continue
        if (id != model["id"]) continue
        if (source != "opencode") {
          val api = row.optJSONObject("api") ?: continue
          if (api.length() != 1) continue
          val base = api.optJSONObject(api.keys().next())?.optString("base_url")?.trimEnd('/') ?: continue
          val prefix = "https://opencode.ai/inference/"
          val path = base.removePrefix(prefix)
          if (!base.startsWith(prefix) || !workspaceRoute.matches(path) || path.contains(secret, true) ||
              (source == "opencode-go") != path.startsWith("go/")) continue
          model["route"] = path
          model["source"] = source.removePrefix("console-")
        }
        models.putIfAbsent("${model["route"] ?: ""}|$id", model)
      }
    }
    return catalogResult("ok", models.values.toList())
  }
  fun append(rows: JSONArray) {
    require(rows.length() <= MAX_MODELS)
    for (i in 0 until rows.length()) {
      val row = rows.optJSONObject(i) ?: continue
      val model = catalogModel(provider, row, secret) ?: continue
      models.putIfAbsent(model.getValue("id") as String, model)
      require(models.size <= MAX_MODELS)
    }
  }

  when (provider) {
    AiProvider.ROUTER -> {
      val path = if (task == "transcription") "models/user?output_modalities=transcription,text" else "models/user"
      append(request("https://openrouter.ai/api/v1/$path").getJSONArray("data"))
      if (task == "transcription") models.entries.removeAll { (_, model) ->
        "audio" !in (model["input"] as? List<*>).orEmpty() && "transcription" !in (model["output"] as? List<*>).orEmpty()
      }
    }
    AiProvider.GEMINI -> {
      val seen = mutableSetOf<String>()
      val first = "https://generativelanguage.googleapis.com/v1beta/models?pageSize=250"
      var url = first
      while (true) {
        val page = request(url)
        append(page.getJSONArray("models"))
        val next = page.opt("nextPageToken") as? String ?: break
        if (next.isEmpty()) break
        require(next.length <= 2048 && seen.add(next) && seen.size < MAX_PAGES)
        url = first + "&pageToken=" + URLEncoder.encode(next, "UTF-8")
      }
    }
    else -> append(request(provider.checkUrl).getJSONArray("data"))
  }
  return catalogResult("ok", models.values.toList())
}
