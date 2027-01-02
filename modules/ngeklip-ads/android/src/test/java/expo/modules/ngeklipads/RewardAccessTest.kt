package expo.modules.ngeklipads

import org.junit.Assert.*
import org.junit.Test

class RewardAccessTest {
  private var now = 1_800_000_000_000L
  private val values = mutableMapOf<String, Long>()
  private fun reopen() = RewardAccess({ values[it] ?: 0L }, { key, time -> values[key] = time }, { now })
  private val access = reopen()
  private val selected = access.key("user:a", "sticker:clutch")

  @Test fun exactlyOneDayAcrossProjectsAndRestarts() {
    val ad = access.Attempt(selected)
    ad.show()
    now += 30_000
    assertTrue(ad.confirm(1))
    assertEquals(DAY_MS, reopen().remaining(selected))
    now += DAY_MS - 1
    assertEquals(1L, access.remaining(selected))
    assertEquals(1L, reopen().remaining(selected))
    now++
    assertEquals(0L, reopen().remaining(selected))
    assertFalse(ad.confirm(1))
    val renewal = access.Attempt(selected)
    renewal.show()
    assertTrue(renewal.confirm(1))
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
    assertEquals(0L, access.remaining(other))
    assertEquals(0L, access.remaining(access.key("guest", "sticker:clutch")))
    assertEquals(0L, access.remaining(access.key("user:b", "sticker:clutch")))
    assertEquals(DAY_MS, access.remaining(selected))
  }

  @Test fun overlappingResponsesDoNotStackTime() {
    val first = access.Attempt(selected)
    val second = access.Attempt(selected)
    first.show()
    second.show()
    first.confirm(1)
    now += 20_000
    assertFalse(second.confirm(1))
    assertEquals(DAY_MS - 20_000, access.remaining(selected))
  }
}
