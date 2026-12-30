package expo.modules.nativevideo

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class PointTrackerTest {
  private val width = 144
  private val height = 256

  // A textured 15 x 15 target, with values on both sides of the signed byte boundary.
  private fun frame(dx: Int, dy: Int, light: Int = 0): ByteArray =
    ByteArray(width * height) { index ->
      val x = index % width - width / 2 - dx
      val y = index / width - height / 2 - dy
      val luma = if (abs(x) <= 7 && abs(y) <= 7) {
        25 + ((x + 7) * 37 + (y + 7) * 61 + x * y * 13 + 1000) % 190
      } else 35
      (luma + light).toByte()
    }

  private fun assertPosition(point: Pair<Double, Double>, dx: Int, dy: Int) {
    assertEquals(0.5 + dx.toDouble() / width, point.first, 0.000001)
    assertEquals(0.5 + dy.toDouble() / height, point.second, 0.000001)
  }

  @Test fun tracksBothAxesAcrossLightingChangesAndBufferReuse() {
    val tracker = PointTracker(width, height, 0.5, 0.5)
    val buffer = frame(0, 0)
    assertPosition(tracker.add(buffer), 0, 0)
    for (i in 1..5) {
      frame(-5 * i, 3 * i, light = 7 * i).copyInto(buffer)
      assertPosition(tracker.add(buffer), -5 * i, 3 * i)
      assertTrue(tracker.confidence > 0.99)
    }
  }

  @Test fun holdsDuringOcclusionAndReacquiresOutsideInitialSearchRadius() {
    val tracker = PointTracker(width, height, 0.5, 0.5)
    tracker.add(frame(0, 0))
    assertPosition(tracker.add(frame(9, 0)), 9, 0)
    assertPosition(tracker.add(ByteArray(width * height)), 9, 0)
    assertEquals(0.0, tracker.confidence, 0.0)
    assertPosition(tracker.add(frame(27, 0)), 27, 0)
  }

  @Test fun doesNotAttachToUnrelatedDetailAfterBlankStart() {
    val tracker = PointTracker(width, height, 0.5, 0.5)
    tracker.add(ByteArray(width * height) { 190.toByte() })
    assertPosition(tracker.add(frame(10, 4)), 0, 0)
    assertEquals(0.0, tracker.confidence, 0.0)
  }

  @Test fun widensPatchForSolidTarget() {
    fun block(dx: Int) = ByteArray(width * height) { index ->
      val inside = abs(index % width - width / 2 - dx) <= 10 &&
        abs(index / width - height / 2) <= 10
      if (inside) 100 else 0
    }
    val tracker = PointTracker(width, height, 0.5, 0.5)
    tracker.add(block(0))
    assertPosition(tracker.add(block(4)), 4, 0)
  }

  @Test fun preservesEdgeTapOnStationaryInput() {
    val tracker = PointTracker(width, height, 0.002, 1.0)
    val pixels = ByteArray(width * height) { ((it * 71) % 251).toByte() }
    repeat(2) { assertEquals(0.002 to 1.0, tracker.add(pixels)) }
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectsIncompleteFrame() {
    PointTracker(width, height, 0.5, 0.5).add(ByteArray(12))
  }
}
