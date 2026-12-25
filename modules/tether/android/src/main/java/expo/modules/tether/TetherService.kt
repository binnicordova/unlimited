package expo.modules.tether

import android.Manifest
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.net.wifi.p2p.WifiP2pGroup
import android.os.Build
import android.os.IBinder
import expo.modules.tether.core.ClientSnapshot
import expo.modules.tether.core.ErrorCode
import expo.modules.tether.core.GroupInfo
import expo.modules.tether.core.JoinedDevice
import expo.modules.tether.core.SessionSummary
import expo.modules.tether.core.StartOptions
import expo.modules.tether.core.Status
import expo.modules.tether.core.StopReason
import expo.modules.tether.core.SystemLocks
import expo.modules.tether.core.TetherController
import expo.modules.tether.core.TetherError
import expo.modules.tether.core.TetherException
import expo.modules.tether.core.TetherNotifications
import expo.modules.tether.core.TetherRuntime
import expo.modules.tether.core.TetherState
import expo.modules.tether.core.TetherStats
import expo.modules.tether.proxy.IpPreference
import expo.modules.tether.proxy.ProxyServer
import expo.modules.tether.wifidirect.WifiDirectGroup
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.net.BindException

/**
 * Foreground service hosting one tethering session: proxy engine + Wi-Fi Direct group.
 * Every lifecycle step runs on the main thread under [lifecycle] so start/stop never interleave.
 */
class TetherService : Service(), TetherController, WifiDirectGroup.Listener {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val lifecycle = Mutex()
  private lateinit var notifications: TetherNotifications

  private var generation = 0
  private var sessionJob: Job? = null
  private var ticker: Job? = null
  private var recovery: Job? = null

  private var options: StartOptions? = null
  private var proxy: ProxyServer? = null
  private var group: WifiDirectGroup? = null
  private var locks: SystemLocks? = null
  private var groupInfo: GroupInfo? = null
  private var joined: List<JoinedDevice> = emptyList()
  private var startedAt = 0L
  private var idleSince = 0L
  private var peakClients = 0

  override fun onCreate() {
    super.onCreate()
    notifications = TetherNotifications(this, stopPendingIntent(this))
    TetherRuntime.controller = this
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val start = intent?.takeIf { it.action == ACTION_START }?.let(StartOptions::from)
    when {
      start != null -> {
        if (!promoteToForeground(start)) return START_NOT_STICKY
        begin(start)
      }
      intent?.action == ACTION_STOP -> stop(StopReason.USER)
      groupInfo == null -> stopSelf()
    }
    return START_NOT_STICKY
  }

  override fun begin(options: StartOptions) {
    scope.launch {
      val myGeneration = ++generation
      val previous = sessionJob
      sessionJob = scope.launch {
        previous?.cancelAndJoin()
        lifecycle.withLock {
          teardown()
          run(options, myGeneration)
        }
      }
    }
  }

  override fun stop(reason: StopReason) {
    scope.launch {
      val pendingStart = sessionJob
      val myGeneration = generation
      pendingStart?.cancelAndJoin()
      lifecycle.withLock { end(reason, myGeneration) }
    }
  }

  private suspend fun run(opts: StartOptions, myGeneration: Int) {
    options = opts
    TetherRuntime.publish(TetherState(Status.STARTING, opts.requestId, TRANSPORT))
    try {
      val transport = WifiDirectGroup(this, this).also { group = it }
      checkPreconditions(transport)
      // Bind the proxy first: if the port is taken (e.g. PdaNet 5.x is running) we fail
      // before touching Wi-Fi Direct, so another app's hotspot is never disturbed.
      val server = ProxyServer(opts.proxyPort, IpPreference.from(opts.ipPreference))
      try {
        withContext(Dispatchers.IO) { server.start() }
      } catch (e: BindException) {
        throw TetherException(
          ErrorCode.PORT_IN_USE,
          "Port ${opts.proxyPort} is already in use. Another hotspot app may be running.",
          e,
        )
      }
      proxy = server
      transport.open()
      val created = transport.create(WifiDirectGroup.Config(opts.networkName, opts.passphrase, opts.band))
      val info = groupInfoOf(created.group, transport.ownerAddress(created.group), created.band, opts)
      groupInfo = info
      joined = WifiDirectGroup.joinedDevices(created.group)
      locks = SystemLocks.acquire(this)
      startedAt = System.currentTimeMillis()
      idleSince = startedAt
      peakClients = 0
      TetherRuntime.publish(TetherState(Status.RUNNING, opts.requestId, TRANSPORT, info, opts.proxyPort, startedAt))
      notifications.show(notifications.running(info, opts.proxyPort, TetherStats()))
      ticker = scope.launch { tickLoop() }
    } catch (e: CancellationException) {
      teardown()
      throw e
    } catch (e: Throwable) {
      teardown()
      TetherRuntime.publish(TetherState(Status.FAILED, opts.requestId, TRANSPORT, error = TetherError.from(e)))
      TetherRuntime.publishStats(TetherStats())
      if (myGeneration == generation) finish()
    }
  }

