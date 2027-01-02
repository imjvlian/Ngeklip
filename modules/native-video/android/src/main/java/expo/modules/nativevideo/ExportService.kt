package expo.modules.nativevideo

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.media3.common.util.UnstableApi
import java.io.File

@UnstableApi
internal object ExportJob {
  val engine = VideoExport()
  private const val REQUEST = "export-request.json"
  private fun request(context: Context) = File(context.noBackupFilesDir, REQUEST)
  fun interrupted(context: Context) = engine.status()["state"] == "idle" && request(context).exists()
  fun discard(context: Context) {
    check(engine.status()["state"] != "running")
    request(context).delete()
    context.cacheDir.listFiles()?.filter { it.name.startsWith("ngeklip-render-") && it.extension == "mp4" }
      ?.forEach { it.delete() }
  }
  fun retry(context: Context) {
    check(interrupted(context))
    start(context, request(context).readText())
  }
  fun start(context: Context, json: String) {
    check(engine.status()["state"] != "running")
    discard(context)
    val temp = File(context.noBackupFilesDir, "$REQUEST.tmp")
    temp.writeText(json)
    check(temp.renameTo(request(context)))
    try {
      engine.start(context, json)
      val service = Intent(context, ExportService::class.java)
      if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(service) else context.startService(service)
    } catch (e: Exception) {
      engine.cancel()
      request(context).delete()
      throw e
    }
  }
  fun finished(context: Context) { request(context).delete() }
}

@UnstableApi
class ExportService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val channel = "ngeklip-export"
  private val notificationId = 327
  private val manager by lazy { getSystemService(NotificationManager::class.java) }

  override fun onBind(intent: Intent?) = null

  private var lastPercent = -1

  private fun notification(progress: Int): Notification {
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, channel)
      else Notification.Builder(this)
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    if (launch != null) builder.setContentIntent(PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE))
    val cancel = Intent(this, ExportService::class.java).setAction("cancel")
    return builder.setContentTitle("Mengekspor video")
      .setContentText("$progress% · Ngeklip")
      .setSmallIcon(android.R.drawable.stat_sys_upload)
      .setOngoing(true).setOnlyAlertOnce(true).setProgress(100, progress, progress == 0)
      .addAction(Notification.Action.Builder(null, "Batalkan",
        PendingIntent.getService(this, 1, cancel, PendingIntent.FLAG_IMMUTABLE)).build())
      .build()
  }

  private val tick = object : Runnable {
    override fun run() {
      val status = ExportJob.engine.status()
      if (status["state"] != "running") {
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return
      }
      val percent = ((status["progress"] as Double) * 100).toInt()
      if (percent != lastPercent) {
        manager.notify(notificationId, notification(percent))
        lastPercent = percent
      }
      handler.postDelayed(this, 1000)
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(
      NotificationChannel(channel, "Ekspor video", NotificationManager.IMPORTANCE_LOW))
    lastPercent = ((ExportJob.engine.status()["progress"] as Double) * 100).toInt()
    val initial = notification(lastPercent)
    if (Build.VERSION.SDK_INT >= 35)
      startForeground(notificationId, initial, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING)
    else if (Build.VERSION.SDK_INT >= 29)
      startForeground(notificationId, initial, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    else startForeground(notificationId, initial)
    if (intent?.action == "cancel") ExportJob.engine.cancel()
    handler.removeCallbacks(tick)
    if (intent?.action == "cancel") tick.run() else handler.postDelayed(tick, 1000)
    return START_NOT_STICKY
  }

  override fun onTimeout(startId: Int, fgsType: Int) {
    ExportJob.engine.cancel()
    stopSelf()
  }
  override fun onDestroy() {
    handler.removeCallbacks(tick)
    super.onDestroy()
  }
}
