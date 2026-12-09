package app.nobars.android

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.content.ContextCompat
import androidx.lifecycle.ProcessLifecycleOwner
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

/**
 * Camera for mesh calls, matching the iOS mesh video format: about 2 frames a
 * second at 160 px up to 4 a second at 320 px as the link allows, small enough
 * for Bluetooth.
 */
class CallVideo(private val context: Context, private val onFrame: (ByteArray, Bitmap) -> Unit) {
    private val executor = Executors.newSingleThreadExecutor()
    private var provider: ProcessCameraProvider? = null
    private var analysis: ImageAnalysis? = null
    @Volatile private var lastSent = 0L
    /** Quality level 0...2, set by the engine as the link allows. */
    @Volatile var tier = 0
    @Volatile var front = true
        private set

    fun start() {
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            runCatching {
                val p = future.get(); provider = p
                bind(p)
            }
        }, ContextCompat.getMainExecutor(context))
    }

    private fun bind(p: ProcessCameraProvider) {
        analysis?.let { p.unbind(it) }
        @Suppress("DEPRECATION")
        val a = ImageAnalysis.Builder()
            .setTargetResolution(android.util.Size(240, 320))
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
            .build()
        a.setAnalyzer(executor) { img ->
            try {
                val now = System.currentTimeMillis()
                val (gap, width, q0, max) = TIERS[tier.coerceIn(0, 2)]
                if (now - lastSent < gap) return@setAnalyzer
                lastSent = now
                val raw = img.toBitmap()
                val m = Matrix().apply {
                    postRotate(img.imageInfo.rotationDegrees.toFloat())
                    if (front) postScale(-1f, 1f)
                }
                val rotated = Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, m, true)
                val h = (rotated.height * width.toFloat() / rotated.width).toInt().coerceAtLeast(1)
                val small = Bitmap.createScaledBitmap(rotated, width, h, true)
                var q = q0
                var jpeg: ByteArray
                do {
                    val out = ByteArrayOutputStream(); small.compress(Bitmap.CompressFormat.JPEG, q, out); jpeg = out.toByteArray(); q -= 8
                } while (jpeg.size > max && q > 10)
                if (jpeg.size <= max) onFrame(jpeg, small)
            } catch (_: Throwable) {
            } finally { img.close() }
        }
        analysis = a
        val selector = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        runCatching { p.bindToLifecycle(ProcessLifecycleOwner.get(), selector, a) }
    }

    companion object {
        /** (ms between frames, width px, JPEG quality, max bytes): same levels as iOS. */
        val TIERS = listOf(Tier(500, 160, 30, 6_000), Tier(333, 240, 38, 10_000), Tier(250, 320, 45, 16_000))
    }
    data class Tier(val gap: Long, val width: Int, val quality: Int, val max: Int)

    fun flip() { front = !front; provider?.let { bind(it) } }

    fun stop() {
        runCatching { analysis?.let { provider?.unbind(it) } }
        analysis = null
    }
}
