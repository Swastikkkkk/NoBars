package app.nobars.android

import android.Manifest
import android.content.pm.PackageManager
import android.location.Location
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.runtime.collectAsState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CallEnd
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.VideocamOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Hub
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.People
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.animation.core.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt


class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Accent, background = Bg1, surface = Bg2)) {
                Box(Modifier.fillMaxSize()) {
                    Backdrop()
                    App(MeshEngine.get(this@MainActivity))
                }
            }
        }
    }

    override fun onResume() { super.onResume(); MeshEngine.instance?.appVisible = true }
    override fun onPause() { super.onPause(); MeshEngine.instance?.appVisible = false }
}

private fun meshPermissions(): Array<String> = buildList {
    add(Manifest.permission.ACCESS_FINE_LOCATION)
    add(Manifest.permission.ACCESS_COARSE_LOCATION)
    if (Build.VERSION.SDK_INT >= 31) {
        add(Manifest.permission.BLUETOOTH_SCAN)
        add(Manifest.permission.BLUETOOTH_CONNECT)
        add(Manifest.permission.BLUETOOTH_ADVERTISE)
    }
    if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
    // Asked up front so an incoming call can be answered in one tap.
    add(Manifest.permission.RECORD_AUDIO)
}.toTypedArray()

@Composable
private fun App(engine: MeshEngine) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val state by engine.state.collectAsStateWithLifecycle()
    var onboarded by remember { mutableStateOf(engine.isOnboarded) }
    var permissionError by remember { mutableStateOf<String?>(null) }

    fun bluetoothGranted() = Build.VERSION.SDK_INT < 31 || listOf(
        Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_ADVERTISE
    ).all { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }

    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        if (bluetoothGranted()) { permissionError = null; MeshService.start(context) }
        else permissionError = "NoBars needs Nearby devices permission to find other phones."
    }

    LaunchedEffect(onboarded) {
        if (onboarded && !state.live) {
            if (bluetoothGranted()) MeshService.start(context) else launcher.launch(meshPermissions())
        }
    }

    // Target of the call waiting on permissions: "" answers the incoming call.
    // Bluetooth switched on while the mesh is off: start it without a tap.
    val latestOnboarded by rememberUpdatedState(onboarded)
    DisposableEffect(Unit) {
        val r = object : android.content.BroadcastReceiver() {
            override fun onReceive(c: android.content.Context, i: android.content.Intent) {
                val on = i.getIntExtra(android.bluetooth.BluetoothAdapter.EXTRA_STATE, -1) == android.bluetooth.BluetoothAdapter.STATE_ON
                if (on && latestOnboarded && engine.state.value.live.not() && bluetoothGranted()) MeshService.start(context)
            }
        }
        ContextCompat.registerReceiver(context, r, android.content.IntentFilter(android.bluetooth.BluetoothAdapter.ACTION_STATE_CHANGED),
            ContextCompat.RECEIVER_NOT_EXPORTED)
        onDispose { runCatching { context.unregisterReceiver(r) } }
    }

    var pendingCall by remember { mutableStateOf<Pair<String, Boolean>?>(null) }
    fun placeCall(target: String, video: Boolean) {
        if (target.isEmpty()) engine.acceptCall() else engine.startCall(target, video)
    }
    val micLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        val p = pendingCall
        pendingCall = null
        when {
            result[Manifest.permission.RECORD_AUDIO] == false -> engine.flashMessage("Allow the microphone to make calls")
            p != null -> placeCall(p.first, p.second)
        }
    }
    fun granted(perm: String) = ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
    fun withMic(target: String, video: Boolean = false) {
        val wantCam = video || (target.isEmpty() && state.call.video)
        val missing = listOfNotNull(
            Manifest.permission.RECORD_AUDIO.takeIf { !granted(it) },
            Manifest.permission.CAMERA.takeIf { wantCam && !granted(it) })
        if (missing.isEmpty()) placeCall(target, video)
        else { pendingCall = target to video; micLauncher.launch(missing.toTypedArray()) }
    }
    val camLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) engine.setVideo(true) else engine.flashMessage("Allow the camera for video")
    }
    fun toggleVideo() {
        if (state.call.videoOn) engine.setVideo(false)
        else if (granted(Manifest.permission.CAMERA)) engine.setVideo(true)
        else camLauncher.launch(Manifest.permission.CAMERA)
    }

    if (!onboarded) {
        Onboarding(state.name, state.group) { name, group ->
            engine.join(name, group)
            onboarded = true
        }
    } else {
        Home(engine, state, permissionError, onCall = { name, video -> withMic(name, video) },
            onRetryPermissions = { launcher.launch(meshPermissions()) },
            onLeave = { MeshService.stop(context); engine.leave(); onboarded = false })
    }

    Box(Modifier.fillMaxSize().padding(bottom = 110.dp), contentAlignment = Alignment.BottomCenter) {
        AnimatedVisibility(state.toast != null, enter = fadeIn(), exit = fadeOut()) {
            Text(state.toast ?: "", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium,
                modifier = Modifier.clip(CircleShape).background(Color.Black.copy(alpha = 0.85f)).padding(horizontal = 18.dp, vertical = 12.dp))
        }
    }

    AnimatedVisibility(state.call.phase != CallPhase.IDLE, enter = fadeIn(), exit = fadeOut()) {
        CallScreen(state.call, engine, onAccept = { withMic("") }, onToggleVideo = { toggleVideo() })
    }
}

