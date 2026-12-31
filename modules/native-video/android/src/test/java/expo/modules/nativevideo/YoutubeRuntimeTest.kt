package expo.modules.nativevideo

import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class YoutubeRuntimeTest {
  @get:Rule val temp = TemporaryFolder()

  private fun archive(vararg files: Pair<String,String>): File {
    val file = temp.newFile()
    ZipOutputStream(file.outputStream()).use { zip ->
      for ((path, content) in files) {
        zip.putNextEntry(ZipEntry(path))
        zip.write(content.toByteArray())
        zip.closeEntry()
      }
    }
    return file
  }

  @Test fun materializesAliasesAndReplacesIncompleteInstall() {
    val folder = temp.newFolder()
    File(folder, "incomplete").writeText("old")
    val library = "x".repeat(256)
    unpackYoutubeLibraries(archive(
      "usr/lib/a.so" to "b.so",
      "usr/lib/b.so" to "sub/c.so",
      "usr/lib/sub/c.so" to library,
      "usr/etc/cert" to "ok"
    ), folder)
    assertEquals(library, File(folder, "usr/lib/a.so").readText())
    assertFalse(File(folder, "incomplete").exists())
    assertEquals("ok", File(folder, "usr/etc/cert").readText())
  }

  @Test fun rejectsTraversalMissingAndCircularAliasesWithoutReplacingInstall() {
    val folder = temp.newFolder()
    val marker = File(folder, "installed").apply { writeText("ok") }
    for (bad in listOf("usr/../../escape" to "x", "usr/lib/a.so" to "../other",
        "usr/lib/a.so" to "missing.so", "usr/lib/a.so" to "a.so")) {
      assertThrows(IllegalArgumentException::class.java) { unpackYoutubeLibraries(archive(bad),folder) }
      assertEquals("ok", marker.readText())
    }
  }
}
