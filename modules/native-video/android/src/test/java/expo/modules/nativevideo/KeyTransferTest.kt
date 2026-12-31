package expo.modules.nativevideo

import org.junit.Assert.*
import org.junit.Test
import javax.crypto.AEADBadTagException

class KeyTransferTest {
  private val owner="00000000-0000-4000-8000-000000000001"
  private val provider=AiProvider.ROUTER
  private val token="dummy-test-only".toByteArray()
  @Test fun transferWorksAcrossDevicesWithDifferentLocalKeys() {
    val code=KeyTransfer.newCode()
    val copy=KeyTransfer.readCode(KeyTransfer.hex(code).uppercase().chunked(4).joinToString(" "))
    val data=KeyTransfer.seal(token,owner,provider,code)
    assertNotEquals(data,KeyTransfer.seal(token,owner,provider,code))
    assertArrayEquals(token,KeyTransfer.open(data,owner,provider,copy))
    assertThrows(IllegalArgumentException::class.java) { KeyTransfer.readCode("1234") }
  }
  @Test fun wrongCodeAccountProviderOrDamagedTransferCannotRestore() {
    val code=KeyTransfer.newCode()
    val data=KeyTransfer.seal(token,owner,provider,code)
    val changed=(if(data[0]=='0')"1" else "0")+data.substring(1)
    assertThrows(AEADBadTagException::class.java) { KeyTransfer.open(data,owner,provider,KeyTransfer.newCode()) }
    assertThrows(AEADBadTagException::class.java) { KeyTransfer.open(data,owner.dropLast(1)+"2",provider,code) }
    assertThrows(AEADBadTagException::class.java) { KeyTransfer.open(data,owner,AiProvider.GROQ,code) }
    assertThrows(AEADBadTagException::class.java) { KeyTransfer.open(changed,owner,provider,code) }
  }
}