@Composable
private fun CallScreen(c: CallState, engine: MeshEngine, onAccept: () -> Unit, onToggleVideo: () -> Unit) {
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(c.phase) { while (c.phase == CallPhase.ACTIVE) { now = System.currentTimeMillis(); kotlinx.coroutines.delay(1_000) } }
    val frames by engine.frames.collectAsState()
    Box(Modifier.fillMaxSize().background(Bg2)) {
    Backdrop()
    Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Accent.copy(alpha = 0.3f), Color.Transparent), radius = 900f)))
    frames.remote?.let {
        androidx.compose.foundation.Image(it.asImageBitmap(), "Video from ${c.peer}", Modifier.fillMaxSize(),
            contentScale = androidx.compose.ui.layout.ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = 0.45f), Color.Transparent, Color.Black.copy(alpha = 0.6f)))))
    }
    frames.local?.let {
        androidx.compose.foundation.Image(it.asImageBitmap(), "Your camera",
            Modifier.systemBarsPadding().padding(16.dp).align(Alignment.TopEnd).size(96.dp, 128.dp).clip(RoundedCornerShape(14.dp))
                .clickable { engine.flipCamera() },
            contentScale = androidx.compose.ui.layout.ContentScale.Crop)
    }
    Column(
        Modifier.fillMaxSize()
            .clickable(interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, indication = null) {}
            .systemBarsPadding().padding(28.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(if (frames.remote != null) 8.dp else 64.dp))
        if (frames.remote == null) Box(Modifier.size(220.dp), contentAlignment = Alignment.Center) {
            val pulse = rememberInfiniteTransition(label = "pulse")
            val p by pulse.animateFloat(0f, 1f, infiniteRepeatable(tween(2400, easing = LinearEasing)), label = "p")
            if (c.phase != CallPhase.ACTIVE) listOf(0f, 0.33f, 0.66f).forEach { o ->
                val k = (p + o) % 1f
                Box(Modifier.size((112 + 100 * k).dp).clip(CircleShape).border(1.dp, Color.White.copy(alpha = 0.22f * (1 - k)), CircleShape))
            }
            Avatar(c.peer ?: "?", 112)
        }
        Spacer(Modifier.height(18.dp))
        Text(c.peer ?: "", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(6.dp))
        val status = when (c.phase) {
            CallPhase.INCOMING -> if (c.video) "Incoming video call" else "Incoming call"
            CallPhase.OUTGOING -> "Ringing…"
            CallPhase.ACTIVE -> c.connectedAt?.let { duration(now - it) } ?: "Connected"
            CallPhase.IDLE -> ""
        }
        Text(status, color = Color.White.copy(alpha = 0.7f), fontSize = 16.sp)
        Spacer(Modifier.height(8.dp))
        Text("Encrypted · via mesh · no internet", color = Color.White.copy(alpha = 0.45f), fontSize = 12.sp)
        Spacer(Modifier.weight(1f))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.Top) {
            when (c.phase) {
                CallPhase.INCOMING -> {
                    RoundAction("Decline", Icons.Filled.CallEnd, Alert, onClick = engine::declineCall)
                    RoundAction("Accept", Icons.Filled.Call, Color(0xFF34C759), onClick = onAccept)
                }
                else -> {
                    RoundAction(if (c.muted) "Unmute" else "Mute", if (c.muted) Icons.Filled.MicOff else Icons.Filled.Mic,
                        if (c.muted) Color.White else Card, tint = if (c.muted) Color.Black else Color.White) { engine.setMuted(!c.muted) }
                    RoundAction("Speaker", Icons.Filled.VolumeUp, if (c.speaker) Color.White else Card,
                        tint = if (c.speaker) Color.Black else Color.White) { engine.setSpeaker(!c.speaker) }
                    if (c.phase == CallPhase.ACTIVE) RoundAction("Video", if (c.videoOn) Icons.Filled.Videocam else Icons.Filled.VideocamOff,
                        if (c.videoOn) Color.White else Card, tint = if (c.videoOn) Color.Black else Color.White, onClick = onToggleVideo)
                    RoundAction(if (c.phase == CallPhase.OUTGOING) "Cancel" else "End", Icons.Filled.CallEnd, Alert) { engine.endCall() }
                }
            }
        }
        Spacer(Modifier.height(24.dp))
    }
    }
}

