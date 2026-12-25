package expo.modules.tether.proxy

import java.io.InputStream

/** Host + port pair parsed from a CONNECT target or an absolute URL authority. */
data class HostPort(val host: String, val port: Int) {
  companion object {
    fun parse(authority: String, defaultPort: Int): HostPort? {
      val value = authority.substringAfterLast('@').trim()
      if (value.isEmpty()) return null
      if (value.startsWith("[")) {
        val end = value.indexOf(']')
        if (end < 0) return null
        val host = value.substring(1, end)
        val rest = value.substring(end + 1)
        val port = if (rest.startsWith(":")) rest.drop(1).toIntOrNull() else defaultPort
        return port?.takeIf { it in 1..65535 }?.let { HostPort(host, it) }
      }
      val colon = value.lastIndexOf(':')
      // More than one colon without brackets is a bare IPv6 literal.
      if (colon < 0 || value.indexOf(':') != colon) return HostPort(value, defaultPort)
      val port = value.substring(colon + 1).toIntOrNull()?.takeIf { it in 1..65535 } ?: return null
      return HostPort(value.substring(0, colon), port)
    }
  }
}

/** An absolute-form request target such as `http://example.com:8080/path?q=1`. */
data class AbsoluteUrl(val target: HostPort, val authority: String, val pathAndQuery: String) {
  companion object {
    private const val SCHEME = "http://"

    fun parse(raw: String): AbsoluteUrl? {
      if (!raw.regionMatches(0, SCHEME, 0, SCHEME.length, ignoreCase = true)) return null
      val rest = raw.substring(SCHEME.length)
      val slash = rest.indexOfAny(charArrayOf('/', '?'))
      val authority = (if (slash < 0) rest else rest.substring(0, slash)).substringAfterLast('@')
      val path = if (slash < 0) "/" else rest.substring(slash).let { if (it.startsWith("?")) "/$it" else it }
      val target = HostPort.parse(authority, 80) ?: return null
      return AbsoluteUrl(target, authority, path)
    }
  }
}

/**
 * The head of an HTTP request read from a client: request line + headers.
 * [leftover] holds bytes that arrived after the head (request body or early TLS bytes).
 */
class HttpHead(
  val method: String,
  val target: String,
  val version: String,
  val headers: List<Pair<String, String>>,
  val rawLength: Int,
  val leftover: ByteArray,
) {
  fun header(name: String): String? = headers.firstOrNull { it.first.equals(name, ignoreCase = true) }?.second

  val isUpgrade: Boolean get() = header("Upgrade") != null

  /** Rewrites an absolute-form proxy request into an origin-form request for the upstream server. */
  fun toOriginRequest(url: AbsoluteUrl): ByteArray {
    val out = StringBuilder(256)
    out.append(method).append(' ').append(url.pathAndQuery).append(' ').append(version).append(CRLF)
    var hasHost = false
    for ((name, value) in headers) {
      if (HOP_BY_HOP.any { it.equals(name, ignoreCase = true) }) continue
      if (name.equals("Upgrade", ignoreCase = true) && !isUpgrade) continue
      if (name.equals("Host", ignoreCase = true)) hasHost = true
      out.append(name).append(": ").append(value).append(CRLF)
    }
    if (!hasHost) out.append("Host: ").append(url.authority).append(CRLF)
    // One request per upstream connection keeps the relay a plain byte pipe.
    out.append(if (isUpgrade) "Connection: Upgrade" else "Connection: close").append(CRLF).append(CRLF)
    return out.toString().toByteArray(Charsets.ISO_8859_1)
  }

  companion object {
    const val MAX_HEAD_BYTES = 64 * 1024
    private const val CRLF = "\r\n"
    private val HOP_BY_HOP = listOf(
      "Proxy-Connection", "Proxy-Authorization", "Proxy-Authenticate",
      "Connection", "Keep-Alive", "TE", "Trailer",
    )

    /** Reads until the end of the head. Returns null on EOF, oversize or malformed input. */
    fun read(input: InputStream): HttpHead? {
      val buffer = ByteArray(MAX_HEAD_BYTES)
      var length = 0
      while (length < buffer.size) {
        val read = input.read(buffer, length, minOf(8192, buffer.size - length))
        if (read < 0) return null
        val searchFrom = maxOf(0, length - 3)
        length += read
        val end = headEnd(buffer, searchFrom, length)
        if (end >= 0) return parse(buffer, end, length)
      }
      return null
    }

    private fun headEnd(buf: ByteArray, from: Int, to: Int): Int {
      var i = from
      while (i < to) {
        if (buf[i] == '\n'.code.toByte()) {
          if (i + 2 < to && buf[i + 1] == '\r'.code.toByte() && buf[i + 2] == '\n'.code.toByte()) return i + 3
          if (i + 1 < to && buf[i + 1] == '\n'.code.toByte()) return i + 2
        }
        i++
      }
      return -1
    }

    private fun parse(buf: ByteArray, headEnd: Int, length: Int): HttpHead? {
      val lines = String(buf, 0, headEnd, Charsets.ISO_8859_1).split('\n').map { it.trimEnd('\r') }
      val parts = lines.firstOrNull()?.split(' ')?.filter { it.isNotEmpty() } ?: return null
      if (parts.size < 2) return null
      val headers = lines.drop(1).mapNotNull { line ->
        val colon = line.indexOf(':')
        if (colon <= 0) null else line.substring(0, colon).trim() to line.substring(colon + 1).trim()
      }
      return HttpHead(
        method = parts[0].uppercase(),
        target = parts[1],
        version = parts.getOrElse(2) { "HTTP/1.1" },
        headers = headers,
        rawLength = headEnd,
        leftover = buf.copyOfRange(headEnd, length),
      )
    }
  }
}
