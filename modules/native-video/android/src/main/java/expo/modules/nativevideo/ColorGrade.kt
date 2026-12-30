package expo.modules.nativevideo

import kotlin.math.pow

// Input order matches colorValues() in src/color-grade.ts. Each control spans -100 to 100.
internal class ColorGrade(values: List<Double>, selective: Boolean) {
  init { require(values.size == 8 && values.all { it in -100.0..100.0 }) }
  private val v = values.map { (it / 100).toFloat() }
  val tones = if (selective) floatArrayOf(v[6] * .32f, v[7] * .32f) else floatArrayOf(0f, 0f)
  // RGB dot products plus a constant term. Older Android uses a linear ramp
  // between the black and white adjustments instead of a luminance mask.
  val rows = Array(3) { channel ->
    val contrast = 1 + v[1] * .8f
    val saturation = 1 + v[2]
    val exposure = 2f.pow(2 * v[3])
    val cast = when (channel) {
      0 -> v[4] * .16f + v[5] * .06f
      1 -> -v[5] * .12f
      else -> -v[4] * .16f + v[5] * .06f
    }
    val weights = floatArrayOf(.2126f, .7152f, .0722f)
    val black = if (selective) 0f else v[7] * .32f
    val white = if (selective) 0f else v[6] * .32f
    val slope = 1 + white - black
    FloatArray(4) { i ->
      if (i == 3) ((1 - contrast) / 2 + v[0] * .3f + cast) * slope + black
      else (weights[i] * (1 - saturation) + if (i == channel) saturation else 0f) * exposure * contrast * slope
    }
  }

  fun androidMatrix() = FloatArray(20) { index ->
    val row = index / 5
    when (val col = index % 5) {
      3 -> if (row == 3) 1f else 0f
      else -> if (row == 3) 0f else if (col == 4) rows[row][3] * 255 else rows[row][col]
    }
  }
}
