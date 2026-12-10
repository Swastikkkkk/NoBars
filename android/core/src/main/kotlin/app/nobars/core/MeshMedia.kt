package app.nobars.core

/**
 * Call payloads, byte for byte the same as iOS `MeshAudioPayload` /
 * `MeshVideoPayload`. A voice payload of exactly [LEGACY_VOICE_BYTES] is
 * 8 kHz mu-law; anything starting [TAG] [VERSION] is packed Opus frames.
 * A video payload starting FF D8 is JPEG; one starting 00 00 (00) 01 is H.264.
 */
object MeshAudioPayload {
    const val TAG: Byte = 0x4F
    const val VERSION: Byte = 1
    const val LEGACY_VOICE_BYTES = 1_280
    /** 48 kHz samples in one 160 ms packet. */
    const val PACKET_SAMPLES = 7_680

    fun pack(frames: List<ByteArray>): ByteArray {
        val fs = frames.take(255)
        val out = java.io.ByteArrayOutputStream()
        out.write(TAG.toInt()); out.write(VERSION.toInt()); out.write(fs.size)
        fs.forEach { out.write((it.size shr 8) and 0xFF); out.write(it.size and 0xFF); out.write(it) }
        if (out.size() == LEGACY_VOICE_BYTES) out.write(0) // never mistaken for mu-law
        return out.toByteArray()
    }

    fun isOpus(d: ByteArray) = d.size != LEGACY_VOICE_BYTES && d.size >= 3 && d[0] == TAG && d[1] == VERSION

    fun unpack(d: ByteArray): List<ByteArray>? {
        if (!isOpus(d)) return null
        var i = 3
        val out = ArrayList<ByteArray>()
        repeat(d[2].toInt() and 0xFF) {
            if (i + 2 > d.size) return null
            val n = ((d[i].toInt() and 0xFF) shl 8) or (d[i + 1].toInt() and 0xFF); i += 2
            if (i + n > d.size) return null
            out += d.copyOfRange(i, i + n); i += n
        }
        return out
    }
}

object MeshVideoPayload {
    fun isJpeg(d: ByteArray) = d.size > 2 && d[0] == 0xFF.toByte() && d[1] == 0xD8.toByte()
    fun isH264(d: ByteArray) = d.size >= 4 && d[0] == 0.toByte() && d[1] == 0.toByte() &&
        (d[2] == 1.toByte() || (d[2] == 0.toByte() && d[3] == 1.toByte()))

    /** NAL units of an Annex B frame, without start codes. */
    fun nalUnits(d: ByteArray): List<ByteArray> {
        val starts = ArrayList<IntArray>()
        var i = 0
        while (i + 3 <= d.size) {
            if (d[i] == 0.toByte() && d[i + 1] == 0.toByte() && d[i + 2] == 1.toByte()) {
                starts += intArrayOf(if (i > 0 && d[i - 1] == 0.toByte()) i - 1 else i, i + 3); i += 3
            } else i++
        }
        return starts.mapIndexed { k, s ->
            val end = if (k + 1 < starts.size) starts[k + 1][0] else d.size
            d.copyOfRange(s[1], maxOf(s[1], end))
        }
    }

    fun nalType(nal: ByteArray) = if (nal.isEmpty()) -1 else nal[0].toInt() and 0x1F
    fun isKeyframe(d: ByteArray) = nalUnits(d).any { nalType(it) == 5 }
}

/** 48 kHz <-> 8 kHz for talking to phones that only speak mu-law. */
object Resample {
    fun down6(x: FloatArray): FloatArray = FloatArray(x.size / 6) { i -> var s = 0f; for (k in 0 until 6) s += x[i * 6 + k]; s / 6 }
    fun up6(x: FloatArray): FloatArray = FloatArray(x.size * 6) { j ->
        val i = j / 6; val t = (j % 6) / 6f
        val a = x[i]; val b = if (i + 1 < x.size) x[i + 1] else a
        a + (b - a) * t
    }
}
