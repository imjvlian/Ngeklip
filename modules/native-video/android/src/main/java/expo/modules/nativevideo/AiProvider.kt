package expo.modules.nativevideo

internal enum class AiProvider(val id: String, val label: String, val checkUrl: String) {
  ROUTER("openrouter", "OpenRouter", "https://openrouter.ai/api/v1/key"),
  GROQ("groq", "Groq", "https://api.groq.com/openai/v1/models"),
  GEMINI("gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1"),
  OPENAI("openai", "OpenAI", "https://api.openai.com/v1/models");

  val header get() = if (this == GEMINI) "x-goog-api-key" else "Authorization"
  val alias get() = "ngeklip.ai.v1.$id"

  companion object {
    fun find(id: String) = values().firstOrNull { it.id == id }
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
