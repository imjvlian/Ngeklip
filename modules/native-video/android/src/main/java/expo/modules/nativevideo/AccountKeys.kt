package expo.modules.nativevideo

import android.content.Context
import java.util.UUID

// Account records take precedence only during their authenticated session.
// The original local vault is never overwritten by a login or a remote deletion.
internal object AccountKeys {
  private var owner: String? = null
  private var key: KeyFile? = null
  private var records = emptyMap<String,Pair<String,String>>()

  @Synchronized fun current() = owner

  @Synchronized fun select(context: Context, uid: String): Boolean {
    if (uid == owner) return key?.exists() == true
    if (uid.isNotEmpty()) require(UUID.fromString(uid).toString() == uid)
    val old = key
    records = emptyMap()
    owner = uid.ifEmpty { null }
    key = if (uid.isEmpty()) null else KeyFile(context,"ngeklip.account.v1.$uid")
    runCatching { old?.remove() }
    return key?.exists() == true
  }

  fun restore(uid: String, password: String, rows: List<Map<String,String>>): List<String> {
    val file = synchronized(this) { check(owner == uid); requireNotNull(key) }
    val master = if(password.isEmpty()) file.decrypt() else AccountCipher.derive(uid,password)
    try {
      val next = linkedMapOf<String,Pair<String,String>>()
      for(row in rows) {
        val slot = row.getValue("slot")
        val envelope = row.getValue("envelope")
        val (provider, token) = AccountCipher.open(uid,master,slot,envelope)
        token.fill(0)
        check(next.put(provider.id,slot to envelope)==null)
      }
      synchronized(this) {
        check(owner == uid && key === file)
        if(password.isNotEmpty()) file.save(master)
        records = next
      }
      return next.keys.toList()
    } finally { master.fill(0) }
  }

  @Synchronized fun seal(uid: String, provider: AiProvider, token: ByteArray): Map<String,String> {
    check(owner == uid)
    val master = requireNotNull(key).decrypt()
    return try { AccountCipher.seal(uid,master,provider,token) } finally { master.fill(0) }
  }

  @Synchronized fun token(uid: String?, provider: AiProvider): ByteArray? {
    check(uid == owner)
    val (slot,envelope) = records[provider.id] ?: return null
    val master = requireNotNull(key).decrypt()
    return try { AccountCipher.open(requireNotNull(uid),master,slot,envelope).second }
    finally { master.fill(0) }
  }
}
