package expo.modules.nativevideo

import android.content.Context
import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.audio.SpeedProvider
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.DefaultVideoFrameProcessor
import androidx.media3.effect.Crop
import androidx.media3.effect.GlEffect
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.effect.MatrixTransformation
import android.graphics.Matrix
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.DefaultMuxer
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import org.json.JSONObject

private fun JSONObject.rows(key: String): List<JSONObject> {
  val rows = optJSONArray(key) ?: return emptyList()
  return List(rows.length()) { rows.getJSONObject(it) }
}

private fun JSONObject.range() = ClipRange(getLong("start"), getLong("end"))

private fun JSONObject.sourceUri(): Uri {
  val uri = Uri.parse(getString("uri"))
  require(uri.scheme in setOf("content", "file", "https"))
  return uri
}

@UnstableApi
internal data class PictureInPicture(val uri: Uri, val span: OverlaySpan, val motion: VideoMotion, val color: GlEffect?, val style: PipStyle, val facecam: FrameCrop? = null, val discord: Boolean = false)

private class RangeSpeed(private val rates: List<Rate>, private val offset: Long, private val length: Long) : SpeedProvider {
  override fun getSpeed(timeUs: Long): Float =
    rates.last { it.start <= offset + timeUs.coerceAtLeast(0) / 1000 }.speed.toFloat()

  override fun getNextSpeedChangeTimeUs(timeUs: Long): Long {
    val next = rates.firstOrNull { it.start < offset + length && (it.start - offset) * 1000 > timeUs }
    return if (next == null) C.TIME_UNSET else (next.start - offset) * 1000
  }
}

@UnstableApi
private class VideoPart(json: JSONObject, val offset: Long, val ranges: List<ClipRange>, beats: LongArray) {
  val uri = json.sourceUri()
  // Preserve both edges until the speaker pan has been applied.
  private val speaker = json.optJSONObject("cameraPlan")?.optBoolean("speaker") == true
  val fit = if (speaker) "contain" else json.getString("fit")
  val color = json.colorEffect()
  val fade = json.optString("transition") == "fade"
  val motion = VideoMotion(json.optJSONObject("transform"), json.layerMotion(beats), offset)
  val speed = SpeedMap(ranges.sumOf { it.duration }, json.rows("rates").map {
    Rate(it.getLong("start"), it.getDouble("rate"))
  }.ifEmpty { listOf(Rate(0, 1.0)) })
  val camera = json.optJSONObject("cameraPlan")?.let { plan ->
    val points = plan.getJSONArray("points")
    CameraPath(plan.getDouble("zoom").toFloat(), List(points.length()) { i ->
      val p = points.getJSONArray(i)
      Shift(p.getLong(0),p.getDouble(1).toFloat(),p.getDouble(2).toFloat())
    }, speaker)
  }
  val clock = SegmentClock(ranges,speed)
  val duration = speed.duration

  init {
    require(fit == "contain" || fit == "cover")
    require(ranges.all { it.end <= json.getLong("duration") })
  }
}

