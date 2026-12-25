package expo.modules.tether.proxy

import java.io.Closeable
import java.io.IOException
import java.net.ConnectException
import java.net.Inet4Address
import java.net.Inet6Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.SynchronousQueue
import java.util.concurrent.ThreadFactory
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

/** Which address family to try first when a hostname resolves to both. */
enum class IpPreference {
  IPV4,
  IPV6;

  companion object {
    fun from(value: String?): IpPreference = if (value.equals("ipv6", ignoreCase = true)) IPV6 else IPV4
  }
}

/**
 * HTTP/HTTPS forward proxy that shares this device's internet connection.
 *
 * - `CONNECT host:port` → TLS tunnel (HTTPS, WebSockets, anything over TCP).
 * - `GET http://host/...` → forwarded as an origin-form request.
 * - `GET /` (addressed to the proxy itself) → proxy auto-config (PAC) script.
 *
 * Only clients on private/local networks are served, so the proxy is never
 * reachable from the mobile network. Pure JVM: no Android dependency, unit-testable.
 */
class ProxyServer(
  private val port: Int,
  private val ipPreference: IpPreference,
  val registry: ClientRegistry = ClientRegistry(),
  private val resolver: (String) -> Array<InetAddress> = { InetAddress.getAllByName(it) },
) : Closeable {
  private val running = AtomicBoolean(false)
  private val sockets: MutableSet<Socket> = ConcurrentHashMap.newKeySet()
  private val executor = ThreadPoolExecutor(
    2, MAX_THREADS, 30, TimeUnit.SECONDS, SynchronousQueue(), NamedDaemonThreads("tether-proxy"),
  )
  @Volatile private var server: ServerSocket? = null

  /** The port actually bound (useful when constructed with port 0 in tests). */
  val boundPort: Int get() = server?.localPort ?: port

  /** Binds on all interfaces. Throws [java.net.BindException] when the port is taken. */
  @Throws(IOException::class)
  fun start() {
    check(!running.get()) { "Proxy already running" }
    val socket = ServerSocket()
    socket.reuseAddress = true
    socket.bind(InetSocketAddress(port), BACKLOG)
    server = socket
    running.set(true)
    Thread({ acceptLoop(socket) }, "tether-proxy-accept").apply { isDaemon = true }.start()
  }

  override fun close() {
    if (!running.getAndSet(false)) return
    server.closeQuietly()
    server = null
    sockets.forEach { it.closeQuietly() }
    sockets.clear()
    executor.shutdownNow()
  }

  private fun acceptLoop(socket: ServerSocket) {
    while (running.get()) {
      val client = try {
        socket.accept()
      } catch (e: IOException) {
        if (running.get()) continue else break
      }
      if (!isLocalClient(client.inetAddress)) {
        client.closeQuietly()
        continue
      }
      try {
        executor.execute { serve(client) }
      } catch (e: RejectedExecutionException) {
        client.closeQuietly()
      }
    }
  }

  private fun serve(client: Socket) {
    sockets += client
    val stats = registry.client(client.inetAddress.hostAddress ?: "unknown")
    var upstream: Socket? = null
    stats.connectionOpened()
    try {
      client.tcpNoDelay = true
      client.soTimeout = HEAD_TIMEOUT_MS
      val head = HttpHead.read(client.getInputStream()) ?: return
      head.header("User-Agent")?.let(stats::observeUserAgent)
      stats.addUp(head.rawLength.toLong())

      when {
        head.method == "CONNECT" -> {
          val target = HostPort.parse(head.target, 443) ?: return respond(client, 400, "Bad Request")
          upstream = openUpstream(client, target) ?: return
          client.getOutputStream().write(ESTABLISHED)
          stats.addDown(ESTABLISHED.size.toLong())
          forwardLeftover(head, upstream, stats)
          relay(client, upstream, stats, halfClose = true)
        }
        head.target.startsWith("/") || isAddressedToProxy(head.target, client) -> servePac(client, head, stats)
        else -> {
          val url = AbsoluteUrl.parse(head.target) ?: return respond(client, 400, "Bad Request")
          upstream = openUpstream(client, url.target) ?: return
          upstream.getOutputStream().write(head.toOriginRequest(url))
          forwardLeftover(head, upstream, stats)
          relay(client, upstream, stats, halfClose = head.isUpgrade)
        }
      }
    } catch (_: IOException) {
      // Client or upstream went away: nothing to report, the sockets are closed below.
    } finally {
      stats.connectionClosed()
      upstream.closeQuietly()
      upstream?.let { sockets -= it }
      client.closeQuietly()
      sockets -= client
    }
  }

  private fun forwardLeftover(head: HttpHead, upstream: Socket, stats: ClientStats) {
    if (head.leftover.isEmpty()) return
    upstream.getOutputStream().write(head.leftover)
    stats.addUp(head.leftover.size.toLong())
  }

  /** Connects upstream honoring [ipPreference]; answers the client with 502/504 on failure. */
  private fun openUpstream(client: Socket, target: HostPort): Socket? {
    return try {
      connect(target).also { sockets += it }
    } catch (e: UnknownHostException) {
      respond(client, 502, "DNS lookup failed for ${target.host}")
      null
    } catch (e: SocketTimeoutException) {
      respond(client, 504, "Timed out connecting to ${target.host}")
      null
    } catch (e: IOException) {
      respond(client, 502, "Cannot reach ${target.host}")
      null
    }
  }

  private fun connect(target: HostPort): Socket {
    val preferred: (InetAddress) -> Boolean = when (ipPreference) {
      IpPreference.IPV4 -> { a -> a is Inet4Address }
      IpPreference.IPV6 -> { a -> a is Inet6Address }
    }
    val candidates = resolver(target.host).sortedByDescending(preferred).take(MAX_ADDRESS_ATTEMPTS)
    var lastError: IOException = UnknownHostException(target.host)
    for (address in candidates) {
      val socket = Socket()
      try {
        socket.connect(InetSocketAddress(address, target.port), CONNECT_TIMEOUT_MS)
        socket.tcpNoDelay = true
        return socket
      } catch (e: IOException) {
        socket.closeQuietly()
        lastError = if (e is SocketTimeoutException || e is ConnectException) e else IOException(e)
      }
    }
    throw lastError
  }

  /**
   * Pipes bytes both ways until one side finishes. With [halfClose], an EOF from one side is
   * forwarded as a TCP half-close so the other direction can drain (needed by some TLS stacks).
   */
  private fun relay(client: Socket, upstream: Socket, stats: ClientStats, halfClose: Boolean) {
    client.soTimeout = POLL_TIMEOUT_MS
    upstream.soTimeout = POLL_TIMEOUT_MS
    val lastActivity = AtomicLong(System.currentTimeMillis())
    val uploadDone = CountDownLatch(1)
    try {
      executor.execute {
        try {
          pump(client, upstream, lastActivity, stats::addUp)
          upstream.shutdownOutputQuietly()
        } catch (_: IOException) {
          client.closeQuietly()
          upstream.closeQuietly()
        } finally {
          uploadDone.countDown()
        }
      }
    } catch (e: RejectedExecutionException) {
      return
    }
    try {
      pump(upstream, client, lastActivity, stats::addDown)
      if (halfClose) {
        client.shutdownOutputQuietly()
        uploadDone.await()
      }
    } catch (_: IOException) {
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    } finally {
      client.closeQuietly()
      upstream.closeQuietly()
    }
  }

  private fun pump(from: Socket, to: Socket, lastActivity: AtomicLong, count: (Long) -> Unit) {
    val input = from.getInputStream()
    val output = to.getOutputStream()
    val buffer = ByteArray(BUFFER_BYTES)
    while (true) {
      val read = try {
        input.read(buffer)
      } catch (e: SocketTimeoutException) {
        if (System.currentTimeMillis() - lastActivity.get() >= IDLE_TIMEOUT_MS) throw e
        continue
      }
      if (read < 0) return
      output.write(buffer, 0, read)
      lastActivity.set(System.currentTimeMillis())
      count(read.toLong())
    }
  }

  private fun isAddressedToProxy(target: String, client: Socket): Boolean {
    val url = AbsoluteUrl.parse(target) ?: return false
    if (url.target.port != boundPort) return false
    val host = url.target.host
    return host.equals("localhost", true) || host == client.localAddress.hostAddress
  }

  private fun servePac(client: Socket, head: HttpHead, stats: ClientStats) {
    if (head.method != "GET" && head.method != "HEAD") return respond(client, 405, "Method Not Allowed")
    val host = client.localAddress.hostAddress ?: "127.0.0.1"
    val body = Pac.script(host, boundPort).toByteArray(Charsets.UTF_8)
    val response = buildString {
      append("HTTP/1.1 200 OK\r\n")
      append("Content-Type: ").append(Pac.MIME_TYPE).append("\r\n")
      append("Cache-Control: no-cache, no-store, must-revalidate, max-age=0\r\n")
      append("Pragma: no-cache\r\n")
      append("Content-Length: ").append(body.size).append("\r\n")
      append("Connection: close\r\n\r\n")
    }.toByteArray(Charsets.ISO_8859_1)
    val output = client.getOutputStream()
    output.write(response)
    if (head.method == "GET") output.write(body)
    output.flush()
    stats.addDown((response.size + if (head.method == "GET") body.size else 0).toLong())
  }

  private fun respond(client: Socket, code: Int, reason: String) {
    val body = "$code $reason\n".toByteArray(Charsets.UTF_8)
    val head = "HTTP/1.1 $code ${STATUS_TEXT[code] ?: "Error"}\r\n" +
      "Content-Type: text/plain; charset=utf-8\r\nContent-Length: ${body.size}\r\nConnection: close\r\n\r\n"
    try {
      client.getOutputStream().apply {
        write(head.toByteArray(Charsets.ISO_8859_1))
        write(body)
        flush()
      }
    } catch (_: IOException) {
    }
  }

  companion object {
    private const val BACKLOG = 128
    private const val MAX_THREADS = 1024
    private const val BUFFER_BYTES = 32 * 1024
    private const val MAX_ADDRESS_ATTEMPTS = 4
    const val HEAD_TIMEOUT_MS = 30_000
    const val CONNECT_TIMEOUT_MS = 12_000
    private const val POLL_TIMEOUT_MS = 30_000
    private const val IDLE_TIMEOUT_MS = 10 * 60_000L
    private val ESTABLISHED = "HTTP/1.1 200 Connection Established\r\n\r\n".toByteArray(Charsets.ISO_8859_1)
    private val STATUS_TEXT = mapOf(
      400 to "Bad Request", 405 to "Method Not Allowed", 502 to "Bad Gateway", 504 to "Gateway Timeout",
    )

    /** Loopback, link-local, RFC 1918 and IPv6 ULA: the Wi-Fi Direct group and USB/adb links. */
    fun isLocalClient(address: InetAddress): Boolean =
      address.isLoopbackAddress || address.isSiteLocalAddress || address.isLinkLocalAddress ||
        (address is Inet6Address && (address.address[0].toInt() and 0xFE) == 0xFC)
  }
}

/** Proxy auto-config script served at the proxy root (`http://<host>:<port>/`). */
object Pac {
  const val MIME_TYPE = "application/x-ns-proxy-autoconfig"

  fun script(proxyHost: String, port: Int): String = """
    |function FindProxyForURL(url, host) {
    |  if (isPlainHostName(host) || host == "$proxyHost" || shExpMatch(host, "*.local")) return "DIRECT";
    |  return "PROXY $proxyHost:$port; DIRECT";
    |}
    |""".trimMargin()
}

private class NamedDaemonThreads(private val prefix: String) : ThreadFactory {
  private val counter = AtomicInteger()
  override fun newThread(task: Runnable): Thread =
    Thread(task, "$prefix-${counter.incrementAndGet()}").apply { isDaemon = true }
}

internal fun Closeable?.closeQuietly() {
  try {
    this?.close()
  } catch (_: Exception) {
  }
}

private fun Socket.shutdownOutputQuietly() {
  try {
    if (!isClosed && !isOutputShutdown) shutdownOutput()
  } catch (_: IOException) {
  }
}
