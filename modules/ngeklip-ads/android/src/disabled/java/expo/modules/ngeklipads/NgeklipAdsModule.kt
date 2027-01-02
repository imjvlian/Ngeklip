package expo.modules.ngeklipads

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NgeklipAdsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NgeklipAds")
    Constant("testEnabled") { false }
    AsyncFunction("openTestSuite") { _: String, promise: Promise ->
      promise.reject("ERR_ADS_DISABLED", "Pengujian iklan tidak tersedia.", null)
    }
  }
}
