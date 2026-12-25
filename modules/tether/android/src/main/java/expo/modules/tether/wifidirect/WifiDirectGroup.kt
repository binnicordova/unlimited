package expo.modules.tether.wifidirect

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.wifi.p2p.WifiP2pConfig
import android.net.wifi.p2p.WifiP2pGroup
import android.net.wifi.p2p.WifiP2pManager
import android.os.Build
import android.os.Looper
import expo.modules.tether.core.ErrorCode
import expo.modules.tether.core.JoinedDevice
import expo.modules.tether.core.TetherException
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import java.net.Inet4Address
import java.net.NetworkInterface
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Owns this app's Wi-Fi Direct group: create, observe, remove.
 *
 * It never removes a group another app created (for example PdaNet 5.x): a busy
 * framework is reported as [ErrorCode.P2P_BUSY] so the user can decide.
 */
class WifiDirectGroup(
  private val context: Context,
  private val listener: Listener,
) {
  interface Listener {
    fun onGroupChanged(group: WifiP2pGroup?)
    fun onP2pEnabledChanged(enabled: Boolean)
  }

  data class Config(val networkName: String, val passphrase: String, val band: String)

  data class Created(val group: WifiP2pGroup, val band: String)

  private val manager: WifiP2pManager? = context.getSystemService(WifiP2pManager::class.java)
  private val prefs = context.getSharedPreferences("tether.wifidirect", Context.MODE_PRIVATE)
  private var channel: WifiP2pManager.Channel? = null
  private var receiverRegistered = false

  /** True only after *this* instance created a group: removeGroup() would otherwise hit another app's group. */
  @Volatile var ownsGroup = false
    private set

  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION -> listener.onP2pEnabledChanged(
          intent.getIntExtra(WifiP2pManager.EXTRA_WIFI_STATE, -1) == WifiP2pManager.WIFI_P2P_STATE_ENABLED,
        )
        WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION -> listener.onGroupChanged(groupExtra(intent))
      }
    }
  }

  fun isSupported(): Boolean =
    manager != null && context.packageManager.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT)

  fun open() {
    val p2p = manager ?: throw TetherException(ErrorCode.UNSUPPORTED, "This device does not support Wi-Fi Direct.")
    if (channel == null) channel = p2p.initialize(context, Looper.getMainLooper(), null)
    if (!receiverRegistered) {
      val filter = IntentFilter().apply {
        addAction(WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION)
        addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        context.registerReceiver(receiver, filter)
      }
      receiverRegistered = true
    }
  }

  /** Creates the group, recovering from our own stale group and falling back to the auto band. */
  suspend fun create(config: Config): Created {
    // Look before touching anything: a group another app owns is never replaced or removed.
    refuseForeignGroup(currentGroup())
    val created = try {
      try {
        createOnce(config, config.band)
      } catch (e: P2pFailure) {
        when {
          e.reason == WifiP2pManager.BUSY -> recoverFromBusy(config)
          e.reason == WifiP2pManager.ERROR && config.band != BAND_AUTO -> createOnce(config, BAND_AUTO)
          else -> throw e
        }
      }
    } catch (e: P2pFailure) {
      throw e.toTetherException()
    }
    prefs.edit().putString(KEY_OWNED_GROUP, config.networkName).apply()
    return created
  }

  private fun refuseForeignGroup(existing: WifiP2pGroup?) {
    if (existing == null || existing.networkName == prefs.getString(KEY_OWNED_GROUP, null)) return
    throw TetherException(
      ErrorCode.P2P_BUSY,
      "Another app is already using Wi-Fi Direct (\"${existing.networkName}\"). Turn it off there, then try again.",
    )
  }

  private suspend fun recoverFromBusy(config: Config): Created {
    val existing = currentGroup()
    refuseForeignGroup(existing)
    // Our own leftover group (or a transient busy state): clean up once and retry.
    if (existing != null) runCatching { removeCurrentGroup() }
    delay(RETRY_DELAY_MS)
    return createOnce(config, config.band)
  }

  @SuppressLint("MissingPermission")
  private suspend fun createOnce(config: Config, band: String): Created {
    val p2p = requireManager()
    val ch = requireChannel()
    val p2pConfig = WifiP2pConfig.Builder()
      .setNetworkName(config.networkName)
      .setPassphrase(config.passphrase)
      .setGroupOperatingBand(
        when (band) {
          BAND_2GHZ -> WifiP2pConfig.GROUP_OWNER_BAND_2GHZ
          BAND_5GHZ -> WifiP2pConfig.GROUP_OWNER_BAND_5GHZ
          else -> WifiP2pConfig.GROUP_OWNER_BAND_AUTO
        },
      )
      .enablePersistentMode(false)
      .build()
    awaitAction { p2p.createGroup(ch, p2pConfig, it) }
    ownsGroup = true
    repeat(GROUP_INFO_ATTEMPTS) {
      val group = currentGroup()
      if (group != null && group.isGroupOwner) return Created(group, band)
      delay(GROUP_INFO_INTERVAL_MS)
    }
    throw TetherException(ErrorCode.GROUP_CREATE_FAILED, "The Wi-Fi Direct network did not come up in time.")
  }

  @SuppressLint("MissingPermission")
  suspend fun currentGroup(): WifiP2pGroup? {
    val p2p = manager ?: return null
    val ch = channel ?: return null
    return suspendCancellableCoroutine { cont -> p2p.requestGroupInfo(ch) { group -> cont.resume(group) } }
  }

  /** Removes the group this instance created; a no-op otherwise. */
  suspend fun remove() {
    if (!ownsGroup) return
    try {
      removeCurrentGroup()
    } finally {
      ownsGroup = false
    }
  }

  /** Fire-and-forget variant for Service.onDestroy, where suspending is not possible. */
  fun removeAndClose() {
    val p2p = manager
    val ch = channel
    if (!ownsGroup || p2p == null || ch == null) return close()
    ownsGroup = false
    prefs.edit().remove(KEY_OWNED_GROUP).apply()
    p2p.removeGroup(ch, object : WifiP2pManager.ActionListener {
      override fun onSuccess() = close()
      override fun onFailure(reason: Int) = close()
    })
  }

  private suspend fun removeCurrentGroup() {
    val p2p = manager ?: return
    val ch = channel ?: return
    try {
      awaitAction { p2p.removeGroup(ch, it) }
    } finally {
      prefs.edit().remove(KEY_OWNED_GROUP).apply()
    }
  }

  fun close() {
    if (receiverRegistered) {
      runCatching { context.unregisterReceiver(receiver) }
      receiverRegistered = false
    }
    channel?.close()
    channel = null
  }

  /** The group owner's IPv4 address on the group interface (normally 192.168.49.1). */
  suspend fun ownerAddress(group: WifiP2pGroup): String {
    repeat(OWNER_ADDRESS_ATTEMPTS) {
      val address = group.`interface`?.let { name ->
        runCatching { NetworkInterface.getByName(name) }.getOrNull()
          ?.inetAddresses?.toList()?.firstOrNull { it is Inet4Address }?.hostAddress
      }
      if (address != null) return address
      delay(GROUP_INFO_INTERVAL_MS)
    }
    return DEFAULT_OWNER_ADDRESS
  }

  private fun requireManager() =
    manager ?: throw TetherException(ErrorCode.UNSUPPORTED, "This device does not support Wi-Fi Direct.")

  private fun requireChannel() =
    channel ?: throw TetherException(ErrorCode.GROUP_CREATE_FAILED, "Wi-Fi Direct channel is not open.")

  private suspend fun awaitAction(block: (WifiP2pManager.ActionListener) -> Unit) =
    suspendCancellableCoroutine { cont ->
      block(object : WifiP2pManager.ActionListener {
        override fun onSuccess() {
          if (cont.isActive) cont.resume(Unit)
        }

        override fun onFailure(reason: Int) {
          if (cont.isActive) cont.resumeWithException(P2pFailure(reason))
        }
      })
    }

  private class P2pFailure(val reason: Int) : Exception("Wi-Fi Direct request failed (reason $reason)") {
    fun toTetherException() = when (reason) {
      WifiP2pManager.P2P_UNSUPPORTED ->
        TetherException(ErrorCode.UNSUPPORTED, "This device does not support Wi-Fi Direct.", this)
      WifiP2pManager.BUSY ->
        TetherException(ErrorCode.P2P_BUSY, "Wi-Fi Direct is busy. Close other hotspot apps and try again.", this)
      else ->
        TetherException(ErrorCode.GROUP_CREATE_FAILED, "Could not create the Wi-Fi Direct network (reason $reason).", this)
    }
  }

  companion object {
    const val BAND_AUTO = "auto"
    const val BAND_2GHZ = "2.4"
    const val BAND_5GHZ = "5"
    const val DEFAULT_OWNER_ADDRESS = "192.168.49.1"
    private const val KEY_OWNED_GROUP = "ownedGroupName"
    private const val RETRY_DELAY_MS = 1_000L
    private const val GROUP_INFO_ATTEMPTS = 40
    private const val GROUP_INFO_INTERVAL_MS = 250L
    private const val OWNER_ADDRESS_ATTEMPTS = 12

    /** Devices in the group; IP addresses are only exposed by Android 15 (API 35) and later. */
    fun joinedDevices(group: WifiP2pGroup?): List<JoinedDevice> =
      group?.clientList.orEmpty().map { device ->
        val ip = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) device.ipAddress?.hostAddress else null
        JoinedDevice(name = device.deviceName?.takeIf { it.isNotBlank() }, address = ip)
      }

    fun bandOf(frequencyMhz: Int, fallback: String): String = when {
      frequencyMhz in 2400..2500 -> BAND_2GHZ
      frequencyMhz in 4900..5900 -> BAND_5GHZ
      frequencyMhz in 5925..7125 -> "6"
      else -> fallback
    }

    @Suppress("DEPRECATION")
    private fun groupExtra(intent: Intent): WifiP2pGroup? =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableExtra(WifiP2pManager.EXTRA_WIFI_P2P_GROUP, WifiP2pGroup::class.java)
      } else {
        intent.getParcelableExtra(WifiP2pManager.EXTRA_WIFI_P2P_GROUP)
      }
  }
}
