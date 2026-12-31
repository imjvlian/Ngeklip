package expo.modules.nativevideo

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.opengl.GLES20
import androidx.annotation.RequiresApi
import androidx.media3.common.VideoFrameProcessingException
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BaseGlShaderProgram

// Coordinates run from the top left to the bottom right of the output canvas.
// Both pipelines consume the same fragment math. Only sampling and output differ.
private fun VideoPreset.body() = when (this) {
  VideoPreset.VHS -> """
    float line = floor(p.y * 288.0);
    float jitter = rnd(vec2(line, tick)) - 0.5;
    float seam = 1.0 - smoothstep(0.0, 0.05, abs(p.y - fract(t * 0.21)));
    vec2 q = p + vec2(k * (jitter * 0.009 + seam * 0.034), 0.0);
    vec3 c = pixel(q);
    c.r = pixel(q + vec2(0.006 * k, 0.0)).r;
    c.b = pixel(q - vec2(0.006 * k, 0.0)).b;
    return c * (1.0 - k * 0.14 * fract(line * 0.5)) + k * (0.09 * jitter + 0.06 * seam);
  """
  VideoPreset.GRAIN -> """
    vec2 cell = floor(p * vec2(480.0, 854.0));
    float grain = rnd(cell + vec2(tick, 0.0)) + rnd(cell.yx + vec2(0.0, tick + 17.0)) - 1.0;
    return pixel(p) + grain * k * 0.25;
  """
  VideoPreset.OLD_TV -> """
    vec2 q = p + d * dot(d,d) * 0.16 * k;
    vec3 c = pixel(q);
    float flicker = rnd(vec2(tick, 9.0));
    float l = dot(c, luma) * (0.77 + 0.11 * sin(q.y * 800.0) + 0.1 * flicker);
    return mix(c, vec3(l) * vec3(1.03, 1.0, 0.88), k);
  """
  VideoPreset.GLITCH -> """
    float band = rnd(vec2(floor(p.y * 34.0), floor(t * 12.0)));
    float offset = (band - 0.5) * k * 0.28 * step(0.68, band);
    vec2 q = vec2(fract(p.x + offset), p.y);
    vec3 c = pixel(q);
    c.g = pixel(q - vec2(offset * 0.42, 0.0)).g;
    return c;
  """
  VideoPreset.RGB_SPLIT -> """
    vec2 shift = vec2(0.023 * k, 0.0);
    return vec3(pixel(p + shift).r, pixel(p).g, pixel(p - shift).b);
  """
  VideoPreset.PIXELATE -> """
    vec2 cell = vec2(1.0, 0.5625) * (0.004 + k * 0.067);
    return mix(pixel(p), pixel((floor(p / cell) + 0.5) * cell), smoothstep(0.0, 0.15, k));
  """
  VideoPreset.SHAKE -> """
    vec2 shift = vec2(sin(t * 42.0) + sin(t * 71.0), cos(t * 55.0) + sin(t * 29.0));
    return pixel(0.5 + d / (1.0 + k * 0.16) + k * shift * vec2(0.032, 0.018));
  """
  VideoPreset.PULSE -> """
    float beat = 0.5 - 0.5 * cos(t * 12.56637);
    return pixel(0.5 + d / (1.0 + beat * k * 0.17));
  """
  VideoPreset.ZOOM_PUNCH -> """
    float punch = smoothstep(0.0, 0.13, phase) * (1.0 - smoothstep(0.13, 1.0, phase));
    return pixel(0.5 + d / (1.0 + k * punch * 0.65));
  """
  VideoPreset.BLOOM -> """
    vec2 x = vec2(0.009, 0.0);
    vec2 y = vec2(0.0, 0.005);
    vec3 a = bright(p-x) + bright(p+x) + bright(p-y) + bright(p+y);
    vec3 b = bright(p-x-y) + bright(p-x+y) + bright(p+x-y) + bright(p+x+y);
    vec3 c = pixel(p);
    return c + (1.0 - c) * (a + b) * k * 0.14;
  """
  VideoPreset.VIGNETTE -> """
    return pixel(p) * (1.0 - k * 0.94 * smoothstep(0.24, 0.71, length(d)));
  """
  VideoPreset.BARS -> """
    return pixel(p) * (1.0 - step(0.5 - 0.19 * k, abs(d.y)));
  """
  VideoPreset.FLASH -> """
    float hit = smoothstep(0.0, 0.08, phase) * (1.0 - smoothstep(0.08, 1.0, phase));
    return mix(pixel(p), vec3(1.0), k * hit);
  """
  VideoPreset.HIT_SHAKE -> """
    float impact = k * (1.0 - phase) * (1.0 - phase);
    vec2 offset = vec2(sin(t * 81.0), cos(t * 67.0)) * vec2(0.067, 0.038);
    return pixel(0.5 + d / (1.0 + impact * 0.27) + impact * offset);
  """
  VideoPreset.SPEED_LINES -> """
    float theta = atan(d.y, d.x + 0.00001);
    float angle = floor((theta + 3.142) * 61.0);
    float streak = rnd(vec2(angle, 11.0));
    float speed = 0.04 * sin(t * 19.0 + angle);
    float ray = smoothstep(0.4 + speed, 0.63 + speed, length(d) + streak * 0.18);
    return mix(pixel(p), vec3(1.0), k * step(0.68, streak) * ray * streak);
  """
  VideoPreset.BLUR -> """
    vec2 x = vec2(0.013 * k, 0.0);
    vec2 y = vec2(0.0, 0.0073125 * k);
    vec3 sides = pixel(p-x) + pixel(p+x) + pixel(p-y) + pixel(p+y);
    vec3 corners = pixel(p-x-y) + pixel(p+x-y) + pixel(p-x+y) + pixel(p+x+y);
    return (4.0 * pixel(p) + 2.0 * sides + corners) / 16.0;
  """
  VideoPreset.MOTION_BLUR -> """
    vec2 v = vec2(0.009, 0.001) * k;
    vec3 c = pixel(p);
    c += pixel(p-v) + pixel(p+v);
    c += pixel(p-2.0*v) + pixel(p+2.0*v);
    c += pixel(p-3.0*v) + pixel(p+3.0*v);
    c += pixel(p-4.0*v) + pixel(p+4.0*v);
    return c / 9.0;
  """
}

