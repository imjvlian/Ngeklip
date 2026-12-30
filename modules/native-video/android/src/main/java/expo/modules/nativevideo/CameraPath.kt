package expo.modules.nativevideo

internal data class Shift(val ms: Long,val x: Float,val y: Float)

internal class CameraPath(val zoom: Float, private val samples: List<Shift>) {
  init {
    require(zoom in 1f..1.601f && samples.size in 2..1000)
    require(samples.all { it.ms >= 0 && it.x in -0.19f..0.19f && it.y in -0.19f..0.19f })
    require(samples.zipWithNext().all { it.first.ms < it.second.ms })
  }

  fun at(ms: Long): Shift {
    var lo = 0
    var hi = samples.lastIndex
    while (lo + 1 < hi) {
      val mid = (lo + hi) / 2
      if (samples[mid].ms <= ms) lo = mid else hi = mid
    }
    val a = samples[lo]
    val b = samples[hi]
    val t = ((ms - a.ms).toFloat() / (b.ms - a.ms)).coerceIn(0f,1f)
    return Shift(ms, (a.x + (b.x - a.x)*t)*zoom, (a.y + (b.y - a.y)*t)*zoom)
  }
}
