package expo.modules.nativevideo

internal fun validYoutubeRange(video: String, start: Long, end: Long) =
  video.matches(Regex("[a-zA-Z0-9_-]{11}")) && start >= 0 && end > start && end-start <= 300000

private fun seconds(ms: Long) = "${ms/1000}.${(ms%1000).toString().padStart(3,'0')}"
internal fun youtubeArguments(start: Long, end: Long, output: String, precise: Boolean = false): List<String> {
  return listOf("--ignore-config","--no-playlist","--no-cache-dir","--no-progress","--no-simulate",
    "--socket-timeout","20","--retries","1","--fragment-retries","1",
    "--match-filter","!is_live & availability = public",
    "--download-sections","*${seconds(start)}-${seconds(end)}",
    *(if (precise) arrayOf("--force-keyframes-at-cuts", "--downloader-args", "ffmpeg_o:-preset ultrafast -crf 19 -threads 3")
      else arrayOf("--downloader-args", "ffmpeg_o:-avoid_negative_ts disabled -use_editlist 1")),
    "--merge-output-format","mp4",
    "-f","bv[ext=mp4][vcodec^=avc][height<=720]+ba[ext=m4a]/b[ext=mp4][height<=720]",
    "-o",output)
}
internal fun youtubeFailure(reason: String): String {
  val message=reason.lowercase()
  return when {
    "no space" in message -> "space"
    "timed out" in message -> "timeout"
    "sign in" in message -> "login"
    "http error 429" in message || "too many requests" in message -> "rate"
    "403" in message -> "denied"
    "private video" in message || "video unavailable" in message -> "restricted"
    "format" in message -> "format"
    "ffmpeg" in message -> "ffmpeg"
    "network" in message || "connection" in message -> "network"
    else -> "failed"
  }
}

internal fun youtubeAudioArguments(output: String) = listOf(
  "--ignore-config", "--no-playlist", "--no-cache-dir", "--no-progress",
  "--socket-timeout", "20", "--retries", "1", "--fragment-retries", "1",
  "--match-filter", "!is_live & availability = public & duration <= 3600",
  "--max-filesize", "128M", "-f", "ba[ext=m4a]", "-o", output
)

internal fun youtubeSectionAudio(output: String, start: Long, end: Long): List<String> {
  require(start >= 0 && end in (start+1)..604800000L && end-start <= 3600000)
  return listOf("--ignore-config","--no-playlist","--no-cache-dir","--no-progress",
    "--socket-timeout","20","--retries","1","--fragment-retries","1",
    "--match-filter","!is_live & availability = public","--max-filesize","128M",
    "--download-sections","*${seconds(start)}-${seconds(end)}","-f","ba[ext=m4a]","-o",output)
}
