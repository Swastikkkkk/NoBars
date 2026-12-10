package app.nobars.android

import android.graphics.Bitmap
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.os.Bundle
import app.nobars.core.MeshVideoPayload
import java.nio.ByteBuffer
import java.nio.ByteOrder

/*
 * Opus voice and H.264 video for mesh calls, on Android's hardware/system
 * codecs. Same formats as iOS: Opus 48 kHz mono 20 ms frames, H.264 baseline
 * Annex B with SPS/PPS before every keyframe.
 */

private const val TIMEOUT_US = 10_000L

class OpusEncoder(bitRate: Int = 24_000) {
    private val codec: MediaCodec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_OPUS)
    private var pts = 0L

    init {
        val f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_OPUS, 48_000, 1)
        f.setInteger(MediaFormat.KEY_BIT_RATE, bitRate)
        f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 7_680 * 2)
        codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        codec.start()
    }

    /** 48 kHz mono PCM in, Opus frames out (may lag a frame or two behind). */
    fun encode(pcm: ShortArray): List<ByteArray> {
        var off = 0
        val out = ArrayList<ByteArray>()
        while (off < pcm.size) {
            val idx = codec.dequeueInputBuffer(TIMEOUT_US)
            if (idx < 0) { drain(out); continue }
            val buf = codec.getInputBuffer(idx)!!.order(ByteOrder.LITTLE_ENDIAN)
            buf.clear()
            val n = minOf(pcm.size - off, buf.remaining() / 2)
            buf.asShortBuffer().put(pcm, off, n)
            codec.queueInputBuffer(idx, 0, n * 2, pts, 0)
            pts += n * 1_000_000L / 48_000
            off += n
            drain(out)
        }
        drain(out)
        return out
    }

    private fun drain(out: MutableList<ByteArray>) {
        val info = MediaCodec.BufferInfo()
        while (true) {
            val idx = codec.dequeueOutputBuffer(info, 0)
            if (idx < 0) break
            if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0 && info.size > 0) {
                val b = codec.getOutputBuffer(idx)!!
                b.position(info.offset); b.limit(info.offset + info.size)
                out += ByteArray(info.size).also { b.get(it) }
            }
            codec.releaseOutputBuffer(idx, false)
        }
    }

    fun release() { runCatching { codec.stop() }; codec.release() }
}

class OpusDecoder {
    private val codec: MediaCodec = MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_AUDIO_OPUS)
    private var pts = 0L

    init {
        val f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_OPUS, 48_000, 1)
        // OpusHead (RFC 7845): version 1, 1 channel, 312 pre-skip, 48 kHz, gain 0, mapping 0.
        val head = ByteBuffer.allocate(19).order(ByteOrder.LITTLE_ENDIAN)
            .put("OpusHead".toByteArray()).put(1).put(1).putShort(312).putInt(48_000).putShort(0).put(0)
        head.flip()
        f.setByteBuffer("csd-0", head)
        f.setByteBuffer("csd-1", ByteBuffer.allocate(8).order(ByteOrder.nativeOrder()).putLong(312L * 1_000_000_000 / 48_000).also { it.flip() })
        f.setByteBuffer("csd-2", ByteBuffer.allocate(8).order(ByteOrder.nativeOrder()).putLong(80_000_000L).also { it.flip() })
        codec.configure(f, null, null, 0)
        codec.start()
    }

    /** Opus frames in, 48 kHz mono PCM out. */
    fun decode(frames: List<ByteArray>): ShortArray {
        val out = ShortArrayBuilder()
        for (fr in frames) {
            if (fr.isEmpty()) continue
            var idx = codec.dequeueInputBuffer(TIMEOUT_US)
            while (idx < 0) { drain(out); idx = codec.dequeueInputBuffer(TIMEOUT_US) }
            codec.getInputBuffer(idx)!!.apply { clear(); put(fr) }
            codec.queueInputBuffer(idx, 0, fr.size, pts, 0)
            pts += 20_000
            drain(out)
        }
        // Give the decoder a moment to hand back the last frames.
        repeat(3) { drain(out, TIMEOUT_US / 2) }
        return out.build()
    }

    private fun drain(out: ShortArrayBuilder, timeout: Long = 0) {
        val info = MediaCodec.BufferInfo()
        while (true) {
            val idx = codec.dequeueOutputBuffer(info, timeout)
            if (idx < 0) break
            if (info.size > 0) {
                val b = codec.getOutputBuffer(idx)!!.order(ByteOrder.LITTLE_ENDIAN)
                b.position(info.offset); b.limit(info.offset + info.size)
                val s = b.asShortBuffer(); val arr = ShortArray(s.remaining()); s.get(arr)
                out.add(arr)
            }
            codec.releaseOutputBuffer(idx, false)
        }
    }

    fun release() { runCatching { codec.stop() }; codec.release() }
}

