package expo.modules.nativevideo

import java.io.File
import java.security.MessageDigest
import kotlin.math.roundToInt

internal const val PROXY_LIMIT = 256L * 1024 * 1024
internal const val PROXY_RESERVE = 256L * 1024 * 1024
internal val proxySource = Regex("local:[a-zA-Z0-9_-]{1,128}\\.mp4")

internal data class ProxyPlan(val width: Int, val height: Int, val bitrate: Int, val estimate: Long)

internal fun proxyPlan(width: Int, height: Int, duration: Long, edge: Int): ProxyPlan? {
  val bitrate = when (edge) {
    360 -> 650_000
    540 -> 1_000_000
    720 -> 1_700_000
    else -> return null
  }
  val short = minOf(width, height)
  val long = maxOf(width, height)
  if (short <= edge || long < 1920 || duration !in 1L..5_400_000L) return null
  val scaled = (edge * (long.toDouble() / short) / 2).roundToInt() * 2L
  if (scaled !in 2L..1920L) return null
  // Audio and muxing overhead. Check actual file size during encoding too.
  val estimate = duration * (bitrate + 192_000L) / 8000 + 1024 * 1024
  if (estimate > PROXY_LIMIT) return null
  return if (width >= height) ProxyPlan(scaled.toInt(), edge, bitrate, estimate)
  else ProxyPlan(edge, scaled.toInt(), bitrate, estimate)
}

internal fun proxyStamp(source: File): String {
  val key = "v1:" + source.name + ":" + source.length() + ":" + source.lastModified()
  val bytes = MessageDigest.getInstance("SHA-256").digest(key.toByteArray())
  return java.math.BigInteger(1, bytes).toString(16).padStart(64, '0')
}

// The directory is dedicated to proxies. All callers hold the same process-wide mutex.
internal fun pruneProxies(dir: File, imports: File, keep: File, requested: Long): Long {
  val files = dir.listFiles()?.filter { it.isFile } ?: return 0L
  val stamps = if (files.isEmpty()) emptySet() else imports.listFiles()
    ?.filter { proxySource.matches("local:" + it.name) && it.isFile }
    ?.mapTo(HashSet()) { proxyStamp(it) } ?: return 0L
  val candidates = files.filter { it != keep }.sortedBy { it.lastModified() }
  var used = candidates.sumOf { it.length() }
  for (file in candidates) {
    if (file.extension != "mp4" || file.name.substringBefore('-') !in stamps) {
      val size = file.length()
      if (file.delete()) used -= size
    }
  }
  for (file in candidates) {
    if (used + requested <= PROXY_LIMIT && dir.usableSpace >= PROXY_RESERVE + requested) break
    val size = file.length()
    if (file.delete()) used -= size
  }
  return minOf(PROXY_LIMIT - used, dir.usableSpace - PROXY_RESERVE).coerceAtLeast(0L)
}
