package expo.modules.nativevideo

import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.net.URL
import java.net.SocketTimeoutException
import java.util.UUID
import javax.net.ssl.HttpsURLConnection

internal fun speechEndpoint(provider: AiProvider, route: String = "") = if (route.isNotEmpty()) {
  require(provider.id == OPEN_CODE_ID && workspaceRoute.matches(route))
  "https://opencode.ai/inference/$route/audio/transcriptions"
} else when (provider) {
  AiProvider.ROUTER -> "https://openrouter.ai/api/v1/audio/transcriptions"
  AiProvider.GEMINI -> "https://generativelanguage.googleapis.com/v1beta/interactions"
  else -> provider.checkUrl.removeSuffix("/models") + "/audio/transcriptions"
}

internal class SpeechJob(val id: String) {
  @Volatile private var stopped = false
  @Volatile private var active: HttpsURLConnection? = null
  fun cancel() {
    stopped = true
    active?.disconnect()
  }
  fun checkActive() {
    if (stopped) throw SpeechFailure("cancelled")
  }

  fun upload(provider: AiProvider, model: String, timing: String, wav: ByteArray, token: ByteArray, route: String = ""): Map<String, Any> {
    require(model.matches(Regex("[A-Za-z0-9~][A-Za-z0-9._:/@+~-]{0,191}")))
    require(timing in listOf("word","segment"))
    val secret = String(token, Charsets.US_ASCII)
    val boundary = "Ngeklip-" + UUID.randomUUID()
    val gemini = provider == AiProvider.GEMINI
    val contentType: String
    val head: ByteArray
    val tail: ByteArray
    if (gemini) {
      require(model == "gemini-transcribe-1")
      contentType = "application/json"
      head = """{"model":"gemini-transcribe-1","store":false,"input":[{"type":"audio","mime_type":"audio/wav","data":""""
        .toByteArray()
      tail = """"}],"generation_config":{"transcription_config":{"mode":{"type":"verbatim","timestamp_granularities":["word"]}}}}""".toByteArray()
    } else {
      val diarize = provider == AiProvider.OPENAI && model == "gpt-4o-transcribe-diarize"
      contentType = "multipart/form-data; boundary=$boundary"
      head = buildString {
        fun field(key:String,value:String) {
          append("--$boundary\r\nContent-Disposition: form-data; name=\"$key\"\r\n\r\n$value\r\n")
        }
        field("model",model)
        field("response_format",if(diarize) "diarized_json" else "verbose_json")
        if (diarize) field("chunking_strategy","auto") else if (provider.id != OPEN_CODE_ID) field("timestamp_granularities[]",timing)
        append("--$boundary\r\nContent-Disposition: form-data; name=\"file\"; filename=\"audio.wav\"\r\nContent-Type: audio/wav\r\n\r\n")
      }.toByteArray()
      tail = "\r\n--$boundary--\r\n".toByteArray()
    }
    val body = if (gemini) Base64.encode(wav,Base64.NO_WRAP) else wav
    return try {
      post(provider, speechEndpoint(provider, route), secret, contentType, body, head, tail) {
        speechRows(it, gemini, secret)
      }
    } finally { if (gemini) body.fill(0) }
  }

  fun post(provider: AiProvider, endpoint: String, secret: String, contentType: String,
           body: ByteArray, head: ByteArray = byteArrayOf(), tail: ByteArray = byteArrayOf(),
           parse: (JSONObject) -> Map<String, Any>): Map<String, Any> {
    val gemini = provider == AiProvider.GEMINI
    try {
      for (attempt in 0..2) {
        checkActive()
        val connection = URL(endpoint).openConnection() as HttpsURLConnection
        active = connection
        try {
          connection.instanceFollowRedirects = false
          connection.useCaches = false
          connection.connectTimeout = 12000
          connection.readTimeout = 90000
          connection.requestMethod = "POST"
          connection.doOutput = true
          connection.setRequestProperty(provider.header, if(gemini) secret else "Bearer $secret")
          connection.setRequestProperty("Content-Type",contentType)
          connection.setRequestProperty("Cache-Control","no-store")
          connection.setFixedLengthStreamingMode(head.size + body.size + tail.size)
          checkActive()
          connection.outputStream.use {
            it.write(head)
            var offset = 0
            while (offset < body.size) {
              checkActive()
              val size = minOf(32768, body.size-offset)
              it.write(body,offset,size)
              offset += size
            }
            it.write(tail)
          }
          val code = connection.responseCode
          if (code == 429 && attempt < 2) {
            val delay = connection.getHeaderField("Retry-After")?.toIntOrNull() ?: (1 shl attempt)
            if (delay !in 0..15) throw SpeechFailure("limited")
            connection.disconnect()
            repeat(maxOf(delay,1 shl attempt)*10) {
              checkActive()
              Thread.sleep(100)
            }
            continue
          }
          if (code != 200) throw SpeechFailure(checkStatus(code))
          val response = connection.inputStream.bufferedReader().use { reader ->
            val text = StringBuilder()
            val buffer = CharArray(4096)
            while(true) {
              checkActive()
              val size = reader.read(buffer)
              if(size < 0) break
              if (text.length + size > 1048576) throw SpeechFailure("response")
              text.append(buffer,0,size)
            }
            text.toString()
          }
          checkActive()
          return try { parse(parseProviderJson(response)) }
            catch (_: Exception) { throw SpeechFailure("response") }
        } finally {
          active = null
          connection.disconnect()
        }
      }
      throw SpeechFailure("limited")
    } catch (_: SocketTimeoutException) { throw SpeechFailure("timeout") }
      catch (_: java.io.IOException) { throw SpeechFailure("network") }
  }
}

internal fun speechRows(json: JSONObject, gemini: Boolean, secret: String): Map<String, Any> {
  val rows = mutableListOf<Map<String,Any>>()
  var timing = "word"
  fun add(entry: JSONObject, word: Boolean) {
    val raw = entry.opt(if (word && !gemini) "word" else "text") as? String ?: error("text")
    val text = raw.trim()
    if (text.isEmpty()) return
    require(!text.contains(secret,ignoreCase=true) && text.length <= 4096 && rows.size < 4096)
    fun ms(key:String): Long {
      val seconds = if (gemini) entry.getString(key+"_offset").removeSuffix("s").toDouble()
        else entry.getDouble(key)
      require(seconds.isFinite() && seconds >= 0 && seconds <= 61)
      return Math.round(seconds * 1000)
    }
    val start = ms("start")
    val end = ms("end")
    if(end == start && word) return
    require(end > start)
    rows.add(mapOf("start" to start,"end" to end,"text" to text))
  }
  if(gemini) {
    fun annotations(node: Any?) {
      when(node) {
        is JSONArray -> for(i in 0 until node.length()) annotations(node.opt(i))
        is JSONObject -> if(node.optString("type")=="word_info") add(node,true)
          else for(key in listOf("steps","outputs","content","annotations")) annotations(node.opt(key))
      }
    }
    annotations(json)
    require(rows.isNotEmpty())
  } else {
    val words = json.optJSONArray("words")
    val useWords = words != null && words.length()>0
    if (!useWords) timing = "segment"
    val data = if(useWords) words else json.optJSONArray("segments")
    if (data != null) for (i in 0 until data.length()) add(data.getJSONObject(i),useWords)
    if (rows.isEmpty()) require(data != null && json.optString("text").isBlank())
  }
  return mapOf("status" to "ok","rows" to rows,"timing" to timing)
}