@UnstableApi
internal class ExportPlan(json: JSONObject) {
  private val bitrate = json.getInt("bitrate")
  private val fps = json.getInt("fps")
  private val width = when (json.getString("resolution")) {
    "720p" -> 720
    "1080p" -> 1080
    else -> error("Resolusi tidak didukung.")
  }
  private val segments = joinAdjacent(json.rows("segments").map { it.range() }
    .ifEmpty { listOf(json.range()) })
  private val beats = json.optJSONArray("layerBeats")?.let { a ->
    LongArray(a.length()) { a.getLong(it) }
  } ?: longArrayOf()
  private val parts = buildList {
    var offset = 0L
    fun append(source: JSONObject, ranges: List<ClipRange>) {
      val part = VideoPart(source, offset, ranges, beats)
      add(part)
      offset += part.duration
    }
    append(json, segments)
    json.rows("clips").forEach { append(it, listOf(it.range())) }
  }
  private val duration = parts.fold(0L) { total, part -> Math.addExact(total, part.duration) }
  private val mix = AudioMix(json, duration)
  private val joins = json.rows("joins").map(::JoinWindow)
  private val visualEffects = videoEffects(json.optJSONArray("effects"))
  private val images = json.rows("images").map { PictureLayer(it, it.layerMotion(beats)) }
  private val subtitles = json.optJSONObject("subtitles")?.let { SubtitleTrack(it) }
  private val captions = json.rows("layers")
    .filter { it.getString("caption").isNotBlank() }
    .map { Caption(it, it.layerMotion(beats)) }
  // Media3 draws video inputs back to front, first input on top.
  private val overlays = json.rows("pip").asReversed().mapNotNull {
    val span = OverlaySpan(it.getLong("offset"), it.range()).clipped(duration) ?: return@mapNotNull null
    val motion = VideoMotion(it.optJSONObject("transform"), it.layerMotion(beats), span.offset)
    PictureInPicture(it.sourceUri(), span, motion, it.colorEffect(), it.pipStyle(), it.optJSONObject("facecam")?.let(::FrameCrop), it.optBoolean("discord"))
  }

  init {
    require(fps in setOf(24, 30, 60) && bitrate >= 0)
    require(joins.size <= 75 && joins.zipWithNext().all { (a,b) -> a.cut+a.half <= b.cut-b.half })
  }

  private fun media(uri: Uri, range: ClipRange): MediaItem {
    val clip = MediaItem.ClippingConfiguration.Builder()
      .setStartPositionMs(range.start)
      .setEndPositionMs(range.end)
      .build()
    return MediaItem.Builder().setMediaId(VIDEO_CUT).setUri(uri).setClippingConfiguration(clip).build()
  }

  private fun framing(fit: String, motion: VideoMotion): MutableList<Effect> {
    val mode = if (fit == "cover") Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP else Presentation.LAYOUT_SCALE_TO_FIT
    val effects = mutableListOf<Effect>(Presentation.createForWidthAndHeight(width, width * 16 / 9, mode))
    if (motion.crop > 0) {
      val zoom = 1f / (1f - 2f * motion.crop)
      val crop = Matrix().apply { setScale(zoom, zoom) }
      effects.add(MatrixTransformation { crop })
    }
    return effects
  }

  private fun mainSequence(): EditedMediaItemSequence {
    val items = parts.flatMap { part ->
      val activeJoins = joins.filter { it.cut+it.half > part.offset && it.cut-it.half < part.offset+part.duration }
      val windows = visualEffects.filter { it.end > part.offset && it.start < part.offset + part.duration }
      val passes = videoEffectPasses(windows)
      var sourceOffset = 0L
      part.ranges.map { range ->
        val processors = mix.primaryProcessors(part.offset + part.speed.outputAt(sourceOffset))
        val rate = RangeSpeed(part.speed.rates, sourceOffset, range.duration)
        sourceOffset += range.duration
        val effects = framing(part.fit, part.motion)
        part.camera?.let { path ->
          val matrix = Matrix()
          // Apply before manual crop, rotation and keyframes.
          effects.add(1, MatrixTransformation { timeUs ->
            val shift = path.at(part.clock.sourceMs(timeUs/1000 - part.offset))
            matrix.setScale(path.zoom,path.zoom)
            matrix.postTranslate(2f * shift.x,-2f * shift.y)
            matrix
          })
        }
        part.color?.let { effects.add(0, it) }
        part.motion.frameCrop?.let { window ->
          // Media3 clips the polygon after each transform. Move the selected
          // area to NDC, then restore its size and position before keyframes.
          val place = Matrix().apply {
            setScale(window.right - window.left, window.bottom - window.top)
            postTranslate(window.left + window.right - 1f, 1f - window.top - window.bottom)
          }
          val expand = Matrix()
          check(place.invert(expand))
          effects.add(MatrixTransformation { expand })
          effects.add(MatrixTransformation { place })
        }

        if (part.motion.animation != null || part.motion.from != Keyframe() || part.motion.to != null || part.motion.points.isNotEmpty()) {
          effects.add(FrameMotion(part.motion, part.duration, part.offset))
        }
        if (part.fade || part.motion.hasOpacity) effects.add(FadeToBlack(part.offset, part.duration, part.fade, part.motion))
        if (activeJoins.isNotEmpty()) effects.add(GlEffect { _, hdr -> JoinProgram(activeJoins,hdr) })
        passes.forEachIndexed { slot, presets ->
          effects.add(GlEffect { _, hdr -> VideoEffectProgram(windows, slot, presets, hdr) })
        }
        EditedMediaItem.Builder(media(part.uri, range))
          .apply { if (part.speed.rates.any { it.speed != 1.0 }) setSpeed(rate) }
          .setEffects(Effects(processors, effects))
          .build()
      }
    }
    return EditedMediaItemSequence.withAudioAndVideoFrom(items)
  }

