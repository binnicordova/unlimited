package expo.modules.tether.core

import android.content.Intent
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class Status(val id: String) { IDLE("idle"), STARTING("starting"), RUNNING("running"), STOPPING("stopping"), FAILED("failed") }

enum class StopReason(val id: String) {
  USER("user"), IDLE_TIMEOUT("idleTimeout"), WIFI_DISABLED("wifiDisabled"), GROUP_LOST("groupLost"), SYSTEM("system")
}

/** Error codes shared with the JS domain (`src/domain/tethering/errors.ts`). */
object ErrorCode {
  const val UNSUPPORTED = "UNSUPPORTED"
  const val PERMISSION_DENIED = "PERMISSION_DENIED"
  const val WIFI_DISABLED = "WIFI_DISABLED"
  const val P2P_BUSY = "P2P_BUSY"
  const val PORT_IN_USE = "PORT_IN_USE"
  const val GROUP_CREATE_FAILED = "GROUP_CREATE_FAILED"
  const val START_TIMEOUT = "START_TIMEOUT"
  const val UNKNOWN = "UNKNOWN"
}

class TetherException(val code: String, message: String, cause: Throwable? = null) : Exception(message, cause)

data class TetherError(val code: String, val message: String) {
  fun toMap() = mapOf("code" to code, "message" to message)

  companion object {
    fun from(e: Throwable) = when (e) {
      is TetherException -> TetherError(e.code, e.message ?: e.code)
      else -> TetherError(ErrorCode.UNKNOWN, e.message ?: e.javaClass.simpleName)
    }
  }
}

/** Options for one Wi-Fi Direct session; travels JS → module → service intent. */
data class StartOptions(
  val requestId: String,
  val networkName: String,
  val passphrase: String,
  val band: String,
  val proxyPort: Int,
  val idleTimeoutMinutes: Int,
  val ipPreference: String,
) {
  fun writeTo(intent: Intent): Intent = intent
    .putExtra(K_REQUEST, requestId)
    .putExtra(K_NAME, networkName)
    .putExtra(K_PASS, passphrase)
    .putExtra(K_BAND, band)
    .putExtra(K_PORT, proxyPort)
    .putExtra(K_IDLE, idleTimeoutMinutes)
    .putExtra(K_IP, ipPreference)

  companion object {
    private const val K_REQUEST = "requestId"
    private const val K_NAME = "networkName"
    private const val K_PASS = "passphrase"
    private const val K_BAND = "band"
    private const val K_PORT = "proxyPort"
    private const val K_IDLE = "idleTimeoutMinutes"
    private const val K_IP = "ipPreference"

    fun from(intent: Intent): StartOptions? {
      val requestId = intent.getStringExtra(K_REQUEST) ?: return null
      return StartOptions(
        requestId = requestId,
        networkName = intent.getStringExtra(K_NAME).orEmpty(),
        passphrase = intent.getStringExtra(K_PASS).orEmpty(),
        band = intent.getStringExtra(K_BAND) ?: "auto",
        proxyPort = intent.getIntExtra(K_PORT, 8000),
        idleTimeoutMinutes = intent.getIntExtra(K_IDLE, 0),
        ipPreference = intent.getStringExtra(K_IP) ?: "ipv4",
      )
    }
  }
}

data class GroupInfo(
  val networkName: String,
  val passphrase: String,
  val ownerAddress: String,
  val interfaceName: String?,
  val frequencyMhz: Int,
  val band: String,
) {
  fun toMap() = mapOf(
    "networkName" to networkName,
    "passphrase" to passphrase,
    "ownerAddress" to ownerAddress,
    "interfaceName" to interfaceName,
    "frequencyMhz" to frequencyMhz,
    "band" to band,
  )
}

data class SessionSummary(
  val startedAt: Long,
  val endedAt: Long,
  val bytesUp: Long,
  val bytesDown: Long,
  val peakClients: Int,
  val reason: StopReason,
) {
  fun toMap() = mapOf(
    "startedAt" to startedAt.toDouble(),
    "endedAt" to endedAt.toDouble(),
    "bytesUp" to bytesUp.toDouble(),
    "bytesDown" to bytesDown.toDouble(),
    "peakClients" to peakClients,
    "reason" to reason.id,
  )
}

data class TetherState(
  val status: Status = Status.IDLE,
  val requestId: String? = null,
  val transport: String? = null,
  val group: GroupInfo? = null,
  val proxyPort: Int? = null,
  val startedAt: Long? = null,
  val error: TetherError? = null,
  val lastSession: SessionSummary? = null,
) {
  fun toMap(): Map<String, Any?> = mapOf(
    "status" to status.id,
    "requestId" to requestId,
    "transport" to transport,
    "group" to group?.toMap(),
    "proxyPort" to proxyPort,
    "startedAt" to startedAt?.toDouble(),
    "error" to error?.toMap(),
    "lastSession" to lastSession?.toMap(),
  )
}

data class ClientSnapshot(
  val address: String,
  val kind: String,
  val deviceName: String?,
  val bytesUp: Long,
  val bytesDown: Long,
  val activeConnections: Int,
  val totalConnections: Long,
  val firstSeenAt: Long,
  val lastSeenAt: Long,
  val joined: Boolean,
) {
  fun toMap() = mapOf(
    "address" to address,
    "kind" to kind,
    "deviceName" to deviceName,
    "bytesUp" to bytesUp.toDouble(),
    "bytesDown" to bytesDown.toDouble(),
    "activeConnections" to activeConnections,
    "totalConnections" to totalConnections.toDouble(),
    "firstSeenAt" to firstSeenAt.toDouble(),
    "lastSeenAt" to lastSeenAt.toDouble(),
    "joined" to joined,
  )
}

/** A device associated with the Wi-Fi Direct group (it may not be using the proxy yet). */
data class JoinedDevice(val name: String?, val address: String?) {
  fun toMap() = mapOf("name" to name, "address" to address)
}

data class TetherStats(
  val clients: List<ClientSnapshot> = emptyList(),
  val joinedDevices: List<JoinedDevice> = emptyList(),
  val bytesUp: Long = 0,
  val bytesDown: Long = 0,
  val activeConnections: Int = 0,
  val updatedAt: Long = 0,
) {
  fun toMap() = mapOf(
    "clients" to clients.map { it.toMap() },
    "joinedDevices" to joinedDevices.map { it.toMap() },
    "bytesUp" to bytesUp.toDouble(),
    "bytesDown" to bytesDown.toDouble(),
    "activeConnections" to activeConnections,
    "updatedAt" to updatedAt.toDouble(),
  )
}

/** Commands the module can send to a live service instance (same process). */
interface TetherController {
  fun begin(options: StartOptions)
  fun stop(reason: StopReason)
}

/** Process-wide source of truth observed by the JS module and written by the service. */
object TetherRuntime {
  private val stateFlow = MutableStateFlow(TetherState())
  private val statsFlow = MutableStateFlow(TetherStats())

  val state: StateFlow<TetherState> = stateFlow.asStateFlow()
  val stats: StateFlow<TetherStats> = statsFlow.asStateFlow()

  @Volatile var controller: TetherController? = null

  fun publish(state: TetherState) {
    stateFlow.value = state
  }

  fun publishStats(stats: TetherStats) {
    statsFlow.value = stats
  }
}
