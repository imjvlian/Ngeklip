package expo.modules.ngeklipads

import android.content.Context
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import com.unity3d.mediation.banner.LevelPlayBannerAdView
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.SystemClock
import android.os.Handler
import android.os.Looper
import com.unity3d.mediation.*
import com.unity3d.mediation.rewarded.*
import com.unity3d.mediation.interstitial.*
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
  private var exportAd: ExportAd? = null
  private var quietUntil = 0L

  private fun quiet() { quietUntil = SystemClock.elapsedRealtime() + 120_000L }

  private fun online(): Boolean = runCatching {
    val cm = appContext.currentActivity?.getSystemService(ConnectivityManager::class.java)
    cm?.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
  }.getOrDefault(false)

  override fun definition() = ModuleDefinition {
    Name("NgeklipAds")
    Constant("rewardEnabled") { true }
    Constant("exportBannerEnabled") { true }
    View(ExportBanner::class) {
      Prop("unit") { view: ExportBanner, unit: String ->
        if (readyKey != null && online()) view.bind(unit)
      }
    }
    Events("assetUnlocked")
    AsyncFunction("prepareExportAd") { appKey: String, unit: String, promise: Promise ->
      if (active != null || exportAd != null || SystemClock.elapsedRealtime() < quietUntil || !online()) {
        promise.reject("ERR_SKIP_AD", "Iklan dilewati.", null)
      } else {
        val request = ExportAd(unit, promise)
        exportAd = request
        request.start(appKey)
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("finishExportAd") { show: Boolean ->
      exportAd?.finish(show)
      Unit
    }.runOnQueue(Queues.MAIN)
    Function("hasUse") { owner: String, asset: String ->
      access.available(access.key(owner, asset))
    }
    Function("consumeUse") { owner: String, asset: String ->
      access.consume(access.key(owner, asset))
    }
    AsyncFunction("watchReward") { appKey: String, unit: String, owner: String, asset: String, promise: Promise ->
      val key = access.key(owner, asset)
      if (active != null || exportAd != null || appKey.isBlank() || unit.isBlank() || access.available(key)) {
        promise.reject("ERR_REWARD_BUSY", "Iklan belum tersedia.", null)
      } else {
        val request = Request(key, unit, promise)
        active = request
        request.start(appKey)
      }
    }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground {
      exportAd?.finish(false)
      active?.cancelLoading()
    }
    OnDestroy {
      exportAd?.finish(false)
      active?.finish(false)
    }
  }

  private inner class ExportAd(val unit: String, val promise: Promise) {
    private var video: LevelPlayInterstitialAd? = null
    private var loaded = false
    private val timeout = Runnable { finish(false) }

    fun start(appKey: String) {
      main.postDelayed(timeout, 30_000L)
      try {
        if (readyKey == appKey) return load()
        val context = requireNotNull(appContext.currentActivity).applicationContext
        LevelPlay.init(context, LevelPlayInitRequest.Builder(appKey).build(),
          object : LevelPlayInitListener {
            override fun onInitFailed(error: LevelPlayInitError) {
              main.post { finish(false) }
            }
            override fun onInitSuccess(configuration: LevelPlayConfiguration) {
              main.post {
                readyKey = appKey
                if (exportAd === this@ExportAd) load()
              }
            }
          })
      } catch (_: Exception) { finish(false) }
    }

    private fun load() {
      try {
        val candidate = LevelPlayInterstitialAd(unit)
        video = candidate
        candidate.setListener(object : LevelPlayInterstitialAdListener {
          override fun onAdLoaded(adInfo: LevelPlayAdInfo) {
            main.post {
              if (exportAd === this@ExportAd && !loaded) {
                loaded = true
                main.removeCallbacks(timeout)
                promise.resolve()
              }
            }
          }
          override fun onAdLoadFailed(error: LevelPlayAdError) {
            main.post { finish(false) }
          }
          override fun onAdDisplayed(adInfo: LevelPlayAdInfo) = Unit
          override fun onAdDisplayFailed(error: LevelPlayAdError, adInfo: LevelPlayAdInfo) = Unit
        })
        candidate.loadAd()
      } catch (_: Exception) { finish(false) }
    }

    fun finish(show: Boolean) {
      if (exportAd !== this) return
      exportAd = null
      main.removeCallbacks(timeout)
      val ad = video
      video = null
      if (!loaded) {
        promise.reject("ERR_SKIP_AD", "Iklan dilewati.", null)
        return
      }
      if (!show || ad == null || !online() || SystemClock.elapsedRealtime() < quietUntil) return
      try {
        val activity = appContext.currentActivity ?: return
        if (!activity.isFinishing && !activity.isDestroyed && ad.isAdReady()) {
          quiet()
          ad.showAd(activity)
        }
      } catch (_: Exception) {
        // The exported file is already in MediaStore.
      }
    }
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
          override fun onAdDisplayed(adInfo: LevelPlayAdInfo) { main.post { quiet() } }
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



internal class ExportBanner(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true
  private var banner: LevelPlayBannerAdView? = null
  private var unitId = ""

  fun bind(unit: String) {
    if (unitId != unit) release()
    unitId = unit
    if (isAttachedToWindow) load()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    load()
  }

  private fun load() {
    if (banner != null || unitId.isBlank()) return
    try {
      val activity = appContext.currentActivity ?: return
      val config = LevelPlayBannerAdView.Config.Builder().setAdSize(LevelPlayAdSize.BANNER).build()
      val view = LevelPlayBannerAdView(activity, unitId, config)
      banner = view
      addView(view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
      view.loadAd()
    } catch (_: Exception) {
      release()
    }
  }

  private fun release() {
    val view = banner ?: return
    banner = null
    removeView(view)
    runCatching { view.destroy() }
  }

  override fun onDetachedFromWindow() {
    release()
    super.onDetachedFromWindow()
  }
}
