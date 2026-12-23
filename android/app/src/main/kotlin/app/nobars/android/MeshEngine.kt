package app.nobars.android

import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Handler
import android.os.Looper
import android.util.Base64
import app.nobars.core.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID

data class ChatMessage(
    val id: String = UUID.randomUUID().toString(),
    val sender: String,
    val text: String,
    val time: Long,
    val pending: Boolean = false,
    val system: Boolean = false,
)

data class Buddy(val name: String, val lat: Double, val lon: Double, val time: Long)

enum class CallPhase { IDLE, OUTGOING, INCOMING, ACTIVE }

data class CallState(
    val phase: CallPhase = CallPhase.IDLE,
    val peer: String? = null,
    val video: Boolean = false,
    val connectedAt: Long? = null,
    val muted: Boolean = false,
    val speaker: Boolean = true,
    val videoOn: Boolean = false,
)

/** Latest video frames of a call, kept apart from MeshState so frames don't redraw everything. */
data class CallFrames(val remote: android.graphics.Bitmap? = null, val local: android.graphics.Bitmap? = null)

data class MeshState(
    val name: String = "",
    val group: String = "",
    val live: Boolean = false,
    val connected: List<String> = emptyList(),
    val viaMesh: List<String> = emptyList(),
    val messages: List<ChatMessage> = emptyList(),
    val buddies: Map<String, Buddy> = emptyMap(),
    val emergencies: Set<String> = emptySet(),
    val sos: Boolean = false,
    /** Plain live location for the group, no SOS alert. */
    val sharing: Boolean = false,
    val me: Location? = null,
    val toast: String? = null,
    val log: List<String> = emptyList(),
    val fingerprint: String = "",
    val call: CallState = CallState(),
)

/**
 * The Android side of the mesh. Same rules as `MeshConnectivityManager` on
 * iOS: packets are sealed with the group key and signed per phone, links must
 * pass an encrypted hello, keys are pinned on first use, and everything floods
 * with a TTL through `MeshRouter`. Runs on the main thread inside MeshService.
 *
 * Android talks Bluetooth LE. Calls ring with `invite` / `accept` / `end`
 * signals and carry 8 kHz mu-law audio as sealed `voice` packets, the same
 * format iPhones use for mesh calls, so Android and iPhone can call each other.
 */
class MeshEngine(private val context: Context) : BleTransport.Listener {

    companion object {
        private const val HELLO_TIMEOUT_MS = 10_000L
        private const val MESH_BUDDY_WINDOW_MS = 120_000L
        private const val SOS_INTERVAL_MS = 5_000L
        private const val RING_TIMEOUT_MS = 45_000L
        private const val CALL_SILENCE_LIMIT_MS = 15_000L
        private const val DROP_VIDEO_ABOVE = 8
        /** Links to phones in other groups, and how much of their traffic we queue. */
        private const val MAX_RELAY_LINKS = 4
        private const val RELAY_DROP_ABOVE = 32

        @Volatile var instance: MeshEngine? = null
        fun get(context: Context) = instance ?: synchronized(this) {
            instance ?: MeshEngine(context.applicationContext).also { instance = it }
        }
    }

    private val prefs = context.getSharedPreferences("nobars", Context.MODE_PRIVATE)
    private val main = Handler(Looper.getMainLooper())
    private val signer: SigningKey = loadSigningKey()
    private val token = UUID.randomUUID().toString().uppercase()
    private val ble = BleTransport(context, this)
    private var router = MeshRouter()
    private var keys = GroupKeys(prefs.getString("group", "") ?: "")
    private var pins = loadPins()
    private val outbox = mutableListOf<Pair<MeshPacket, String>>()
    private val nameByLink = HashMap<String, String>()
    private val unverified = HashSet<String>()
    /** Links to NoBars phones in other groups: we carry each other's sealed traffic. */
    private val relayLinks = HashSet<String>()
    private val relaySeen = app.nobars.core.RelaySeen()
    private val lastHeard = HashMap<String, Long>()
    private val notifier = Notifier(context)
    private val ringer = Ringer(context)
    private var callAudio: CallAudio? = null
    /** Codecs the other phone said it can decode ("opus", "h264"). */
    private var peerCaps: Set<String> = emptySet()
    private var h264Decoder = H264Decoder()
    private var lastKeyframeAsk = 0L
    private val videoDecoder = java.util.concurrent.Executors.newSingleThreadExecutor()
    private val localCaps: Set<String> by lazy { CallCodecs.caps().split(" ").filter { it.isNotBlank() }.toSet() }
    private var callVideo: CallVideo? = null
    private var videoSeq = 0
    private var lastVideoSeq = -1
    private var lastVideoHeard = 0L
    private val _frames = kotlinx.coroutines.flow.MutableStateFlow(CallFrames())
    val frames: kotlinx.coroutines.flow.StateFlow<CallFrames> = _frames
    private var callSeq = 0
    private var lastVoiceHeard = 0L
    private var callToken = 0

