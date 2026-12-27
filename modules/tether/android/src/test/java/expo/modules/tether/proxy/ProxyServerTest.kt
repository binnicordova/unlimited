package expo.modules.tether.proxy

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.ByteArrayInputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

/** End-to-end tests of the proxy on loopback: PAC, plain HTTP forwarding, CONNECT tunnels, stats. */
class ProxyServerTest {
  private lateinit var origin: ServerSocket
  private lateinit var proxy: ProxyServer

  @Before
  fun setUp() {
    origin = ServerSocket(0, 50, InetAddress.getLoopbackAddress())
    thread(isDaemon = true) {
      while (!origin.isClosed) {
        val socket = runCatching { origin.accept() }.getOrNull() ?: break
        thread(isDaemon = true) { echoHttp(socket) }
      }
    }
    proxy = ProxyServer(0, IpPreference.IPV4)
    proxy.start()
  }

  @After
  fun tearDown() {
    proxy.close()
    origin.close()
  }

  @Test
  fun servesPacAtRoot() {
    val response = exchange("GET / HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
    assertTrue(response.startsWith("HTTP/1.1 200 OK"))
    assertTrue(response.contains("application/x-ns-proxy-autoconfig"))
    assertTrue(response.contains("PROXY 127.0.0.1:${proxy.boundPort}; DIRECT"))
  }

  @Test
  fun forwardsAbsoluteFormHttpRequests() {
    val response = exchange(
      "GET http://localhost:${origin.localPort}/hello?x=1 HTTP/1.1\r\nHost: localhost:${origin.localPort}\r\n" +
        "Proxy-Connection: keep-alive\r\nUser-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)\r\n\r\n",
    )
    assertTrue(response, response.startsWith("HTTP/1.1 200 OK"))
    assertTrue(response, response.contains("GET /hello?x=1 HTTP/1.1"))
    assertTrue("hop-by-hop header must be stripped", !response.contains("Proxy-Connection"))
    assertTrue(response.contains("Connection: close"))
    waitFor { proxy.registry.all().firstOrNull()?.kind == DeviceKind.MAC }
    val stats = proxy.registry.all().single()
    assertTrue(stats.bytesUp > 0 && stats.bytesDown > 0)
  }

  @Test
  fun tunnelsConnectRequests() {
    Socket(InetAddress.getLoopbackAddress(), proxy.boundPort).use { socket ->
      val out = socket.getOutputStream()
      out.write("CONNECT localhost:${origin.localPort} HTTP/1.1\r\nHost: localhost\r\n\r\n".toByteArray())
      val input = socket.getInputStream()
      val established = readHead(input)
      assertTrue(established, established.startsWith("HTTP/1.1 200 Connection Established"))
      out.write("GET /tunnel HTTP/1.1\r\nHost: origin\r\nConnection: close\r\n\r\n".toByteArray())
      val body = input.readBytes().toString(Charsets.ISO_8859_1)
      assertTrue(body, body.contains("GET /tunnel HTTP/1.1"))
    }
  }

  @Test
  fun answersBadGatewayForUnknownHosts() {
    val unresolvable = ProxyServer(0, IpPreference.IPV4, resolver = { throw java.net.UnknownHostException(it) })
    unresolvable.start()
    try {
      val response = exchange("CONNECT nowhere.invalid:443 HTTP/1.1\r\n\r\n", unresolvable.boundPort)
      assertTrue(response, response.startsWith("HTTP/1.1 502"))
    } finally {
      unresolvable.close()
    }
  }

  @Test
  fun socks5TunnelsTcpConnect() {
    Socket(InetAddress.getLoopbackAddress(), proxy.boundPort).use { socket ->
      socket.soTimeout = 5_000
      val out = socket.getOutputStream()
      val input = socket.getInputStream()
      out.write(byteArrayOf(5, 1, 0))
      assertEquals(listOf<Byte>(5, 0), input.readNBytes(2).toList())
      val host = "localhost".toByteArray()
      val port = origin.localPort
      out.write(byteArrayOf(5, 1, 0, 3, host.size.toByte()) + host + byteArrayOf((port shr 8).toByte(), port.toByte()))
      val reply = input.readNBytes(10)
      assertEquals("succeeded", 0, reply[1].toInt())
      out.write("GET /socks HTTP/1.1\r\nHost: origin\r\nConnection: close\r\n\r\n".toByteArray())
      val body = input.readBytes().toString(Charsets.ISO_8859_1)
      assertTrue(body, body.contains("GET /socks HTTP/1.1"))
    }
  }

  @Test
  fun socks5RelaysUdpDatagrams() {
    val loopback = InetAddress.getByName("127.0.0.1")
    DatagramSocket(0, loopback).use { echo ->
      echo.soTimeout = 5_000
      Socket(loopback, proxy.boundPort).use { control ->
        control.soTimeout = 5_000
        val out = control.getOutputStream()
        val input = control.getInputStream()
        out.write(byteArrayOf(5, 1, 0))
        assertEquals(listOf<Byte>(5, 0), input.readNBytes(2).toList())
        out.write(byteArrayOf(5, 3, 0, 1, 0, 0, 0, 0, 0, 0))
        val reply = input.readNBytes(10)
        assertEquals(listOf<Byte>(5, 0, 0, 1, 127, 0, 0, 1), reply.take(8))
        val relayPort = ((reply[8].toInt() and 0xFF) shl 8) or (reply[9].toInt() and 0xFF)

        DatagramSocket(0, loopback).use { udp ->
          udp.soTimeout = 5_000
          val port = echo.localPort
          val header = byteArrayOf(0, 0, 0, 1, 127, 0, 0, 1, (port shr 8).toByte(), port.toByte())
          val fragment = header.copyOf().apply { this[2] = 1 } + "drop".toByteArray()
          udp.send(DatagramPacket(fragment, fragment.size, loopback, relayPort))
          val payloads = listOf("ping".toByteArray(), ByteArray(1400) { it.toByte() })
          for (payload in payloads) {
            val datagram = header + payload
            udp.send(DatagramPacket(datagram, datagram.size, loopback, relayPort))
            val packet = DatagramPacket(ByteArray(2048), 2048)
            echo.receive(packet)
            assertTrue(payload.contentEquals(packet.data.copyOf(packet.length)))
            echo.send(packet)
            val response = DatagramPacket(ByteArray(2048), 2048)
            udp.receive(response)
            assertEquals(relayPort, response.port)
            assertTrue(datagram.contentEquals(response.data.copyOf(response.length)))
          }
          waitFor { proxy.registry.all().single().bytesDown == 1404L }
          assertEquals(1404L, proxy.registry.all().single().bytesUp)
        }
      }
    }
    waitFor { proxy.registry.all().single().activeConnections == 0 }
  }

  @Test
  fun socks5RejectsUnsupportedAuthentication() {
    Socket(InetAddress.getLoopbackAddress(), proxy.boundPort).use { socket ->
      socket.soTimeout = 5_000
      socket.getOutputStream().write(byteArrayOf(5, 1, 2))
      assertEquals(listOf<Byte>(5, -1), socket.getInputStream().readBytes().toList())
    }
  }

  @Test
  fun socks5RejectsUnsupportedCommands() {
    Socket(InetAddress.getLoopbackAddress(), proxy.boundPort).use { socket ->
      socket.soTimeout = 5_000
      val out = socket.getOutputStream()
      val input = socket.getInputStream()
      out.write(byteArrayOf(5, 1, 0))
      input.readNBytes(2)
      out.write(byteArrayOf(5, 2, 0, 1, 127, 0, 0, 1, 0, 80)) // BIND
      assertEquals(Socks5.REP_COMMAND_NOT_SUPPORTED, input.readNBytes(10)[1].toInt())
    }
  }

  @Test
  fun parsesTargets() {
    assertEquals(HostPort("example.com", 443), HostPort.parse("example.com:443", 80))
    assertEquals(HostPort("::1", 8443), HostPort.parse("[::1]:8443", 80))
    assertEquals(HostPort("example.com", 80), HostPort.parse("user:pw@example.com", 80))
    val url = AbsoluteUrl.parse("http://example.com?q=1")!!
    assertEquals("/?q=1", url.pathAndQuery)
    assertEquals(DeviceKind.ANDROID, DeviceKind.fromUserAgent("Mozilla/5.0 (Linux; Android 16; SM-A266M)"))
    assertEquals(DeviceKind.IPHONE, DeviceKind.fromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)"))
    val head = HttpHead.read(ByteArrayInputStream("GET / HTTP/1.1\nHost: a\n\nBODY".toByteArray()))!!
    assertEquals("BODY", String(head.leftover))
  }

  @Test
  fun onlyServesLocalClients() {
    assertTrue(ProxyServer.isLocalClient(InetAddress.getByName("192.168.49.17")))
    assertTrue(ProxyServer.isLocalClient(InetAddress.getByName("127.0.0.1")))
    assertTrue(!ProxyServer.isLocalClient(InetAddress.getByName("100.64.1.2")))
    assertTrue(!ProxyServer.isLocalClient(InetAddress.getByName("8.8.8.8")))
  }

  private fun exchange(request: String, port: Int = proxy.boundPort): String =
    Socket(InetAddress.getLoopbackAddress(), port).use { socket ->
      socket.soTimeout = 5_000
      socket.getOutputStream().write(request.toByteArray(Charsets.ISO_8859_1))
      socket.getInputStream().readBytes().toString(Charsets.ISO_8859_1)
    }

  private fun readHead(input: java.io.InputStream): String {
    val bytes = StringBuilder()
    while (!bytes.endsWith("\r\n\r\n")) {
      val b = input.read()
      if (b < 0) break
      bytes.append(b.toChar())
    }
    return bytes.toString()
  }

  /** Tiny origin server: replies 200 with the received request head as the body. */
  private fun echoHttp(socket: Socket) = socket.use {
    val head = readHead(it.getInputStream())
    val body = head.toByteArray(Charsets.ISO_8859_1)
    it.getOutputStream().write(
      ("HTTP/1.1 200 OK\r\nContent-Length: ${body.size}\r\nConnection: close\r\n\r\n").toByteArray() + body,
    )
  }

  private fun waitFor(condition: () -> Boolean) {
    val deadline = System.currentTimeMillis() + 3_000
    while (!condition() && System.currentTimeMillis() < deadline) Thread.sleep(20)
    assertTrue("condition not met in time", condition())
  }
}
