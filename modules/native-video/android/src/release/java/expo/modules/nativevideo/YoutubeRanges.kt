package expo.modules.nativevideo

import android.content.Context

@Suppress("UNUSED_PARAMETER")
internal class YoutubeRanges {
  val enabled = false
  fun cancel(id: String? = null) = false
  fun fetch(context: Context, id: String, video: String, start: Long, end: Long, audio: Boolean = false) = mapOf("status" to "disabled")
}
