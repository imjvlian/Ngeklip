package expo.modules.nativevideo

import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import org.junit.Assert.*
import org.junit.Test

class CatalogAudioTest {
  private val data = ByteArray(72000) { it.toByte() }
  private val digest = MessageDigest.getInstance("SHA-256").digest(data).joinToString("") { "%02x".format(it) }
  @Test fun acceptsCompleteStreamAndRechecksCache() {
    val copy = ByteArrayOutputStream()
    verifyCatalogAudio(data.inputStream(),data.size,digest,copy)
    assertArrayEquals(data,copy.toByteArray())
    verifyCatalogAudio(copy.toByteArray().inputStream(),data.size,digest)
  }
  @Test fun rejectsChangedTruncatedAndOversizedDownloads() {
    for (size in listOf(data.size-1,data.size+1,25*1024*1024)) {
      assertThrows(IllegalArgumentException::class.java) { verifyCatalogAudio(data.inputStream(),size,digest) }
    }
    data[0]=42
    assertThrows(IllegalArgumentException::class.java) { verifyCatalogAudio(data.inputStream(),data.size,digest) }
  }
}
