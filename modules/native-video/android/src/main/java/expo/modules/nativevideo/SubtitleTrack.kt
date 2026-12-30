package expo.modules.nativevideo

import org.json.JSONObject

internal class SubtitleTrack(json: JSONObject) {
  private val motion = json.optJSONObject("animation")?.let { SubtitleMotion(it) }
  fun frame(ms: Long): SubtitleFrame? =
    if (current < 0) null else motion?.at(current, starts[current], ends[current], ms)
  private val style = json.getJSONObject("style").toString()
  private val rows = json.getJSONArray("cues")
  private val starts: LongArray
  private val ends: LongArray
  private var current = -1
  private var caption: Caption? = null

  init {
    require(rows.length() in 1..40000)
    starts = LongArray(rows.length())
    ends = LongArray(rows.length())
    for (i in starts.indices) {
      val row = rows.getJSONArray(i)
      starts[i] = row.getLong(0)
      ends[i] = row.getLong(1)
      require(starts[i] >= (if (i == 0) 0L else ends[i-1]) && starts[i] < ends[i])
      require(row.getString(2).length <= 80)
    }
  }

  fun indexAt(ms: Long): Int {
    val i = starts.binarySearch(ms).let { if (it >= 0) it else -it - 2 }
    return if (i >= 0 && ms < ends[i]) i else -1
  }

  fun at(ms: Long): Caption? {
    val index = indexAt(ms)
    if (index != current) {
      current = index
      caption = if (index < 0) null else {
        val text = rows.getJSONArray(index).getString(2)
        if (text.isBlank()) null else Caption(JSONObject(style)
          .put("accent", motion?.accent).put("caption", text).put("start", starts[index]).put("end", ends[index]))
      }
    }
    return caption
  }
}
