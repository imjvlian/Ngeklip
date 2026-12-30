package expo.modules.nativevideo

import kotlin.math.abs

// Translation in upright image coordinates. A new shot starts when too few
// textured regions agree, so smoothing never pulls one scene into the next.
internal class CameraStabilizer(private val width: Int, private val height: Int) {
  init { require(width >= 16 && height >= 16) }

  private data class Position(val x: Double, val y: Double, val shot: Int)
  private val path = ArrayList<Position>()
  private val previous = ByteArray(width * height)
  private val searchX = minOf(12, width / 6)
  private val searchY = minOf(16, height / 6)
  private val columns = 4
  private val rows = 5
  private val dx = IntArray(columns * rows)
  private val dy = IntArray(columns * rows)
  // 36 probes spanning an 11 x 11 patch. Only the prior frame is retained.
  private val probes = IntArray(36) { (it / 6 * 2 - 5) * width + (it % 6 * 2 - 5) }

  fun add(gray: ByteArray) {
    require(gray.size == previous.size)
    val last = path.lastOrNull()
    val motion = if (last == null) null else estimate(gray)
    path.add(when {
      last == null -> Position(0.0, 0.0, 0)
      motion == null -> Position(0.0, 0.0, last.shot + 1)
      else -> Position(last.x + motion.first, last.y + motion.second, last.shot)
    })
    gray.copyInto(previous)
  }

  private fun estimate(gray: ByteArray): Pair<Double, Double>? {
    val marginX = searchX + 5
    val marginY = searchY + 5
    var textured = 0
    var matches = 0
    for (row in 0 until rows) for (column in 0 until columns) {
      val x = marginX + (width - 1 - 2 * marginX) * column / (columns - 1)
      val y = marginY + (height - 1 - 2 * marginY) * row / (rows - 1)
      val center = y * width + x
      var sum = 0
      for (offset in probes) sum += previous[center + offset].toInt() and 255
      val mean = sum / probes.size
      var texture = 0
      for (offset in probes) texture += abs((previous[center + offset].toInt() and 255) - mean)
      if (texture < probes.size * 5) continue
      textured++
      var best = Int.MAX_VALUE
      var second = Int.MAX_VALUE
      for (v in -searchY..searchY) for (u in -searchX..searchX) {
        val target = center + v * width + u
        var error = 0
        for (offset in probes) {
          error += abs((previous[center + offset].toInt() and 255) -
            (gray[target + offset].toInt() and 255))
          if (error >= second) break
        }
        if (error < best) {
          second = best
          best = error
          dx[matches] = u
          dy[matches] = v
        } else if (error < second) second = error
      }
      // Reject ambiguous matches on repeated patterns and unrelated content.
      if (best < minOf(texture, 28 * probes.size) && best * 100 < second * 95) matches++
    }
    if (matches < 3) return null

    // Prefer coherent background motion over a moving foreground object.
    var support = 0
    var sumX = 0
    var sumY = 0
    for (i in 0 until matches) {
      var votes = 0
      var x = 0
      var y = 0
      for (j in 0 until matches) {
        if (abs(dx[j] - dx[i]) <= 1 && abs(dy[j] - dy[i]) <= 1) {
          votes++
          x += dx[j]
          y += dy[j]
        }
      }
      if (votes > support) {
        support = votes
        sumX = x
        sumY = y
      }
    }
    if (support < 3 || support * 2 <= matches || support * 3 < textured) return null
    return sumX.toDouble() / support to sumY.toDouble() / support
  }

  // Fit a local straight line over at most 11 samples (~0.7 s at 15 fps).
  // Its intercept preserves a steady pan even at asymmetric shot boundaries.
  fun corrections(): List<Pair<Double, Double>> = path.mapIndexed { index, current ->
    var n = 0
    var t = 0
    var tt = 0
    var x = 0.0
    var y = 0.0
    var tx = 0.0
    var ty = 0.0
    for (i in maxOf(0, index - 5)..minOf(path.lastIndex, index + 5)) {
      val sample = path[i]
      if (sample.shot != current.shot) continue
      val dt = i - index
      n++
      t += dt
      tt += dt * dt
      x += sample.x
      y += sample.y
      tx += dt * sample.x
      ty += dt * sample.y
    }
    val divisor = n * tt - t * t
    if (divisor == 0) return@mapIndexed 0.0 to 0.0
    val shiftX = ((tt * x - t * tx) / divisor - current.x) / width
    val shiftY = ((tt * y - t * ty) / divisor - current.y) / height
    shiftX.coerceIn(-0.08, 0.08) to shiftY.coerceIn(-0.08, 0.08)
  }
}
