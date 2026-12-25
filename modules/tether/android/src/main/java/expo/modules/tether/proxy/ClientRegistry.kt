package expo.modules.tether.proxy

import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

/** Device family guessed from User-Agent headers. [rank] lets specific guesses replace generic ones. */
enum class DeviceKind(val id: String, val rank: Int) {
  UNKNOWN("unknown", 0),
  APPLE("apple", 1),
  LINUX("linux", 1),
  IPHONE("iphone", 2),
  IPAD("ipad", 2),
  MAC("mac", 2),
  WINDOWS("windows", 2),
  ANDROID("android", 2),
  CHROMEOS("chromeos", 2);

  companion object {
    /** Order matters: Android and ChromeOS user agents also contain "Linux". */
    fun fromUserAgent(ua: String): DeviceKind = when {
      ua.contains("iPhone", true) -> IPHONE
      ua.contains("iPad", true) -> IPAD
      ua.contains("CrOS", false) -> CHROMEOS
      ua.contains("Android", true) -> ANDROID
      ua.contains("Windows", true) -> WINDOWS
      ua.contains("Macintosh", true) || ua.contains("Mac OS X", true) || ua.contains("macOS", true) -> MAC
      ua.contains("Darwin", true) || ua.contains("CFNetwork", true) -> APPLE
      ua.contains("Linux", true) || ua.contains("X11", true) -> LINUX
      else -> UNKNOWN
    }
  }
}

/** Live traffic counters for one client address. Thread-safe; written by relay threads. */
class ClientStats(val address: String, now: Long) {
  val firstSeenAt: Long = now
  @Volatile var lastSeenAt: Long = now
    private set
  @Volatile var kind: DeviceKind = DeviceKind.UNKNOWN
    private set

  private val up = AtomicLong()
  private val down = AtomicLong()
  private val active = AtomicInteger()
  private val total = AtomicLong()

  val bytesUp: Long get() = up.get()
  val bytesDown: Long get() = down.get()
  val activeConnections: Int get() = active.get()
  val totalConnections: Long get() = total.get()

  fun addUp(bytes: Long) {
    up.addAndGet(bytes)
    lastSeenAt = System.currentTimeMillis()
  }

  fun addDown(bytes: Long) {
    down.addAndGet(bytes)
    lastSeenAt = System.currentTimeMillis()
  }

  fun connectionOpened() {
    active.incrementAndGet()
    total.incrementAndGet()
    lastSeenAt = System.currentTimeMillis()
  }

  fun connectionClosed() {
    active.decrementAndGet()
  }

  fun observeUserAgent(userAgent: String) {
    val guess = DeviceKind.fromUserAgent(userAgent)
    if (guess.rank > kind.rank) kind = guess
  }
}

/** All clients seen during one proxy session, keyed by IP address. */
class ClientRegistry {
  private val clients = ConcurrentHashMap<String, ClientStats>()

  fun client(address: String): ClientStats =
    clients.computeIfAbsent(address) { ClientStats(it, System.currentTimeMillis()) }

  fun all(): List<ClientStats> = clients.values.toList()

  fun totalUp(): Long = clients.values.sumOf { it.bytesUp }

  fun totalDown(): Long = clients.values.sumOf { it.bytesDown }

  fun activeConnections(): Int = clients.values.sumOf { it.activeConnections }
}