    private val _state = MutableStateFlow(
        MeshState(
            name = prefs.getString("name", "") ?: "",
            group = prefs.getString("group", "") ?: "",
            fingerprint = MeshCrypto.fingerprint(signer.publicKey),
        )
    )
    val state: StateFlow<MeshState> = _state.asStateFlow()
    private inline fun update(f: (MeshState) -> MeshState) { _state.value = f(_state.value) }

    val isOnboarded get() = prefs.getBoolean("onboarded", false)
    var appVisible = false

    init {
        loadChat()
        main.postDelayed(object : Runnable {
            override fun run() { refreshViaMesh(); main.postDelayed(this, 15_000) }
        }, 15_000)
    }

    // MARK: Identity and group

    fun join(name: String, group: String) {
        val n = name.trim().ifEmpty { android.os.Build.MODEL }
        val g = group.trim()
        val groupChanged = g != _state.value.group
        val renamed = n != _state.value.name && _state.value.name.isNotEmpty()
        prefs.edit().putString("name", n).putString("group", g).putBoolean("onboarded", true).apply()
        if (groupChanged) {
            saveChat()
            keys = GroupKeys(g)
            pins = loadPins()
            router = MeshRouter()
            nameByLink.clear(); unverified.clear(); relayLinks.clear()
            update { it.copy(group = g, connected = emptyList(), viaMesh = emptyList(), buddies = emptyMap(), emergencies = emptySet()) }
            loadChat()
            ble.restart()
        }
        update { it.copy(name = n) }
        // Buddies learn names from the hello, so a rename re-links to send a fresh one.
        if (renamed && !groupChanged && _state.value.live) {
            nameByLink.clear(); unverified.clear()
            ble.restart()
        }
    }

