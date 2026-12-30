package expo.modules.nativevideo

import android.content.Context
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.opengl.GLES20
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.media3.common.VideoFrameProcessingException
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BaseGlShaderProgram
import androidx.media3.effect.GlEffect
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import org.json.JSONObject

// The same SDR transform runs on the TextureView and the Media3 input texture.
private const val GRADE = """
  uniform vec4 row0;
  uniform vec4 row1;
  uniform vec4 row2;
  uniform vec2 tones;
  vec4 grade(vec4 pixel) {
    vec4 p = vec4(pixel.rgb, 1.0);
    vec3 c = vec3(dot(row0,p), dot(row1,p), dot(row2,p));
    float luma = dot(c, vec3(0.2126,0.7152,0.0722));
    float shift = tones.x * smoothstep(0.5,1.0,luma)
                + tones.y * (1.0 - smoothstep(0.0,0.5,luma));
    return vec4(clamp(c + vec3(shift),0.0,1.0) * pixel.a, pixel.a);
  }
"""

private fun grade(values: List<Double>) = ColorGrade(values, Build.VERSION.SDK_INT >= 33)

internal class ColorVideoView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var values: List<Double> = emptyList()

  fun applyGrade() {
    val color = values.takeIf { it.isNotEmpty() }?.let(::grade)
    if (Build.VERSION.SDK_INT >= 33) {
      setRenderEffect(color?.let { effect(it) })
    } else {
      val paint = color?.let { Paint().apply { colorFilter = ColorMatrixColorFilter(it.androidMatrix()) } }
      setLayerType(if (paint == null) LAYER_TYPE_NONE else LAYER_TYPE_HARDWARE, paint)
    }
    invalidate()
  }

  @RequiresApi(33)
  private fun effect(color: ColorGrade): RenderEffect {
    val shader = RuntimeShader(
      GRADE.replace("vec", "float") +
        "uniform shader sourceImage; half4 main(float2 xy) { return half4(grade(sourceImage.eval(xy))); }"
    )
    color.rows.forEachIndexed { i, row -> shader.setFloatUniform("row$i", row) }
    shader.setFloatUniform("tones", color.tones)
    return RenderEffect.createRuntimeShaderEffect(shader, "sourceImage")
  }
}

@UnstableApi
internal fun JSONObject.colorEffect(): GlEffect? {
  val values = optJSONArray("colorValues") ?: return null
  val color = grade(List(values.length()) { values.getDouble(it) })
  return GlEffect { _, hdr -> ColorProgram(color, hdr) }
}

@UnstableApi
private class ColorProgram(color: ColorGrade, hdr: Boolean) : BaseGlShaderProgram(hdr, 1) {
  private val program = GlProgram(
    """
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        gl_Position = vec4(position,0.0,1.0);
        uv = 0.5 * (position + 1.0);
      }
    """,
    """
      precision highp float;
      varying vec2 uv;
      uniform sampler2D sourceImage;
      $GRADE
      void main() { gl_FragColor = grade(texture2D(sourceImage,uv)); }
    """
  ).apply {
    setBufferAttribute("position", floatArrayOf(-1f,-1f, 1f,-1f, -1f,1f, 1f,1f), 2)
    color.rows.forEachIndexed { i, row -> setFloatsUniform("row$i", row) }
    setFloatsUniform("tones", color.tones)
  }

  override fun configure(inputWidth: Int, inputHeight: Int) = Size(inputWidth, inputHeight)

  override fun drawFrame(inputTexId: Int, presentationTimeUs: Long) {
    try {
      program.use()
      program.setSamplerTexIdUniform("sourceImage", inputTexId, 0)
      program.bindAttributesAndUniforms()
      GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
      GlUtil.checkGlError()
    } catch (error: GlUtil.GlException) {
      throw VideoFrameProcessingException(error, presentationTimeUs)
    }
  }

  override fun release() {
    try { program.delete() } finally { super.release() }
  }
}