  private suspend fun end(reason: StopReason, myGeneration: Int) {
    val current = TetherRuntime.state.value
    if (current.status == Status.RUNNING || current.status == Status.STARTING) {
      TetherRuntime.publish(current.copy(status = Status.STOPPING))
    }
    val summary = summarize(reason)
    teardown()
    if (current.status != Status.FAILED) {
      TetherRuntime.publish(TetherState(Status.IDLE, current.requestId, lastSession = summary ?: current.lastSession))
    }
    TetherRuntime.publishStats(TetherStats())
    if (myGeneration == generation) finish()
  }

  private suspend fun teardown() = withContext(NonCancellable) {
    ticker?.cancel()
    ticker = null
    recovery?.cancel()
    recovery = null
    proxy?.close()
    proxy = null
    group?.let { transport ->
      withTimeoutOrNull(REMOVE_TIMEOUT_MS) { runCatching { transport.remove() } }
      transport.close()
    }
    group = null
    locks?.release()
    locks = null
    groupInfo = null
    joined = emptyList()
    startedAt = 0L
  }

  private suspend fun tickLoop() {
    var tick = 0
    while (scope.isActive) {
      val stats = snapshot()
      TetherRuntime.publishStats(stats)
      val info = groupInfo
      val opts = options
      if (info != null && opts != null && tick % NOTIFY_EVERY_TICKS == 0) {
        notifications.show(notifications.running(info, opts.proxyPort, stats))
      }
      checkIdle(stats)
      tick++
      delay(TICK_MS)
    }
  }

  private fun snapshot(): TetherStats {
    val server = proxy ?: return TetherStats()
    val now = System.currentTimeMillis()
    val namesByAddress = joined.mapNotNull { d -> d.address?.let { it to d.name } }.toMap()
    val clients = server.registry.all()
      .map { c ->
        ClientSnapshot(
          address = c.address,
          kind = c.kind.id,
          deviceName = namesByAddress[c.address],
          bytesUp = c.bytesUp,
          bytesDown = c.bytesDown,
          activeConnections = c.activeConnections,
          totalConnections = c.totalConnections,
          firstSeenAt = c.firstSeenAt,
          lastSeenAt = c.lastSeenAt,
          joined = namesByAddress.containsKey(c.address),
        )
      }
      .sortedByDescending { it.lastSeenAt }
    val online = clients.count { it.activeConnections > 0 || now - it.lastSeenAt < RECENT_MS }
    peakClients = maxOf(peakClients, joined.size, online)
    return TetherStats(
      clients = clients,
      joinedDevices = joined,
      bytesUp = clients.sumOf { it.bytesUp },
      bytesDown = clients.sumOf { it.bytesDown },
      activeConnections = clients.sumOf { it.activeConnections },
      updatedAt = now,
    )
  }

  /** "WiFi idle timer": stop after N minutes with no joined device and no traffic. */
  private fun checkIdle(stats: TetherStats) {
    val minutes = options?.idleTimeoutMinutes ?: 0
    if (minutes <= 0) return
    val now = System.currentTimeMillis()
    val busy = joined.isNotEmpty() || stats.activeConnections > 0 ||
      stats.clients.any { now - it.lastSeenAt < RECENT_MS }
    if (busy) {
      idleSince = now
    } else if (now - idleSince >= minutes * 60_000L) {
      stop(StopReason.IDLE_TIMEOUT)
    }
  }

  private fun summarize(reason: StopReason): SessionSummary? {
    if (startedAt == 0L) return null
    val registry = proxy?.registry
    return SessionSummary(
      startedAt = startedAt,
      endedAt = System.currentTimeMillis(),
      bytesUp = registry?.totalUp() ?: 0,
      bytesDown = registry?.totalDown() ?: 0,
      peakClients = peakClients,
      reason = reason,
    )
  }

  override fun onGroupChanged(group: WifiP2pGroup?) {
    val info = groupInfo ?: return
    if (group != null && group.isGroupOwner && group.networkName == info.networkName) {
      joined = WifiDirectGroup.joinedDevices(group)
      return
    }
    if (TetherRuntime.state.value.status == Status.RUNNING && recovery?.isActive != true) recover()
  }