    /** Bluetooth switched off or back on while the mesh is live: drop links, then rejoin by itself. */
    private val btReceiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(c: Context, i: android.content.Intent) {
            if (!_state.value.live) return
            when (i.getIntExtra(android.bluetooth.BluetoothAdapter.EXTRA_STATE, -1)) {
                android.bluetooth.BluetoothAdapter.STATE_TURNING_OFF, android.bluetooth.BluetoothAdapter.STATE_OFF -> if (ble.isRunning) {
                    ble.stop()
                    nameByLink.clear(); unverified.clear(); relayLinks.clear()
                    refreshConnected()
                    flash("Bluetooth is off. Turn it on to stay in the mesh")
                }
                android.bluetooth.BluetoothAdapter.STATE_ON -> if (!ble.isRunning) {
                    ble.start()
                    note("Bluetooth back on, rejoining the mesh")
                }
            }
        }
    }
    private var btReceiverOn = false

    fun start() {
        if (_state.value.live) return
        if (!btReceiverOn) {
            androidx.core.content.ContextCompat.registerReceiver(context, btReceiver,
                android.content.IntentFilter(android.bluetooth.BluetoothAdapter.ACTION_STATE_CHANGED),
                androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED)
            btReceiverOn = true
        }
        ble.start()
        update { it.copy(live = ble.isRunning) }
        if (ble.isRunning) note("Mesh live as ${_state.value.name}")
        else { note("Couldn't start Bluetooth"); flash("Turn on Bluetooth to join the mesh") }
    }

    fun stop() {
        endCall(notice = null)
        stopSos()
        stopSharing()
        if (pendingSave != null) saveChat()
        if (btReceiverOn) { runCatching { context.unregisterReceiver(btReceiver) }; btReceiverOn = false }
        ble.stop()
        nameByLink.clear(); unverified.clear(); relayLinks.clear()
        update { it.copy(live = false, connected = emptyList(), viaMesh = emptyList()) }
    }

    fun leave() {
        stop()
        prefs.edit().putBoolean("onboarded", false).apply()
    }

    // MARK: BleTransport.Listener

    override fun info(): ByteArray =
        JSONObject().put("v", 1).put("g", keys.discoveryTag).put("t", token).toString().toByteArray()

    /** Own group always; other groups too (up to a few links) so the crowd relays for everyone. */
    override fun shouldLink(tag: String, token: String) =
        token != this.token && (tag == keys.discoveryTag || relayLinks.size < MAX_RELAY_LINKS)

    override fun onLinkUp(link: String) {
        unverified += link
        note("Bluetooth link up, checking group key")
        sendHello(link)
        main.postDelayed({ if (link in unverified) reject(link, "no hello") }, HELLO_TIMEOUT_MS)
    }

    override fun onLinkDown(link: String) {
        unverified -= link
        relayLinks -= link
        if (nameByLink.remove(link) != null) refreshConnected()
    }

    override fun onData(data: ByteArray, link: String) = handleData(data, link)

    override fun onNote(text: String) = note(text)

    // MARK: Sending

    fun sendMessage(text: String) {
        val t = text.trim()
        if (t.isEmpty()) return
        val p = MeshPacket(kind = MeshPacket.Kind.MESSAGE, senderName = _state.value.name, text = t)
        MeshCrypto.sign(p, signer)
        router.markOwn(p)
        val queued = _state.value.connected.isEmpty()
        val msg = ChatMessage(sender = p.senderName, text = t, time = p.unixMillis, pending = queued)
        if (queued) { outbox += p to msg.id; flash("Queued. Sends when a buddy connects") } else broadcast(p, null)
        appendMessage(msg)
    }

    private fun flushOutbox() {
        if (outbox.isEmpty()) return
        val ids = outbox.map { it.second }.toSet()
        outbox.forEach { broadcast(it.first, null) }
        note("Delivered ${outbox.size} queued message(s)")
        outbox.clear()
        update { s -> s.copy(messages = s.messages.map { if (it.id in ids) it.copy(pending = false) else it }) }
        saveChatSoon()
    }

    private fun broadcast(p: MeshPacket, excluding: String?) {
        val sealed = MeshCrypto.seal(p, keys.key)
        val droppable = p.kind == MeshPacket.Kind.VOICE || p.kind == MeshPacket.Kind.VIDEO
        val dropAbove = if (p.kind == MeshPacket.Kind.VIDEO) DROP_VIDEO_ABOVE else BleTransport.DROP_AUDIO_ABOVE
        val priority = p.kind == MeshPacket.Kind.VOICE || p.kind == MeshPacket.Kind.CALL
        nameByLink.keys.filter { it != excluding }.forEach { ble.send(sealed, it, droppable, dropAbove, priority) }
        // Phones in other groups carry it too (sealed, control traffic only).
        if (!droppable && relayLinks.isNotEmpty()) {
            relaySeen.insert(p.id)
            val env = app.nobars.core.RelayEnvelope.wrap(sealed, p.id, p.ttl, app.nobars.core.RelayEnvelope.CONTROL)
            relayLinks.filter { it != excluding }.forEach { ble.send(env, it, droppable = true, dropAbove = RELAY_DROP_ABOVE) }
        }
    }

    /** Passes on a sealed packet from another group without reading it. */
    private fun relayEnvelope(env: ByteArray, excluding: String) {
        (nameByLink.keys + relayLinks).filter { it != excluding }.forEach { ble.send(env, it, droppable = true, dropAbove = RELAY_DROP_ABOVE) }
    }

    /** Call traffic goes straight to the addressee when they're a neighbour, otherwise it floods. */
    private fun sendAddressed(p: MeshPacket, excluding: String?) {
        val to = p.to ?: return broadcast(p, excluding)
        val link = nameByLink.entries.firstOrNull { it.value == to && it.key != excluding }?.key
            ?: return broadcast(p, excluding)
        val video = p.kind == MeshPacket.Kind.VIDEO
        ble.send(MeshCrypto.seal(p, keys.key), link, video || p.kind == MeshPacket.Kind.VOICE,
            if (video) DROP_VIDEO_ABOVE else BleTransport.DROP_AUDIO_ABOVE,
            priority = p.kind == MeshPacket.Kind.VOICE || p.kind == MeshPacket.Kind.CALL)
    }

    private fun sendHello(link: String) {
        val p = MeshPacket(ttl = 1, kind = MeshPacket.Kind.HELLO, senderName = _state.value.name)
        MeshCrypto.sign(p, signer)
        ble.send(MeshCrypto.seal(p, keys.key), link)
    }

    private fun reject(link: String, reason: String) {
        unverified -= link
        note("Dropped link: $reason")
        ble.disconnect(link)
    }

    // MARK: Receiving

    private fun handleData(data: ByteArray, link: String) {
        app.nobars.core.RelayEnvelope.unwrap(data)?.let { return handleEnvelope(it, data, link) }
        val p = MeshCrypto.open(data, keys.key) ?: run {
            if (link in unverified) {
                // A NoBars phone from another group: keep the link and relay for each other.
                unverified -= link
                if (relayLinks.size < MAX_RELAY_LINKS) { relayLinks += link; note("Relaying with a nearby phone from another group") }
                else ble.disconnect(link)
            }
            return
        }
        val key = p.senderKey
        if (!MeshCrypto.verify(p) || key == null) return note("Dropped unsigned packet")
        val nowApple = System.currentTimeMillis() / 1000.0 - APPLE_EPOCH_OFFSET
        if (p.kind != MeshPacket.Kind.MESSAGE && kotlin.math.abs(nowApple - p.timestamp) > MeshCrypto.MAX_POSITION_AGE) {
            return note("Dropped stale ${p.kind.wire} from ${p.senderName}")
        }
        val me = _state.value.name
        if (p.kind == MeshPacket.Kind.HELLO && p.senderName == me) return reject(link, "uses my name")
        if (p.senderName == me) {
            if (!key.contentEquals(signer.publicKey)) return note("Rejected packet using my name")
        } else when (pins.check(p.senderName, key)) {
            KeyPins.Result.NEW -> { savePins(); note("Trusted ${p.senderName} (key ${MeshCrypto.fingerprint(key)})") }
            KeyPins.Result.MATCH -> Unit
            KeyPins.Result.MISMATCH -> {
                note("Rejected packet claiming to be ${p.senderName}")
                flash("Someone tried to send as ${p.senderName}. Ignored.")
                if (p.kind == MeshPacket.Kind.HELLO) reject(link, "identity doesn't match")
                return
            }
        }
        if (p.kind == MeshPacket.Kind.HELLO) {
            unverified -= link
            if (nameByLink[link] != p.senderName) {
                nameByLink[link] = p.senderName
                refreshConnected()
            }
            heard(p.senderName)
            return
        }
        if (link !in nameByLink) return
        deliver(p, link)
    }

    /** An enveloped packet: ours to read if it's our group, otherwise just pass it on. */
    private fun handleEnvelope(env: app.nobars.core.RelayEnvelope.Unwrapped, raw: ByteArray, link: String) {
        if (!relaySeen.insert(env.id)) return
        val p = MeshCrypto.open(env.sealed, keys.key)
        if (p == null) {
            if (env.traffic == app.nobars.core.RelayEnvelope.CONTROL && env.ttl > 1) relayEnvelope(app.nobars.core.RelayEnvelope.withTtl(raw, env.ttl - 1), link)
            return
        }
        val key = p.senderKey ?: return
        if (!MeshCrypto.verify(p) || p.kind == MeshPacket.Kind.HELLO) return
        val nowApple = System.currentTimeMillis() / 1000.0 - APPLE_EPOCH_OFFSET
        if (p.kind != MeshPacket.Kind.MESSAGE && kotlin.math.abs(nowApple - p.timestamp) > MeshCrypto.MAX_POSITION_AGE) return
        if (p.senderName == _state.value.name) return
        when (pins.check(p.senderName, key)) {
            KeyPins.Result.NEW -> savePins()
            KeyPins.Result.MATCH -> Unit
            KeyPins.Result.MISMATCH -> return
        }
        p.ttl = minOf(p.ttl, env.ttl)
        deliver(p, link)
    }

    private fun deliver(p: MeshPacket, link: String) {
        val decision = router.receive(p) as? MeshRouter.Decision.Deliver ?: return
        heard(p.senderName)
        if (p.kind == MeshPacket.Kind.CALL || p.kind == MeshPacket.Kind.VOICE || p.kind == MeshPacket.Kind.VIDEO) {
            if (p.to == _state.value.name) handleCallPacket(p)
            else decision.forward?.let { sendAddressed(it, link) }
            return
        }
        when (p.kind) {
            MeshPacket.Kind.MESSAGE -> p.text?.let { text ->
                note("Message from ${p.senderName}")
                appendMessage(ChatMessage(sender = p.senderName, text = text, time = p.unixMillis))
                if (!appVisible) notifier.message(p.senderName, text)
            }
            MeshPacket.Kind.LOCATION -> {
                val lat = p.latitude; val lon = p.longitude
                if (lat != null && lon != null) {
                    val wasSos = p.senderName in _state.value.emergencies
                    val sos = p.isEmergency == true
                    update { s ->
                        s.copy(
                            buddies = s.buddies + (p.senderName to Buddy(p.senderName, lat, lon, p.unixMillis)),
                            emergencies = if (sos) s.emergencies + p.senderName else s.emergencies - p.senderName,
                        )
                    }
                    if (sos && !wasSos) {
                        flash("SOS from ${p.senderName}")
                        note("SOS from ${p.senderName}")
                        notifier.sos(p.senderName)
                    }
                }
            }
            else -> Unit // hello handled earlier, calls above.
        }
        decision.forward?.let { broadcast(it, link) }
    }

    private fun refreshConnected() {
        val now = nameByLink.values.toSet()
        val old = _state.value.connected.toSet()
        (now - old).sorted().forEach {
            appendMessage(ChatMessage(sender = "", text = "$it joined the mesh", time = System.currentTimeMillis(), system = true))
            flash("$it joined the mesh")
            note("Connected: $it")
        }
        (old - now).sorted().forEach {
            appendMessage(ChatMessage(sender = "", text = "$it left the mesh", time = System.currentTimeMillis(), system = true))
            note("Disconnected: $it")
        }
        update { s -> s.copy(connected = s.connected.filter { it in now } + (now - old).sorted()) }
        if ((now - old).isNotEmpty()) flushOutbox()
        refreshViaMesh()
        MeshService.refreshNotification(context)
    }

    private fun heard(name: String) {
        if (name == _state.value.name) return
        lastHeard[name] = System.currentTimeMillis()
        refreshViaMesh()
    }

    private fun refreshViaMesh() {
        val cutoff = System.currentTimeMillis() - MESH_BUDDY_WINDOW_MS
        lastHeard.entries.removeIf { it.value < cutoff }
        val direct = _state.value.connected.toSet()
        val list = lastHeard.keys.filter { it !in direct }.sorted()
        if (list != _state.value.viaMesh) update { it.copy(viaMesh = list) }
    }

    // MARK: Calls

    /** Rings [name] through the mesh. The UI asks for the microphone first. */
    fun startCall(name: String, video: Boolean = false) {
        if (_state.value.call.phase != CallPhase.IDLE) return
        if (name !in _state.value.connected && name !in _state.value.viaMesh) return flash("$name isn't reachable right now")
        callToken++
        update { it.copy(call = CallState(phase = CallPhase.OUTGOING, peer = name, video = video)) }
        sendCallSignal(if (video) "invite-video" else "invite", name)
        note("Calling $name")
        startRingTimeout("$name didn't answer")
    }

    fun acceptCall() {
        val c = _state.value.call
        if (c.phase != CallPhase.INCOMING || c.peer == null) return
        if (!micGranted()) { flash("Allow the microphone to answer"); return endCall() }
        sendCallSignal("accept", c.peer)
        connectCall()
    }

    fun declineCall() = endCall()

    private fun cameraGranted() = androidx.core.content.ContextCompat.checkSelfPermission(
        context, android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED

    /** Turns our camera on or off during a call. Frames travel the mesh like voice. */
    fun setVideo(on: Boolean) {
        if (_state.value.call.phase != CallPhase.ACTIVE) return
        if (on == (callVideo != null)) return
        if (on) {
            if (!cameraGranted()) return flash("Allow the camera for video")
            MeshService.setCameraActive(context, true)
            val token = callToken
            val v = CallVideo(context) { jpeg, bmp ->
                main.post {
                    if (token != callToken || callVideo == null) return@post
                    _frames.value = _frames.value.copy(local = bmp)
                    sendVideoFrame(jpeg)
                }
            }
            callVideo = v
            v.start()
            v.useH264("h264" in peerCaps && "h264" in localCaps)
            update { it.copy(call = it.call.copy(videoOn = true)) }
        } else {
            callVideo?.stop(); callVideo = null
            MeshService.setCameraActive(context, false)
            _frames.value = _frames.value.copy(local = null)
            update { it.copy(call = it.call.copy(videoOn = false)) }
        }
    }

    fun flipCamera() { callVideo?.flip() }

    // Adaptive mesh video, same rules as iOS: up while the direct link has
    // room, down as soon as frames back up, lightest level through relays.
    private var videoTier = 0
    private var videoBusy = 0
    private var videoTierChecked = 0L

    private fun adaptVideo(peer: String) {
        val link = nameByLink.entries.firstOrNull { it.value == peer }?.key
        if (link == null) { videoTier = 0; callVideo?.tier = 0; return }
        val depth = ble.queueDepth(link)
        if (depth > DROP_VIDEO_ABOVE) videoBusy++
        val now = System.currentTimeMillis()
        if (now - videoTierChecked < 2_000) return
        videoTierChecked = now
        val next = if (videoBusy > 0) (videoTier - 1).coerceAtLeast(0) else if (depth < 4) (videoTier + 1).coerceAtMost(2) else videoTier
        videoBusy = 0
        if (next != videoTier) { videoTier = next; callVideo?.tier = next; note("Mesh video quality ${next + 1}/3") }
    }

    private fun sendVideoFrame(jpeg: ByteArray) {
        val peer = _state.value.call.peer ?: return
        adaptVideo(peer)
        if (_state.value.call.phase != CallPhase.ACTIVE) return
        videoSeq++
        val p = MeshPacket(kind = MeshPacket.Kind.VIDEO, senderName = _state.value.name, to = peer, seq = videoSeq, audio = jpeg)
        MeshCrypto.sign(p, signer)
        router.markOwn(p)
        sendAddressed(p, null)
    }

    fun setMuted(on: Boolean) {
        callAudio?.muted = on
        update { it.copy(call = it.call.copy(muted = on)) }
    }

    fun setSpeaker(on: Boolean) {
        callAudio?.setSpeaker(on)
        update { it.copy(call = it.call.copy(speaker = on)) }
    }

    /** Hangs up, declines or cancels. [notice] is shown when the call ended on its own. */
    fun endCall(notifyRemote: Boolean = true, notice: String? = null) {
        val c = _state.value.call
        if (c.phase == CallPhase.IDLE) return
        callToken++
        ringer.stop()
        notifier.cancelCall()
        callAudio?.stop(); callAudio = null
        callVideo?.stop(); callVideo = null
        videoTier = 0; videoBusy = 0
        MeshService.setCameraActive(context, false)
        _frames.value = CallFrames()
        videoSeq = 0; lastVideoSeq = -1
        peerCaps = emptySet()
        val old = h264Decoder; h264Decoder = H264Decoder(); videoDecoder.execute { old.release() }
        ble.setFastMode(false)
        update { it.copy(call = CallState()) }
        MeshService.setCallActive(context, false)
        if (notifyRemote && c.peer != null) sendCallSignal("end", c.peer)
        notice?.let { flash(it) }
        note("Call ended")
    }

    private fun micGranted() = androidx.core.content.ContextCompat.checkSelfPermission(
        context, android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED

    private fun connectCall() {
        val c = _state.value.call
        val peer = c.peer ?: return
        ringer.stop()
        notifier.cancelCall()
        // Foreground service gets the microphone type first, so audio keeps running with the screen off.
        MeshService.setCallActive(context, true)
        val token = callToken
        val audio = CallAudio(context) { chunk -> main.post { if (token == callToken) sendVoice(chunk) } }
        if (!audio.start(c.speaker)) {
            MeshService.setCallActive(context, false)
            return endCall(notice = "Couldn't open the microphone")
        }
        audio.muted = c.muted
        audio.useOpus = "opus" in peerCaps && "opus" in localCaps
        callAudio = audio
        callSeq = 0
        lastVoiceHeard = System.currentTimeMillis()
        ble.setFastMode(true)
        update { it.copy(call = it.call.copy(phase = CallPhase.ACTIVE, connectedAt = System.currentTimeMillis())) }
        note("On a call with $peer")
        if (c.video) setVideo(true)
        sendCallSignal((listOf("caps") + localCaps.sorted()).joinToString(" "), peer)
        main.postDelayed(object : Runnable {
            override fun run() {
                if (token != callToken || _state.value.call.phase != CallPhase.ACTIVE) return
                // Their camera went off: don't leave the last frame frozen.
                if (_frames.value.remote != null && System.currentTimeMillis() - lastVideoHeard > 2_500) _frames.value = _frames.value.copy(remote = null)
                if (System.currentTimeMillis() - lastVoiceHeard > CALL_SILENCE_LIMIT_MS) return endCall(notice = "Lost $peer. Call ended.")
                main.postDelayed(this, 3_000)
            }
        }, 3_000)
    }

    private fun startRingTimeout(notice: String) {
        val token = callToken
        main.postDelayed({
            val phase = _state.value.call.phase
            if (token == callToken && (phase == CallPhase.OUTGOING || phase == CallPhase.INCOMING)) endCall(notice = notice)
        }, RING_TIMEOUT_MS)
    }

    private fun sendCallSignal(action: String, to: String) {
        val p = MeshPacket(kind = MeshPacket.Kind.CALL, senderName = _state.value.name, text = action, to = to)
        MeshCrypto.sign(p, signer)
        router.markOwn(p)
        sendAddressed(p, null)
    }

    private fun sendVoice(chunk: ByteArray) {
        val peer = _state.value.call.peer ?: return
        if (_state.value.call.phase != CallPhase.ACTIVE) return
        callSeq++
        val p = MeshPacket(kind = MeshPacket.Kind.VOICE, senderName = _state.value.name, to = peer, seq = callSeq, audio = chunk)
        MeshCrypto.sign(p, signer)
        router.markOwn(p)
        sendAddressed(p, null)
    }

    private fun handleCallPacket(p: MeshPacket) {
        val from = p.senderName
        val c = _state.value.call
        if (p.kind == MeshPacket.Kind.VIDEO) {
            if (c.phase != CallPhase.ACTIVE || c.peer != from) return
            val seq = p.seq ?: return
            if (seq <= lastVideoSeq && lastVideoSeq - seq < 10_000) return
            val gap = lastVideoSeq >= 0 && seq != lastVideoSeq + 1
            lastVideoSeq = seq
            val data = p.audio ?: return
            lastVideoHeard = System.currentTimeMillis()
            lastVoiceHeard = lastVideoHeard
            // They turned their camera on: answer with ours, like FaceTime.
            if (callVideo == null && cameraGranted()) setVideo(true)
            val token = callToken
            if (app.nobars.core.MeshVideoPayload.isH264(data)) {
                val dec = h264Decoder
                videoDecoder.execute {
                    // A missing frame breaks the picture until the next keyframe.
                    if (gap && !app.nobars.core.MeshVideoPayload.isKeyframe(data)) dec.resync()
                    val bmp = runCatching { dec.decode(data) }.getOrNull()
                    val synced = dec.synced
                    main.post {
                        if (token != callToken) return@post
                        if (bmp != null) _frames.value = _frames.value.copy(remote = bmp)
                        else if (!synced && System.currentTimeMillis() - lastKeyframeAsk > 1_000) {
                            lastKeyframeAsk = System.currentTimeMillis(); sendCallSignal("kf", from)
                        }
                    }
                }
            } else {
                val bmp = android.graphics.BitmapFactory.decodeByteArray(data, 0, data.size) ?: return
                _frames.value = _frames.value.copy(remote = bmp)
            }
            return
        }
        if (p.kind == MeshPacket.Kind.VOICE) {
            if (c.phase == CallPhase.ACTIVE && c.peer == from) {
                val audio = p.audio ?: return
                lastVoiceHeard = System.currentTimeMillis()
                callAudio?.play(audio, p.seq ?: return)
            }
            return
        }
        when (p.text) {
            "invite", "invite-video" -> {
                if (c.phase != CallPhase.IDLE) {
                    if (c.peer == from && c.phase == CallPhase.OUTGOING) {
                        // We called each other at the same moment: pick up theirs.
                        update { it.copy(call = it.call.copy(phase = CallPhase.INCOMING)) }
                        acceptCall()
                    } else if (c.peer != from) sendCallSignal("busy", from)
                    return
                }
                callToken++
                update { it.copy(call = CallState(phase = CallPhase.INCOMING, peer = from, video = p.text == "invite-video")) }
                note("Call from $from")
                ringer.start()
                notifier.incomingCall(from)
                startRingTimeout("Missed call from $from")
            }
            "accept", "accept-direct" -> if (c.phase == CallPhase.OUTGOING && c.peer == from) {
                // Android has no direct Wi-Fi streams: audio and video run over the mesh.
                if (p.text == "accept-direct") sendCallSignal("relay", from)
                connectCall()
            }
            "busy" -> if (c.peer == from && c.phase == CallPhase.OUTGOING) endCall(false, "$from is on another call")
            "end" -> if (c.peer == from) endCall(false, if (c.phase == CallPhase.INCOMING) "Missed call from $from" else "$from ended the call")
            "kf" -> if (c.peer == from) callVideo?.requestKeyframe()
            else -> if (c.peer == from && p.text?.startsWith("caps") == true) setPeerCaps(p.text!!.split(" ").drop(1).toSet())
        }
    }

    /** The other phone listed the codecs it can decode: use the best both share. */
    private fun setPeerCaps(caps: Set<String>) {
        peerCaps = caps
        callAudio?.useOpus = "opus" in caps && "opus" in localCaps
        callVideo?.useH264("h264" in caps && "h264" in localCaps)
        note("Call codecs: ${caps.sorted().joinToString()}")
    }

    // MARK: SOS and location

    private val locationManager = context.getSystemService(LocationManager::class.java)
    private val locationListener = LocationListener { loc ->
        update { it.copy(me = loc) }
        if (_state.value.sos || _state.value.sharing) broadcastLocation(loc)
    }
    private var locationTicker: Runnable? = null
    private var locationUpdatesOn = false
    private var lastLocationSent = 0L

    /** GPS on while SOS or plain sharing needs it; one ticker re-sends the last fix. */
    @SuppressLint("MissingPermission")
    private fun syncLocationUpdates() {
        val want = _state.value.sos || _state.value.sharing
        if (want && !locationUpdatesOn) {
            locationUpdatesOn = true
            // GPS works with no internet; the network provider only helps indoors when it can.
            val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
                .filter { runCatching { locationManager.isProviderEnabled(it) }.getOrDefault(false) }
            if (providers.isEmpty()) flash("Turn on Location to share")
            providers.forEach { p ->
                runCatching { locationManager.requestLocationUpdates(p, 3_000L, 5f, locationListener, Looper.getMainLooper()) }
            }
            providers.mapNotNull { runCatching { locationManager.getLastKnownLocation(it) }.getOrNull() }
                .maxByOrNull { it.time }?.let { loc -> update { it.copy(me = loc) } }
            locationTicker = object : Runnable {
                override fun run() {
                    if (!(_state.value.sos || _state.value.sharing)) return
                    _state.value.me?.let { broadcastLocation(it) }
                    main.postDelayed(this, SOS_INTERVAL_MS)
                }
            }.also { main.postDelayed(it, SOS_INTERVAL_MS) }
        } else if (!want && locationUpdatesOn) {
            locationUpdatesOn = false
            locationTicker?.let { main.removeCallbacks(it) }
            locationTicker = null
            runCatching { locationManager.removeUpdates(locationListener) }
        }
        MeshService.refreshNotification(context)
    }

    fun startSos() {
        if (_state.value.sos) return
        update { it.copy(sos = true) }
        note("SOS started")
        flash("Sharing your live location")
        syncLocationUpdates()
        _state.value.me?.let { broadcastLocation(it, force = true) }
    }

    fun stopSos() {
        if (!_state.value.sos) return
        update { it.copy(sos = false) }
        note("SOS stopped")
        _state.value.me?.let { broadcastLocation(it, force = true) } // all-clear
        flash(if (_state.value.sharing) "SOS off. Still sharing your location" else "Stopped sharing location")
        syncLocationUpdates()
    }

    fun startSharing() {
        if (_state.value.sharing) return
        update { it.copy(sharing = true) }
        note("Location sharing started")
        flash("Sharing your location with the group")
        syncLocationUpdates()
        _state.value.me?.let { broadcastLocation(it, force = true) }
    }

    fun stopSharing() {
        if (!_state.value.sharing) return
        update { it.copy(sharing = false) }
        note("Location sharing stopped")
        if (!_state.value.sos) flash("Stopped sharing location")
        syncLocationUpdates()
    }

    /** At most one fix every 2.5 s, so location never crowds out chat and voice. */
    private fun broadcastLocation(loc: Location, force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastLocationSent < 2_500) return
        lastLocationSent = now
        val p = MeshPacket(kind = MeshPacket.Kind.LOCATION, senderName = _state.value.name,
            latitude = loc.latitude, longitude = loc.longitude, isEmergency = _state.value.sos)
        MeshCrypto.sign(p, signer)
        router.markOwn(p)
        broadcast(p, null)
    }

    // MARK: Settings actions

    fun resetTrustedBuddies() { pins.clear(); savePins(); flash("Trusted buddies reset") }

    fun clearChat() {
        outbox.clear()
        update { it.copy(messages = emptyList()) }
        chatFile().delete()
        flash("Chat history cleared")
    }

    // MARK: Storage

    private fun loadSigningKey(): SigningKey {
        prefs.getString("seed", null)?.let { return SigningKey(Base64.decode(it, Base64.NO_WRAP)) }
        return SigningKey().also { prefs.edit().putString("seed", Base64.encodeToString(it.seed, Base64.NO_WRAP)).apply() }
    }

    private fun loadPins(): KeyPins {
        val json = prefs.getString("pins.${keys.discoveryTag}", null) ?: return KeyPins()
        val o = runCatching { JSONObject(json) }.getOrNull() ?: return KeyPins()
        return KeyPins(o.keys().asSequence().associateWith { Base64.decode(o.getString(it), Base64.NO_WRAP) })
    }

    private fun savePins() {
        val o = JSONObject()
        pins.snapshot.forEach { (k, v) -> o.put(k, Base64.encodeToString(v, Base64.NO_WRAP)) }
        prefs.edit().putString("pins.${keys.discoveryTag}", o.toString()).apply()
    }

    private fun chatFile() = File(context.filesDir, "chat-${keys.discoveryTag}.json")

    private fun appendMessage(m: ChatMessage) {
        update { it.copy(messages = (it.messages + m).takeLast(1000)) }
        saveChatSoon()
    }

    /** Disk writes run off the main thread, one at a time, in order. */
    private val diskWriter = java.util.concurrent.Executors.newSingleThreadExecutor()
    private var pendingSave: Runnable? = null

    /** Batches chat saves so a burst of messages doesn't block the UI with JSON and file writes. */
    private fun saveChatSoon() {
        pendingSave?.let { main.removeCallbacks(it) }
        pendingSave = Runnable { pendingSave = null; saveChat(async = true) }.also { main.postDelayed(it, 400) }
    }

    private fun saveChat(async: Boolean = false) {
        if (!async) pendingSave?.let { main.removeCallbacks(it); pendingSave = null }
        val file = chatFile()
        val arr = JSONArray()
        _state.value.messages.forEach {
            arr.put(JSONObject().put("id", it.id).put("sender", it.sender).put("text", it.text)
                .put("time", it.time).put("system", it.system).put("pending", it.pending))
        }
        val queued = JSONArray()
        outbox.forEach { (p, id) -> queued.put(JSONObject().put("packet", p.toJson()).put("id", id)) }
        val json = JSONObject().put("messages", arr).put("outbox", queued).toString()
        if (async) diskWriter.execute { runCatching { file.writeText(json) } }
        else runCatching { file.writeText(json) }
    }

    private fun loadChat() {
        outbox.clear()
        val o = runCatching { JSONObject(chatFile().readText()) }.getOrNull()
        val arr = o?.optJSONArray("messages") ?: JSONArray()
        // A damaged entry is skipped instead of crashing the app on launch.
        val list = (0 until arr.length()).mapNotNull { i ->
            runCatching {
                val m = arr.getJSONObject(i)
                ChatMessage(m.getString("id"), m.getString("sender"), m.getString("text"), m.getLong("time"),
                    m.optBoolean("pending"), m.optBoolean("system"))
            }.getOrNull()
        }
        val q = o?.optJSONArray("outbox") ?: JSONArray()
        for (i in 0 until q.length()) {
            runCatching {
                val item = q.getJSONObject(i)
                MeshPacket.fromJson(item.getString("packet"))?.let { outbox += it to item.getString("id") }
            }
        }
        update { it.copy(messages = list) }
    }

    // MARK: UI feedback

    private var toastClear: Runnable? = null

    fun flashMessage(text: String) = flash(text)

    private fun flash(text: String) {
        update { it.copy(toast = text) }
        toastClear?.let { main.removeCallbacks(it) }
        toastClear = Runnable { update { it.copy(toast = null) } }.also { main.postDelayed(it, 2_500) }
    }

    private fun note(text: String) {
        android.util.Log.i("NoBars", text)
        update { it.copy(log = (it.log + text).takeLast(40)) }
    }
}
