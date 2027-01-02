package expo.modules.ngeklipads

internal const val DAY_MS = 86_400_000L

internal class RewardAccess(
  private val read: (String) -> Long,
  private val write: (String, Long) -> Unit,
  private val now: () -> Long = System::currentTimeMillis
) {
  fun key(owner: String, asset: String): String {
    require(owner.isNotBlank() && asset.isNotBlank())
    return "${owner.length}:$owner:$asset"
  }

  fun remaining(key: String): Long {
    val start = read(key)
    val elapsed = now() - start
    return if (start > 0 && elapsed in 0 until DAY_MS) DAY_MS - elapsed else 0L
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
      if (remaining(key) > 0) return false
      write(key, now())
      return true
    }
  }
}
