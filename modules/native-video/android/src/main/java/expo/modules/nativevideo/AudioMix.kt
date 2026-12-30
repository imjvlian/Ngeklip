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

  fun primaryProcessors(offsetMs: Long): List<AudioProcessor> {
    val source = audio?.optJSONObject("source") ?: return emptyList()
    return processors(source, offsetMs, outputDurationMs)
  }

  private fun processors(levels: JSONObject, offset: Long, duration: Long): List<AudioProcessor> {
    val volume = if (levels.getBoolean("muted")) 0.0 else levels.getDouble("volume").coerceIn(0.0, 1.0)
    val intro = levels.getLong("fadeIn")
    val outro = levels.getLong("fadeOut")
    if (volume == 1.0 && intro == 0L && outro == 0L) return emptyList()
    return listOf(LevelProcessor(volume, intro, outro, offset, duration))
  }

  fun track(): EditedMediaItemSequence? {
    val track = audio?.optJSONObject("track") ?: return null
    val start = track.getLong("start")
    val length = track.getLong("duration")
    val from = track.optLong("inPoint", 0L)
    val to = track.optLong("outPoint", length)
    require(from >= 0 && from < to && to <= length)
    val duration = minOf(to - from, outputDurationMs - start)
    if (duration <= 0 || track.getBoolean("muted") || track.getDouble("volume") == 0.0) return null
    val uri = Uri.parse(track.getString("uri"))
    require(uri.scheme in setOf("file", "content") && start >= 0)
    val clip = MediaItem.ClippingConfiguration.Builder()
      .setStartPositionMs(from)
      .setEndPositionMs(from + duration)
      .build()
    val media = MediaItem.Builder().setUri(uri).setClippingConfiguration(clip).build()
    val item = EditedMediaItem.Builder(media)
      .setRemoveVideo(true)
      .setEffects(Effects(processors(track, 0, duration), emptyList()))
      .build()
    val sequence = EditedMediaItemSequence.Builder(setOf(C.TRACK_TYPE_AUDIO))
    if (start > 0) sequence.addGap(start * 1000)
    return sequence.addItem(item).build()
  }
}

@UnstableApi
private class LevelProcessor(
  private val volume: Double, private val intro: Long, private val outro: Long,
  private val offset: Long, private val duration: Long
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
      val fadeIn = if (intro > 0) time / intro else 1.0
      val fadeOut = if (outro > 0) (duration - time) / outro else 1.0
      val multiplier = (volume * minOf(1.0, fadeIn, fadeOut).coerceAtLeast(0.0)).toFloat()
      repeat(format.channelCount) {
        if (format.encoding == C.ENCODING_PCM_FLOAT) output.putFloat(input.float * multiplier)
        else output.putShort((input.short * multiplier).toInt().toShort())
      }
    }
    output.flip()
  }
}