private fun shaderBody(presets: Set<VideoPreset>) = """
  uniform vec4 params;
  const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
  float rnd(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec3 bright(vec2 p) {
    vec3 c = pixel(p);
    return c * smoothstep(0.52, 0.95, dot(c, luma));
  }
  vec3 processPixel(vec2 p) {
    float k = params.x;
    if (k <= 0.0) return pixel(p);
    float t = params.y;
    float phase = params.z;
    float tick = floor(t * 24.0);
    vec2 d = p - 0.5;
    ${presets.joinToString("\n") { "if (params.w == ${it.ordinal}.0) { ${it.body()} }" }}
    return pixel(p);
  }
"""

@RequiresApi(33)
internal class VideoEffectPreview {
  // Cache one shader per preset on this view and vary only its uniforms per frame.
  private val shaders = mutableMapOf<VideoPreset, RuntimeShader>()
  private val params = FloatArray(4)

  fun compose(
    input: RenderEffect?, effects: List<VideoEffectWindow>, ms: Long, width: Int, height: Int
  ): RenderEffect? {
    if (width <= 0 || height <= 0) return input
    var result = input
    for (window in effects) {
      if (!window.active(ms)) continue
      val shader = shaders.getOrPut(window.preset) {
        RuntimeShader("""
          uniform shader sourceImage;
          uniform float2 extent;
          float3 pixel(float2 p) {
            return float3(sourceImage.eval(clamp(p * extent, float2(0.5), extent - 0.5)).rgb);
          }
          ${shaderBody(setOf(window.preset)).replace("vec","float")}
          half4 main(float2 xy) {
            return half4(clamp(processPixel(xy / extent), 0.0, 1.0), 1.0);
          }
        """)
      }
      window.uniforms(ms, params)
      shader.setFloatUniform("extent", width.toFloat(), height.toFloat())
      shader.setFloatUniform("params", params)
      val next = RenderEffect.createRuntimeShaderEffect(shader,"sourceImage")
      result = if (result == null) next else RenderEffect.createChainEffect(next, result)
    }
    return result
  }
}

@UnstableApi
internal class VideoEffectProgram(
  private val effects: List<VideoEffectWindow>,
  private val slot: Int,
  presets: Set<VideoPreset>,
  hdr: Boolean
) : BaseGlShaderProgram(hdr, 1) {
  private val params = FloatArray(4)
  private val program = GlProgram(
    """
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        gl_Position = vec4(position,0.0,1.0);
        uv = 0.5 + position * vec2(0.5, -0.5);
      }
    """,
    """
      precision highp float;
      varying vec2 uv;
      uniform sampler2D sourceImage;
      vec3 pixel(vec2 p) {
        return texture2D(sourceImage,clamp(vec2(p.x,1.0-p.y),0.0,1.0)).rgb;
      }
      ${shaderBody(presets)}
      void main() {
        gl_FragColor = vec4(clamp(processPixel(uv),0.0,1.0),1.0);
      }
    """
  ).apply {
    setBufferAttribute("position",floatArrayOf(-1f,-1f,1f,-1f,-1f,1f,1f,1f),2)
  }

  override fun configure(inputWidth:Int,inputHeight:Int) = Size(inputWidth,inputHeight)

  override fun drawFrame(inputTexId:Int,presentationTimeUs:Long) {
    val ms = presentationTimeUs / 1000
    val active = effects.effectAt(slot,ms)
    if (active == null) params.fill(0f) else active.uniforms(ms,params)
    try {
      program.use()
      program.setSamplerTexIdUniform("sourceImage",inputTexId,0)
      program.setFloatsUniform("params",params)
      program.bindAttributesAndUniforms()
      GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP,0,4)
      GlUtil.checkGlError()
    } catch (error:GlUtil.GlException) {
      throw VideoFrameProcessingException(error,presentationTimeUs)
    }
  }

  override fun release() {
    try { program.delete() } finally { super.release() }
  }
}
