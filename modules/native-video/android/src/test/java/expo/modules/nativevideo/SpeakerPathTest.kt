package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Test

class SpeakerPathTest {
  private val path = listOf(Shift(100, .3f, 0f), Shift(500, -.3f, 0f))

  @Test fun speakerUsesSourceTimeAndWidePanning() {
    val camera = CameraPath(3f, path, true)
    assertEquals(.9f, camera.at(0).x, .00001f)
    assertEquals(0f, camera.at(300).x, .00001f)
    assertEquals(-.9f, camera.at(600).x, .00001f)
  }

  @Test(expected = IllegalArgumentException::class)
  fun normalCameraStillRejectsWidePanning() {
    CameraPath(3f, path)
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectPanBeyondVisibleImage() {
    CameraPath(1.5f, path, true)
  }
}
