package expo.modules.nativevideo

import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

// A fresh, random 128-bit transfer code is displayed on the sending device.
// It is never derived from the account password, persisted or bridged to JS.
internal object KeyTransfer {
  private val random = SecureRandom()
  fun newCode() = ByteArray(16).also { random.nextBytes(it) }
  fun hex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it) }
  private fun parse(hex: String): ByteArray {
    require(hex.length % 2 == 0 && hex.all { it in "0123456789abcdefABCDEF" })
    return ByteArray(hex.length/2) { i -> hex.substring(i*2,i*2+2).toInt(16).toByte() }
  }
  fun readCode(input: CharSequence): ByteArray {
    val clean = input.filterNot { it == ' ' || it == '-' }.toString()
    require(clean.length == 32)
    return parse(clean)
  }
  private fun aad(account: String, provider: AiProvider): ByteArray {
    require(java.util.UUID.fromString(account).toString() == account)
    return "Ngeklip/transfer/v1/$account/${provider.id}".toByteArray()
  }
  fun seal(token: ByteArray, account: String, provider: AiProvider, code: ByteArray): String {
    require(code.size==16 && token.size in 8..1024)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    val nonce = ByteArray(12).also { random.nextBytes(it) }
    cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(code,"AES"), GCMParameterSpec(128,nonce))
    cipher.updateAAD(aad(account,provider))
    return hex(nonce + cipher.doFinal(token))
  }
  fun open(data: String, account: String, provider: AiProvider, code: ByteArray): ByteArray {
    require(code.size==16 && data.length in 72..2104)
    val bytes = parse(data)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(code,"AES"), GCMParameterSpec(128,bytes,0,12))
    cipher.updateAAD(aad(account,provider))
    val token = cipher.doFinal(bytes,12,bytes.size-12)
    if(token.any { it.toInt() !in 33..126 }) {
      token.fill(0)
      throw IllegalArgumentException()
    }
    return token
  }
}