@Composable
private fun RoundAction(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, bg: Color,
                        tint: Color = Color.White, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(68.dp).clip(CircleShape).background(bg).clickable(onClick = onClick), contentAlignment = Alignment.Center) {
            Icon(icon, label, tint = tint, modifier = Modifier.size(30.dp))
        }
        Spacer(Modifier.height(8.dp))
        Text(label, color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp)
    }
}

private fun duration(ms: Long): String {
    val s = (ms / 1000).coerceAtLeast(0)
    return if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60)
}

@Composable
private fun Onboarding(initialName: String, initialGroup: String, onJoin: (String, String) -> Unit) {
    var name by remember { mutableStateOf(initialName) }
    var group by remember { mutableStateOf(initialGroup) }
    Column(
        Modifier.fillMaxSize().systemBarsPadding().imePadding().padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("NoBars", color = Color.White, fontSize = 40.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("Chat, share location and send SOS with no signal. Phones relay for each other, including iPhones.",
            color = Color.White.copy(alpha = 0.6f), fontSize = 15.sp, lineHeight = 21.sp)
        Spacer(Modifier.height(32.dp))
        Field("Your name", name) { name = it }
        Spacer(Modifier.height(12.dp))
        Field("Group code", group) { group = it }
        Text("Everyone in your group uses the same code. Longer is more private. Leave blank for the open mesh.",
            color = Color.White.copy(alpha = 0.4f), fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp, start = 4.dp))
        Spacer(Modifier.height(28.dp))
        Button(
            onClick = { onJoin(name, group) },
            enabled = name.isNotBlank(),
            modifier = Modifier.fillMaxWidth().height(54.dp),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent)
        ) { Text("Join the mesh", fontSize = 16.sp, fontWeight = FontWeight.SemiBold) }
    }
}

