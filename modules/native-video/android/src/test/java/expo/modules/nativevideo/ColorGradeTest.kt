package expo.modules.nativevideo

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class ColorGradeTest {
  private fun color(index: Int, amount: Double, selective: Boolean = true) =
    ColorGrade(List(8) { if (it == index) amount else 0.0 }, selective)

  @Test fun neutralLeavesAlphaAndChannelsAlone() {
    assertArrayEquals(floatArrayOf(1f,0f,0f,0f,0f, 0f,1f,0f,0f,0f, 0f,0f,1f,0f,0f, 0f,0f,0f,1f,0f),
      color(0,0.0).androidMatrix(), .0001f)
  }

  @Test fun monochromeAndOneStop() {
    val mono = color(2,-100.0).rows
    assertArrayEquals(mono[0], mono[1], .0001f)
    assertArrayEquals(mono[0], mono[2], .0001f)
    assertEquals(2f, color(3,50.0).rows[0][0], .0001f)
  }

  @Test fun shadowLiftPreservesWhiteOnLegacyDevices() {
    val row = color(7,100.0,false).rows[0]
    assertEquals(.32f,row[3],.0001f)
    assertEquals(1f,row.sum(),.0001f)
    assertEquals(.32f,color(7,100.0).tones[1],.0001f)
  }

  @Test(expected = IllegalArgumentException::class)
  fun invalidValuesFailBeforeDrawing() { color(0,Double.NaN) }
}
