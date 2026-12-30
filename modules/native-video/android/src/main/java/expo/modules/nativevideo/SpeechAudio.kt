package expo.modules.nativevideo

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.File
import java.nio.ByteOrder

internal class SpeechFailure(val code: String, val details: Map<String,Any> = emptyMap()) : Exception() {
  fun result() = mapOf<String,Any>("status" to code) + details
}

// Only the selected interval of a private MP4 is decoded. Samples outside it never enter the WAV.
internal fun speechAudio(context: Context, source: String, start: Long, end: Long,
  checkActive: () -> Unit): ByteArray? {
  val temporary = source.matches(Regex("speech:yt-[a-f0-9-]{36}[.]mp4"))
  require(temporary || source.matches(Regex("local:[a-zA-Z0-9_-]{1,128}[.]mp4")))
  require(start >= 0 && end > start && end - start <= 60000 && end <= Long.MAX_VALUE / 1000)
  val root = (if (temporary) File(context.cacheDir, "ngeklip-speech") else File(context.filesDir, "ngeklip-imports")).canonicalFile
  val file = File(root, source.substringAfter(":")).canonicalFile
  require(file.parentFile == root && file.isFile)
  val reader = MediaExtractor()
  try {
    reader.setDataSource(file.path)
    val track = (0 until reader.trackCount).firstOrNull {
      reader.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
    } ?: return null
    reader.selectTrack(track)
    val format = reader.getTrackFormat(track)
    val codec = MediaCodec.createDecoderByType(requireNotNull(format.getString(MediaFormat.KEY_MIME)))
    try {
      codec.configure(format, null, null, 0)
      codec.start()
      val first = start * 1000
      val last = end * 1000
      reader.seekTo(first, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
      val pcm = SpeechPcm(first, (end-start).toInt())
      val info = MediaCodec.BufferInfo()
      var draining = false
      var idle = 0
      while (true) {
        checkActive()
        check(idle++ < 500)
        if (!draining) {
          val slot = codec.dequeueInputBuffer(5000)
          if (slot >= 0) {
            val time = reader.sampleTime
            val size = if (time < 0 || time >= last) -1 else
              reader.readSampleData(requireNotNull(codec.getInputBuffer(slot)), 0)
            if (size < 0) {
              codec.queueInputBuffer(slot, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              draining = true
            } else {
              codec.queueInputBuffer(slot, 0, size, time, 0)
              reader.advance()
            }
          }
        }
        val index = codec.dequeueOutputBuffer(info, 5000)
        if (index < 0) continue
        idle = 0
        try {
          if (info.size > 0) {
            val output = codec.getOutputFormat(index)
            require(!output.containsKey(MediaFormat.KEY_PCM_ENCODING) ||
              output.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_16BIT)
            val data = requireNotNull(codec.getOutputBuffer(index)).order(ByteOrder.LITTLE_ENDIAN)
            pcm.add(data.asShortBuffer(), info.presentationTimeUs, output.getInteger(MediaFormat.KEY_SAMPLE_RATE),
              output.getInteger(MediaFormat.KEY_CHANNEL_COUNT))
          }
        } finally { codec.releaseOutputBuffer(index, false) }
        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
      }
      return pcm.wav()
    } finally { codec.release() }
  } finally { reader.release() }
}

// Average channels and samples per 16 kHz output bin. Preserve silence across timestamp gaps.
internal class SpeechPcm(private val originUs: Long, durationMs: Int) {
  private val count = durationMs * 16
  private val bytes = java.nio.ByteBuffer.allocate(44 + count*2).order(ByteOrder.LITTLE_ENDIAN)
  private var bin = -1
  private var sum = 0L
  private var n = 0
  private var audible = false
  private fun flush() {
    if (n == 0) return
    val sample = (sum/n).toShort()
    if (sample.toInt() != 0) audible = true
    bytes.putShort(44 + 2*bin, sample)
    sum = 0
    n = 0
  }
  fun add(samples: java.nio.ShortBuffer, timeUs: Long, rate: Int, channels: Int) {
    require(rate in 8000..384000 && channels in 1..32)
    val offset = timeUs - originUs
    if (offset !in -60000000L..60000000L) return
    var frame = 0L
    while (samples.remaining() >= channels) {
      val position = offset * rate + frame++ * 1000000
      var value = 0
      repeat(channels) { value += samples.get().toInt() }
      if (position < 0) continue
      val target = (position * 2 / (125L * rate)).toInt()
      if (target >= count) break
      if (target != bin) {
        flush()
        bin = target
      }
      sum += value
      n += channels
      if (rate < 16000 && bin + 1 < count) bytes.putShort(44 + 2*(bin+1), (value / channels).toShort())
    }
  }
  fun wav(): ByteArray? {
    flush()
    if (!audible) return null
    bytes.put(waveHeader(1,16000,count*2))
    return bytes.array()
  }
}
