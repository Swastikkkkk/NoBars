package app.nobars.core

import java.nio.ByteBuffer
import java.util.UUID

/**
 * Outer wrapper for packets carried by phones outside your group, byte for byte
 * the same as iOS `RelayEnvelope`:
 *   "NBR1" (4) | traffic (1) | ttl (1) | packet id (16, UUID bytes) | sealed packet
 * Strangers can't open the sealed packet; they only see traffic type, hops left
 * and the id, and they carry control traffic only (never voice or video).
 */
object RelayEnvelope {
    val MAGIC = byteArrayOf(0x4E, 0x42, 0x52, 0x31)
    const val CONTROL = 0
    const val VOICE = 1
    const val VIDEO = 2

    fun wrap(sealed: ByteArray, id: String, ttl: Int, traffic: Int): ByteArray {
        val u = UUID.fromString(id)
        return ByteBuffer.allocate(22 + sealed.size).put(MAGIC).put(traffic.toByte()).put(ttl.coerceIn(0, 255).toByte())
            .putLong(u.mostSignificantBits).putLong(u.leastSignificantBits).put(sealed).array()
    }

    class Unwrapped(val traffic: Int, val ttl: Int, val id: String, val sealed: ByteArray)

    fun unwrap(d: ByteArray): Unwrapped? {
        if (d.size <= 22 || !d.copyOfRange(0, 4).contentEquals(MAGIC)) return null
        val b = ByteBuffer.wrap(d, 6, 16)
        val id = UUID(b.long, b.long).toString().uppercase()
        return Unwrapped(d[4].toInt() and 0xFF, d[5].toInt() and 0xFF, id, d.copyOfRange(22, d.size))
    }

    fun withTtl(d: ByteArray, ttl: Int): ByteArray = d.copyOf().also { it[5] = ttl.coerceIn(0, 255).toByte() }
}

/** Recently relayed packet ids, so each is passed on once. */
class RelaySeen(private val cap: Int = 4_096) {
    private val set = HashSet<String>()
    private val order = ArrayDeque<String>()
    fun insert(id: String): Boolean {
        if (!set.add(id)) return false
        order.addLast(id)
        if (order.size > cap) set.remove(order.removeFirst())
        return true
    }
}