  override fun onP2pEnabledChanged(enabled: Boolean) {
    if (!enabled && groupInfo != null) stop(StopReason.WIFI_DISABLED)
  }

  /** The framework may drop the group (e.g. a Wi-Fi channel switch). Confirm, then recreate once. */
  private fun recover() {
    recovery = scope.launch {
      delay(RECOVERY_DELAY_MS)
      val transport = group ?: return@launch
      val opts = options ?: return@launch
      val expected = groupInfo?.networkName ?: return@launch
      try {
        val current = transport.currentGroup()
        if (current != null && current.isGroupOwner && current.networkName == expected) {
          joined = WifiDirectGroup.joinedDevices(current)
          return@launch
        }
        val created = transport.create(WifiDirectGroup.Config(opts.networkName, opts.passphrase, opts.band))
        joined = WifiDirectGroup.joinedDevices(created.group)
      } catch (e: CancellationException) {
        throw e
      } catch (e: Throwable) {
        stop(StopReason.GROUP_LOST)
      }
    }
  }

  private fun checkPreconditions(transport: WifiDirectGroup) {
    if (!transport.isSupported()) {
      throw TetherException(ErrorCode.UNSUPPORTED, "This device does not support Wi-Fi Direct.")
    }
    val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      Manifest.permission.NEARBY_WIFI_DEVICES
    } else {
      Manifest.permission.ACCESS_FINE_LOCATION
    }
    if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) {
      throw TetherException(ErrorCode.PERMISSION_DENIED, "Allow \"Nearby devices\" so the hotspot can be created.")
    }
    if (getSystemService(WifiManager::class.java)?.isWifiEnabled != true) {
      throw TetherException(ErrorCode.WIFI_DISABLED, "Turn on Wi-Fi to host a Wi-Fi Direct hotspot.")
    }
  }

  private fun promoteToForeground(opts: StartOptions): Boolean = try {
    startForeground(
      TetherNotifications.NOTIFICATION_ID,
      notifications.starting(opts.networkName),
      ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE,
    )
    true
  } catch (e: Exception) {
    TetherRuntime.publish(
      TetherState(Status.FAILED, opts.requestId, TRANSPORT, error = TetherError(ErrorCode.UNKNOWN, e.message ?: "Cannot start service")),
    )
    stopSelf()
    false
  }

  private fun finish() {
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    if (TetherRuntime.controller === this) TetherRuntime.controller = null
    // Killed mid-session by the system: release everything without suspending.
    ticker?.cancel()
    proxy?.close()
    group?.removeAndClose()
    locks?.release()
    val state = TetherRuntime.state.value
    if (state.status == Status.RUNNING || state.status == Status.STARTING || state.status == Status.STOPPING) {
      TetherRuntime.publish(TetherState(Status.IDLE, state.requestId, lastSession = summarize(StopReason.SYSTEM)))
      TetherRuntime.publishStats(TetherStats())
    }
    scope.cancel()
    super.onDestroy()
  }

  companion object {
    const val ACTION_START = "expo.modules.tether.action.START"
    const val ACTION_STOP = "expo.modules.tether.action.STOP"
    const val TRANSPORT = "wifiDirect"
    private const val TICK_MS = 1_000L
    private const val NOTIFY_EVERY_TICKS = 3
    private const val RECENT_MS = 60_000L
    private const val REMOVE_TIMEOUT_MS = 3_000L
    private const val RECOVERY_DELAY_MS = 1_500L

    /** Starts (or restarts with new options) the session. Must be called while the app is visible. */
    fun start(context: Context, options: StartOptions) {
      TetherRuntime.controller?.let {
        it.begin(options)
        return
      }
      val intent = options.writeTo(Intent(context, TetherService::class.java).setAction(ACTION_START))
      context.startForegroundService(intent)
    }

    private fun stopPendingIntent(context: Context): PendingIntent = PendingIntent.getService(
      context,
      1,
      Intent(context, TetherService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun groupInfoOf(group: WifiP2pGroup, owner: String, band: String, opts: StartOptions) = GroupInfo(
      networkName = group.networkName ?: opts.networkName,
      passphrase = group.passphrase ?: opts.passphrase,
      ownerAddress = owner,
      interfaceName = group.`interface`,
      frequencyMhz = group.frequency,
      band = WifiDirectGroup.bandOf(group.frequency, band),
    )
  }
}
