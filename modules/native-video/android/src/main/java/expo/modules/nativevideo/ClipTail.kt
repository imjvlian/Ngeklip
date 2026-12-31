package expo.modules.nativevideo

import android.content.Context
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.util.Clock
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSourceBitmapLoader
import androidx.media3.decoder.DecoderInputBuffer
import androidx.media3.exoplayer.FormatHolder
import androidx.media3.exoplayer.source.ClippingMediaSource
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.MediaPeriod
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.SampleStream
import androidx.media3.exoplayer.source.WrappingMediaSource
import androidx.media3.exoplayer.trackselection.ExoTrackSelection
import androidx.media3.exoplayer.upstream.Allocator
import androidx.media3.transformer.DefaultAssetLoaderFactory
import androidx.media3.transformer.DefaultDecoderFactory

// MP4 packets arrive in decode order. A reference picture beyond the exclusive
// cut may precede several B pictures inside it. Media3 1.9.1 ClippingMediaPeriod
// stops on the first PTS >= end. Pass a bounded tail as decoder preroll:
// ExoAssetLoaderVideoRenderer decodes, but never renders, PTS before the start.
// Keep every in-range PTS unchanged. Never alter the source index or audio.
internal class ClipTail(private val startUs: Long, private val endUs: Long) {
  private var references = 0
  fun timestamp(pts: Long, peek: Boolean = false): Long {
    if (pts < endUs || references >= 16 || pts - endUs >= 1_000_000L) return pts
    val preroll = startUs - 1L - references
    if (!peek) references++
    return preroll
  }
  fun reset() { references = 0 }
}

@UnstableApi
internal fun clipAssets(context: Context): DefaultAssetLoaderFactory {
  val source = DefaultMediaSourceFactory(context)
  val factory = object : MediaSource.Factory by source {
    override fun createMediaSource(item: MediaItem): MediaSource {
      val cut = item.clippingConfiguration
      if (cut.endPositionUs == C.TIME_END_OF_SOURCE || item.mediaId != VIDEO_CUT)
        return source.createMediaSource(item)
      val raw = source.createMediaSource(item.buildUpon()
        .setClippingConfiguration(MediaItem.ClippingConfiguration.UNSET).build())
      val ordered = object : WrappingMediaSource(raw) {
        override fun createPeriod(id: MediaSource.MediaPeriodId, allocator: Allocator, startPositionUs: Long): MediaPeriod =
          CutPeriod(super.createPeriod(id, allocator, startPositionUs), cut.startPositionUs, cut.endPositionUs)

        override fun releasePeriod(period: MediaPeriod) = super.releasePeriod((period as CutPeriod).source)
      }
      return ClippingMediaSource.Builder(ordered)
        .setStartPositionUs(cut.startPositionUs).setEndPositionUs(cut.endPositionUs).build()
    }
  }
  return DefaultAssetLoaderFactory(context, DefaultDecoderFactory.Builder(context).build(),
    Clock.DEFAULT, factory, DataSourceBitmapLoader.Builder(context).build())
}

internal const val VIDEO_CUT = "ngeklip-video-cut"

@UnstableApi
private class CutPeriod(val source: MediaPeriod, val start: Long, val end: Long) : MediaPeriod by source {
  private var streams = emptyList<CutStream>()
  override fun prepare(callback: MediaPeriod.Callback, positionUs: Long) {
    source.prepare(object : MediaPeriod.Callback {
      override fun onPrepared(period: MediaPeriod) = callback.onPrepared(this@CutPeriod)
      override fun onContinueLoadingRequested(period: MediaPeriod) =
        callback.onContinueLoadingRequested(this@CutPeriod)
    }, positionUs)
  }
  override fun selectTracks(
    selections: Array<out ExoTrackSelection?>, retain: BooleanArray,
    output: Array<SampleStream?>, reset: BooleanArray, positionUs: Long
  ): Long {
    val input = Array(output.size) { i -> (output[i] as? CutStream)?.source ?: output[i] }
    val selected = source.selectTracks(selections, retain, input, reset, positionUs)
    for (i in output.indices) {
      val stream = input[i]
      val old = output[i] as? CutStream
      output[i] = when {
        stream == null || selections[i]?.trackGroup?.type != C.TRACK_TYPE_VIDEO -> stream
        old?.source === stream && !reset[i] -> old
        else -> CutStream(stream, ClipTail(start, end))
      }
    }
    streams = output.filterIsInstance<CutStream>()
    return selected
  }
  override fun seekToUs(positionUs: Long): Long {
    streams.forEach { it.tail.reset() }
    return source.seekToUs(positionUs)
  }
}

@UnstableApi
private class CutStream(val source: SampleStream, val tail: ClipTail) : SampleStream by source {
  override fun readData(holder: FormatHolder, buffer: DecoderInputBuffer, flags: Int): Int {
    val result = source.readData(holder, buffer, flags)
    if (result == C.RESULT_BUFFER_READ && !buffer.isEndOfStream && !buffer.waitingForKeys)
      buffer.timeUs = tail.timestamp(buffer.timeUs, flags and SampleStream.FLAG_PEEK != 0)
    return result
  }
}
