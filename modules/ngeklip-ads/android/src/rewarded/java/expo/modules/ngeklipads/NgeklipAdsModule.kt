package expo.modules.ngeklipads

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.unity3d.mediation.*
import com.unity3d.mediation.rewarded.*
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NgeklipAdsModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private val access by lazy {
    val store = requireNotNull(appContext.reactContext)
      .getSharedPreferences("asset-uses-v2", Context.MODE_PRIVATE)
    RewardAccess({ store.getLong(it, 0L) }, { key, start ->
      store.edit().putLong(key, start).apply()
    })
  }
  private var readyKey: String? = null
  private var active: Request? = null

  override fun definition() = ModuleDefinition {
    Name("NgeklipAds")
    Constant("rewardEnabled") { true }
    Events("assetUnlocked")
    Function("hasUse") { owner: String, asset: String ->
      access.available(access.key(owner, asset))
    }
    Function("consumeUse") { owner: String, asset: String ->
      access.consume(access.key(owner, asset))
    }
    AsyncFunction("watchReward") { appKey: String, unit: String, owner: String, asset: String, promise: Promise ->
      val key = access.key(owner, asset)
      if (active != null || appKey.isBlank() || unit.isBlank() || access.available(key)) {
        promise.reject("ERR_REWARD_BUSY", "Iklan belum tersedia.", null)
      } else {
        val request = Request(key, unit, promise)
        active = request
        request.start(appKey)
      }
    }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground { active?.cancelLoading() }
    OnDestroy { active?.finish(false) }
  }

  private inner class Request(key: String, val unit: String, val promise: Promise) {
    private val attempt = access.Attempt(key)
    private var showing = false
    private var ad: LevelPlayRewardedAd? = null
    private val timeout = Runnable { cancelLoading() }

    fun cancelLoading() { if (!showing) finish(false) }

    fun finish(closed: Boolean) {
      if (active !== this) return
      main.removeCallbacks(timeout)
      active = null
      ad = null
      // A close notification can arrive before the reward for this ad.
      if (closed) promise.resolve()
      else {
        attempt.fail()
        promise.reject("ERR_REWARD_UNAVAILABLE", "Iklan belum tersedia.", null)
      }
    }

    fun start(appKey: String) {
      main.postDelayed(timeout, 30_000L)
      try {
        val context = requireNotNull(appContext.currentActivity).applicationContext
        if (readyKey == appKey) return load()
        LevelPlay.init(context, LevelPlayInitRequest.Builder(appKey).build(),
          object : LevelPlayInitListener {
            override fun onInitFailed(error: LevelPlayInitError) {
              main.post { finish(false) }
            }
            override fun onInitSuccess(configuration: LevelPlayConfiguration) {
              main.post {
                readyKey = appKey
                if (active === this@Request) load()
              }
            }
          })
      } catch (_: Exception) { finish(false) }
    }

    private fun load() {
      try {
        val video = LevelPlayRewardedAd(unit)
        ad = video
        video.setListener(object : LevelPlayRewardedAdListener {
          override fun onAdLoaded(adInfo: LevelPlayAdInfo) {
            main.post { display() }
          }
          override fun onAdLoadFailed(error: LevelPlayAdError) {
            main.post { cancelLoading() }
          }
          override fun onAdDisplayFailed(error: LevelPlayAdError, adInfo: LevelPlayAdInfo) {
            main.post { finish(false) }
          }
          override fun onAdDisplayed(adInfo: LevelPlayAdInfo) = Unit
          override fun onAdClosed(adInfo: LevelPlayAdInfo) {
            main.post { if (showing) finish(true) }
          }
          override fun onAdRewarded(reward: LevelPlayReward, adInfo: LevelPlayAdInfo) {
            main.post {
              if (attempt.confirm(reward.amount) && appContext.reactContext != null)
                sendEvent("assetUnlocked", emptyMap<String, Any>())
            }
          }
        })
        video.loadAd()
      } catch (_: Exception) { finish(false) }
    }

    private fun display(retries: Int = 20) {
      if (active !== this || showing) return
      try {
        val activity = requireNotNull(appContext.currentActivity)
        check(!activity.isFinishing && !activity.isDestroyed)
        if (!activity.hasWindowFocus() && retries > 0) {
          main.postDelayed({ display(retries - 1) }, 50L)
          return
        }
        val video = requireNotNull(ad)
        check(activity.hasWindowFocus() && video.isAdReady())
        main.removeCallbacks(timeout)
        showing = true
        attempt.show()
        video.showAd(activity)
      } catch (_: Exception) { finish(false) }
    }
  }
}
