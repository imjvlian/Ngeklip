package expo.modules.nativevideo

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs

// Decode one block at a time. PCM is only written for an explicit extraction.
internal fun inspectAudio(context: Context, uri: String, extract: Boolean): Map<String, Any> {
  val source = Uri.parse(uri)
  require(source.scheme == "content" || source.scheme == "file")
  val reader = MediaExtractor()
  var output: File? = null
  try {
    reader.setDataSource(context, source, null)
    val index = (0 until reader.trackCount).firstOrNull {
      reader.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
    } ?: error("Tidak ada trek audio.")
    reader.selectTrack(index)
    val format = reader.getTrackFormat(index)
    val duration = format.getLong(MediaFormat.KEY_DURATION)
    require(duration > 0)
    if (extract) {
      val estimatedSize = (duration / 1000 + 1) * format.getInteger(MediaFormat.KEY_SAMPLE_RATE) *
        format.getInteger(MediaFormat.KEY_CHANNEL_COUNT) * 2 / 1000
      require(estimatedSize < minOf(Int.MAX_VALUE.toLong(), context.cacheDir.usableSpace - 16777216))
      output = File.createTempFile("ngeklip-audio-", ".wav", context.cacheDir)
    }
    val peaks = DoubleArray(48)
    val detector = BeatDetector()
    val codec = MediaCodec.createDecoderByType(requireNotNull(format.getString(MediaFormat.KEY_MIME)))
    try {
      codec.configure(format, null, null, 0)
      codec.start()
      val writer = output?.let { RandomAccessFile(it, "rw") }
      writer.use {
        writer?.seek(44)
        decode(reader, codec, duration, peaks, writer, detector)
        if (writer != null) {
          val pcm = codec.outputFormat
          val channels = pcm.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
          val rate = pcm.getInteger(MediaFormat.KEY_SAMPLE_RATE)
          val size = writer.length().toInt() - 44
          require(size > 0)
          writer.seek(0)
          writer.write(waveHeader(channels, rate, size))
        }
      }
    } finally {
      codec.release()
    }
    return mapOf(
      "duration" to maxOf(1L, duration / 1000),
      "peaks" to peaks.toList(),
      "beats" to detector.result(duration / 1000),
      "uri" to (output?.let { Uri.fromFile(it).toString() } ?: uri)
    )
  } catch (e: Exception) {
    output?.delete()
    throw e
  } finally {
    reader.release()
  }
}

private fun decode(reader: MediaExtractor, codec: MediaCodec, duration: Long, peaks: DoubleArray, writer: RandomAccessFile?, detector: BeatDetector) {
  var ended = false
  val info = MediaCodec.BufferInfo()
  val scratch = ByteArray(32768)
  var stalled = 0
  var received = false
  val origin = reader.sampleTime
  while (true) {
    check(stalled++ < 500)
    if (!ended) {
      val next = codec.dequeueInputBuffer(5000)
      if (next >= 0) {
        val input = requireNotNull(codec.getInputBuffer(next))
        val size = reader.readSampleData(input, 0)
        if (size < 0) {
          codec.queueInputBuffer(next, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
          ended = true
        } else {
          codec.queueInputBuffer(next, 0, size, reader.sampleTime, 0)
          reader.advance()
        }
      }
    }
    val index = codec.dequeueOutputBuffer(info, 5000)
    if (index < 0) continue
    stalled = 0
    try {
      if (info.size > 0) {
        val pcm = codec.getOutputFormat(index)
        require(!pcm.containsKey(MediaFormat.KEY_PCM_ENCODING) ||
          pcm.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_16BIT)
        val data = requireNotNull(codec.getOutputBuffer(index)).order(ByteOrder.LITTLE_ENDIAN)
        val slot = (((info.presentationTimeUs - origin) * peaks.size) / duration).coerceIn(0, peaks.lastIndex.toLong()).toInt()
        detector.configure(pcm.getInteger(MediaFormat.KEY_SAMPLE_RATE), pcm.getInteger(MediaFormat.KEY_CHANNEL_COUNT))
        var peak = 0
        var pos = data.position()
        while (pos + 1 < data.limit()) {
          val value = data.getShort(pos).toInt()
          detector.sample(value)
          peak = maxOf(peak, abs(value))
          pos += 2
        }
        peaks[slot] = maxOf(peaks[slot], peak / 32768.0)
        received = true
        if (writer != null) while (data.hasRemaining()) {
          val n = minOf(scratch.size, data.remaining())
          data.get(scratch, 0, n)
          writer.write(scratch, 0, n)
        }
      }
    } finally {
      codec.releaseOutputBuffer(index, false)
    }
    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
  }
  check(received)
}

internal fun waveHeader(channels: Int, rate: Int, size: Int) =
  ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
    .put("RIFF".toByteArray()).putInt(size + 36).put("WAVEfmt ".toByteArray())
    .putInt(16).putShort(1).putShort(channels.toShort())
    .putInt(rate).putInt(rate * channels * 2).putShort((channels * 2).toShort())
    .putShort(16).put("data".toByteArray()).putInt(size).array()
