package expo.modules.nativevideo

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// The file is private, excluded from backup, and authenticated for exactly one provider.
internal class KeyFile(context: Context, private val alias: String) {
  private val store get() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
  private val file = AtomicFile(File(context.noBackupFilesDir, alias))
  private val key get() = store.getKey(alias, null) as? SecretKey

  private fun generate(): SecretKey {
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    generator.init(KeyGenParameterSpec.Builder(alias,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .build())
    return generator.generateKey()
  }

  fun save(token: ByteArray) = synchronized(lock) {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key ?: generate())
    cipher.updateAAD(alias.toByteArray())
    val encrypted = cipher.iv + cipher.doFinal(token)
    check(cipher.iv.size == 12)
    val out = file.startWrite()
    try {
      out.write(encrypted)
      file.finishWrite(out)
    } catch (e: Exception) {
      file.failWrite(out)
      throw e
    }
    check(file.readFully().contentEquals(encrypted))
  }

  fun exists() = file.baseFile.exists()

  fun decrypt(): ByteArray = synchronized(lock) {
    val data = file.readFully()
    require(data.size in 36..1052)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, requireNotNull(key), GCMParameterSpec(128, data, 0, 12))
    cipher.updateAAD(alias.toByteArray())
    return cipher.doFinal(data, 12, data.size - 12)
  }

  fun remove() = synchronized(lock) {
    val ks = store
    if (ks.containsAlias(alias)) ks.deleteEntry(alias)
    file.delete()
    check(!file.baseFile.exists() && !ks.containsAlias(alias))
  }

  private companion object { val lock = Any() }
}

internal class AiVault(context: Context, private val provider: AiProvider) {
  private val local = KeyFile(context,provider.alias)
  private val owner = AccountKeys.current()
  private fun decrypt() = AccountKeys.token(owner,provider) ?: local.decrypt()
  fun save(token: ByteArray) = local.save(token)
  fun sealLocal(uid: String): Map<String,String>? {
    val bytes = try { local.decrypt() } catch (_: java.io.FileNotFoundException) { return null }
    return try { AccountKeys.seal(uid,provider,bytes) } finally { bytes.fill(0) }
  }
  fun status() = synchronized(lock) {
    try {
      decrypt().fill(0)
      "saved"
    } catch (_: java.io.FileNotFoundException) {
      if (local.exists()) "locked" else "empty"
    } catch (_: Exception) { "locked" }
  }

  fun prepareTransfer(account: String, code: ByteArray): String = synchronized(lock) {
    val token = decrypt()
    try { KeyTransfer.seal(token,account,provider,code) } finally { token.fill(0) }
  }

  fun receiveTransfer(account: String, code: ByteArray, data: String) = synchronized(lock) {
    check(status()=="empty")
    val token = KeyTransfer.open(data,account,provider,code)
    try { save(token) } finally { token.fill(0) }
  }

  fun remove() = local.remove()

  fun test(): String {
    val token = try { synchronized(lock) { decrypt() } } catch (_: Exception) { return "locked" }
    return try { testEndpoint(provider, token) } finally { token.fill(0) }
  }

  fun models(task: String): Map<String, Any> {
    val token = try { synchronized(lock) { decrypt() } }
      catch (_: Exception) { return catalogResult("locked") }
    return try { fetchCatalog(provider, task, token) } finally { token.fill(0) }
  }

  fun analyze(job: SpeechJob, model: String, prompt: String, protocol: String, route: String, freeOnly: Boolean, allowFallbacks: Boolean, structured: Boolean): Map<String, Any> {
    val url = momentEndpoint(provider, model, protocol, route)
    val body = momentBody(provider, model, prompt, protocol, structured).protectFreeRoute(provider,freeOnly,allowFallbacks).toString().toByteArray()
    val token = try { synchronized(lock) { decrypt() } }
      catch (_: Exception) { throw SpeechFailure("locked") }
    return try {
      val secret = String(token, Charsets.US_ASCII)
      job.post(provider, url, secret, "application/json", body) {
        checkedMoments(it, provider == AiProvider.GEMINI, secret, protocolFor(provider, model, protocol))
      }
    } finally { token.fill(0); body.fill(0) }
  }

  fun transcribe(job: SpeechJob, model: String, timing: String, wav: ByteArray, route: String, chat: AudioChat?): Map<String, Any> {
    val token = try { synchronized(lock) { decrypt() } }
      catch (_: Exception) { throw SpeechFailure("locked") }
    return try {
      if (chat == null) job.upload(provider, model, timing, wav, token, route)
      else {
        val secret = String(token, Charsets.US_ASCII)
        val body = chat.body(android.util.Base64.encodeToString(wav,android.util.Base64.NO_WRAP)).toString().toByteArray()
        try {
          job.post(provider,chat.endpoint,secret,"application/json",body) { chat.checkedParse(it,secret) }
        } finally { body.fill(0) }
      }
    } finally { token.fill(0) }
  }

  private companion object { val lock = Any() }
}
