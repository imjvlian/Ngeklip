package expo.modules.nativevideo

import org.json.JSONObject
import kotlin.math.roundToInt

internal data class SubtitleFrame(
  val scale: Float, val y: Float, val alpha: Float, val glow: Float, val progress: Double,
  val from: Int = 0, val to: Int = 0, val length: Int = -1
)

// The editor samples each easing curve once. Playback and export use the same 61 samples.
internal class SubtitleMotion(json: JSONObject) {
  val accent = json.getString("accent")
  private val effect = json.getString("effect")
  private val duration = json.getInt("duration").also { require(it in 100..1500) }
  private val beats = json.getJSONArray("beats").let { a -> LongArray(a.length()) { a.getLong(it) } }
  private val words = json.optJSONArray("words")
  private val letters = json.optJSONArray("letters")
  private val samples = json.getJSONArray("samples").let { a ->
    require(a.length() == 61)
    Array(61) { i ->
      val row = a.getJSONObject(i)
      SubtitleFrame(row.getDouble("scale").toFloat(), row.getDouble("y").toFloat(),
        row.getDouble("alpha").toFloat(), row.getDouble("glow").toFloat(), row.getDouble("p"))
    }
  }

  fun at(index: Int, start: Long, end: Long, time: Long): SubtitleFrame {
    var elapsed = time - start
    var span = minOf(duration.toDouble(), (end - start).toDouble())
    when (effect) {
      "beat" -> {
        val i = beats.binarySearch(time).let { if (it >= 0) it else -it - 2 }
        elapsed = if (i < 0) duration.toLong() else time - beats[i]
        span = duration.toDouble()
      }
      "fade", "up", "down" -> {
        elapsed = minOf(elapsed, end - time)
        span = minOf(span, (end - start) / 2.0)
      }
      "type" -> span = minOf(span, (end - start) * 0.8)
    }
    val sample = samples[(60 * (elapsed / span).coerceIn(0.0,1.0)).roundToInt()]
    letters?.getJSONArray(index)?.let {
      if (it.length() > 0) return sample.copy(length = it.getInt(minOf(it.length()-1, (sample.progress * it.length()).toInt())))
    }
    words?.getJSONArray(index)?.let {
      for (i in it.length()-1 downTo 0) {
        val row = it.getJSONArray(i)
        if (row.getLong(0) <= time) return sample.copy(from = if (effect == "karaoke") 0 else row.getInt(1), to = row.getInt(2))
      }
    }
    return sample
  }
}