@Composable
private fun Field(label: String, value: String, onChange: (String) -> Unit) {
    OutlinedTextField(
        value = value, onValueChange = onChange, label = { Text(label) }, singleLine = true,
        modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = Accent, unfocusedBorderColor = Stroke,
            focusedTextColor = Color.White, unfocusedTextColor = Color.White,
            focusedLabelColor = Accent, unfocusedLabelColor = Color.White.copy(alpha = 0.5f), cursorColor = Accent
        )
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Home(engine: MeshEngine, s: MeshState, permissionError: String?, onCall: (String, Boolean) -> Unit,
                 onRetryPermissions: () -> Unit, onLeave: () -> Unit) {
    var draft by remember { mutableStateOf("") }
    var showSettings by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
    LaunchedEffect(s.messages.size) { if (s.messages.isNotEmpty()) listState.animateScrollToItem(s.messages.size - 1) }

    var tab by remember { mutableIntStateOf(0) }
    var seen by remember { mutableIntStateOf(s.messages.size) }
    if (tab == 1) seen = s.messages.size
    val unread = (s.messages.size - seen).coerceAtLeast(0)

    Column(Modifier.fillMaxSize().systemBarsPadding().imePadding()) {
        // Header
        Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 12.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(if (tab == 0) s.name else "Chat", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (s.group.isEmpty()) Icons.Filled.Public else Icons.Filled.Lock, null, tint = Color.White.copy(alpha = 0.45f), modifier = Modifier.size(11.dp))
                    Text(" " + (if (s.group.isEmpty()) "Open mesh" else s.group), color = Color.White.copy(alpha = 0.45f), fontSize = 13.sp)
                }
            }
            StatusPill(s)
            IconButton(onClick = { showSettings = true }) { Icon(Icons.Filled.Settings, "Settings", tint = Color.White.copy(alpha = 0.6f)) }
        }

        if (!s.live && permissionError == null) Banner("Mesh is off. Turn on Bluetooth and it starts by itself.", "Start", onRetryPermissions)
        permissionError?.let { Banner(it, "Allow", onRetryPermissions) }

        Box(Modifier.weight(1f)) {
            if (tab == 0) MeshTab(engine, s, onCall, onChat = { tab = 1 })
            else ChatTab(engine, s, listState, draft, onDraft = { draft = it })
        }

        // Tab bar
        Row(Modifier.fillMaxWidth().padding(horizontal = 40.dp, vertical = 8.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.06f))
            .border(1.dp, Stroke, CircleShape).padding(5.dp)) {
            listOf(Triple("Mesh", Icons.Filled.Hub, 0), Triple("Chat", Icons.Filled.ChatBubble, 1)).forEach { (label, icon, i) ->
                val on = tab == i
                Row(Modifier.weight(1f).clip(CircleShape).background(if (on) Color.White.copy(alpha = 0.12f) else Color.Transparent)
                    .clickable { tab = i }.padding(vertical = 10.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    Icon(icon, null, tint = if (on) Color.White else Color.White.copy(alpha = 0.5f), modifier = Modifier.size(18.dp))
                    Text("  $label", color = if (on) Color.White else Color.White.copy(alpha = 0.5f), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    if (i == 1 && unread > 0) Box(Modifier.padding(start = 6.dp).size(18.dp).clip(CircleShape).background(Alert), contentAlignment = Alignment.Center) {
                        Text("$unread", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }

    if (showSettings) {
        ModalBottomSheet(onDismissRequest = { showSettings = false }, containerColor = Bg2) {
            Settings(engine, s, onLeave = { showSettings = false; onLeave() })
        }
    }
}

@Composable
private fun Banner(text: String, action: String, onClick: () -> Unit) {
    Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Card)
        .border(1.dp, Stroke, RoundedCornerShape(16.dp)).padding(start = 14.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Text(text, color = Color.White.copy(alpha = 0.8f), fontSize = 13.sp, modifier = Modifier.weight(1f))
        TextButton(onClick = onClick) { Text(action, color = Color.White, fontWeight = FontWeight.SemiBold) }
    }
}

@Composable
private fun MeshTab(engine: MeshEngine, s: MeshState, onCall: (String, Boolean) -> Unit, onChat: () -> Unit) {
    val crew = s.connected.map { it to false } + s.viaMesh.map { it to true }
    val n = crew.size
    androidx.compose.foundation.lazy.LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 16.dp)) {
        item {
            MeshRadar(s, Modifier.fillMaxWidth().padding(horizontal = 36.dp, vertical = 8.dp))
            Text(when { !s.live -> "Mesh is off"; n == 0 -> "Looking for your crew"; n == 1 -> "1 buddy in reach"; else -> "$n buddies in reach" },
                color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.fillMaxWidth(), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Text(when { !s.live -> "Turn on Bluetooth to join phones around you."; n == 0 -> "Phones in your group link up automatically."
                        else -> "Messages, location and calls reach everyone, hop by hop." },
                color = Color.White.copy(alpha = 0.45f), fontSize = 13.sp, modifier = Modifier.fillMaxWidth().padding(top = 4.dp, start = 24.dp, end = 24.dp),
                textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatCard("${s.connected.size}", "Nearby", Icons.Filled.People, Modifier.weight(1f))
                StatCard("${s.viaMesh.size}", "Via mesh", Icons.Filled.Hub, Modifier.weight(1f))
                StatCard(if (s.sos) "On" else "Off", "SOS beacon", Icons.Filled.LocationOn, Modifier.weight(1f))
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp)) {
                QuickAction(Icons.Filled.ChatBubble, "Chat", modifier = Modifier.weight(1f), onClick = onChat)
                QuickAction(Icons.Filled.Call, "Call", modifier = Modifier.weight(1f), onClick = {
                    crew.firstOrNull()?.let { onCall(it.first, false) } ?: engine.flashMessage("No one in reach yet")
                })
                QuickAction(Icons.Filled.Videocam, "Video", modifier = Modifier.weight(1f), onClick = {
                    crew.firstOrNull()?.let { onCall(it.first, true) } ?: engine.flashMessage("No one in reach yet")
                })
                QuickAction(Icons.Filled.Warning, if (s.sos) "Stop SOS" else "SOS", tint = Alert, filled = s.sos, modifier = Modifier.weight(1f),
                    onClick = { if (s.sos) engine.stopSos() else engine.startSos() })
            }
            if (crew.isNotEmpty()) {
                Text("CREW", color = Color.White.copy(alpha = 0.35f), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.sp,
                    modifier = Modifier.padding(start = 20.dp, top = 26.dp, bottom = 10.dp))
                LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(crew, key = { it.first }) { (name, via) -> BuddyChip(name, via, s, onCall = { video -> onCall(name, video) }) }
                }
            }
        }
    }
}

@Composable
private fun ChatTab(engine: MeshEngine, s: MeshState, listState: androidx.compose.foundation.lazy.LazyListState, draft: String, onDraft: (String) -> Unit) {
    Column(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), state = listState,
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            if (s.messages.isEmpty()) item {
                Column(Modifier.fillMaxWidth().padding(top = 80.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(Modifier.size(64.dp).clip(CircleShape).background(Card).border(1.dp, Stroke, CircleShape), contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.ChatBubble, null, tint = Color.White.copy(alpha = 0.6f))
                    }
                    Text(if (s.live) "Say hi. It reaches everyone in range, hop by hop." else "Messages show up here once the mesh is on.",
                        color = Color.White.copy(alpha = 0.45f), fontSize = 14.sp, modifier = Modifier.padding(top = 14.dp, start = 40.dp, end = 40.dp),
                        textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                }
            }
            items(s.messages, key = { it.id }) { m -> MessageRow(m, mine = m.sender == s.name) }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).clip(RoundedCornerShape(26.dp)).background(Card).border(1.dp, Stroke, RoundedCornerShape(26.dp))
                .padding(start = 18.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                androidx.compose.foundation.text.BasicTextField(
                    value = draft, onValueChange = onDraft, singleLine = true,
                    textStyle = androidx.compose.ui.text.TextStyle(color = Color.White, fontSize = 15.sp),
                    cursorBrush = androidx.compose.ui.graphics.SolidColor(Accent),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = androidx.compose.foundation.text.KeyboardActions(onSend = { engine.sendMessage(draft); onDraft("") }),
                    modifier = Modifier.weight(1f).padding(vertical = 15.dp),
                    decorationBox = { inner ->
                        if (draft.isEmpty()) Text("Message the mesh", color = Color.White.copy(alpha = 0.35f), fontSize = 15.sp)
                        inner()
                    }
                )
                Box(Modifier.size(40.dp).clip(CircleShape).background(if (draft.isNotBlank()) Brush.linearGradient(listOf(Accent, AccentDeep))
                        else Brush.linearGradient(listOf(Color.White.copy(alpha = 0.08f), Color.White.copy(alpha = 0.08f))))
                    .clickable(enabled = draft.isNotBlank()) { engine.sendMessage(draft); onDraft("") }, contentAlignment = Alignment.Center) {
                    Icon(Icons.AutoMirrored.Filled.Send, "Send", tint = Color.White.copy(alpha = if (draft.isNotBlank()) 1f else 0.3f), modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}

@Composable
private fun StatusPill(s: MeshState) {
    val (dot, label) = when {
        !s.live -> Color.Gray to "Offline"
        s.connected.isEmpty() -> Color(0xFFFFC107) to "Scanning"
        else -> Mint to "${s.connected.size} nearby"
    }
    Row(Modifier.clip(CircleShape).background(Card).padding(horizontal = 12.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(dot))
        Spacer(Modifier.width(7.dp))
        Text(label, color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun BuddyChip(name: String, viaMesh: Boolean, s: MeshState, onCall: (Boolean) -> Unit) {
    val sos = name in s.emergencies
    val buddy = s.buddies[name]
    Column(
        Modifier.width(112.dp).clip(RoundedCornerShape(22.dp)).background(if (sos) Alert.copy(alpha = 0.18f) else Card)
            .border(1.dp, if (sos) Alert.copy(alpha = 0.6f) else Stroke, RoundedCornerShape(22.dp)).padding(vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Avatar(name, 48)
        Spacer(Modifier.height(6.dp))
        Text(name.substringBefore(' '), color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp, maxLines = 1)
        when {
            sos -> Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Warning, null, tint = Alert, modifier = Modifier.size(12.dp))
                Text(" SOS", color = Alert, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
            buddy != null && s.me != null -> Text(distanceAndBearing(s.me, buddy), color = Color.White.copy(alpha = 0.6f), fontSize = 11.sp)
            viaMesh -> Text("via mesh", color = Color.White.copy(alpha = 0.5f), fontSize = 11.sp)
            else -> Text("Bluetooth", color = Mint.copy(alpha = 0.9f), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(
                Modifier.size(32.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.09f))
                    .clickable(enabled = s.call.phase == CallPhase.IDLE) { onCall(false) },
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Filled.Call, "Call $name", tint = Color.White, modifier = Modifier.size(16.dp)) }
            Box(
                Modifier.size(32.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.09f))
                    .clickable(enabled = s.call.phase == CallPhase.IDLE) { onCall(true) },
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Filled.Videocam, "Video call $name", tint = Color.White, modifier = Modifier.size(16.dp)) }
        }
    }
}

@Composable
private fun MessageRow(m: ChatMessage, mine: Boolean) {
    if (m.system) {
        Text(m.text, color = Color.White.copy(alpha = 0.35f), fontSize = 12.sp,
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        return
    }
    Column(Modifier.fillMaxWidth(), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
        Row(verticalAlignment = Alignment.Bottom) {
            if (!mine) { Avatar(m.sender, 28); Spacer(Modifier.width(8.dp)) }
            Column(horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
                if (!mine) Text(m.sender, color = Color.White.copy(alpha = 0.45f), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 6.dp, bottom = 2.dp))
                Box(
                    Modifier.widthIn(max = 290.dp).clip(RoundedCornerShape(22.dp))
                        .background(if (mine) Brush.linearGradient(listOf(Accent, AccentDeep)) else Brush.linearGradient(listOf(Card, Card)))
                        .border(0.75.dp, Color.White.copy(alpha = if (mine) 0.18f else 0.08f), RoundedCornerShape(22.dp))
                        .padding(horizontal = 15.dp, vertical = 10.dp)
                ) { Text(m.text, color = Color.White, fontSize = 15.sp) }
            }
        }
        Text(
            (if (m.pending) "Queued · " else if (mine) "Sent · " else "") + SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(m.time)),
            color = Color.White.copy(alpha = 0.45f), fontSize = 11.sp, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
        )
    }
}

@Composable
private fun SosButton(active: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.size(52.dp).clip(CircleShape).background(if (active) Alert else Card)
            .border(1.dp, if (active) Alert else Stroke, CircleShape).clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(Icons.Filled.LocationOn, if (active) "Stop SOS" else "Start SOS", tint = if (active) Color.White else Alert)
    }
}

@Composable
private fun Settings(engine: MeshEngine, s: MeshState, onLeave: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp).padding(bottom = 32.dp)) {
        Text("Settings", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(18.dp))
        Label("Your key")
        Text(s.fingerprint, color = Color.White, fontFamily = FontFamily.Monospace, fontSize = 17.sp)
        Text("Compare in person with a buddy's Settings to be sure it's really them.",
            color = Color.White.copy(alpha = 0.4f), fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
        Spacer(Modifier.height(18.dp))
        SettingsAction("Reset trusted buddies") { engine.resetTrustedBuddies() }
        SettingsAction("Clear chat history") { engine.clearChat() }
        SettingsAction("Leave mesh", color = Alert, onClick = onLeave)
        Spacer(Modifier.height(18.dp))
        Label("Diagnostics")
        s.log.takeLast(12).forEach {
            Text(it, color = Color.White.copy(alpha = 0.45f), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
        }
    }
}

@Composable
private fun Label(text: String) = Text(text.uppercase(), color = Color.White.copy(alpha = 0.35f), fontSize = 11.sp,
    fontWeight = FontWeight.SemiBold, letterSpacing = 1.sp, modifier = Modifier.padding(bottom = 6.dp))

@Composable
private fun SettingsAction(text: String, color: Color = Color.White, onClick: () -> Unit) {
    Text(text, color = color, fontSize = 16.sp, modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 14.dp))
}

private fun initials(name: String) = name.split(' ').filter { it.isNotBlank() }.take(2).joinToString("") { it.first().uppercase() }.ifEmpty { "?" }

private fun distanceAndBearing(me: Location, b: Buddy): String {
    val out = FloatArray(2)
    Location.distanceBetween(me.latitude, me.longitude, b.lat, b.lon, out)
    val d = out[0]
    val dirs = listOf("N", "NE", "E", "SE", "S", "SW", "W", "NW")
    val dir = dirs[(((out[1] + 360) % 360) / 45f).roundToInt() % 8]
    val dist = if (d < 1000) "${d.roundToInt()} m" else "%.1f km".format(d / 1000)
    return "$dist $dir"
}
