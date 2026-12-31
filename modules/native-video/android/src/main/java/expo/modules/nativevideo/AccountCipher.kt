package expo.modules.nativevideo

import java.security.SecureRandom
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

internal object AccountCipher {
  private val random = SecureRandom()
  private fun domain(uid: String): String {
    require(UUID.fromString(uid).toString() == uid)
    return "Ngeklip/account/v1/$uid"
  }

  // Each Auth account has a random UUID, independent of its email address.
  fun derive(uid: String, password: String): ByteArray {
    require(password.isNotEmpty())
    val chars = password.toCharArray()
    val spec = PBEKeySpec(chars, domain(uid).toByteArray(), 600000, 256)
    chars.fill(' ')
    return try {
      SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    } finally { spec.clearPassword() }
  }

  private fun subkey(master: ByteArray, label: String): ByteArray {
    require(master.size == 32)
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(master, "HmacSHA256"))
    return mac.doFinal(label.toByteArray())
  }

  private fun slot(master: ByteArray, provider: AiProvider) =
    KeyTransfer.hex(subkey(master, "slot/" + provider.id))

  private fun cipher(mode: Int, uid: String, master: ByteArray, slot: String, packet: ByteArray): Cipher {
    val key = subkey(master, "envelope")
    return try {
      Cipher.getInstance("AES/GCM/NoPadding").apply {
        init(mode, SecretKeySpec(key,"AES"), GCMParameterSpec(128,packet,0,12))
        updateAAD((domain(uid) + "/" + slot).toByteArray())
      }
    } finally { key.fill(0) }
  }

  fun seal(uid: String, master: ByteArray, provider: AiProvider, token: ByteArray): Map<String,String> {
    require(token.size in 8..1024 && token.all { it.toInt() in 33..126 })
    val slot = slot(master,provider)
    val nonce = ByteArray(12).also { random.nextBytes(it) }
    val clear = (provider.id + "\u0000").toByteArray() + token
    return try {
      val data = cipher(Cipher.ENCRYPT_MODE,uid,master,slot,nonce).doFinal(clear)
      mapOf("slot" to slot,"envelope" to KeyTransfer.hex(nonce + data))
    } finally { clear.fill(0) }
  }

  fun open(uid: String, master: ByteArray, slot: String, envelope: String): Pair<AiProvider,ByteArray> {
    require(slot.length == 64 && envelope.length in 74..4096)
    val data = KeyTransfer.parse(envelope)
    val clear = cipher(Cipher.DECRYPT_MODE,uid,master,slot,data).doFinal(data,12,data.size-12)
    try {
      val sep = clear.indexOf(0)
      require(sep in 1..263 && clear.size - sep - 1 in 8..1024)
      val provider = requireNotNull(AiProvider.find(String(clear,0,sep,Charsets.UTF_8)))
      require(slot(master,provider) == slot)
      require((sep+1 until clear.size).all { clear[it].toInt() in 33..126 })
      return provider to clear.copyOfRange(sep+1,clear.size)
    } finally { clear.fill(0) }
  }
}
