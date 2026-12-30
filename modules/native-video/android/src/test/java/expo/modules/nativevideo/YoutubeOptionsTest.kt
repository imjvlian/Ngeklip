package expo.modules.nativevideo

import org.junit.Assert.*
import org.junit.Test

class YoutubeOptionsTest {
  @Test fun limitedToVideoIdsAndFiveMinutes() {
    assertTrue(validYoutubeRange("aqz-KE-bpKQ", 500, 300500))
    assertFalse(validYoutubeRange("aqz-KE-bpKQ", 500, 300501))
    assertFalse(validYoutubeRange("aqz-KE-bpKQ", -1, 10))
    assertFalse(validYoutubeRange("aqz-KE-bpKQ", 0, 0))
    assertFalse(validYoutubeRange("https://youtu.be/aqz-KE-bpKQ", 0, 3000))
  }

  @Test fun onlyRequestSelectedSeconds() {
    val args = youtubeArguments(30005, 33120, "private/segment.mp4")
    assertEquals("*30.005-33.120", args[args.indexOf("--download-sections")+1])
    assertTrue("--no-simulate" in args)
    assertTrue("--ignore-config" in args && "--no-playlist" in args)
    assertFalse(args.any { it.contains("cookie") })
    assertEquals("private/segment.mp4", args.last())
  }

  @Test fun copyFirstWithPreciseFallback() {
    assertFalse("--force-keyframes-at-cuts" in youtubeArguments(10,1000,"x"))
    val precise = youtubeArguments(10,1000,"x",true)
    assertTrue("--force-keyframes-at-cuts" in precise)
    assertTrue(precise.any { it.contains("ultrafast") })
  }

  @Test fun analysisOnlyUsesAudio() {
    val args = youtubeAudioArguments("speech.m4a")
    assertEquals("ba[ext=m4a]", args[args.indexOf("-f")+1])
    assertTrue("--no-playlist" in args && "--max-filesize" in args)
    assertTrue(args.any { it.contains("duration <= 3600") })
  }

  @Test fun publicErrorsExcludeProviderDetails() {
    assertEquals("denied", youtubeFailure("HTTP Error 403: x"))
    assertEquals("login", youtubeFailure("Sign in to continue"))
    assertEquals("failed", youtubeFailure("unknown?token=sample"))
  }
}
