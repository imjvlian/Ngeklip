package expo.modules.nativevideo

import android.graphics.Bitmap
import android.opengl.GLES20
import android.opengl.GLUtils
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.UnstableApi
import java.nio.ByteBuffer

// The atlas and inference stay on the export worker. Only the downscaled PiP
// reaches the CPU. Reuse the tile texture as the final matte after readback.
@UnstableApi
internal class PersonTile(private val index: Int, private val count: Int) : AutoCloseable {
  private val width = 144
  private val height = 256
  private val viewport = IntArray(4)
  private val framebuffer = IntArray(1)
  private val frame = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
  private val bytes = ByteBuffer.allocateDirect(frame.byteCount)
  private var processor: PersonMask? = null
  private var texture = 0
  private var fbo = 0
  private val downsample = GlProgram(
    """
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        gl_Position = vec4(position, 0.0, 1.0);
        vec2 p = position * 0.5 + 0.5;
        uv = vec2(($index.0 + p.x) / $count.0, 1.0 - p.y);
      }
    """,
    """
      precision highp float;
      varying vec2 uv;
      uniform sampler2D atlas;
      void main() { gl_FragColor = vec4(texture2D(atlas,uv).rgb,1.0); }
    """
  ).apply {
    setBufferAttribute("position", floatArrayOf(-1f,-1f,1f,-1f,-1f,1f,1f,1f), 2)
  }

  fun update(atlas: Int): Int {
    GLES20.glGetIntegerv(GLES20.GL_FRAMEBUFFER_BINDING, framebuffer, 0)
    GLES20.glGetIntegerv(GLES20.GL_VIEWPORT, viewport, 0)
    try {
      if (texture == 0) texture = GlUtil.createTexture(width, height, false)
      if (fbo == 0) fbo = GlUtil.createFboForTexture(texture)
      GlUtil.focusFramebufferUsingCurrentContext(fbo, width, height)
      downsample.use()
      downsample.setSamplerTexIdUniform("atlas", atlas, 0)
      downsample.bindAttributesAndUniforms()
      GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
      bytes.clear()
      // The vertex shader reverses y so the first row in memory is the top.
      GLES20.glReadPixels(0, 0, width, height, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, bytes)
      GlUtil.checkGlError()
    } finally {
      GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, framebuffer[0])
      GLES20.glViewport(viewport[0], viewport[1], viewport[2], viewport[3])
    }
    bytes.rewind()
    frame.copyPixelsFromBuffer(bytes)
    val detector = processor ?: PersonMask().also { processor = it }
    val matte = detector.process(frame)
    try {
      GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
      GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texture)
      GLUtils.texSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, 0, matte)
      GlUtil.checkGlError()
    } finally {
      matte.recycle()
    }
    return texture
  }

  override fun close() {
    frame.recycle()
    runCatching { processor?.close() }
    runCatching { downsample.delete() }
    if (fbo != 0) runCatching { GlUtil.deleteFbo(fbo) }
    if (texture != 0) runCatching { GlUtil.deleteTexture(texture) }
  }
}
