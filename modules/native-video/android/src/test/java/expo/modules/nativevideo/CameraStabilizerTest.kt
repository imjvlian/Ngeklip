package expo.modules.nativevideo

import java.util.Random
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CameraStabilizerTest {
  private val width = 144
  private val height = 256
  private val background = ByteArray(width * height).also { Random(23).nextBytes(it) }
  private val camera = CameraStabilizer(width, height)

  private fun frame(x: Int, y: Int, source: ByteArray = background) =
    ByteArray(width * height) { i ->
      val u = (i % width - x + width) % width
      val v = (i / width - y + height) % height
      source[v * width + u]
    }

  @Test fun jitterIsRemovedWithCorrectSignAndUnits() {
    val buffer = ByteArray(width * height)
    repeat(13) { i ->
      frame(if (i == 6) 7 else 0, if (i == 6) -9 else 0).copyInto(buffer)
      camera.add(buffer)
    }
    val corrections = camera.corrections()
    assertEquals(13, corrections.size)
    assertEquals(-7.0 * 10 / 11, corrections[6].first * width, 0.01)
    assertEquals(9.0 * 10 / 11, corrections[6].second * height, 0.01)
    assertEquals(corrections, camera.corrections())
  }

  @Test fun steadyPanRemainsSteadyAcrossIndependentScenes() {
    val other = ByteArray(width * height).also { Random(71).nextBytes(it) }
    repeat(8) { camera.add(frame(it * 2, -it)) }
    repeat(8) { camera.add(frame(-it, it * 3, other)) }
    for ((x, y) in camera.corrections()) {
      assertEquals(0.0, x, 0.00001)
      assertEquals(0.0, y, 0.00001)
    }
  }

  @Test fun localizedForegroundMotionDoesNotDragTheBackground() {
    repeat(10) { i ->
      val moved = frame(i * 3, 0)
      val image = background.copyOf()
      for (y in 70..180) {
        val start = y * width + 48
        moved.copyInto(image, start, start, start + 48)
      }
      camera.add(image)
    }
    assertTrue(camera.corrections().all { it == (0.0 to 0.0) })
  }

  @Test fun correctionsStayWithinCropBudget() {
    repeat(11) { camera.add(frame(-abs(it - 5) * 10, 0)) }
    val result = camera.corrections()
    assertEquals(-0.08, result[5].first, 0.00001)
    assertTrue(result.all { abs(it.first) <= 0.08 && abs(it.second) <= 0.08 })
  }

  @Test fun emptyAndFlatFootageDoesNotMove() {
    assertTrue(camera.corrections().isEmpty())
    repeat(5) { i -> camera.add(ByteArray(width * height) { (i * 43).toByte() }) }
    assertEquals(List(5) { 0.0 to 0.0 }, camera.corrections())
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectsTruncatedFrame() { camera.add(ByteArray(1)) }
}
