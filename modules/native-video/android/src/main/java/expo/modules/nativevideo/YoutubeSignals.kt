package expo.modules.nativevideo

import java.io.File
import org.json.JSONObject

internal fun signalArguments(folder: File, language: String): List<String> {
  require(language in setOf("auto", "id", "en"))
  val tracks = if (language == "auto") ".*-orig" else language
  return listOf("--ignore-config","--no-playlist","--no-cache-dir","--no-progress",
    "--socket-timeout","15","--retries","1","--match-filter","!is_live & availability = public",
    "--skip-download","--no-simulate",*captureStreams(folder).toTypedArray(),"--print-to-file","video:%(.{duration,heatmap})j",
    File(folder,"signals.json").absolutePath,"--write-subs","--write-auto-subs","--sub-format","json3",
    "--sub-langs",tracks,"-o",File(folder,"track.%(ext)s").absolutePath)
}

internal fun selectCaption(language: String, fetch: (String) -> Map<String, Any>): Map<String, Any> {
  val tracks = if (language == "auto") listOf("auto", "id", "en") else listOf(language)
  var metadata = emptyMap<String, Any>()
  for (track in tracks) {
    val result = fetch(track)
    if (result["status"] != "ok" || result.containsKey("cues")) return result
    if (metadata.isEmpty() || !metadata.containsKey("duration")) metadata = result
  }
  return metadata
}

internal fun readCaption(json: JSONObject): List<List<Any>> {
  val events = json.getJSONArray("events")
  require(events.length() <= 80000)
  val rows = mutableListOf<List<Any>>()
  var chars = 0
  for (i in 0 until events.length()) {
    val event = events.optJSONObject(i) ?: continue
    val segments = event.optJSONArray("segs") ?: continue
    val start = event.optLong("tStartMs",-1L)
    val length = event.optLong("dDurationMs",0L)
    if (start !in 0L..604800000L || length !in 1L..600000L) continue
    val text = buildString {
      for (s in 0 until segments.length()) {
        val part = segments.optJSONObject(s)?.opt("utf8") as? String ?: continue
        append(part)
      }
    }.replace(Regex("\\s+")," ").trim()
    if (text.isEmpty() || text.length > 4096) continue
    chars += text.length
    require(chars <= 1500000 && rows.size < 40000)
    rows.add(listOf(start.toDouble(),(start+length).toDouble(),text))
  }
  return rows
}

internal fun readSignals(folder: File): Map<String,Any> {
  val info = File(folder,"signals.json")
  val meta = if (info.length() in 1L..524288L)
    runCatching { parseProviderJson(info.readText().trim()) }.getOrNull() else null
  val data = mutableMapOf<String,Any>("status" to "ok")
  val duration = meta?.optDouble("duration") ?: Double.NaN
  if (duration.isFinite() && duration > 0 && duration <= 604800)
    data["duration"] = Math.round(duration * 1000).toDouble()
  val heat = meta?.optJSONArray("heatmap")
  val bins = mutableListOf<List<Double>>()
  if (heat != null) for (i in 0 until minOf(heat.length(),1000)) {
    val point = heat.optJSONObject(i) ?: continue
    val start = point.optDouble("start_time")
    val end = point.optDouble("end_time")
    val value = point.optDouble("value")
    if (start >= 0 && end > start && end <= 604800 && value in 0.0..1.0)
      bins.add(listOf(Math.round(start*1000).toDouble(),Math.round(end*1000).toDouble(),value))
  }
  data["heat"] = bins
  val files = folder.listFiles().orEmpty().filter {
    it.name.matches(Regex("track[.][a-zA-Z0-9_-]{1,40}[.]json3")) && it.length() in 1L..8388608L
  }.sortedBy { if (it.name.endsWith("-orig.json3")) 0 else if (it.name=="track.id.json3") 1 else 2 }
  for (file in files) {
    val rows = runCatching { readCaption(parseProviderJson(file.readText())) }.getOrNull()
    if (!rows.isNullOrEmpty()) {
      data["cues"] = rows
      data["language"] = file.name.removePrefix("track.").removeSuffix(".json3")
      break
    }
  }
  return data
}
