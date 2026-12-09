package app.nobars.android

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.Build
import app.nobars.core.MuLaw
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/**
 * Audio for mesh calls, matching iOS `RelayCallAudio`: the mic is captured at
 * 8 kHz, mu-law encoded and cut into 160 ms chunks; received chunks are played
 * in order, late ones skipped, with two chunks of buffer to absorb jitter.
 */
class CallAudio(context: Context, private val onChunk: (ByteArray) -> Unit) {

    private val am = context.getSystemService(AudioManager::class.java)
    private var record: AudioRecord? = null
    private var track: AudioTrack? = null
    private var aec: AcousticEchoCanceler? = null
    private var ns: NoiseSuppressor? = null
    private var micThread: Thread? = null
    private var playThread: Thread? = null
    private val playQueue = LinkedBlockingQueue<ShortArray>()
    private val lock = Any()
    private var lastSeq = -1
    @Volatile private var running = false
    @Volatile var muted = false

    /** False if the mic or speaker couldn't be opened. */
    @SuppressLint("MissingPermission")
    fun start(speaker: Boolean): Boolean {
        val rate = MuLaw.SAMPLE_RATE
        val chunkBytes = MuLaw.CHUNK_SAMPLES * 2
        val minRec = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val rec = runCatching {
            AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, rate, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT, maxOf(minRec, chunkBytes * 2))
        }.getOrNull()
        if (rec == null || rec.state != AudioRecord.STATE_INITIALIZED) { rec?.release(); return false }

        val minPlay = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val out = runCatching {
            AudioTrack.Builder()
                .setAudioAttributes(AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setAudioFormat(AudioFormat.Builder().setSampleRate(rate)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setBufferSizeInBytes(maxOf(minPlay, chunkBytes * 2))
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()
        }.getOrNull()
        if (out == null || out.state != AudioTrack.STATE_INITIALIZED) { rec.release(); out?.release(); return false }

        record = rec
        track = out
        runCatching { am.mode = AudioManager.MODE_IN_COMMUNICATION }
        setSpeaker(speaker)
        if (AcousticEchoCanceler.isAvailable()) aec = runCatching { AcousticEchoCanceler.create(rec.audioSessionId)?.apply { enabled = true } }.getOrNull()
        if (NoiseSuppressor.isAvailable()) ns = runCatching { NoiseSuppressor.create(rec.audioSessionId)?.apply { enabled = true } }.getOrNull()

        running = true
        runCatching { rec.startRecording() }.onFailure { stop(); return false }
        micThread = Thread({ captureLoop(rec) }, "NoBarsCallMic").apply { start() }
        playThread = Thread({ playLoop(out) }, "NoBarsCallPlay").apply { start() }
        return true
    }

    fun stop() {
        running = false
        runCatching { record?.stop() } // unblocks the mic thread's read
        micThread?.join(300); playThread?.join(300)
        micThread = null; playThread = null
        runCatching { record?.stop() }; record?.release(); record = null
        runCatching { track?.stop() }; track?.release(); track = null
        aec?.release(); aec = null
        ns?.release(); ns = null
        playQueue.clear()
        runCatching {
            if (Build.VERSION.SDK_INT >= 31) {
                am.clearCommunicationDevice()
            } else {
                @Suppress("DEPRECATION")
                am.isSpeakerphoneOn = false
            }
            am.mode = AudioManager.MODE_NORMAL
        }
    }

    fun setSpeaker(on: Boolean) {
        runCatching {
            if (Build.VERSION.SDK_INT >= 31) {
                if (on) am.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
                    ?.let { am.setCommunicationDevice(it) }
                else am.clearCommunicationDevice()
            } else {
                @Suppress("DEPRECATION")
                am.isSpeakerphoneOn = on
            }
        }
    }

    /** Called with each received chunk, in any order. */
    fun play(data: ByteArray, seq: Int) {
        synchronized(lock) {
            val late = seq <= lastSeq && lastSeq - seq < 10_000
            if (late) return
            lastSeq = seq
            // Falling behind (a burst after a stall): drop the oldest so delay never builds up.
            while (playQueue.size >= 4) playQueue.poll()
        }
        playQueue.offer(ShortArray(data.size) { i ->
            ((MuLaw.decode(data[i]) * GAIN).coerceIn(-1f, 1f) * 32_767).toInt().toShort()
        })
    }

    private fun captureLoop(rec: AudioRecord) {
        val n = MuLaw.CHUNK_SAMPLES
        val buf = ShortArray(n)
        while (running) {
            var filled = 0
            while (filled < n && running) {
                val read = rec.read(buf, filled, n - filled)
                if (read < 0) return
                filled += read
            }
            if (!running) return
            val silent = muted // keep sending silence so the far end stays in step
            onChunk(ByteArray(n) { i -> MuLaw.encode(if (silent) 0f else buf[i] / 32_768f) })
        }
    }

    private fun playLoop(out: AudioTrack) {
        runCatching { out.play() }
        while (running) {
            // Buffer two chunks before playing, and again after every gap, so
            // audio resumes smoothly instead of stuttering chunk by chunk.
            while (running && playQueue.size < 2) Thread.sleep(10)
            while (running) {
                val chunk = playQueue.poll(250, TimeUnit.MILLISECONDS) ?: break
                out.write(chunk, 0, chunk.size)
            }
        }
    }

    private companion object { const val GAIN = 2f }
}
