package expo.modules.ngeklipads

internal class RewardAccess(
  private val read: (String) -> Long,
  private val write: (String, Long) -> Unit
) {
  fun key(owner: String, asset: String): String {
    require(owner.isNotBlank() && asset.isNotBlank())
    return "${owner.length}:$owner:$asset"
  }

  fun available(key: String) = read(key) > 0

  @Synchronized fun consume(key: String): Boolean {
    val uses = read(key)
    if (uses <= 0) return false
    write(key, uses - 1)
    return true
  }

  @Synchronized private fun grant(key: String) {
    write(key, read(key) + 1)
  }

  // One instance per ad. Its immutable key survives tab changes and a late reward.
  inner class Attempt(private val key: String) {
    private var showing = false
    private var consumed = false
    fun show() { showing = true }
    fun fail() { consumed = true }
    fun confirm(amount: Int): Boolean {
      if (!showing || consumed || amount != 1) return false
      consumed = true
      grant(key)
      return true
    }
  }
}
