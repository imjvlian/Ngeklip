package expo.modules.ngeklipads

import android.os.Handler
import android.os.Looper
import com.unity3d.mediation.LevelPlay
import com.unity3d.mediation.LevelPlayConfiguration
import com.unity3d.mediation.LevelPlayInitError
import com.unity3d.mediation.LevelPlayInitListener
import com.unity3d.mediation.LevelPlayInitRequest
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NgeklipAdsModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var pending: Promise? = null
  private var readyKey: String? = null
  private val timeout = Runnable { cancelPending() }

  override fun definition() = ModuleDefinition {
    Name("NgeklipAds")
    Constant("testEnabled") { true }
    AsyncFunction("openTestSuite") { appKey: String, promise: Promise ->
      open(appKey, promise)
    }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground { cancelPending() }
    OnDestroy { cancelPending() }
  }

  private fun open(appKey: String, promise: Promise) {
    val context = appContext.currentActivity?.applicationContext
    if (context == null || appKey.isBlank() || pending != null ||
        (readyKey != null && readyKey != appKey)) {
      promise.reject("ERR_ADS_UNAVAILABLE", "Pengujian iklan belum tersedia.", null)
      return
    }
    pending = promise
    if (readyKey == appKey) {
      launch(promise)
      return
    }
    main.postDelayed(timeout, 30_000L)
    try {
      LevelPlay.setMetaData("is_test_suite", "enable")
      val request = LevelPlayInitRequest.Builder(appKey).build()
      LevelPlay.init(context, request, object : LevelPlayInitListener {
        override fun onInitFailed(error: LevelPlayInitError) {
          main.post { if (pending === promise) cancelPending() }
        }

        override fun onInitSuccess(configuration: LevelPlayConfiguration) {
          main.post {
            if (pending === promise) {
              readyKey = appKey
              launch(promise)
            }
          }
        }
      })
    } catch (_: Exception) {
      cancelPending()
    }
  }

  private fun launch(promise: Promise, retries: Int = 20) {
    if (pending !== promise) return
    val activity = appContext.currentActivity
    if (activity == null || activity.isFinishing || activity.isDestroyed) {
      cancelPending()
      return
    }
    // The confirmation dialog can still own focus when the SDK is already ready.
    if (!activity.hasWindowFocus()) {
      if (retries == 0) cancelPending()
      else main.postDelayed({ launch(promise, retries - 1) }, 50L)
      return
    }
    main.removeCallbacks(timeout)
    try {
      LevelPlay.launchTestSuite(activity.applicationContext)
    } catch (_: Exception) {
      cancelPending()
      return
    }
    pending = null
    promise.resolve()
  }

  private fun cancelPending() {
    main.removeCallbacks(timeout)
    val promise = pending ?: return
    pending = null
    promise.reject("ERR_ADS_SUITE", "Pengujian iklan tidak dapat dibuka.", null)
  }
}
