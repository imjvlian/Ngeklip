package expo.modules.nativevideo

import android.content.Context
import android.net.Uri
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.FrameDropEffect
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import org.json.JSONObject

@UnstableApi
internal class ExportPlan(json: JSONObject) {
  private val uri = Uri.parse(json.getString("uri"))
  private val duration = json.getLong("duration")
  private val bitrate = json.getInt("bitrate")
  private val fps = json.getInt("fps")
  private val width = when (json.getString("resolution")) {
    "720p" -> 720
    "1080p" -> 1080
    else -> error("Resolusi tidak didukung.")
  }
  private val fit = when (json.getString("fit")) {
    "cover" -> Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP
    "contain" -> Presentation.LAYOUT_SCALE_TO_FIT
    else -> error("Mode bingkai tidak dikenal.")
  }
  private val segments = json.optJSONArray("segments")?.let { rows ->
    List(rows.length()) {
      val row = rows.getJSONObject(it)
      ClipRange(row.getLong("start"), row.getLong("end"))
    }
  }.orEmpty().ifEmpty { listOf(ClipRange(json.getLong("start"), json.getLong("end"))) }.let(::joinAdjacent)
  private val captions = json.getJSONArray("layers").let { rows ->
    List(rows.length()) { rows.getJSONObject(it) }
      .filter { it.getString("caption").isNotBlank() }
      .map { Caption(it) }
  }
  init {
    require(uri.scheme in setOf("content", "file", "https"))
    require(segments.all { it.end <= duration })
    require(fps in setOf(24, 30, 60) && bitrate >= 0)
  }

  fun composition(): Composition {
    val items = segments.map { range ->
      val clip = MediaItem.ClippingConfiguration.Builder()
        .setStartPositionMs(range.start)
        .setEndPositionMs(range.end)
        .build()
      val media = MediaItem.Builder().setUri(uri).setClippingConfiguration(clip).build()
      // Keep frame dropping local to each input so a cut resets its time base.
      val limit = FrameDropEffect.createDefaultFrameDropEffect(fps.toFloat())
      EditedMediaItem.Builder(media)
        .setEffects(Effects(emptyList(), listOf(limit)))
        .build()
    }
    val effects = mutableListOf<Effect>(
      Presentation.createForWidthAndHeight(width, width * 16 / 9, fit)
    )
    if (captions.isNotEmpty()) {
      effects.add(OverlayEffect(listOf(CaptionOverlay(captions, SegmentClock(segments)))))
    }
    return Composition.Builder(EditedMediaItemSequence.withAudioAndVideoFrom(items))
      .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
      .setEffects(Effects(emptyList(), effects))
      .build()
  }

  fun transformer(context: Context, listener: Transformer.Listener): Transformer {
    val encoder = DefaultEncoderFactory.Builder(context)
    if (bitrate > 0) {
      encoder.setRequestedVideoEncoderSettings(
        VideoEncoderSettings.Builder().setBitrate(bitrate).build()
      )
    }
    return Transformer.Builder(context)
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .setEncoderFactory(encoder.build())
      .setPortraitEncodingEnabled(true)
      .addListener(listener)
      .build()
  }
}
