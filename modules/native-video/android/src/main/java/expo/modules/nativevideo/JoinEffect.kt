package expo.modules.nativevideo

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.opengl.GLES20
import android.os.Build
import androidx.media3.common.VideoFrameProcessingException
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BaseGlShaderProgram
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.roundToInt

private val styles = setOf("fade","dissolve","slide","wipe","zoom","flash","blur","spin")

internal class JoinWindow(json: JSONObject) {
  val cut = json.getLong("cut")
  val half = json.getLong("half")
  val effect = json.getString("effect")

  init {
    require(effect in styles && half in 1L..1000L && cut >= half && cut <= Long.MAX_VALUE-half)
  }

  fun at(ms: Long): JoinFrame? {
    if (ms <= cut-half || ms >= cut+half) return null
    return JoinFrame(effect,(ms-cut).toFloat()/half.toFloat())
  }
}

// Signed distance from the edit, -1 to 1. No overlap or retiming of sources.
// Both Android preview and the export shader use this easing and geometry.
internal class JoinFrame(effect: String, distance: Float) {
  private val side = if (distance < 0f) -1f else 1f
  private val t = (1f-abs(distance)).coerceIn(0f,1f)
  private val amount = t*t*(3f-2f*t)
  val x = if (effect == "slide") side*amount else 0f
  val wipe = if (effect == "wipe") side*amount else 0f
  val scale = when (effect) {
    "zoom" -> 1f+amount*.65f
    "spin" -> 1f+amount*.5f
    "blur" -> 1f+amount*.12f
    else -> 1f
  }
  val degrees = if (effect == "spin") -side*amount*72f else 0f
  val blur = if (effect == "blur" && Build.VERSION.SDK_INT >= 31) amount*.012f else 0f
  val flash = effect == "flash"
  val dissolve = if (effect == "dissolve") amount else 0f
  val mix = when(effect) {
    "fade","flash","blur","spin","zoom" -> amount
    else -> 0f
  }

  fun before(canvas: Canvas, w: Float, h: Float) {
    canvas.drawColor(Color.BLACK)
    if (wipe < 0f) canvas.clipRect(-wipe*w,0f,w,h)
    if (wipe > 0f) canvas.clipRect(0f,0f,(1f-wipe)*w,h)
    canvas.translate(w*x,0f)
    canvas.rotate(degrees,w/2,h/2)
    canvas.scale(scale,scale,w/2,h/2)
  }

  fun after(canvas: Canvas, w: Float, h: Float, paint: Paint) {
    if (mix > 0f) {
      val c = if (flash) 255 else 0
      canvas.drawARGB((mix*255).roundToInt(),c,c,c)
    }
    if (dissolve > 0f) {
      for (i in 0 until 576) {
        if ((i*173+37)%576 < dissolve*576) {
          val col = i%18
          val row = i/18
          canvas.drawRect(col*w/18,row*h/32,(col+1)*w/18,(row+1)*h/32,paint)
        }
      }
    }
  }
}

@UnstableApi
internal class JoinProgram(private val windows: List<JoinWindow>, hdr: Boolean) : BaseGlShaderProgram(hdr,1) {
  private val program = GlProgram(
    """
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        gl_Position = vec4(position,0.0,1.0);
        uv = .5*(position+1.0);
      }
    """,
    """
      precision highp float;
      varying vec2 uv;
      uniform sampler2D imageTex;
      uniform vec4 motion;
      uniform vec4 shade;
      void main() {
        vec2 p = vec2(uv.x,1.0-uv.y);
        float i = floor(p.x*18.0)+18.0*floor(p.y*32.0);
        if (p.x < -motion.w || p.x >= 1.0-motion.w || mod(i*173.0+37.0,576.0)<shade.z*576.0) {
          gl_FragColor = vec4(0.0,0.0,0.0,1.0);
          return;
        }
        p -= vec2(.5+motion.x,.5);
        p.y *= 16.0/9.0;
        float c = cos(motion.z);
        float s = sin(motion.z);
        p = mat2(c,-s,s,c)*p/motion.y;
        p = vec2(p.x,-p.y*9.0/16.0)+.5;
        vec3 color = vec3(0.0);
        if (min(p.x,p.y)>=0.0 && max(p.x,p.y)<=1.0) {
          color = texture2D(imageTex,p).rgb;
          if (shade.w>0.0) {
            vec2 d = shade.w*vec2(1.0,9.0/16.0);
            color *= 4.0;
            for (int a=-1; a<=1; a++) {
              for (int b=-1; b<=1; b++) {
                if (a!=0 || b!=0) color += texture2D(imageTex,p+vec2(float(a),float(b))*d).rgb;
              }
            }
            color /= 12.0;
          }
        }
        gl_FragColor = vec4(mix(color,vec3(shade.y),shade.x),1.0);
      }
    """
  ).apply {
    setBufferAttribute("position",floatArrayOf(-1f,-1f,1f,-1f,-1f,1f,1f,1f),2)
  }

  private val idle = JoinFrame("fade",1f)
  override fun configure(inputWidth: Int,inputHeight: Int) = Size(inputWidth,inputHeight)

  override fun drawFrame(inputTexId: Int,presentationTimeUs: Long) {
    val time = presentationTimeUs/1000
    val f = windows.firstNotNullOfOrNull { it.at(time) } ?: idle
    try {
      program.use()
      program.setSamplerTexIdUniform("imageTex",inputTexId,0)
      program.setFloatsUniform("motion",floatArrayOf(f.x,f.scale,Math.toRadians(f.degrees.toDouble()).toFloat(),f.wipe))
      program.setFloatsUniform("shade",floatArrayOf(f.mix,if(f.flash) 1f else 0f,f.dissolve,f.blur))
      program.bindAttributesAndUniforms()
      GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP,0,4)
      GlUtil.checkGlError()
    } catch(error: GlUtil.GlException) {
      throw VideoFrameProcessingException(error,presentationTimeUs)
    }
  }

  override fun release() {
    try { program.delete() } finally { super.release() }
  }
}
