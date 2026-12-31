package expo.modules.nativevideo

import org.junit.Assert.*
import org.junit.Test
import javax.crypto.AEADBadTagException

class AccountCipherTest {
  private val uid = "00000000-0000-4000-8000-000000000001"

  @Test fun twoDevicesRecoverProviderAndSecret() {
    val master = AccountCipher.derive(uid,"dummy test password")
    val second = AccountCipher.derive(uid,"dummy test password")
    val token = "dummy-token".toByteArray()
    for (provider in AiProvider.values() + requireNotNull(AiProvider.find("custom:https://example.org/api/v1"))) {
      val row = AccountCipher.seal(uid,master,provider,token)
      val again = AccountCipher.seal(uid,second,provider,token)
      assertEquals(row["slot"],again["slot"])
      assertNotEquals(row["envelope"],again["envelope"])
      val (target,secret) = AccountCipher.open(uid,second,row.getValue("slot"),row.getValue("envelope"))
      assertEquals(provider.id,target.id)
      assertArrayEquals(token,secret)
    }
  }

  @Test fun rejectsWrongSessionProviderAndTampering() {
    val master = ByteArray(32) { 7 }
    val token = "dummy-token".toByteArray()
    val row = AccountCipher.seal(uid,master,AiProvider.GROQ,token)
    val envelope = row.getValue("envelope")
    val slot = row.getValue("slot")
    val other = AccountCipher.seal(uid,master,AiProvider.OPENAI,token)
    assertThrows(AEADBadTagException::class.java) { AccountCipher.open(uid,ByteArray(32),slot,envelope) }
    assertThrows(AEADBadTagException::class.java) { AccountCipher.open(uid.dropLast(1)+"2",master,slot,envelope) }
    assertThrows(AEADBadTagException::class.java) { AccountCipher.open(uid,master,other.getValue("slot"),envelope) }
    val changed = (if(envelope[0]=='a')"b" else "a")+envelope.drop(1)
    assertThrows(AEADBadTagException::class.java) { AccountCipher.open(uid,master,slot,changed) }
  }
}
