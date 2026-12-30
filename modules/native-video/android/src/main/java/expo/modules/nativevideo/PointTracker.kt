package expo.modules.nativevideo

import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sqrt

// One tracker per continuous shot. Inputs are upright, tightly packed luma frames.
internal class PointTracker(
  private val width: Int,
  private val height: Int,
  private val x: Double,
  private val y: Double
) {
  init {
    require(width >= 3 && height >= 3 && width <= Int.MAX_VALUE / height)
    require(x in 0.0..1.0 && y in 0.0..1.0)
  }

  var confidence = 0.0
    private set
  private var started = false
  private var radius = 0
  private var originX = 0
  private var originY = 0
  private var cx = 0
  private var cy = 0
  private var vx = 0
  private var vy = 0
  private var misses = 0
  private var offsets = IntArray(0)
  private var anchor = DoubleArray(0)
  private var recent = DoubleArray(0)
  private var samples = DoubleArray(0)

  fun add(gray: ByteArray): Pair<Double, Double> {
    require(gray.size == width * height)
    if (!started) {
      started = true
      initialize(gray)
    } else if (anchor.isNotEmpty()) {
      locate(gray)
    }
    // Keep the subpixel part of the original tap, even near the frame boundary.
    return (x + (cx - originX).toDouble() / width).coerceIn(0.0, 1.0) to
      (y + (cy - originY).toDouble() / height).coerceIn(0.0, 1.0)
  }

  private fun initialize(gray: ByteArray) {
    val limit = (minOf(width, height) - 1) / 2
    // Widen once or twice if the user tapped inside a uniformly colored object.
    for (size in intArrayOf(7, 14, 21)) {
      radius = minOf(size, limit)
      cx = (x * width).roundToInt().coerceIn(radius, width - radius - 1)
      cy = (y * height).roundToInt().coerceIn(radius, height - radius - 1)
      originX = cx
      originY = cy
      val step = maxOf(1, radius / 7)
      val axis = -radius..radius step step
      offsets = axis.flatMap { dy -> axis.map { dx -> dy * width + dx } }.toIntArray()
      samples = DoubleArray(offsets.size)
      val deviation = sample(gray, cy * width + cx)
      if (deviation >= 7.0) {
        anchor = DoubleArray(samples.size) { samples[it] / deviation }
        recent = anchor.copyOf()
        confidence = 1.0
        return
      }
      if (radius == limit) break
    }
    // A flat first frame has no identifiable target. Never bind to a later object.
  }

  // Center the patch for normalized cross-correlation, reusing the same buffer.
  private fun sample(gray: ByteArray, center: Int): Double {
    var sum = 0
    var square = 0
    for (i in offsets.indices) {
      val pixel = gray[center + offsets[i]].toInt() and 255
      samples[i] = pixel.toDouble()
      sum += pixel
      square += pixel * pixel
    }
    val mean = sum.toDouble() / samples.size
    for (i in samples.indices) samples[i] -= mean
    return sqrt(maxOf(0.0, square.toDouble() / samples.size - mean * mean))
  }

  private fun locate(gray: ByteArray) {
    val px = cx + vx
    val py = cy + vy
    val range = 14 + minOf(14, misses * 7)
    var best = 0.0
    var bestX = cx
    var bestY = cy
    var match = 0.0
    for (row in maxOf(radius, py - range)..minOf(height - radius - 1, py + range)) {
      for (col in maxOf(radius, px - range)..minOf(width - radius - 1, px + range)) {
        val deviation = sample(gray, row * width + col)
        if (deviation < 4.0) continue
        var original = 0.0
        var adapted = 0.0
        for (i in samples.indices) {
          original += anchor[i] * samples[i]
          adapted += recent[i] * samples[i]
        }
        val norm = samples.size * deviation
        if (original < 0.3 * norm) continue
        val score = (original * 0.35 + adapted * 0.65) / norm
        val rank = score - (abs(col - px) + abs(row - py)) * 0.003
        if (rank > best) {
          best = rank
          bestX = col
          bestY = row
          match = score
        }
      }
    }
    if (match < 0.68) {
      confidence = 0.0
      misses = minOf(2, misses + 1)
      vx = 0
      vy = 0
      return
    }
    confidence = match.coerceAtMost(1.0)
    vx = ((bestX - cx) / (misses + 1)).coerceIn(-12, 12)
    vy = ((bestY - cy) / (misses + 1)).coerceIn(-12, 12)
    cx = bestX
    cy = bestY
    misses = 0
    // Do not teach the tracker a weak match or an occluding patch.
    if (match >= 0.82) {
      val deviation = sample(gray, cy * width + cx)
      for (i in recent.indices) recent[i] = recent[i] * 0.85 + samples[i] / deviation * 0.15
    }
  }
}
