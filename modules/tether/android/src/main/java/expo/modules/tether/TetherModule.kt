package expo.modules.tether

import android.content.Context
import android.net.wifi.p2p.WifiP2pManager
import android.os.Build
import android.os.PowerManager
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.tether.core.ErrorCode
import expo.modules.tether.core.StartOptions
import expo.modules.tether.core.Status
import expo.modules.tether.core.StopReason
import expo.modules.tether.core.TetherError
import expo.modules.tether.core.TetherRuntime
import expo.modules.tether.core.TetherState
import expo.modules.tether.core.observeWifiTethering
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.util.UUID

/** Options accepted from JS for a Wi-Fi Direct session. Mirrors `WifiDirectStartOptions` in TS. */
class WifiDirectOptions : Record {
  @Field val networkName: String = ""
  @Field val passphrase: String = ""
  @Field val band: String = "auto"
  @Field val proxyPort: Int = 8000
  @Field val idleTimeoutMinutes: Int = 0
  @Field val ipPreference: String = "ipv4"
}

class TetherModule : Module() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  private var stateJob: Job? = null
  private var statsJob: Job? = null
  private var hotspotJob: Job? = null

  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Tether")

    Events(EVENT_STATE, EVENT_STATS, EVENT_HOTSPOT)

    OnStartObserving(EVENT_HOTSPOT) {
      hotspotJob?.cancel()
      if (Build.VERSION.SDK_INT >= 36) {
        hotspotJob = scope.launch {
          observeWifiTethering(context)
            .catch { sendEvent(EVENT_HOTSPOT, mapOf("active" to null)) }
            .collect { sendEvent(EVENT_HOTSPOT, mapOf("active" to it)) }
        }
      }
    }
    OnStopObserving(EVENT_HOTSPOT) {
      hotspotJob?.cancel()
      hotspotJob = null
    }
    OnStartObserving(EVENT_STATE) {
      stateJob?.cancel()
      stateJob = scope.launch { TetherRuntime.state.collect { sendEvent(EVENT_STATE, it.toMap()) } }
    }
    OnStopObserving(EVENT_STATE) {
      stateJob?.cancel()
      stateJob = null
    }
    OnStartObserving(EVENT_STATS) {
      statsJob?.cancel()
      statsJob = scope.launch { TetherRuntime.stats.collect { sendEvent(EVENT_STATS, it.toMap()) } }
    }
    OnStopObserving(EVENT_STATS) {
      statsJob?.cancel()
      statsJob = null
    }
    OnDestroy { scope.cancel() }

    Function("getCapabilities") {
      val pm = context.packageManager
      mapOf(
        "wifiDirect" to (pm.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT) &&
          context.getSystemService(WifiP2pManager::class.java) != null),
        "clientAddresses" to (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM),
        "sdkInt" to Build.VERSION.SDK_INT,
      )
    }

    Function("getState") { TetherRuntime.state.value.toMap() }

    Function("getStats") { TetherRuntime.stats.value.toMap() }

    Function("isIgnoringBatteryOptimizations") {
      context.getSystemService(PowerManager::class.java)?.isIgnoringBatteryOptimizations(context.packageName) == true
    }

    /** Resolves with the resulting state (`running` or `failed`); never rejects for domain errors. */
    AsyncFunction("startWifiDirect") Coroutine { options: WifiDirectOptions ->
      val requestId = UUID.randomUUID().toString()
      val start = StartOptions(
        requestId = requestId,
        networkName = options.networkName,
        passphrase = options.passphrase,
        band = options.band,
        proxyPort = options.proxyPort,
        idleTimeoutMinutes = options.idleTimeoutMinutes,
        ipPreference = options.ipPreference,
      )
      val launched = withContext(Dispatchers.Main) {
        runCatching { TetherService.start(context, start) }
      }
      launched.exceptionOrNull()?.let { e ->
        return@Coroutine failed(requestId, ErrorCode.UNKNOWN, e.message ?: "Could not start the hotspot service.")
      }
      val settled = withTimeoutOrNull(START_TIMEOUT_MS) {
        TetherRuntime.state.first { it.requestId == requestId && (it.status == Status.RUNNING || it.status == Status.FAILED) }
      }
      settled?.toMap() ?: failed(requestId, ErrorCode.START_TIMEOUT, "The hotspot took too long to start.")
    }

    AsyncFunction("stop") Coroutine { ->
      val controller = TetherRuntime.controller
      if (controller != null) {
        controller.stop(StopReason.USER)
        withTimeoutOrNull(STOP_TIMEOUT_MS) {
          TetherRuntime.state.first { it.status == Status.IDLE || it.status == Status.FAILED }
        }
      }
      TetherRuntime.state.value.toMap()
    }
  }

  private fun failed(requestId: String, code: String, message: String): Map<String, Any?> =
    TetherState(Status.FAILED, requestId, TetherService.TRANSPORT, error = TetherError(code, message)).toMap()

  companion object {
    private const val EVENT_STATE = "onStateChange"
    private const val EVENT_STATS = "onStatsChange"
    private const val EVENT_HOTSPOT = "onSystemHotspotChange"
    private const val START_TIMEOUT_MS = 30_000L
    private const val STOP_TIMEOUT_MS = 10_000L
  }
}