private class ShortArrayBuilder {
    private val parts = ArrayList<ShortArray>()
    fun add(a: ShortArray) { parts += a }
    fun build(): ShortArray { val out = ShortArray(parts.sumOf { it.size }); var o = 0; parts.forEach { it.copyInto(out, o); o += it.size }; return out }
}

/** H.264 encoder fed with Bitmaps already sized [width] x [height]. */
class H264Encoder(val width: Int, val height: Int, bitRate: Int, fps: Int, keyframeSeconds: Int = 2) {
    private val codec: MediaCodec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    private var config: ByteArray? = null
    private var pts = 0L
    private var fps = fps

    init {
        val f = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height)
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
        f.setInteger(MediaFormat.KEY_BIT_RATE, bitRate)
        f.setInteger(MediaFormat.KEY_FRAME_RATE, fps)
        f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, keyframeSeconds)
        f.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline)
        f.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel31)
        f.setInteger(MediaFormat.KEY_PREPEND_HEADER_TO_SYNC_FRAMES, 1)
        f.setInteger(MediaFormat.KEY_BITRATE_MODE, MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR)
        val ok = runCatching { codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE) }.isSuccess
        if (!ok) {
            // Some encoders reject CBR, the profile hints or in-band headers: reset and
            // retry with the basics (keyframes still get SPS/PPS added in drain()).
            codec.reset()
            listOf(MediaFormat.KEY_BITRATE_MODE, MediaFormat.KEY_PROFILE, MediaFormat.KEY_LEVEL,
                MediaFormat.KEY_PREPEND_HEADER_TO_SYNC_FRAMES).forEach { f.removeKey(it) }
            codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        }
        codec.start()
    }

    fun setBitRate(bps: Int) = runCatching { codec.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_VIDEO_BITRATE, bps) }) }
    fun setFrameRate(fps: Int) { this.fps = fps }
    fun requestKeyframe() = runCatching { codec.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0) }) }

    /** One frame in, zero or more Annex B frames out (keyframes carry SPS/PPS). */
    fun encode(bmp: Bitmap): List<ByteArray> {
        val out = ArrayList<ByteArray>()
        val idx = codec.dequeueInputBuffer(TIMEOUT_US * 3)
        if (idx >= 0) {
            val image = codec.getInputImage(idx)
            if (image != null) {
                fillYuv(bmp, image)
                codec.queueInputBuffer(idx, 0, width * height * 3 / 2, pts, 0)
            } else {
                val buf = codec.getInputBuffer(idx)!!
                buf.clear(); buf.put(i420(bmp))
                codec.queueInputBuffer(idx, 0, width * height * 3 / 2, pts, 0)
            }
            pts += 1_000_000L / fps.coerceAtLeast(1)
        }
        drain(out, TIMEOUT_US * 3)
        return out
    }

    private fun drain(out: MutableList<ByteArray>, firstTimeout: Long) {
        val info = MediaCodec.BufferInfo()
        var timeout = firstTimeout
        while (true) {
            val idx = codec.dequeueOutputBuffer(info, timeout)
            timeout = 0
            if (idx < 0) break
            if (info.size > 0) {
                val b = codec.getOutputBuffer(idx)!!
                b.position(info.offset); b.limit(info.offset + info.size)
                val bytes = ByteArray(info.size).also { b.get(it) }
                if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) {
                    config = bytes
                } else {
                    val key = info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME != 0
                    val hasSps = MeshVideoPayload.nalUnits(bytes).any { MeshVideoPayload.nalType(it) == 7 }
                    out += if (key && !hasSps && config != null) config!! + bytes else bytes
                }
            }
            codec.releaseOutputBuffer(idx, false)
        }
    }

    private fun yuvAt(bmp: Bitmap): Triple<ByteArray, ByteArray, ByteArray> {
        val w = width; val h = height
        val px = IntArray(w * h); bmp.getPixels(px, 0, w, 0, 0, w, h)
        val y = ByteArray(w * h); val u = ByteArray(w * h / 4); val v = ByteArray(w * h / 4)
        for (j in 0 until h) for (i in 0 until w) {
            val c = px[j * w + i]; val r = (c shr 16) and 0xFF; val g = (c shr 8) and 0xFF; val b = c and 0xFF
            y[j * w + i] = (((66 * r + 129 * g + 25 * b + 128) shr 8) + 16).coerceIn(0, 255).toByte()
            if (j % 2 == 0 && i % 2 == 0) {
                val k = (j / 2) * (w / 2) + i / 2
                u[k] = (((-38 * r - 74 * g + 112 * b + 128) shr 8) + 128).coerceIn(0, 255).toByte()
                v[k] = (((112 * r - 94 * g - 18 * b + 128) shr 8) + 128).coerceIn(0, 255).toByte()
            }
        }
        return Triple(y, u, v)
    }

    private fun i420(bmp: Bitmap): ByteArray { val (y, u, v) = yuvAt(bmp); return y + u + v }

    private fun fillYuv(bmp: Bitmap, image: android.media.Image) {
        val (y, u, v) = yuvAt(bmp)
        val planes = image.planes
        fun put(plane: android.media.Image.Plane, src: ByteArray, w: Int, h: Int) {
            val buf = plane.buffer; val row = plane.rowStride; val pix = plane.pixelStride
            for (j in 0 until h) for (i in 0 until w) buf.put(j * row + i * pix, src[j * w + i])
        }
        put(planes[0], y, width, height)
        put(planes[1], u, width / 2, height / 2)
        put(planes[2], v, width / 2, height / 2)
    }

    fun release() { runCatching { codec.stop() }; codec.release() }
}

