package expo.modules.nativevideo

import org.junit.Assert.*
import org.junit.Test

class AiLimitTest {
  private val now = 1800000000000L
  @Test fun exposesOnlyCategoriesAndDelay() {
    val result = limitDetails("""{"error":{"message":"secret","metadata":{"limit_source":"upstream_provider_shared_pool","raw":"private"}}}""",now) {
      if (it=="Retry-After") "63" else null
    }
    assertEquals(mapOf("limitKind" to "shared","retrySeconds" to 63),result)
    assertEquals("limited",SpeechFailure("limited",result).result()["status"])
  }
  @Test fun resetUsesEpochMillisecondsOrSeconds() {
    for(reset in listOf("1800000005000","1800000005")) {
      val result=limitDetails("""{"error":{"message":"Rate limit exceeded: free-models-per-day"}}""",now) {
        if(it=="X-RateLimit-Reset") reset else null
      }
      assertEquals("daily",result["limitKind"])
      assertEquals(5,result["retrySeconds"])
    }
  }
  @Test fun invalidOrNonRetryable() {
    assertEquals(mapOf("limitKind" to "unknown"),limitDetails("private",now){null})
    assertEquals(mapOf("limitKind" to "tooLarge"),limitDetails("{}",now){if(it=="X-Should-Retry")"false" else "120"})
  }
}
