package expo.modules.nativevideo

import org.json.JSONObject

internal data class PipCutout(
  val mode: String,
  val color: String,
  val tolerance: Double,
  val softness: Double
) {
  init {
    require(mode == "chroma" || mode == "person")
    require(color.matches(Regex("#[a-fA-F0-9]{6}")))
    require(tolerance in 0.0..1.0 && softness in 0.0..1.0)
  }
  val person = mode == "person"
  val rgb = FloatArray(3) { i -> color.substring(1 + 2 * i, 3 + 2 * i).toInt(16) / 255f }
  // smoothstep requires distinct edges, even when the UI selects a hard key.
  val bounds = floatArrayOf(tolerance.toFloat(), (tolerance + maxOf(softness, 0.001)).toFloat())
}

internal fun JSONObject.pipCutout(): PipCutout? = optJSONObject("cutout")?.let {
  PipCutout(it.getString("mode"), it.getString("color"), it.getDouble("tolerance"), it.getDouble("softness"))
}
