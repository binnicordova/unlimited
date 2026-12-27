package expo.modules.tether.proxy

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.EOFException
import java.io.IOException
import java.io.OutputStream
import java.net.Inet6Address
import java.net.InetAddress

/** A SOCKS5 request that cannot be served; [reply] is the RFC 1928 reply code sent to the client. */
internal class Socks5Exception(val reply: Int) : IOException("SOCKS5 reply $reply")

/** A parsed UDP datagram header: where the payload goes and where it starts in the buffer. */
internal class Socks5Udp(val target: HostPort, val dataOffset: Int)

/**
 * SOCKS5 (RFC 1928) wire format with no authentication: method negotiation, CONNECT and
 * UDP ASSOCIATE requests, replies and the UDP relay header. Pure functions over streams and arrays.
 */
internal object Socks5 {
  const val VERSION = 0x05
  const val CMD_CONNECT = 0x01
  const val CMD_UDP_ASSOCIATE = 0x03
  const val MAX_UDP_HEADER = 4 + 16 + 2 // Responses always use a literal IP.

  const val REP_SUCCEEDED = 0x00
  const val REP_GENERAL_FAILURE = 0x01
  const val REP_HOST_UNREACHABLE = 0x04
  const val REP_CONNECTION_REFUSED = 0x05
  const val REP_COMMAND_NOT_SUPPORTED = 0x07
  const val REP_ADDRESS_NOT_SUPPORTED = 0x08

  private const val ATYP_IPV4 = 0x01
  private const val ATYP_DOMAIN = 0x03
  private const val ATYP_IPV6 = 0x04
  private const val METHOD_NO_AUTH = 0x00
  private const val METHOD_NONE_ACCEPTABLE = 0xFF

  class Request(val command: Int, val target: HostPort)

  /** Reads the greeting and answers. Returns false (after replying "no acceptable method") unless no-auth is offered. */
  @Throws(IOException::class)
  fun negotiate(input: DataInputStream, output: OutputStream): Boolean {
    if (input.readUnsignedByte() != VERSION) return false
    val methods = ByteArray(input.readUnsignedByte()).also(input::readFully)
    val accepted = methods.any { it.toInt() == METHOD_NO_AUTH }
    output.write(byteArrayOf(VERSION.toByte(), (if (accepted) METHOD_NO_AUTH else METHOD_NONE_ACCEPTABLE).toByte()))
    output.flush()
    return accepted
  }

  @Throws(IOException::class)
  fun readRequest(input: DataInputStream): Request {
    if (input.readUnsignedByte() != VERSION) throw Socks5Exception(REP_GENERAL_FAILURE)
    val command = input.readUnsignedByte()
    if (input.readUnsignedByte() != 0) throw Socks5Exception(REP_GENERAL_FAILURE)
    val target = readAddress(input) ?: throw Socks5Exception(REP_ADDRESS_NOT_SUPPORTED)
    return Request(command, target)
  }

  @Throws(IOException::class)
  fun reply(output: OutputStream, code: Int, bound: InetAddress? = null, port: Int = 0) {
    val out = ByteArrayOutputStream(32)
    out.write(VERSION)
    out.write(code)
    out.write(0)
    writeAddress(out, bound, port)
    output.write(out.toByteArray())
    output.flush()
  }

  /** Parses a client-to-relay datagram. Returns null for fragments (unsupported) and malformed packets. */
  fun parseUdp(buffer: ByteArray, length: Int): Socks5Udp? {
    if (length < 4 || buffer[0].toInt() != 0 || buffer[1].toInt() != 0 || buffer[2].toInt() != 0) return null
    val input = DataInputStream(ByteArrayInputStream(buffer, 3, length - 3))
    val target = try {
      readAddress(input) ?: return null
    } catch (_: EOFException) {
      return null
    }
    if (target.port == 0) return null
    return Socks5Udp(target, length - input.available())
  }

  /** The header the relay prepends to a datagram it forwards back to the client. */
  fun udpHeader(source: InetAddress, port: Int): ByteArray {
    val out = ByteArrayOutputStream(24)
    out.write(0)
    out.write(0)
    out.write(0)
    writeAddress(out, source, port)
    return out.toByteArray()
  }

  private fun readAddress(input: DataInputStream): HostPort? {
    val type = input.readUnsignedByte()
    val size = when (type) {
      ATYP_IPV4 -> 4
      ATYP_IPV6 -> 16
      ATYP_DOMAIN -> input.readUnsignedByte().takeIf { it > 0 } ?: return null
      else -> return null
    }
    val bytes = ByteArray(size).also(input::readFully)
    val host = if (type == ATYP_DOMAIN) String(bytes, Charsets.ISO_8859_1)
      else InetAddress.getByAddress(bytes).hostAddress ?: return null
    return HostPort(host, input.readUnsignedShort())
  }

  private fun writeAddress(out: ByteArrayOutputStream, address: InetAddress?, port: Int) {
    val bytes = address?.address ?: ByteArray(4)
    out.write(if (address is Inet6Address) ATYP_IPV6 else ATYP_IPV4)
    out.write(bytes)
    out.write(port shr 8)
    out.write(port and 0xFF)
  }

}
