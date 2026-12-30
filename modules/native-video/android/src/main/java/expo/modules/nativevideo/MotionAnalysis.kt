package expo.modules.nativevideo

import android.content.Context
import android.graphics.Bitmap
import android.util.Base64
import java.io.ByteArrayOutputStream
import org.json.JSONObject

// Native analysis uses local pixels only. Only timestamps and offsets are persisted.
internal fun analyzeMotion(context: Context, json: JSONObject): Map<String, Any> {
  val start = json.getLong("start")
  val end = json.getLong("end")
  val fit = json.getString("fit")
  val mode = json.getString("mode")
  val x = json.optDouble("x", .5)
  val y = json.optDouble("y", .5)
  require(start >= 0 && end > start && end - start <= 30000)
  require(mode in setOf("frame", "track", "steady") && fit in setOf("cover","contain"))
  require(x in 0.0..1.0 && y in 0.0..1.0)
  val tracker = if (mode == "track") PointTracker(144,256,x,y) else null
  val stabilizer = if (mode == "steady") CameraStabilizer(144,256) else null
  val times = mutableListOf<Long>()
  val offsets = mutableListOf<Pair<Double,Double>>()
  var lost = 0
  var first: ByteArray? = null
  sampleMotionFrames(context,json.getString("uri"),start,if (mode == "frame") minOf(start+100,end) else end,fit) { ms, frame ->
    if (mode == "frame") {
      if (first == null) first = frame.copyOf()
    } else if (ms > (times.lastOrNull() ?: -1L) && ms < end-start) {
      times.add(ms)
      if (tracker != null) {
        val point = tracker.add(frame)
        if (tracker.confidence <= 0.0) lost++
        offsets.add((x-point.first) to (y-point.second))
      } else stabilizer!!.add(frame)
    }
  }
  if (mode == "frame") {
    val bytes = requireNotNull(first)
    val pixels = IntArray(bytes.size) { -0x1000000 or ((bytes[it].toInt() and 255) * 0x10101) }
    val bitmap = Bitmap.createBitmap(pixels,144,256,Bitmap.Config.ARGB_8888)
    val data = ByteArrayOutputStream()
    try { bitmap.compress(Bitmap.CompressFormat.PNG,100,data) } finally { bitmap.recycle() }
    return mapOf("preview" to ("data:image/png;base64," + Base64.encodeToString(data.toByteArray(),Base64.NO_WRAP)))
  }
  require(times.size >= 2)
  val path = stabilizer?.corrections() ?: offsets
  check(path.size == times.size)
  return mapOf("lost" to lost, "points" to times.mapIndexed { i,t ->
    val (dx,dy) = path[i]
    listOf((start+t).toDouble(),dx,dy)
  })
}
