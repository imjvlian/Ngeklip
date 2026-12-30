package expo.modules.nativevideo

import java.net.URLEncoder
import org.json.JSONArray
import org.json.JSONObject

internal const val OPEN_CODE_ID = "custom:https://opencode.ai/inference/openai/v1"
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
  supported.filter(::safe).takeIf { it.isNotEmpty() }?.let { model["methods"] = it }

  // OpenCode reports text costs separately. Only zero is independent of the token unit.
  if (provider.id == OPEN_CODE_ID) {
    val api = row.optJSONObject("api")
    val cost = row.optJSONObject("cost")
    if (api?.optJSONObject("chat-completions") != null) {
      model["input"] = listOf("text")
      model["output"] = listOf("text")
      val text = cost?.optJSONObject("text")
      val inputRate = text?.optJSONObject("input")?.price("price")
      val outputRate = text?.optJSONObject("output")?.price("price")
      val fee = if (text?.has("request") == true) text.optJSONObject("request")?.price("price") else 0.0
      if (listOfNotNull(inputRate, outputRate, fee).any { it > 0.0 }) {
        model["paidText"] = true
      } else if (inputRate == 0.0 && outputRate == 0.0 && fee == 0.0) {
        model["prompt"] = 0.0
        model["completion"] = 0.0
      }
    }
    if (api?.optJSONObject("transcriptions") != null) {
      val audio = cost?.optJSONObject("audio")?.optJSONObject("input")
      if (audio?.optString("unit") == "minute") audio.price("price")?.let { model["audioSecond"] = it / 60 }
    }
  } else if (provider.id.startsWith("custom:")) {
    val price = row.optJSONObject("pricing")
    if (price?.price("prompt") == 0.0 && price.price("completion") == 0.0 &&
        (!price.has("request") || price.price("request") == 0.0)) {
      model["prompt"] = 0.0
      model["completion"] = 0.0
    }
  }
  // The dedicated STT catalog has no guaranteed billing unit. Never infer seconds from token rates.
  if (provider == AiProvider.ROUTER && "text" in outputs && "transcription" !in outputs) {
    val prices = row.optJSONObject("pricing")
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
  require((provider == AiProvider.ROUTER || provider.id == OPEN_CODE_ID) == (secret == null))
  val models = linkedMapOf<String, Map<String, Any>>()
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
      val path = if (task == "transcription") "audio/transcriptions/models" else "models"
      append(request("https://openrouter.ai/api/v1/$path").getJSONArray("data"))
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
