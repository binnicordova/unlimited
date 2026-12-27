package expo.modules.tether.core

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.net.wifi.WifiManager
import android.os.Build
import android.os.PowerManager
import expo.modules.tether.R
import java.util.Locale

/** Builds the ongoing foreground-service notification. Password is hidden on the lock screen. */
class TetherNotifications(private val service: Service, private val stopIntent: PendingIntent) {
  private val manager = service.getSystemService(NotificationManager::class.java)

  init {
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, service.getString(R.string.tether_channel_name), NotificationManager.IMPORTANCE_LOW).apply {
        description = service.getString(R.string.tether_channel_description)
        setShowBadge(false)
      },
    )
  }

  fun starting(networkName: String): Notification =
    base().setContentTitle(service.getString(R.string.tether_starting)).setContentText(networkName).build()

  fun running(group: GroupInfo, proxyPort: Int, stats: TetherStats): Notification {
    val devices = maxOf(stats.joinedDevices.size, stats.clients.count { it.activeConnections > 0 })
    val title = if (devices == 0) {
      service.getString(R.string.tether_running_waiting)
    } else {
      service.resources.getQuantityString(R.plurals.tether_running_devices, devices, devices)
    }
    val traffic = "↓ ${formatBytes(stats.bytesDown)}  ↑ ${formatBytes(stats.bytesUp)}"
    val details = service.getString(
      R.string.tether_details, group.networkName, group.passphrase, "${group.ownerAddress}:$proxyPort", traffic,
    )
    val public = base().setContentTitle(title).setContentText(traffic).build()
    return base()
      .setContentTitle(title)
      .setContentText("${group.networkName} · $traffic")
      .setStyle(Notification.BigTextStyle().bigText(details))
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setPublicVersion(public)
      .build()
  }

  fun show(notification: Notification) = manager.notify(NOTIFICATION_ID, notification)

  private fun base(): Notification.Builder {
    val launch = service.packageManager.getLaunchIntentForPackage(service.packageName)
      ?.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val content = launch?.let {
      PendingIntent.getActivity(service, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    return Notification.Builder(service, CHANNEL_ID)
      .setSmallIcon(R.drawable.tether_ic_notification)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setCategory(Notification.CATEGORY_SERVICE)
      .setContentIntent(content)
      .addAction(Notification.Action.Builder(null, service.getString(R.string.tether_stop), stopIntent).build())
      .apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        }
      }
  }

  companion object {
    const val CHANNEL_ID = "tether.status"
    const val NOTIFICATION_ID = 6001
  }
}

/** CPU + Wi-Fi locks held while a session runs so traffic keeps flowing with the screen off. */
class SystemLocks private constructor(
  private val wake: PowerManager.WakeLock?,
  private val wifi: WifiManager.WifiLock?,
) {
  fun release() {
    wake?.takeIf { it.isHeld }?.release()
    wifi?.takeIf { it.isHeld }?.release()
  }

  companion object {
    private const val TAG = "tether:session"

    @SuppressLint("WakelockTimeout")
    fun acquire(context: Context): SystemLocks {
      val wake = context.getSystemService(PowerManager::class.java)
        ?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, TAG)
        ?.apply { setReferenceCounted(false); acquire() }
      val wifi = context.getSystemService(WifiManager::class.java)
        ?.createWifiLock(WifiManager.WIFI_MODE_FULL_LOW_LATENCY, TAG)
        ?.apply { setReferenceCounted(false); acquire() }
      return SystemLocks(wake, wifi)
    }
  }
}

fun formatBytes(bytes: Long): String {
  if (bytes < 1024) return "$bytes B"
  val units = arrayOf("KB", "MB", "GB", "TB")
  var value = bytes / 1024.0
  var unit = 0
  while (value >= 1024 && unit < units.lastIndex) {
    value /= 1024
    unit++
  }
  return String.format(Locale.US, if (value < 10) "%.1f %s" else "%.0f %s", value, units[unit])
}
