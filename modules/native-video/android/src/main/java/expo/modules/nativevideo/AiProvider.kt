package expo.modules.nativevideo

import java.net.URI
import java.security.MessageDigest

internal class AiProvider private constructor(val id: String, val label: String, val checkUrl: String) {
  val header get() = if (this == GEMINI) "x-goog-api-key" else "Authorization"
  val alias: String by lazy {
    // Keep the original aliases intact. A custom credential belongs to one exact base URL.
    if (id.startsWith("custom:")) {
      val digest = MessageDigest.getInstance("SHA-256").digest(id.toByteArray())
      "ngeklip.ai.v1.custom." + digest.joinToString("") { "%02x".format(it) }
    } else "ngeklip.ai.v1.$id"
  }

  companion object {
    val ROUTER = AiProvider("openrouter", "OpenRouter", "https://openrouter.ai/api/v1/key")
    val GROQ = AiProvider("groq", "Groq", "https://api.groq.com/openai/v1/models")
    val GEMINI = AiProvider("gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1")
    val OPENAI = AiProvider("openai", "OpenAI", "https://api.openai.com/v1/models")

    fun values() = listOf(ROUTER, GROQ, GEMINI, OPENAI)
    fun find(id: String): AiProvider? {
      if (!id.startsWith("custom:")) return values().firstOrNull { it.id == id }
      val base = id.removePrefix("custom:")
      if (base.length !in 10..256 || !base.startsWith("https://")) return null
      val uri = runCatching { URI(base) }.getOrNull() ?: return null
      val host = uri.host ?: return null
      if (host.length > 253 || !host.contains('.') || host.endsWith(".") ||
        !host.matches(Regex("[a-z0-9.-]+")) || uri.rawQuery != null || uri.rawFragment != null ||
        uri.rawUserInfo != null || uri.port != -1 && uri.port !in 1..65535) return null
      val authority = if (uri.port == -1) host else "$host:${uri.port}"
      if (uri.rawAuthority != authority || uri.rawPath != uri.path ||
        !uri.path.matches(Regex("(/[a-zA-Z0-9_~-][a-zA-Z0-9._~-]*)*")) ||
        uri.path.endsWith("/models") || uri.path.endsWith("/chat/completions")) return null
      return AiProvider(id, "Penyedia kustom", "$base/models")
    }
  }
}

internal fun checkStatus(code: Int) = when (code) {
  200 -> "verified"
  400, 401 -> "invalid"
  402 -> "credit"
  403 -> "denied"
  408, 504 -> "timeout"
  429 -> "limited"
  in 300..399 -> "redirect"
  in 500..599 -> "unavailable"
  else -> "failed"
}

internal fun validToken(value: CharSequence) =
  value.length in 8..1024 && value.all { it.code in 33..126 }
