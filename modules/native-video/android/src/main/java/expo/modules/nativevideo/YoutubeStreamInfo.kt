package expo.modules.nativevideo

import java.io.File

// Signed media addresses stay native, for one public video only.
internal class YoutubeStreamInfo {
  private class Entry(val id: String, val until: Long, val bytes: ByteArray, var copyMisses: Int = 0)
  private var entry: Entry? = null

  fun save(video: String, folder: File, now: Long) {
    val file = File(folder, "streams.json")
    if (file.length() !in 1L..4194304L) return
    val bytes = file.readBytes()
    file.delete()
    val data = runCatching { parseProviderJson(bytes.toString(Charsets.UTF_8).trim()) }.getOrNull() ?: return
    if (data.optString("id") != video || data.optString("availability") != "public" ||
        data.optBoolean("is_live", true) || (data.optJSONArray("formats")?.length() ?: 0) == 0) return
    entry = Entry(video, now + 20 * 60_000L, bytes)
  }

  fun load(video: String, folder: File, now: Long): File? {
    val current = entry ?: return null
    if (now >= current.until) {
      clear()
      return null
    }
    if (current.id != video) return null
    return File(folder, "input.json").also { it.writeBytes(current.bytes) }
  }

  // Avoid fetching each segment twice when stream copy repeatedly fails validation.
  fun preferPrecise(video: String, now: Long) =
    entry?.let { it.id == video && now < it.until && it.copyMisses >= 2 } == true

  fun recordCopy(video: String, valid: Boolean) {
    val current = entry?.takeIf { it.id == video } ?: return
    current.copyMisses = if (valid) 0 else current.copyMisses + 1
  }

  fun clear() { entry = null }
}

internal fun captureStreams(folder: File) = listOf(
  "--print-to-file", "video:%(.{id,title,extractor,extractor_key,duration,is_live,live_status,availability,formats})j",
  File(folder, "streams.json").absolutePath,
)
