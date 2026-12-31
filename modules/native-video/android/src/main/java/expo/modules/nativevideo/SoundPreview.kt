package expo.modules.nativevideo

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import org.json.JSONObject
import kotlin.math.abs

// expo-video cannot insert a PCM filter. Only processed streams use this audio-only player.
// Each slot follows the editor clock; pause if JS stops ticking during a seek or interruption.
@UnstableApi
internal class SoundPreview {
  private class Slot(val uri: String, val settings: String, val player: ExoPlayer)
  private val slots = mutableMapOf<String, Slot>()
  private val main = Handler(Looper.getMainLooper())
  private val watchdog = Runnable { slots.values.forEach { it.player.pause() } }
  private var foreground = true

  fun setForeground(value: Boolean) {
    if (Looper.myLooper() != Looper.getMainLooper()) {
      main.post { setForeground(value) }
      return
    }
    foreground = value
    if (!value) {
      main.removeCallbacks(watchdog)
      slots.values.forEach { it.player.release() }
      slots.clear()
    }
  }

  private fun create(context: Context, uri: String, json: String): Slot {
    val source = Uri.parse(uri)
    require(source.scheme in setOf("content", "file", "https"))
    val fx = SoundSettings.parse(JSONObject(json))
    val factory = object : DefaultRenderersFactory(context) {
      override fun buildAudioSink(
        context: Context, enableFloatOutput: Boolean, enableAudioTrackPlaybackParams: Boolean
      ): AudioSink = DefaultAudioSink.Builder(context)
        .setAudioProcessors(arrayOf(SoundProcessor(fx))).build()
    }
    // Keep the per-track buffer small when all six extra audio slots are active.
    val buffering = DefaultLoadControl.Builder()
      .setBufferDurationsMs(1000, 4000, 120, 300)
      .setTargetBufferBytes(2 * 1024 * 1024)
      .build()
    val player = ExoPlayer.Builder(context, factory).setLoadControl(buffering).build()
    try {
      player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
        .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, true)
        .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true).build()
      player.setMediaItem(MediaItem.fromUri(source))
      return Slot(uri, json, player)
    } catch (e: Exception) {
      player.release()
      throw e
    }
  }

  fun release(id: String) {
    slots.remove(id)?.player?.release()
  }

  fun sync(context: Context, id: String, uri: String, settings: String, time: Long, rate: Float, gain: Float, play: Boolean) {
    if (!foreground) return
    val previous = slots[id]
    val changed = previous == null || previous.uri != uri || previous.settings != settings
    if (changed) {
      release(id)
      require(slots.size < 7)
      slots[id] = create(context, uri, settings)
    }
    val player = slots.getValue(id).player
    check(player.playerError == null)
    player.volume = gain.coerceIn(0f, 1f)
    if (player.playbackParameters.speed != rate) player.setPlaybackSpeed(rate)
    // Do not issue another seek on every frame while the decoder catches up.
    val buffering = play && player.playbackState == Player.STATE_BUFFERING
    val drift = abs(player.currentPosition - time)
    if (changed || (!buffering && drift > (if (player.isPlaying) 140L else 35L))) {
      player.seekTo(time)
    }
    if (changed || player.playbackState == Player.STATE_IDLE) player.prepare()
    player.playWhenReady = play
    main.removeCallbacks(watchdog)
    main.postDelayed(watchdog, 900L)
  }
}
