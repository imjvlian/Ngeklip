package expo.modules.ngeklipads

import org.junit.Assert.*
import org.junit.Test

class RewardAccessTest {
  private val values = mutableMapOf<String, Long>()
  private fun reopen() = RewardAccess({ values[it] ?: 0L }, { key, time -> values[key] = time })
  private val access = reopen()
  private val selected = access.key("user:a", "sticker:clutch")

  @Test fun singleInsertionAcrossRestarts() {
    val ad = access.Attempt(selected)
    ad.show()
    assertTrue(ad.confirm(1))
    assertTrue(reopen().available(selected))
    assertTrue(reopen().consume(selected))
    assertFalse(access.available(selected))
    assertFalse(ad.confirm(1))
    assertFalse(reopen().consume(selected))
    val renewal = access.Attempt(selected)
    renewal.show()
    assertTrue(renewal.confirm(1))
    assertTrue(access.consume(selected))
    assertFalse(access.consume(selected))
  }

  @Test fun noCreditForFailureOrUnconfirmedClose() {
    val ad = access.Attempt(selected)
    assertFalse(ad.confirm(1))
    ad.show()
    assertFalse(ad.confirm(0))
    ad.fail()
    assertFalse(ad.confirm(1))
    access.Attempt(selected).show()
    assertTrue(values.isEmpty())
  }

  @Test fun lateRewardBoundToOriginalSelectionAndAccount() {
    val first = access.Attempt(selected)
    first.show()
    val other = access.key("user:a", "sticker:ggwp")
    access.Attempt(other).show()
    assertTrue(first.confirm(1))
    assertFalse(access.available(other))
    assertFalse(access.available(access.key("guest", "sticker:clutch")))
    assertFalse(access.available(access.key("user:b", "sticker:clutch")))
    assertTrue(access.available(selected))
  }

  @Test fun twoDistinctConfirmedAdsGiveTwoUses() {
    val first = access.Attempt(selected)
    val second = access.Attempt(selected)
    first.show()
    second.show()
    first.confirm(1)
    assertTrue(second.confirm(1))
    assertTrue(access.consume(selected))
    assertTrue(access.consume(selected))
    assertFalse(access.consume(selected))
  }
}
