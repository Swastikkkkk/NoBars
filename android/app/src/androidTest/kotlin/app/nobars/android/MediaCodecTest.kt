package app.nobars.android

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import app.nobars.core.MeshAudioPayload
import app.nobars.core.MeshVideoPayload
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.PI
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Runs on an emulator in CI. Round-trips Opus and H.264, writes Android-encoded
 * files for the iOS tests to decode, and decodes iPhone-encoded files (assets).
 */
@RunWith(AndroidJUnit4::class)
class MediaCodecTest {
    private val ctx = InstrumentationRegistry.getInstrumentation().targetContext
    private val outDir by lazy { File(ctx.getExternalFilesDir(null), "media").apply { mkdirs() } }

    private fun tone(n: Int) = ShortArray(n) { (sin(2 * PI * 440 * it / 48_000) * 16_000).toInt().toShort() }
    private fun rms(x: ShortArray) = sqrt(x.fold(0.0) { a, s -> a + (s / 32_768.0) * (s / 32_768.0) } / maxOf(1, x.size))
    private fun hz(x: ShortArray): Double {
        val b = x.drop(minOf(4_800, x.size / 4))
        var c = 0; for (i in 1 until b.size) if ((b[i - 1] < 0) != (b[i] < 0)) c++
        return c / 2.0 / (b.size / 48_000.0)
    }

    @Test fun opusRoundTripAndVectors() {
        val enc = OpusEncoder(); val dec = OpusDecoder()
        val t = tone(MeshAudioPayload.PACKET_SAMPLES * 6)
        val pcm = ArrayList<Short>()
        var bytes = 0
        for (k in 0 until 6) {
            val payload = MeshAudioPayload.pack(enc.encode(t.copyOfRange(k * 7_680, (k + 1) * 7_680)))
            bytes += payload.size
            File(outDir, "android-opus-$k.bin").writeBytes(payload)
            pcm += dec.decode(MeshAudioPayload.unpack(payload)!!).toList()
        }
        enc.release(); dec.release()
        val out = pcm.toShortArray()
        assertTrue("payload ${bytes / 6} B", bytes / 6 < 900)
        assertTrue("rms ${rms(out)}", rms(out) > 0.15)
        assertEquals(440.0, hz(out), 25.0)
    }

    private fun frame(i: Int): Bitmap {
        val b = Bitmap.createBitmap(240, 320, Bitmap.Config.ARGB_8888)
        val c = Canvas(b); c.drawColor(Color.rgb(20, 20, 40))
        val p = Paint().apply { color = Color.rgb(200, 120, 255) }
        c.drawCircle(40f + i * 12, 160f, 40f, p)
        p.color = Color.WHITE; c.drawRect(0f, 280f, 240f, 300f, p)
        return b
    }

    @Test fun h264RoundTripAndVectors() {
        val enc = H264Encoder(240, 320, 120_000, 4)
        val frames = ArrayList<ByteArray>()
        for (i in 0 until 16) frames += enc.encode(frame(i))
        enc.release()
        assertTrue("encoded ${frames.size}", frames.size >= 10)
        assertTrue("first is keyframe", MeshVideoPayload.isKeyframe(frames.first()))
        assertTrue("keyframe has SPS", MeshVideoPayload.nalUnits(frames.first()).any { MeshVideoPayload.nalType(it) == 7 })
        frames.forEachIndexed { i, f -> File(outDir, "android-h264-%02d.bin".format(i)).writeBytes(f) }
        val dec = H264Decoder()
        val shown = frames.mapNotNull { dec.decode(it) }
        dec.release()
        assertTrue("decoded ${shown.size}/${frames.size}", shown.size >= frames.size - 2)
        assertEquals(240, shown.first().width)
        assertTrue("P-frames are small", frames.drop(1).filter { !MeshVideoPayload.isKeyframe(it) }.all { it.size < 16_000 })
    }

    @Test fun decodesIPhoneMedia() {
        val assets = InstrumentationRegistry.getInstrumentation().context.assets
        val names = assets.list("ios-media")?.filter { it.endsWith(".bin") }?.sorted().orEmpty()
        if (names.isEmpty()) return // first run: iPhone files not captured yet
        val opus = names.filter { it.startsWith("ios-opus-") }
        val h264 = names.filter { it.startsWith("ios-h264-") }
        val dec = OpusDecoder()
        val pcm = opus.flatMap { dec.decode(MeshAudioPayload.unpack(assets.open("ios-media/$it").readBytes())!!).toList() }.toShortArray()
        dec.release()
        assertTrue("iPhone Opus rms ${rms(pcm)}", rms(pcm) > 0.1)
        assertEquals(440.0, hz(pcm), 30.0)
        val vdec = H264Decoder()
        val shown = h264.mapNotNull { vdec.decode(assets.open("ios-media/$it").readBytes()) }
        vdec.release()
        assertTrue("iPhone H.264 decoded ${shown.size}/${h264.size}", shown.size >= h264.size - 2)
    }
}
