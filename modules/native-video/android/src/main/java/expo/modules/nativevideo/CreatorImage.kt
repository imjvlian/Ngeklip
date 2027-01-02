@file:Suppress("DEPRECATION")
package expo.modules.nativevideo

import android.content.Context
import android.graphics.*
import android.net.Uri
import java.io.File
import kotlin.math.*

// Convert the selected asset once. A single bounded PNG per layer keeps
// project retention and offline export identical to an ordinary picture.
internal fun creatorImage(context: Context, kind: String, value: String): Map<String, Any> {
  val output = mutableMapOf<String, Any>()
  val result = if (kind == "png") {
    val uri = Uri.parse(value)
    require(uri.scheme == "file")
    val source = File(requireNotNull(uri.path)).canonicalFile
    require(source.parentFile == File(context.cacheDir, "ngeklip-catalog-visual").canonicalFile &&
      source.length() in 46..4_194_304L)
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(source.path, bounds)
    require(bounds.outMimeType == "image/png" && bounds.outWidth in 1..1280 && bounds.outHeight in 1..1280)
    output["aspect"] = bounds.outWidth.toDouble()/bounds.outHeight
    requireNotNull(BitmapFactory.decodeFile(source.path))
  } else if (kind == "gif") {
    val uri = Uri.parse(value)
    require(uri.scheme == "file")
    val source = File(requireNotNull(uri.path)).canonicalFile
    require(source.path.startsWith(context.cacheDir.canonicalPath + File.separator) &&
      source.length() in 1..4_194_304L)
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(source.path, bounds)
    require(bounds.outMimeType == "image/gif" && bounds.outWidth in 1..1280 && bounds.outHeight in 1..1280)
    val movie = requireNotNull(Movie.decodeFile(source.path))
    val duration = movie.duration()
    require(duration in 1..6000 && movie.width() in 1..1280 && movie.height() in 1..1280)
    val count = ((duration+99)/100).coerceIn(2,48)
    val cols = ceil(sqrt(count.toDouble())).toInt()
    val rows = (count+cols-1)/cols
    val scale = min(1f, min(240f, sqrt(2_000_000f / (cols*rows))) / max(movie.width(),movie.height()))
    val w = max(1,(movie.width()*scale).roundToInt())
    val h = max(1,(movie.height()*scale).roundToInt())
    output["sprite"] = mapOf("duration" to duration, "cols" to cols, "count" to count)
    output["aspect"] = w.toDouble()/h
    Bitmap.createBitmap(cols*w, rows*h, Bitmap.Config.ARGB_8888).also { bitmap ->
      val canvas = Canvas(bitmap)
      for (i in 0 until count) {
        movie.setTime(i * duration / count)
        canvas.save()
        canvas.translate((i%cols*w).toFloat(), (i/cols*h).toFloat())
        canvas.clipRect(0,0,w,h)
        canvas.scale(w.toFloat()/movie.width(), h.toFloat()/movie.height())
        movie.draw(canvas,0f,0f)
        canvas.restore()
      }
    }
  } else {
    require(kind == "emoji" || kind == "sticker")
    require(value.length in 1..16)
    output["aspect"] = 1.0
    Bitmap.createBitmap(384,384,Bitmap.Config.ARGB_8888).also { bitmap ->
      val canvas = Canvas(bitmap)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        color = Color.WHITE
        textSize = 280f
      }
      if (kind == "sticker") {
        val path = Path()
        for (i in 0 until 28) {
          val angle = Math.PI*i/14
          val r = if (i%2==0) 184f else 151f
          val x = 192f+cos(angle).toFloat()*r
          val y = 192f+sin(angle).toFloat()*r
          if (i==0) path.moveTo(x,y) else path.lineTo(x,y)
        }
        path.close()
        canvas.rotate(-9f,192f,192f)
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 10f
        paint.strokeJoin = Paint.Join.ROUND
        canvas.drawPath(path,paint)
        paint.style = Paint.Style.FILL
        paint.shader = LinearGradient(40f,30f,330f,310f,0xffff4271.toInt(),0xff6726d6.toInt(), Shader.TileMode.CLAMP)
        canvas.drawPath(path,paint)
        paint.shader = null
        paint.typeface = Typeface.create("sans-serif-black", Typeface.BOLD_ITALIC)
        paint.textSize = 96f
        paint.textSize = min(96f, 96f*260f/max(1f,paint.measureText(value)))
        paint.setShadowLayer(2f,4f,6f,0xff241034.toInt())
      }
      canvas.drawText(value,192f,192f-(paint.ascent()+paint.descent())/2,paint)
    }
  }
  try {
    val png = File.createTempFile("creator-", ".png",context.cacheDir)
    try {
      png.outputStream().use { check(result.compress(Bitmap.CompressFormat.PNG,100,it)) }
      output["uri"] = Uri.fromFile(png).toString()
    } catch(e:Exception) {
      png.delete()
      throw e
    }
    return output
  } finally {
    result.recycle()
  }
}
