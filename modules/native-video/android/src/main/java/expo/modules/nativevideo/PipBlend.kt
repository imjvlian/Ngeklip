package expo.modules.nativevideo

import android.opengl.GLES20
import androidx.media3.common.OverlaySettings
import androidx.media3.common.VideoCompositorSettings
import androidx.media3.common.VideoFrameProcessingException
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BaseGlShaderProgram
import androidx.media3.effect.StaticOverlaySettings
import org.json.JSONObject
import kotlin.math.cos
import kotlin.math.sin

internal data class PipStyle(val shape: String, val size: Double, val blend: String) {
  init {
    require(shape in setOf("none","circle","square","oval"))
    require(size in 0.2..1.0)
    require(blend in setOf("normal","multiply","screen","overlay","difference"))
  }
  val active get() = shape != "none" || blend != "normal"
}

internal fun JSONObject.pipStyle() = PipStyle(
  optString("mask","none"), optDouble("maskSize",1.0), optString("blend","normal")
)

// Keep synchronized inputs in separate horizontal tiles until the final blend.
// Media3 puts the main sequence last and the topmost PiP first.
@UnstableApi
internal class TileLayout(private val width: Int, private val count: Int) : VideoCompositorSettings {
  override fun getOutputSize(inputSizes: List<Size>) = Size(width * count, width * 16 / 9)
  private val slots = List(count) { i ->
    StaticOverlaySettings.Builder().setBackgroundFrameAnchor((2f * i + 1) / count - 1, 0f).build()
  }
  override fun getOverlaySettings(inputId: Int, presentationTimeUs: Long): OverlaySettings = slots[inputId]
}

@UnstableApi
internal class PipBlend(private val width: Int, private val layers: List<PictureInPicture>, hdr: Boolean) :
  BaseGlShaderProgram(hdr, 1) {
  private val height = width * 16 / 9
  private val count = layers.size + 1

  private fun layerCode(i: Int, style: PipStyle): String {
    val blend = when (style.blend) {
      "multiply" -> "base * top"
      "screen" -> "base + top - base * top"
      "difference" -> "abs(base - top)"
      "overlay" -> "mix(2.0*base*top, 1.0-2.0*(1.0-base)*(1.0-top), step(vec3(0.5),base))"
      else -> "top"
    }
    val distance = when (style.shape) {
      "circle" -> "length(q * vec2(1.0,16.0/9.0))"
      "oval" -> "length(q)"
      "square" -> "max(abs(q.x),abs(q.y)*16.0/9.0)"
      else -> "max(abs(q.x),abs(q.y))"
    }
    val radius = if (style.shape == "none") 0.5 else style.size / 2
    return """
      uniform vec4 pose$i;
      uniform vec2 angle$i;
      vec3 paint$i(vec3 base) {
        if (pose$i.w <= 0.0) return base;
        vec2 d = (uv - pose$i.xy) * vec2(1.0,16.0/9.0);
        vec2 q = mat2(angle$i.x,angle$i.y,-angle$i.y,angle$i.x) * d;
        q *= vec2(1.0,9.0/16.0) / pose$i.z;
        float edge = $distance;
        float aa = 0.75 / ($width.0 * pose$i.z);
        float coverage = 1.0-smoothstep($radius-aa,$radius+aa,edge);
        if (coverage <= 0.0) return base;
        vec3 top = tile($i.0, q+0.5);
        return mix(base, $blend, coverage * pose$i.w);
      }
    """
  }

  private val program = GlProgram(
    """
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        gl_Position = vec4(position, 0.0, 1.0);
        uv = (position + 1.0) * 0.5;
      }
    """,
    """
      precision highp float;
      varying vec2 uv;
      uniform sampler2D atlas;
      vec3 tile(float index, vec2 p) {
        vec2 margin = 0.5 / vec2($width.0,$height.0);
        p = clamp(p, margin, 1.0-margin);
        return texture2D(atlas,vec2((index+p.x)/$count.0,p.y)).rgb;
      }
      ${layers.mapIndexed { i, layer -> layerCode(i,layer.style) }.joinToString("\n")}
      void main() {
        vec3 base = tile(${layers.size}.0,uv);
        ${layers.indices.reversed().joinToString("\n") { "base = paint$it(base);" }}
        gl_FragColor = vec4(base,1.0);
      }
    """
  ).apply {
    setBufferAttribute("position", floatArrayOf(-1f,-1f,1f,-1f,-1f,1f,1f,1f),2)
  }

  override fun configure(inputWidth: Int, inputHeight: Int) = Size(width,height)

  override fun drawFrame(inputTexId: Int, presentationTimeUs: Long) {
    try {
      program.use()
      program.setSamplerTexIdUniform("atlas",inputTexId,0)
      val ms = presentationTimeUs / 1000
      layers.forEachIndexed { i, layer ->
        val frame = layer.motion.at(ms-layer.span.offset,layer.span.source.duration)
        val alpha = if (layer.span.isVisible(ms)) frame.opacity else 0f
        val angle = Math.toRadians(frame.rotation.toDouble())
        program.setFloatsUniform("pose$i",floatArrayOf(frame.x,1f-frame.y,frame.scale,alpha))
        program.setFloatsUniform("angle$i",floatArrayOf(cos(angle).toFloat(),sin(angle).toFloat()))
      }
      program.bindAttributesAndUniforms()
      GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP,0,4)
      GlUtil.checkGlError()
    } catch (error: GlUtil.GlException) {
      throw VideoFrameProcessingException(error,presentationTimeUs)
    }
  }

  override fun release() {
    try { program.delete() } finally { super.release() }
  }
}
