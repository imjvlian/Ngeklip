package expo.modules.ngeklipbilling

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.*
import expo.modules.kotlin.Promise
import java.security.MessageDigest

class NovaModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var current: Promise? = null
  private var client: BillingClient? = null
  private var timeout: Runnable? = null

  override fun definition() = ModuleDefinition {
    Name("NgeklipNova")
    Constant("available") { appContext.reactContext?.packageName == "com.devbyjvlian.ngeklip" }
    AsyncFunction("request") { action: String, product: String, base: String, uid: String, actionPrice: String, p: Promise ->
      main.post {
        if (current != null || appContext.reactContext?.packageName != "com.devbyjvlian.ngeklip") {
          p.resolve(mapOf("status" to "busy"))
        } else {
          current = p
          timeout = Runnable { finish(p) }.also { main.postDelayed(it, if (action == "buy") 300000L else 20000L) }
          runCatching { start(action, product, base, uid, actionPrice, p) }.onFailure { finish(p) }
        }
      }
      Unit
    }
    OnDestroy { main.post { current?.let { finish(it) } } }
  }

  private fun finish(p: Promise, status: String = "error", data: Map<String, Any> = emptyMap()) {
    if (current !== p) return
    current = null
    timeout?.let { main.removeCallbacks(it) }
    timeout = null
    runCatching { client?.endConnection() }
    client = null
    p.resolve(data + ("status" to status))
  }

  private fun start(action: String, product: String, base: String, uid: String, actionPrice: String, p: Promise) {
    fun purchases(result: BillingResult, items: List<Purchase>?) {
      main.post {
        val matches = items.orEmpty().filter { product in it.products }
        val tokens = matches.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }.map { it.purchaseToken }
        when {
          result.responseCode == BillingClient.BillingResponseCode.USER_CANCELED -> finish(p, "cancel")
          result.responseCode != BillingClient.BillingResponseCode.OK -> finish(p)
          tokens.isNotEmpty() -> finish(p, "verify", mapOf("tokens" to tokens))
          matches.any { it.purchaseState == Purchase.PurchaseState.PENDING } -> finish(p, "pending")
          else -> finish(p, "empty")
        }
      }
    }
    val billing = BillingClient.newBuilder(requireNotNull(appContext.reactContext))
      .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
      .setListener { result, items -> if (action == "buy") purchases(result, items) }
      .build()
    client = billing
    billing.startConnection(object : BillingClientStateListener {
      override fun onBillingServiceDisconnected() { main.post { finish(p) } }
      override fun onBillingSetupFinished(result: BillingResult) {
        main.post {
          if (current !== p) return@post
          if (result.responseCode != 0) return@post finish(p)
          runCatching {
            val type = BillingClient.ProductType.SUBS
            if (action == "restore") {
              billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(type).build(), ::purchases)
            } else {
              val item = QueryProductDetailsParams.Product.newBuilder().setProductId(product).setProductType(type).build()
              billing.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(item)).build()) { response, details ->
                main.post {
                  if (current === p) runCatching {
                    check(response.responseCode == 0)
                    val info = details.productDetailsList.single { it.productId == product }
                    val offer = info.subscriptionOfferDetails.orEmpty().single { it.basePlanId == base && it.offerId == null }
                    val phase = offer.pricingPhases.pricingPhaseList.single()
                    check(phase.billingPeriod == "P1M" && phase.recurrenceMode == ProductDetails.RecurrenceMode.INFINITE_RECURRING)
                    if (action == "price") finish(p, "price", mapOf("price" to phase.formattedPrice))
                    else {
                      check(action == "buy" && uid.isNotBlank() && actionPrice == phase.formattedPrice)
                      val hash = MessageDigest.getInstance("SHA-256").digest("nova:$uid".toByteArray()).joinToString("") { "%02x".format(it) }
                      val params = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(info).setOfferToken(offer.offerToken).build()
                      val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(params)).setObfuscatedAccountId(hash).build()
                      if (billing.launchBillingFlow(requireNotNull(appContext.currentActivity), flow).responseCode != 0) finish(p)
                    }
                  }.onFailure { finish(p) }
                }
              }
            }
          }.onFailure { finish(p) }
        }
      }
    })
  }
}