/** H.264 decoder producing Bitmaps. Waits for a keyframe before showing anything. */
class H264Decoder {
    private var codec: MediaCodec? = null
    private var sps: ByteArray? = null
    private var pps: ByteArray? = null
    private var pts = 0L
    var synced = false
        private set

    fun resync() { synced = false }

    fun decode(frame: ByteArray): Bitmap? {
        val nals = MeshVideoPayload.nalUnits(frame)
        val newSps = nals.firstOrNull { MeshVideoPayload.nalType(it) == 7 }
        val newPps = nals.firstOrNull { MeshVideoPayload.nalType(it) == 8 }
        val key = nals.any { MeshVideoPayload.nalType(it) == 5 }
        if (newSps != null && newPps != null && (!newSps.contentEquals(sps) || !newPps.contentEquals(pps) || codec == null)) {
            sps = newSps; pps = newPps; open(newSps, newPps)
        }
        if (key) synced = true
        val c = codec ?: return null
        if (!synced) return null
        val idx = c.dequeueInputBuffer(TIMEOUT_US * 3)
        if (idx < 0) return null
        c.getInputBuffer(idx)!!.apply { clear(); put(frame) }
        c.queueInputBuffer(idx, 0, frame.size, pts, 0)
        pts += 125_000
        val info = MediaCodec.BufferInfo()
        var out: Bitmap? = null
        var timeout = TIMEOUT_US * 5
        while (true) {
            val o = c.dequeueOutputBuffer(info, timeout)
            timeout = 0
            if (o < 0) break
            c.getOutputImage(o)?.use { out = toBitmap(it) }
            c.releaseOutputBuffer(o, false)
        }
        return out
    }

    private fun open(sps: ByteArray, pps: ByteArray) {
        codec?.let { runCatching { it.stop() }; it.release() }
        val start = byteArrayOf(0, 0, 0, 1)
        val f = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, 640, 640)
        f.setByteBuffer("csd-0", ByteBuffer.wrap(start + sps))
        f.setByteBuffer("csd-1", ByteBuffer.wrap(start + pps))
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
        codec = MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_AVC).also { it.configure(f, null, null, 0); it.start() }
        synced = false
    }

    private fun toBitmap(img: android.media.Image): Bitmap {
        val w = img.width; val h = img.height
        val crop = img.cropRect
        val cw = crop.width().takeIf { it > 0 } ?: w; val ch = crop.height().takeIf { it > 0 } ?: h
        val (py, pu, pv) = img.planes.let { Triple(it[0], it[1], it[2]) }
        val px = IntArray(cw * ch)
        for (j in 0 until ch) for (i in 0 until cw) {
            val x = i + crop.left; val y = j + crop.top
            val yy = (py.buffer.get(y * py.rowStride + x * py.pixelStride).toInt() and 0xFF) - 16
            val uu = (pu.buffer.get((y / 2) * pu.rowStride + (x / 2) * pu.pixelStride).toInt() and 0xFF) - 128
            val vv = (pv.buffer.get((y / 2) * pv.rowStride + (x / 2) * pv.pixelStride).toInt() and 0xFF) - 128
            val c = 298 * yy
            val r = ((c + 409 * vv + 128) shr 8).coerceIn(0, 255)
            val g = ((c - 100 * uu - 208 * vv + 128) shr 8).coerceIn(0, 255)
            val b = ((c + 516 * uu + 128) shr 8).coerceIn(0, 255)
            px[j * cw + i] = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
        }
        return Bitmap.createBitmap(px, cw, ch, Bitmap.Config.ARGB_8888)
    }

    fun release() { codec?.let { runCatching { it.stop() }; it.release() }; codec = null }
}

/** Whether this phone can do the new call codecs (checked once). */
object CallCodecs {
    val opus: Boolean by lazy { runCatching { OpusEncoder().release(); OpusDecoder().release(); true }.getOrDefault(false) }
    val h264: Boolean by lazy { runCatching { H264Encoder(240, 320, 100_000, 4).release(); H264Decoder(); true }.getOrDefault(false) }
    /** Sent in the "caps" call signal. */
    fun caps(): String = listOfNotNull("opus".takeIf { opus }, "h264".takeIf { h264 }).joinToString(" ")
}
