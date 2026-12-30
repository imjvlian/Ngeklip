package expo.modules.nativevideo

import androidx.media3.common.GlObjectsProvider
import androidx.media3.common.GlTextureInfo
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.PassthroughShaderProgram

// One frame per output interval. Allow sub-millisecond timestamp rounding.
internal class FrameClock(private val fps: Int) {
  private var origin: Long? = null
  private var lastSlot = -1L

  fun accept(timeUs: Long): Boolean {
    val start = origin ?: timeUs.also { origin = it }
    val slot = (timeUs - start + 500L) * fps / 1_000_000L
    if (slot <= lastSlot) return false
    lastSlot = slot
    return true
  }
}

// Avoid buffering a second texture while Media3 waits for other video inputs.
@UnstableApi
internal class FrameLimiter(private val fps: Int) : PassthroughShaderProgram() {
  private var clock = FrameClock(fps)

  override fun queueInputFrame(provider: GlObjectsProvider, texture: GlTextureInfo, timeUs: Long) {
    if (clock.accept(timeUs)) {
      super.queueInputFrame(provider, texture, timeUs)
    } else {
      getInputListener().onInputFrameProcessed(texture)
      getInputListener().onReadyToAcceptInputFrame()
    }
  }

  override fun flush() {
    clock = FrameClock(fps)
    super.flush()
  }

  override fun signalEndOfCurrentInputStream() {
    clock = FrameClock(fps)
    super.signalEndOfCurrentInputStream()
  }
}
