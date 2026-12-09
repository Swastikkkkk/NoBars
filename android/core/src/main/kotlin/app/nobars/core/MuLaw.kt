package app.nobars.core

/**
 * G.711 mu-law, 8 bits per sample. Bit-for-bit the same as `MuLaw` in the iOS
 * app, so voice chunks from either platform play on the other.
 */
object MuLaw {
    private const val BIAS = 0x84
    private const val CLIP = 32_635

    fun encode(x: Float): Byte {
        var s = (x.coerceIn(-1f, 1f) * 32_767).toInt()
        val sign = if (s < 0) 0x80 else 0
        if (s < 0) s = -s
        s = minOf(s, CLIP) + BIAS
        var exponent = 7
        var mask = 0x4000
        while (exponent > 0 && s and mask == 0) { exponent--; mask = mask shr 1 }
        val mantissa = (s shr (exponent + 3)) and 0x0F
        return ((sign or (exponent shl 4) or mantissa).inv() and 0xFF).toByte()
    }

    fun decode(b: Byte): Float {
        val u = b.toInt().inv() and 0xFF
        val sign = u and 0x80
        val exponent = (u shr 4) and 0x07
        val mantissa = u and 0x0F
        val s = (((mantissa shl 3) + BIAS) shl exponent) - BIAS
        return (if (sign != 0) -s else s) / 32_768f
    }

    /** Samples per voice packet: 160 ms at 8 kHz, same as iOS. */
    const val CHUNK_SAMPLES = 1_280
    const val SAMPLE_RATE = 8_000
}
