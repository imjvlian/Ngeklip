package expo.modules.nativevideo

import java.net.URI
import org.junit.Assert.*
import org.junit.Test

class AiProviderTest {
  @Test fun fixedTargetsOnly() {
    val hosts = mapOf("groq" to "api.groq.com", "openrouter" to "openrouter.ai",
      "gemini" to "generativelanguage.googleapis.com", "openai" to "api.openai.com")
    assertEquals(hosts.keys, AiProvider.values().map { it.id }.toSet())
    for ((id, host) in hosts) {
      val provider = requireNotNull(AiProvider.find(id))
      val url = URI(provider.checkUrl)
      assertEquals("https", url.scheme)
      assertEquals(host, url.host)
      assertNull(url.userInfo)
      assertEquals(if (id == "gemini") "x-goog-api-key" else "Authorization", provider.header)
    }
    assertNull(AiProvider.find("https://example.org"))
    assertNull(AiProvider.find("../openai"))
    assertEquals(4, AiProvider.values().map { it.alias }.distinct().size)
  }

  @Test fun inputBoundsAndHeaders() {
    assertTrue(validToken("example-local-123"))
    for (bad in listOf("", "abc", "unwanted space", "abcde\r\nheader", "x".repeat(1025))) {
      assertFalse(validToken(bad))
    }
  }

  @Test fun safeErrorCategories() {
    assertEquals("invalid", checkStatus(401))
    assertEquals("denied", checkStatus(403))
    assertEquals("limited", checkStatus(429))
    assertEquals("timeout", checkStatus(504))
    assertEquals("unavailable", checkStatus(503))
    assertEquals("failed", checkStatus(204))
    for (code in 300..399) assertEquals("redirect", checkStatus(code))
  }
}