  private fun overlaySequence(pip: PictureInPicture): EditedMediaItemSequence {
    val sequence = EditedMediaItemSequence.Builder(setOf(C.TRACK_TYPE_VIDEO))
    if (pip.span.offset > 0) sequence.addGap(pip.span.offset * 1000)
    sequence.addItem(
      EditedMediaItem.Builder(media(pip.uri, pip.span.source))
        .setRemoveAudio(true)
        .setEffects(Effects(emptyList(), buildList<Effect> {
          pip.color?.let { add(it) }
          // Match FacecamWindow: fit the recording to 16:9 before selecting
          // the wide Discord strip. Fitting the strip itself cuts off both ends.
          if (pip.discord) {
            add(Presentation.createForAspectRatio(16f / 9f, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP))
          }
          pip.facecam?.let { add(Crop(2f*it.left-1f, 2f*it.right-1f, 1f-2f*it.bottom, 1f-2f*it.top)) }
          addAll(framing(if (pip.facecam == null) "cover" else "contain", pip.motion))
        }))
        .build()
    )
    val remaining = duration - pip.span.offset - pip.span.source.duration
    if (remaining > 0) sequence.addGap(remaining * 1000)
    return sequence.build()
  }

  fun composition(): Composition {
    val effects = mutableListOf<Effect>(GlEffect { _, _ -> FrameLimiter(fps) })
    val blend = overlays.any { it.style.active || it.motion.frameCrop != null || it.facecam != null }
    if (blend) effects.add(GlEffect { _, hdr -> PipBlend(width, overlays, hdr) })
    if (subtitles != null || captions.isNotEmpty() || images.isNotEmpty()) {
      effects.add(OverlayEffect(listOf(CaptionOverlay(captions, SegmentClock(segments, parts.first().speed), images, subtitles))))
    }
    val sequences = overlays.map(::overlaySequence) + mainSequence() + mix.tracks()
    val builder = Composition.Builder(sequences)
    if (overlays.isNotEmpty()) builder.setVideoCompositorSettings(
      if (blend) TileLayout(width, overlays.size + 1) else PipCompositor(width, overlays)
    )
    return builder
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
      .setAssetLoaderFactory(clipAssets(context))
      .apply {
        if (parts.any { it.color != null } || overlays.any { it.color != null || it.style.active }) {
          setVideoFrameProcessorFactory(DefaultVideoFrameProcessor.Factory.Builder()
            .setSdrWorkingColorSpace(DefaultVideoFrameProcessor.WORKING_COLOR_SPACE_ORIGINAL)
            .build())
        }
      }
      // End the last sample at the cut, even when the decoder stops between frame timestamps.
      .setMuxerFactory(DefaultMuxer.Factory().setVideoDurationUs(videoEndUs(duration)))
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .setEncoderFactory(encoder.build())
      .setPortraitEncodingEnabled(true)
      .addListener(listener)
      .build()
  }
}
