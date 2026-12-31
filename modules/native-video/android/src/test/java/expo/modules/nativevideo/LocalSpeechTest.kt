package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class LocalSpeechTest {
  @Test fun fullResponseRestartsPartialDownload() {
    assertEquals(0L, LocalSpeech.resumeOffset(200, null, 500, 1000))
  }

  @Test fun resumesOnlyMatchingBytes() {
    assertEquals(500L, LocalSpeech.resumeOffset(206, "bytes 500-999/1000", 500, 1000))
  }

  @Test(expected = IllegalStateException::class)
  fun rejectsWrongRange() {
    LocalSpeech.resumeOffset(206, "bytes 501-999/1000", 500, 1000)
  }
}
