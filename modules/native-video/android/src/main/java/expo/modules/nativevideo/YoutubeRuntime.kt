package expo.modules.nativevideo

import android.content.Context
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import java.io.File
import java.util.UUID
import java.util.zip.ZipFile

// Only for the two trusted 0.18.1 archives shipped inside the APK. Materialize
// library aliases as ordinary files on devices where symlink creation fails.
internal fun unpackYoutubeLibraries(archive: File, destination: File) {
  val stage = File(destination.parentFile, ".install-" + UUID.randomUUID())
  check(stage.mkdirs())
  try {
    ZipFile(archive).use { zip ->
      val base = stage.canonicalPath + File.separator
      for (entry in zip.entries()) {
        if (entry.isDirectory) continue
        require(entry.name.startsWith("usr/"))
        val output = File(stage, entry.name)
        require(output.canonicalPath.startsWith(base) && !output.exists())
        output.parentFile!!.mkdirs()
        var source = entry
        // In these archives the only sub-128-byte .so files are relative
        // aliases. Resolve them inside the zip, never on the filesystem.
        val visited = mutableSetOf<String>()
        while (source.name.startsWith("usr/lib/") && ".so" in source.name && source.size in 1..127L) {
          require(visited.add(source.name))
          val target = zip.getInputStream(source).use { it.readBytes().toString(Charsets.UTF_8) }
          require(target.matches(Regex("[a-zA-Z0-9_+./-]+")) && ".." !in target && !target.startsWith("/"))
          source = requireNotNull(zip.getEntry(source.name.substringBeforeLast('/') + "/" + target))
        }
        zip.getInputStream(source).use { input ->
          output.outputStream().use { check(input.copyTo(it) == source.size) }
        }
      }
    }
    check(File(stage, "usr/lib").isDirectory)
    if (destination.exists()) check(destination.deleteRecursively())
    check(stage.renameTo(destination))
  } finally {
    stage.deleteRecursively()
  }
}

// Match the package folders and version markers used by youtubedl-android 0.18.1.
internal fun initYoutubeRuntime(context: Context, ffmpeg: Boolean = false): String? {
  val name = if (ffmpeg) "ffmpeg" else "python"
  val root = File(context.noBackupFilesDir, "youtubedl-android")
  val binary = File(root, "yt-dlp/yt-dlp")
  val native = File(context.applicationInfo.nativeLibraryDir)
  if (!File(native, "lib$name.so").canExecute()) return "ytExecutable"
  val prefs = context.getSharedPreferences("yt-runtime", Context.MODE_PRIVATE)
  val version = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
  fun init() {
    if (ffmpeg) FFmpeg.init(context) else YoutubeDL.init(context)
  }
  var phase = "ytInstall"
  try {
    if (!ffmpeg && (prefs.getLong("installed", -1L) != version || binary.length() == 0L)) {
      phase = "ytScript"
      check(binary.parentFile!!.isDirectory || binary.parentFile!!.mkdirs())
      val temp = File(binary.parentFile, "yt-dlp.new")
      context.resources.openRawResource(R.raw.ytdlp).use { input ->
        temp.outputStream().use { check(input.copyTo(it) > 0) }
      }
      check(temp.renameTo(binary))
      prefs.edit().putLong("installed", version).apply()
    }
    phase = "ytInstall"
    try {
      init()
      return null
    } catch (_: LinkageError) {
      // The wrapper's archive reader may not load on this Android version.
    } catch (_: Exception) {
      // Retry once with the platform ZIP reader.
    }
    val archive = File(native, "lib$name.zip.so")
    val folder = File(root, "packages/$name")
    if (archive.isFile) {
      unpackYoutubeLibraries(archive, folder)
    } else {
      phase = "ytArchive"
      val temp = File.createTempFile("yt-runtime-", ".zip", context.cacheDir)
      try {
        ZipFile(context.applicationInfo.sourceDir).use { apk ->
          val entry = requireNotNull(apk.getEntry("lib/arm64-v8a/" + archive.name))
          apk.getInputStream(entry).use { input -> temp.outputStream().use { input.copyTo(it) } }
        }
        phase = "ytInstall"
        unpackYoutubeLibraries(temp, folder)
      } finally { temp.delete() }
    }
    context.getSharedPreferences("youtubedl-android", Context.MODE_PRIVATE)
      .edit().putString(name + "LibVersion", archive.length().toString()).apply()
    phase = "ytRetry"
    init()
    return null
  } catch (_: LinkageError) {
    return "ytLink"
  } catch (e: Exception) {
    return if (youtubeFailure(e.message.orEmpty()) == "space" || "ENOSPC" in e.message.orEmpty()) "space" else phase
  }
}
