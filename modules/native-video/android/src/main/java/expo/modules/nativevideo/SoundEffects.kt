package expo.modules.nativevideo

import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import org.json.JSONObject
import java.nio.ByteBuffer
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp

internal data class SoundSettings(val preset: String, val mix: Float, val noise: String) {
  init {
    require(preset in setOf("clean", "clarity", "bass", "phone", "echo", "room"))
    require(mix in 0f..1f && noise in setOf("off", "soft", "strong"))
  }

  val active get() = noise != "off" || (preset != "clean" && mix > 0f)

  companion object {
    fun parse(json: JSONObject) = SoundSettings(
      json.getString("preset"), json.getDouble("mix").toFloat(), json.getString("noise")
    )
  }
}

// Each channel owns its filter history. A seek starts fresh, never replaying an old echo.
// Use a gentle expander between phrases, not a hard gate that cuts off consonants.
internal class SoundChannel(private val settings: SoundSettings, private val rate: Int) {
  private fun coefficient(hz: Int) = (1.0 - exp(-2 * PI * hz / rate)).toFloat()
  private val rumble = coefficient(75)
  private val bass = coefficient(155)
  private val phoneLow = coefficient(430)
  private val phoneHigh = coefficient(3150)
  private val clarity = coefficient(1600)
  private val decay = exp(-1.0 / (rate * 0.090)).toFloat()
  private val attack = 1f - exp(-1.0 / (rate * 0.002)).toFloat()
  private val threshold = if (settings.noise == "soft") 0.012f else 0.035f
  private val floor = if (settings.noise == "soft") 0.34f else 0.09f
  private val echo = settings.preset == "echo"
  private val delay = when (settings.preset) {
    "echo" -> FloatArray(maxOf(1, rate * 240 / 1000))
    "room" -> FloatArray(maxOf(1, rate * 41 / 1000))
    else -> null
  }
  private var cursor = 0
  private var peak = 0f
  private var level = floor
  private var dc = 0f
  private var low = 0f
  private var high = 0f

  fun process(sample: Float): Float {
    var x = sample
    if (settings.noise != "off") {
      dc += rumble * (sample - dc)
      x -= dc
      peak = maxOf(abs(x), peak * decay)
      val open = ((peak - threshold * 0.4f) / threshold).coerceIn(0f, 1f)
      level += attack * (floor + (1f - floor) * open - level)
      x *= level
    }
    val wet = when (settings.preset) {
      "clarity" -> {
        low += clarity * (x - low)
        x + 0.65f * (x - low)
      }
      "bass" -> {
        low += bass * (x - low)
        x + low * 0.9f
      }
      "phone" -> {
        low += phoneLow * (x - low)
        high += phoneHigh * (x - low - high)
        high * 1.35f
      }
      "echo", "room" -> {
        val buffer = requireNotNull(delay)
        val reflection = buffer[cursor]
        buffer[cursor] = x + reflection * (if (echo) 0.32f else 0.45f)
        if (++cursor == buffer.size) cursor = 0
        x * 0.88f + reflection * (if (echo) 0.45f else 0.30f)
      }
      else -> x
    }
    return (x + (wet - x) * settings.mix).coerceIn(-1f, 1f)
  }
}

// Same PCM processor on the preview audio sink and the export pipeline.
// No extra frames are appended to a cut, even for delay presets.
@UnstableApi
internal class SoundProcessor(private val settings: SoundSettings) : BaseAudioProcessor() {
  private var channels = emptyArray<SoundChannel>()

  override fun onConfigure(format: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
    if (format.encoding != C.ENCODING_PCM_16BIT && format.encoding != C.ENCODING_PCM_FLOAT) {
      throw AudioProcessor.UnhandledAudioFormatException(format)
    }
    return format
  }

  override fun onFlush(metadata: AudioProcessor.StreamMetadata) {
    val format = inputAudioFormat
    channels = Array(format.channelCount.coerceAtLeast(0)) { SoundChannel(settings, format.sampleRate) }
  }

  override fun queueInput(input: ByteBuffer) {
    val output = replaceOutputBuffer(input.remaining())
    val floating = inputAudioFormat.encoding == C.ENCODING_PCM_FLOAT
    check(channels.isNotEmpty())
    while (input.hasRemaining()) {
      for (channel in channels) {
        if (floating) output.putFloat(channel.process(input.float))
        else {
          val scaled = channel.process(input.short / 32768f) * 32768f
          output.putShort(scaled.toInt().coerceIn(-32768, 32767).toShort())
        }
      }
    }
    output.flip()
  }
}
