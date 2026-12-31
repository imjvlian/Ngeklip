package expo.modules.nativevideo

import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import org.json.JSONObject
import java.nio.ByteBuffer

@UnstableApi
internal class AudioMix(json: JSONObject, private val outputDurationMs: Long) {
  private val audio = json.optJSONObject("audio")
  private data class Input(val track: JSONObject, val span: ClipRange, val voice: Boolean)

  private val inputs = audio?.let { mix ->
    val rows = mix.optJSONArray("tracks")
    val tracks = if (rows == null) listOfNotNull(mix.optJSONObject("track")) else {
      require(rows.length() <= 6)
      List(rows.length()) { rows.getJSONObject(it) }
    }
    tracks.mapNotNull { track ->
      val length = track.getLong("duration")
      val span = audibleSpan(
        track.getLong("start"), length, track.optLong("inPoint", 0L),
        track.optLong("outPoint", length), outputDurationMs,
        track.getBoolean("muted"), track.getDouble("volume")
      ) ?: return@mapNotNull null
      Input(track, span, track.optString("kind") == "voice")
    }
  }.orEmpty()

  private val voices = if (audio?.optBoolean("ducking") == true) {
    inputs.filter { it.voice }.map { it.span }
  } else emptyList()

  fun primaryProcessors(offsetMs: Long): List<AudioProcessor> {
    return processors(audio?.optJSONObject("source"), offsetMs, outputDurationMs, 0L, voices)
  }

  private fun processors(
    levels: JSONObject?, offset: Long, duration: Long, start: Long, duckFor: List<ClipRange>
  ): List<AudioProcessor> {
    val volume = if (levels?.getBoolean("muted") == true) 0.0
      else levels?.getDouble("volume")?.coerceIn(0.0, 1.0) ?: 1.0
    val envelope = AudioEnvelope(
      volume, levels?.getLong("fadeIn") ?: 0L, levels?.getLong("fadeOut") ?: 0L,
      duration, start, duckFor
    )
    return buildList {
      if (volume > 0.0) levels?.optJSONObject("sound")?.let {
        val settings = SoundSettings.parse(it)
        if (settings.active) add(SoundProcessor(settings))
      }
      if (!envelope.bypass) add(LevelProcessor(envelope, offset))
    }
  }

  fun tracks(): List<EditedMediaItemSequence> = inputs.map { (track, span, voice) ->
    val start = span.start
    val duration = span.duration
    val from = track.optLong("inPoint", 0L)
    val uri = Uri.parse(track.getString("uri"))
    require(uri.scheme in setOf("file", "content"))
    val clip = MediaItem.ClippingConfiguration.Builder()
      .setStartPositionMs(from)
      .setEndPositionMs(from + duration)
      .build()
    val media = MediaItem.Builder().setUri(uri).setClippingConfiguration(clip).build()
    val item = EditedMediaItem.Builder(media)
      .setRemoveVideo(true)
      .setEffects(Effects(processors(track, 0L, duration, start, if (voice) emptyList() else voices), emptyList()))
      .build()
    val sequence = EditedMediaItemSequence.Builder(setOf(C.TRACK_TYPE_AUDIO))
    if (start > 0) sequence.addGap(start * 1000)
    sequence.addItem(item).build()
  }
}

@UnstableApi
private class LevelProcessor(
  private val envelope: AudioEnvelope, private val offset: Long
) : BaseAudioProcessor() {
  private var frame = 0L

  override fun onConfigure(format: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
    if (format.encoding != C.ENCODING_PCM_16BIT && format.encoding != C.ENCODING_PCM_FLOAT) {
      throw AudioProcessor.UnhandledAudioFormatException(format)
    }
    return format
  }

  override fun onFlush(metadata: AudioProcessor.StreamMetadata) { frame = 0L }

  override fun queueInput(input: ByteBuffer) {
    val output = replaceOutputBuffer(input.remaining())
    val format = inputAudioFormat
    while (input.hasRemaining()) {
      val time = offset + frame++ * 1000.0 / format.sampleRate
      val multiplier = envelope.gain(time)
      repeat(format.channelCount) {
        if (format.encoding == C.ENCODING_PCM_FLOAT) output.putFloat(input.float * multiplier)
        else output.putShort((input.short * multiplier).toInt().toShort())
      }
    }
    output.flip()
  }
}
