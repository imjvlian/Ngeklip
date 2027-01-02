package expo.modules.ngeklippush

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

private val topics = mapOf("promo" to "Promo dan penawaran", "news" to "Pengumuman", "updates" to "Pembaruan aplikasi")
private fun settings(context: Context) = context.getSharedPreferences("ngeklip-push-v1", Context.MODE_PRIVATE)
private fun channel(key: String) = "ngeklip_$key"
private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

@Synchronized
private fun configure(context: Context, selected: Set<String>) {
  require(topics.keys.containsAll(selected))
  val store = settings(context)
  val before = store.getStringSet("enabled", emptySet()).orEmpty()
  val dirty = store.getStringSet("pending", emptySet()).orEmpty() + (before - selected) + (selected - before)
  if (selected == before && dirty.isEmpty()) return
  store.edit().putStringSet("enabled", selected).putStringSet("pending", dirty).apply()
  val notifications = manager(context)
  for (key in before - selected) notifications.cancel(channel(key), 1)
  if (selected.isEmpty() && dirty.isEmpty()) return
  val messaging = FirebaseMessaging.getInstance()
  messaging.isAutoInitEnabled = selected.isNotEmpty()
  for (key in dirty) {
    if (key !in topics) continue
    val optIn = key in selected
    val task = if (optIn) messaging.subscribeToTopic(channel(key)) else messaging.unsubscribeFromTopic(channel(key))
    task.addOnSuccessListener { synced(context, key, optIn) }
  }
}

@Synchronized
private fun synced(context: Context, key: String, state: Boolean) {
  val store = settings(context)
  if (store.getStringSet("enabled", emptySet()).orEmpty().contains(key) != state) return
  val dirty = store.getStringSet("pending", emptySet()).orEmpty()
  store.edit().putStringSet("pending", dirty - key).apply()
}

class PushModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NgeklipPush")
    Constant("available") { true }
    Function("configure") { keys: List<String> ->
      val context = requireNotNull(appContext.reactContext)
      configure(context, keys.toSet())
      true
    }
  }
}

class PushService : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    val key = message.data["category"] ?: return
    val name = topics[key] ?: return
    if (message.from != "/topics/" + channel(key)) return
    val title = message.data["title"]?.takeIf { it.isNotBlank() && it.length <= 60 } ?: return
    val body = message.data["body"]?.takeIf { it.isNotBlank() && it.length <= 180 } ?: return
    val notifications = manager(this)
    if (!notifications.areNotificationsEnabled()) return
    val store = settings(this)
    if (key !in store.getStringSet("enabled", emptySet()).orEmpty()) return
    val id = channel(key)
    if (Build.VERSION.SDK_INT >= 26) {
      notifications.createNotificationChannel(NotificationChannel(id, name, NotificationManager.IMPORTANCE_DEFAULT))
      if (notifications.getNotificationChannel(id).importance == NotificationManager.IMPORTANCE_NONE) return
    }
    val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return
    val tap = PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, id) else Notification.Builder(this)
    val notification = builder.setSmallIcon(R.drawable.ic_ngeklip_push)
      .setContentTitle(title).setContentText(body).setStyle(Notification.BigTextStyle().bigText(body))
      .setContentIntent(tap).setAutoCancel(true).setOnlyAlertOnce(true).build()
    if (key in store.getStringSet("enabled", emptySet()).orEmpty()) {
      runCatching { notifications.notify(id, 1, notification) }
    }
  }
}
