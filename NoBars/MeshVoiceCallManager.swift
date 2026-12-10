import Foundation
import Observation
@preconcurrency import AVFoundation
import CoreImage
import CoreGraphics
import ImageIO
import AudioToolbox
import MultipeerConnectivity
import os

/// Shared logger for the call pipeline. View live with:
/// `log stream --predicate 'subsystem == "com.swastik.nobars"'`
nonisolated let callLog = Logger(subsystem: "com.swastik.nobars", category: "call")

/// Offline voice and video calls.
///
/// Every call starts with a ring: the caller sends a signed `call` packet
/// (`invite` / `invite-video`) through the mesh, the callee's phone rings, and
/// the callee answers with `accept-direct` or `accept`, or hangs up with `end`.
///
/// * `accept-direct`: both phones are iPhones with a direct Wi-Fi link, so the
///   call streams raw PCM audio (and JPEG video) over `MCSession` byte streams.
/// * `accept`: anything else (Android, Bluetooth only, or out of direct range).
///   Audio is cut to 8 kHz mu-law and travels the mesh as sealed `voice`
///   packets, over Wi-Fi and Bluetooth links alike.
///
/// If a direct call loses its Wi-Fi link it drops to mesh audio instead of
/// hanging up, and a mesh call that hears nothing for 15 seconds ends itself.
@MainActor
@Observable
final class MeshVoiceCallManager {

    enum Phase: Equatable { case idle, outgoing, incoming, active }
    enum Mode: Equatable { case direct, relay }

    private(set) var phase: Phase = .idle
    private(set) var mode: Mode?
    /// Display name of the buddy we're calling or talking to, or `nil` if idle.
    private(set) var activePeer: String?
    /// True when the call was placed as a video call.
    private(set) var wantsVideo = false
    /// When the call connected, for the timer.
    private(set) var connectedAt: Date?

    var isInCall: Bool { phase != .idle }
    var isRelayCall: Bool { mode == .relay }

    /// Mute our microphone without ending the call.
    var isMuted = false {
        didSet { bridge?.setMuted(isMuted); relayAudio?.setMuted(isMuted) }
    }

    /// Route audio out of the loudspeaker (on) vs. the earpiece (off).
    var isSpeakerOn = true {
        didSet { bridge?.setSpeaker(isSpeakerOn); relayAudio?.setSpeaker(isSpeakerOn) }
    }

    /// Set by the mesh manager: sends one encoded audio chunk to `activePeer`.
    @ObservationIgnored var sendRelayAudio: ((Data, Int) -> Void)?
    /// Set by the mesh manager: sends one small JPEG video frame to `activePeer`.
    @ObservationIgnored var sendRelayVideo: ((Data, Int) -> Void)?
    /// Set by the mesh manager: sends a call signal (`end`, `relay`, ...) to a buddy.
    @ObservationIgnored var sendSignal: ((String, String) -> Void)?
    /// Set by the mesh manager: shows a short message to the user.
    @ObservationIgnored var onNotice: ((String) -> Void)?

    /// Whether our camera is on and streaming.
    private(set) var isVideoOn = false
    /// Latest decoded video frame from the remote buddy.
    private(set) var remoteFrame: CGImage?
    /// Our own latest camera frame, for the local preview.
    private(set) var localFrame: CGImage?

    static let ringSeconds: Double = 45
    static let relaySilenceLimit: TimeInterval = 15

    @ObservationIgnored private var relayAudio: RelayCallAudio?
    @ObservationIgnored private var relaySeq = 0
    @ObservationIgnored private var videoSeq = 0
    @ObservationIgnored private var lastVideoSeq = -1
    /// Codecs the other phone said it can decode ("opus", "h264").
    @ObservationIgnored private var peerCaps: Set<String> = []
    @ObservationIgnored private var h264Decoder = H264Decoder()
    @ObservationIgnored private var lastKeyframeAsk = Date.distantPast
    static let localCaps: Set<String> = {
        var c: Set<String> = []
        if RelayCallAudio.canOpus { c.insert("opus") }
        if H264Encoder(width: 240, height: 320, bitRate: 64_000, fps: 4, keyframeInterval: 8) != nil { c.insert("h264") }
        return c
    }()
    var capsSignal: String { (["caps"] + Self.localCaps.sorted()).joined(separator: " ") }
    @ObservationIgnored private var lastVideoHeard = Date.distantPast
    @ObservationIgnored private var lastRelayHeard = Date()
    @ObservationIgnored private var bridge: AudioBridge?
    @ObservationIgnored private var videoBridge: VideoBridge?
    @ObservationIgnored private var peerID: MCPeerID?
    @ObservationIgnored private weak var session: MCSession?
    @ObservationIgnored private var callID = UUID()
    @ObservationIgnored private var pendingStreams: [(InputStream, String)] = []
    @ObservationIgnored private var ringTask: Task<Void, Never>?
    @ObservationIgnored private var timeoutTask: Task<Void, Never>?
    @ObservationIgnored private var watchdogTask: Task<Void, Never>?

    /// Kept for symmetry with the connectivity manager; the session is passed
    /// per call so calls always use the current session instance.
    func attach(session: MCSession) {}

    // MARK: Ringing

    /// We dialled `name`. Waits for their answer.
    func beginOutgoing(to name: String, video: Bool) {
        guard phase == .idle else { return }
        callID = UUID()
        activePeer = name
        wantsVideo = video
        phase = .outgoing
        AudioBridge.prewarmMic()
        if video { VideoBridge.prewarmCamera() }
        startTimeout(notice: "\(name) didn't answer")
    }

    /// `name` is calling us. Rings until we answer, they hang up, or it times out.
    func receiveInvite(from name: String, video: Bool) {
        guard phase == .idle else { return }
        callID = UUID()
        activePeer = name
        wantsVideo = video
        phase = .incoming
        startRinging()
        startTimeout(notice: "Missed call from \(name)")
    }

    /// We called each other at the same moment: treat theirs as the incoming call.
    func adoptIncoming(video: Bool) {
        guard phase == .outgoing else { return }
        wantsVideo = wantsVideo || video
        phase = .incoming
    }

    private func startRinging() {
        ringTask?.cancel()
        ringTask = Task { [weak self] in
            while !Task.isCancelled, self?.phase == .incoming {
                AudioServicesPlayAlertSound(SystemSoundID(kSystemSoundID_Vibrate))
                try? await Task.sleep(for: .seconds(2))
            }
        }
    }

    private func startTimeout(notice: String) {
        timeoutTask?.cancel()
        let id = callID
        timeoutTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(Self.ringSeconds))
            guard !Task.isCancelled, let self, self.callID == id,
                  self.phase == .outgoing || self.phase == .incoming else { return }
            self.endCall(notifyRemote: true, notice: notice)
        }
    }

    private func stopRinging() {
        ringTask?.cancel(); ringTask = nil
        timeoutTask?.cancel(); timeoutTask = nil
    }

    // MARK: Connecting

    /// Starts the direct (Wi-Fi) call: PCM audio, plus video if asked for.
    func connectDirect(peerID: MCPeerID, session: MCSession) {
        guard phase == .outgoing || phase == .incoming, activePeer == peerID.displayName else { return }
        callLog.info("direct call with \(peerID.displayName, privacy: .public)")
        stopRinging()
        self.peerID = peerID
        self.session = session
        mode = .direct
        phase = .active
        connectedAt = Date()
        startBridge(with: peerID, session: session)
        // The other side may have opened its streams before its accept reached us.
        let pending = pendingStreams
        pendingStreams = []
        for (stream, name) in pending { route(stream, name: name) }
        if wantsVideo, !isVideoOn { startVideo() }
    }

    /// Starts the mesh call: mu-law audio packets over any link.
    func connectRelay() {
        guard phase == .outgoing || phase == .incoming, let name = activePeer else { return }
        callLog.info("mesh call with \(name, privacy: .public)")
        stopRinging()
        closePendingStreams()
        phase = .active
        connectedAt = Date()
        startRelayAudio()
        if wantsVideo { startVideo() }
        sendSignal?(capsSignal, name)
    }

    /// The other phone listed the codecs it can decode: use the best both share.
    func setPeerCaps(_ caps: Set<String>) {
        peerCaps = caps
        relayAudio?.useOpus = caps.contains("opus") && Self.localCaps.contains("opus")
        if caps.contains("h264") && Self.localCaps.contains("h264") { videoBridge?.enableH264() }
        else { videoBridge?.meshH264 = nil }
        callLog.info("call codecs: \(caps.sorted().joined(separator: ","), privacy: .public)")
    }

    /// They lost a video frame: send a fresh keyframe so their picture recovers.
    func peerWantsKeyframe() { videoBridge?.meshH264?.requestKeyframe() }

    /// The direct Wi-Fi link dropped mid-call: keep talking over the mesh.
    func switchToRelay() {
        guard phase == .active, mode == .direct else { return }
        callLog.info("direct link lost, switching to mesh audio")
        let hadVideo = isVideoOn
        bridge?.stop(); bridge = nil
        videoBridge?.stop(); videoBridge = nil
        isVideoOn = false
        remoteFrame = nil
        localFrame = nil
        startRelayAudio()
        if hadVideo { startVideo() }
        if let name = activePeer { sendSignal?(capsSignal, name) }
        onNotice?("Wi-Fi link lost. Call continues over the mesh.")
    }

    private func startRelayAudio() {
        mode = .relay
        relaySeq = 0
        lastRelayHeard = Date()
        let id = callID
        let audio = RelayCallAudio { [weak self] chunk in
            Task { @MainActor in
                guard let self, self.callID == id, self.mode == .relay else { return }
                self.relaySeq += 1
                self.sendRelayAudio?(chunk, self.relaySeq)
            }
        }
        relayAudio = audio
        audio.useOpus = peerCaps.contains("opus") && Self.localCaps.contains("opus")
        audio.setMuted(isMuted)
        audio.start(speaker: isSpeakerOn)
        startWatchdog()
    }

    private func startWatchdog() {
        watchdogTask?.cancel()
        let id = callID
        watchdogTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(3))
                guard let self, self.callID == id, self.phase == .active, self.mode == .relay else { return }
                // They turned their camera off: don't leave their last frame frozen.
                if self.remoteFrame != nil, Date().timeIntervalSince(self.lastVideoHeard) > 2.5 { self.remoteFrame = nil }
                if Date().timeIntervalSince(self.lastRelayHeard) > Self.relaySilenceLimit {
                    let name = self.activePeer ?? "your buddy"
                    self.endCall(notifyRemote: true, notice: "Lost \(name). Call ended.")
                    return
                }
            }
        }
    }

    /// Sets mesh video quality (0 = 160 px at 2 fps ... 2 = 320 px at 4 fps).
    func setMeshVideoTier(_ tier: Int) { videoBridge?.meshTier = tier; videoBridge?.applyTier() }

    /// A video frame that came through the mesh (any phone, any link).
    func showRelayFrame(_ data: Data, seq: Int) {
        guard mode == .relay else { return }
        if seq <= lastVideoSeq && lastVideoSeq - seq < 10_000 { return }
        let gap = lastVideoSeq >= 0 && seq != lastVideoSeq + 1
        lastVideoSeq = seq
        lastVideoHeard = Date()
        lastRelayHeard = Date()
        let img: CGImage
        if MeshVideoPayload.isH264(data) {
            // A missing frame breaks the picture until the next keyframe: ask for one now.
            if gap && !H264Decoder.nalUnits(data).contains(where: { ($0.first ?? 0) & 0x1F == 5 }) { h264Decoder.resync() }
            guard let decoded = h264Decoder.decode(data) else {
                if !h264Decoder.synced, Date().timeIntervalSince(lastKeyframeAsk) > 1, let name = activePeer {
                    lastKeyframeAsk = Date(); sendSignal?("kf", name)
                }
                return
            }
            img = decoded
        } else {
            guard let src = CGImageSourceCreateWithData(data as CFData, nil),
                  let jpg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { return }
            img = jpg
        }
        remoteFrame = img
        // They turned their camera on: answer with ours, like FaceTime.
        if !isVideoOn { startVideo() }
    }

    func playRelay(_ audio: Data, seq: Int) {
        guard mode == .relay else { return }
        lastRelayHeard = Date()
        relayAudio?.play(audio, seq: seq)
    }

    // MARK: Streams

    /// Routes an incoming named stream to the audio or video pipeline. Only the
    /// buddy we're calling may open one; anything else is refused.
    func handleIncomingStream(_ stream: InputStream, name: String, from peerID: MCPeerID, session: MCSession) {
        guard activePeer == peerID.displayName else { stream.close(); return }
        switch phase {
        case .active where mode == .direct:
            self.peerID = peerID
            self.session = session
            route(stream, name: name)
        case .outgoing, .incoming:
            pendingStreams.append((stream, name))
        default:
            stream.close()
        }
    }

    private func route(_ stream: InputStream, name: String) {
        if name == AudioBridge.streamName {
            bridge?.attachInputStream(stream)
        } else if name == VideoBridge.streamName {
            callLog.info("incoming video stream -> answering with ours")
            ensureVideoBridge()
            videoBridge?.attachInputStream(stream)
            // They turned their camera on: answer with ours, like FaceTime.
            if !isVideoOn { startVideo() }
        } else {
            stream.close()
        }
    }

    private func closePendingStreams() {
        pendingStreams.forEach { $0.0.close() }
        pendingStreams = []
    }

    // MARK: Video controls

    /// Video works in both modes: streams over direct Wi-Fi, small frames over the mesh.
    var canVideo: Bool { phase == .active }

    func toggleVideo() {
        guard canVideo else { return }
        isVideoOn ? stopVideo() : startVideo()
    }

    func flipCamera() {
        videoBridge?.flipCamera()
    }

    private func startVideo() {
        if mode == .relay {
            callLog.info("startVideo -> mesh video frames")
            ensureVideoBridge()
            let id = callID
            videoBridge?.meshSend = { [weak self] jpeg in
                Task { @MainActor in
                    guard let self, self.callID == id, self.mode == .relay, self.isVideoOn else { return }
                    self.videoSeq += 1
                    self.sendRelayVideo?(jpeg, self.videoSeq)
                }
            }
            videoBridge?.startSending()
            isVideoOn = true
            return
        }
        guard let peerID, session != nil else { callLog.error("startVideo: no peer/session"); return }
        callLog.info("startVideo -> sending our camera to \(peerID.displayName, privacy: .public)")
        ensureVideoBridge()
        videoBridge?.startSending()
        isVideoOn = true
    }

    private func stopVideo() {
        videoBridge?.stopSending()
        isVideoOn = false
        localFrame = nil
    }

    // MARK: Ending

    /// Hangs up, declines, or cancels, whichever applies. `notice` is shown to
    /// the user when the call ended for a reason other than their own tap.
    func endCall(notifyRemote: Bool = true, notice: String? = nil) {
        guard phase != .idle else { return }
        let peer = activePeer
        callID = UUID()
        stopRinging()
        watchdogTask?.cancel(); watchdogTask = nil
        closePendingStreams()
        relayAudio?.stop(); relayAudio = nil
        bridge?.stop(); bridge = nil
        videoBridge?.stop(); videoBridge = nil
        phase = .idle
        mode = nil
        wantsVideo = false
        connectedAt = nil
        isMuted = false
        isVideoOn = false
        videoSeq = 0
        lastVideoSeq = -1
        peerCaps = []
        h264Decoder = H264Decoder()
        remoteFrame = nil
        localFrame = nil
        activePeer = nil
        peerID = nil
        session = nil
        if notifyRemote, let peer { sendSignal?("end", peer) }
        if let notice { onNotice?(notice) }
    }

    private func startBridge(with peerID: MCPeerID, session: MCSession) {
        let id = callID
        let newBridge = AudioBridge(peerID: peerID, session: session) { [weak self] in
            // The remote audio stream ended: they hung up or the link failed.
            Task { @MainActor in
                guard let self, self.callID == id, self.mode == .direct else { return }
                self.endCall(notifyRemote: true, notice: "Call ended")
            }
        }
        bridge = newBridge
        newBridge.setMuted(isMuted)
        newBridge.setSpeaker(isSpeakerOn)
        newBridge.start()
    }

    private func ensureVideoBridge() {
        guard videoBridge == nil else { return }
        videoBridge = VideoBridge(
            peerID: peerID,
            session: session,
            onLocalFrame: { [weak self] frame in
                Task { @MainActor in self?.localFrame = frame }
            },
            onRemoteFrame: { [weak self] frame in
                Task { @MainActor in self?.remoteFrame = frame }
            },
            onRemoteEnded: { [weak self] in
                // They turned their camera off: don't leave their last frame frozen.
                Task { @MainActor in self?.remoteFrame = nil }
            }
        )
    }
}

/// Runs the realtime audio engine and the MultipeerConnectivity byte streams.
///
/// Runs off the main actor: a dedicated thread hosts the run loop that the input
/// and output `Stream`s are scheduled on, while `AVAudioEngine` captures the mic
/// and plays back received audio. Audio frames are length-prefixed Float32 PCM
/// at a fixed 48 kHz mono format so both ends can reconstruct buffers.

nonisolated final class AudioBridge: NSObject, StreamDelegate, @unchecked Sendable {

    /// Name used for the voice audio stream on the `MCSession`.
    static let streamName = "nobars-voice"
    private static let maxFrameBytes: UInt32 = 256 * 1024

    private let peerID: MCPeerID
    private weak var session: MCSession?
    private let onEnded: () -> Void

    // Audio
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private let ioFormat = AVAudioFormat(
        commonFormat: .pcmFormatFloat32, sampleRate: 48_000, channels: 1, interleaved: false
    )!
    private var converter: AVAudioConverter?

    // Streams (touched only on `thread`, except writes which take `writeLock`)
    private var thread: Thread?
    private var outputStream: OutputStream?
    private var inputStream: InputStream?
    private var pendingInput: InputStream?
    private var inbound = Data()
    private let writeLock = NSLock()
    private var running = false
    private var muted = false
    private var speaker = true

    // Outbound frame queue (drained on the stream thread, handles partial writes).
    private var outQueue: [Data] = []
    private var partial: Data?
    private var partialOffset = 0
    private let queueLock = NSLock()
    private let maxQueuedFrames = 16

    private let playbackGain: Float = 2.5 // software amplification for loudness
    private var loggedFirstSend = false
    private var loggedFirstPlay = false

    init(peerID: MCPeerID, session: MCSession, onEnded: @escaping () -> Void) {
        self.peerID = peerID
        self.session = session
        self.onEnded = onEnded
        super.init()
    }

    /// Requests microphone permission ahead of the call. The shared audio engine
    /// needs mic access to start — and if it fails to start, playback is dead too.
    static func prewarmMic() {
        #if os(iOS)
        if AVAudioApplication.shared.recordPermission == .undetermined {
            AVAudioApplication.requestRecordPermission { granted in
                callLog.info("mic prewarm granted=\(granted, privacy: .public)")
            }
        }
        #endif
    }

    func setMuted(_ value: Bool) { muted = value }

    func setSpeaker(_ value: Bool) {
        speaker = value
        #if os(iOS)
        try? AVAudioSession.sharedInstance().overrideOutputAudioPort(value ? .speaker : .none)
        #endif
    }

    // MARK: Lifecycle

    func start() {
        let t = Thread { [weak self] in self?.threadMain() }
        t.name = "MeshVoiceCall"
        thread = t
        running = true
        t.start()
    }

    func stop() {
        running = false
        writeLock.lock()
        outputStream?.close()
        outputStream = nil
        writeLock.unlock()
        inputStream?.close()
        inputStream = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        #if os(iOS)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        #endif
    }

    /// Schedules an incoming stream onto our run-loop thread.
    func attachInputStream(_ stream: InputStream) {
        guard let thread else { return }
        pendingInput = stream
        perform(#selector(scheduleInputOnThread), on: thread, with: nil, waitUntilDone: false)
    }

    // MARK: Thread / run loop

    private func threadMain() {
        configureAudioSession()

        if let session, let output = try? session.startStream(withName: Self.streamName, toPeer: peerID) {
            outputStream = output
            output.delegate = self
            output.schedule(in: .current, forMode: .default)
            output.open()
            callLog.info("audio output stream opened to \(self.peerID.displayName, privacy: .public)")
        } else {
            callLog.error("audio output stream FAILED to open")
        }

        startAudioEngine()

        // Keep the run loop alive so scheduled streams deliver events.
        while running {
            RunLoop.current.run(mode: .default, before: Date(timeIntervalSinceNow: 0.2))
        }
    }

    @objc private func scheduleInputOnThread() {
        guard let stream = pendingInput else { return }
        pendingInput = nil
        inputStream = stream
        stream.delegate = self
        stream.schedule(in: .current, forMode: .default)
        stream.open()
    }

    // MARK: Audio engine

    private func configureAudioSession() {
        #if os(iOS)
        let audioSession = AVAudioSession.sharedInstance()
        do {
            // `.voiceChat` reliably produces audio and does echo cancellation; we
            // amplify in software for loudness and force the loudspeaker route.
            try audioSession.setCategory(.playAndRecord, mode: .voiceChat,
                                         options: [.allowBluetoothHFP, .defaultToSpeaker])
            try audioSession.setActive(true)
            try audioSession.overrideOutputAudioPort(speaker ? .speaker : .none)
            callLog.info("audio session active (speaker=\(self.speaker, privacy: .public))")
        } catch {
            callLog.error("audio session FAILED: \(error.localizedDescription, privacy: .public)")
        }
        #endif
    }

    private func startAudioEngine() {
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: ioFormat)

        let input = engine.inputNode
        let inputFormat = input.inputFormat(forBus: 0)
        converter = AVAudioConverter(from: inputFormat, to: ioFormat)

        input.installTap(onBus: 0, bufferSize: 2048, format: inputFormat) { [weak self] buffer, _ in
            self?.sendCapturedAudio(buffer)
        }

        engine.prepare()
        do {
            try engine.start()
            callLog.info("audio engine started")
        } catch {
            callLog.error("audio engine FAILED to start: \(error.localizedDescription, privacy: .public)")
        }
        player.volume = 1.0
        engine.mainMixerNode.outputVolume = 1.0
        player.play()
    }

    // MARK: Capture -> network

    private func sendCapturedAudio(_ buffer: AVAudioPCMBuffer) {
        guard !muted, let converter else { return }

        let ratio = ioFormat.sampleRate / buffer.format.sampleRate
        let capacity = AVAudioFrameCount(Double(buffer.frameLength) * ratio) + 1024
        guard let out = AVAudioPCMBuffer(pcmFormat: ioFormat, frameCapacity: capacity) else { return }

        var error: NSError?
        var fed = false
        converter.convert(to: out, error: &error) { _, status in
            if fed { status.pointee = .noDataNow; return nil }
            fed = true
            status.pointee = .haveData
            return buffer
        }
        guard error == nil, out.frameLength > 0, let channel = out.floatChannelData else { return }

        let sampleCount = Int(out.frameLength)
        let byteCount = sampleCount * MemoryLayout<Float>.size

        // Frame = 4-byte big-endian length + Float32 samples.
        var frame = Data(capacity: byteCount + 4)
        var length = UInt32(byteCount).bigEndian
        withUnsafeBytes(of: &length) { frame.append(contentsOf: $0) }
        channel[0].withMemoryRebound(to: UInt8.self, capacity: byteCount) { bytes in
            frame.append(bytes, count: byteCount)
        }

        if !loggedFirstSend { loggedFirstSend = true; callLog.info("sending first audio frame") }
        enqueue(frame)
    }

    /// Queues a complete length-prefixed frame and kicks the drain on the stream thread.
    private func enqueue(_ frame: Data) {
        queueLock.lock()
        outQueue.append(frame)
        if outQueue.count > maxQueuedFrames { outQueue.removeFirst(outQueue.count - maxQueuedFrames) }
        queueLock.unlock()
        if let thread { perform(#selector(pumpOutput), on: thread, with: nil, waitUntilDone: false) }
    }

    /// Drains queued frames to the output stream, correctly handling partial
    /// writes (the previous code lost bytes and desynced the receiver's framing).
    @objc private func pumpOutput() {
        guard let out = outputStream else { return }
        while out.hasSpaceAvailable {
            if partial == nil {
                queueLock.lock()
                if !outQueue.isEmpty { partial = outQueue.removeFirst(); partialOffset = 0 }
                queueLock.unlock()
            }
            guard let frame = partial else { break }
            let written = frame.withUnsafeBytes { raw -> Int in
                let base = raw.bindMemory(to: UInt8.self).baseAddress!.advanced(by: partialOffset)
                return out.write(base, maxLength: frame.count - partialOffset)
            }
            if written > 0 {
                partialOffset += written
                if partialOffset >= frame.count { partial = nil }
            } else {
                break
            }
        }
    }

    // MARK: Network -> playback

    func stream(_ aStream: Stream, handle eventCode: Stream.Event) {
        switch eventCode {
        case .hasSpaceAvailable:
            pumpOutput()
        case .hasBytesAvailable:
            guard let input = aStream as? InputStream else { return }
            var chunk = [UInt8](repeating: 0, count: 8192)
            let read = input.read(&chunk, maxLength: chunk.count)
            if read > 0 {
                inbound.append(contentsOf: chunk[0..<read])
                drainFrames()
            }
        case .endEncountered, .errorOccurred:
            if aStream === inputStream {
                onEnded()
            } else if aStream === outputStream {
                callLog.error("audio output stream closed")
            }
        default:
            break
        }
    }

    /// Parses as many complete length-prefixed frames as are buffered and
    /// schedules them for playback.
    private func drainFrames() {
        while inbound.count >= 4 {
            let length = inbound.prefix(4).reduce(UInt32(0)) { ($0 << 8) | UInt32($1) }
            // A corrupt header would otherwise make us buffer forever.
            guard length <= Self.maxFrameBytes else { inbound.removeAll(); break }
            let total = 4 + Int(length)
            guard inbound.count >= total else { break }

            let payload = inbound.subdata(in: 4..<total)
            inbound.removeSubrange(0..<total)
            scheduleForPlayback(payload)
        }
    }

    private func scheduleForPlayback(_ data: Data) {
        let sampleCount = data.count / MemoryLayout<Float>.size
        guard sampleCount > 0,
              let buffer = AVAudioPCMBuffer(pcmFormat: ioFormat,
                                            frameCapacity: AVAudioFrameCount(sampleCount)),
              let channel = buffer.floatChannelData else { return }

        buffer.frameLength = AVAudioFrameCount(sampleCount)
        data.withUnsafeBytes { raw in
            guard let base = raw.baseAddress?.assumingMemoryBound(to: Float.self) else { return }
            let dst = channel[0]
            let gain = playbackGain
            for i in 0..<sampleCount {
                var v = base[i] * gain
                if v > 1 { v = 1 } else if v < -1 { v = -1 } // clamp to avoid clipping
                dst[i] = v
            }
        }
        if !engine.isRunning { try? engine.start() }
        if !player.isPlaying { player.play() }
        if !loggedFirstPlay { loggedFirstPlay = true; callLog.info("playing first received audio (\(sampleCount, privacy: .public) samples)") }
        player.scheduleBuffer(buffer, completionHandler: nil)
    }
}

/// Captures the camera, JPEG-compresses low-resolution frames, and streams them
/// over an `MCSession` byte stream — and decodes incoming frames for display.
///
/// Video is point-to-point (not relayed) and independent of the audio pipeline,
/// so a call can be audio-only, then upgrade to video mid-call. If no `session`
/// is provided (demo mode), it captures + previews locally without networking.
///
/// NOTE: prototype pipeline — JPEG-over-stream at low res/fps. Fine for a demo;
/// front-camera orientation and adaptive bitrate are follow-ups. Needs on-device
/// verification with two phones.
nonisolated final class VideoBridge: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, StreamDelegate, @unchecked Sendable {

    /// Name used for the video stream on the `MCSession`.
    static let streamName = "nobars-video"
    private static let maxFrameBytes: UInt32 = 2 * 1024 * 1024

    private let peerID: MCPeerID?
    private weak var session: MCSession?
    private let onLocalFrame: (CGImage) -> Void
    private let onRemoteFrame: (CGImage) -> Void
    private let onRemoteEnded: () -> Void

    private let captureSession = AVCaptureSession()
    private let videoOutput = AVCaptureVideoDataOutput()
    private let ciContext = CIContext(options: nil)
    private let videoQueue = DispatchQueue(label: "MeshVideoCapture")
    private var cameraPosition: AVCaptureDevice.Position = .front
    private var videoInput: AVCaptureDeviceInput?
    private var frameCounter = 0

    private var thread: Thread?
    private var outputStream: OutputStream?
    private var inputStream: InputStream?
    private var pendingInput: InputStream?
    private var inbound = Data()
    private let writeLock = NSLock()
    private var running = false
    private var sending = false

    // Outbound frame queue (drained on the stream thread, handles partial writes).
    private var outQueue: [Data] = []
    private var partial: Data?
    private var partialOffset = 0
    private let queueLock = NSLock()
    private let maxQueuedFrames = 2 // realtime video: only keep the freshest frames

    private var loggedFirstSend = false
    private var loggedFirstReceive = false

    /// Mesh mode: when set, frames are handed out as small JPEGs (about 2 fps,
    /// 160 px wide) to travel the mesh as `video` packets, instead of a stream.
    var meshSend: ((Data) -> Void)?
    /// Mesh video quality, 0...2, raised and lowered by the mesh manager as the link allows.
    nonisolated(unsafe) var meshTier = 0
    /// (every Nth camera frame at 30 fps, width px, JPEG quality, max bytes)
    static let meshTiers: [(Int, CGFloat, Double, Int)] = [(15, 160, 0.30, 6_000), (10, 240, 0.38, 10_000), (8, 320, 0.45, 16_000)]
    /// H.264 levels: (every Nth camera frame at 30 fps, bits per second). 240x320.
    static let h264Tiers: [(Int, Int)] = [(8, 48_000), (5, 96_000), (4, 160_000)]
    /// Set when both phones do H.264: frames go through this encoder instead of JPEG.
    nonisolated(unsafe) var meshH264: H264Encoder?

    func enableH264() {
        guard meshH264 == nil, let enc = H264Encoder(width: 240, height: 320, bitRate: Self.h264Tiers[0].1, fps: 4, keyframeInterval: 8) else { return }
        enc.onFrame = { [weak self] data, _ in self?.meshSend?(data) }
        applyTier(to: enc)
        meshH264 = enc
    }

    func applyTier(to enc: H264Encoder? = nil) {
        guard let enc = enc ?? meshH264 else { return }
        let t = Self.h264Tiers[max(0, min(2, meshTier))]
        enc.setBitRate(t.1); enc.setFrameRate(Int32(30 / t.0))
    }

    init(peerID: MCPeerID?,
         session: MCSession?,
         onLocalFrame: @escaping (CGImage) -> Void,
         onRemoteFrame: @escaping (CGImage) -> Void,
         onRemoteEnded: @escaping () -> Void) {
        self.peerID = peerID
        self.session = session
        self.onLocalFrame = onLocalFrame
        self.onRemoteFrame = onRemoteFrame
        self.onRemoteEnded = onRemoteEnded
        super.init()
    }

    /// Requests camera permission ahead of time so a two-way video upgrade is
    /// instant (and never blocked mid-call by an unanswered prompt).
    static func prewarmCamera() {
        if AVCaptureDevice.authorizationStatus(for: .video) == .notDetermined {
            AVCaptureDevice.requestAccess(for: .video) { granted in
                callLog.info("camera prewarm granted=\(granted, privacy: .public)")
            }
        }
    }

    // MARK: Sending (camera capture)

    func startSending() {
        guard !sending else { return }
        sending = true
        callLog.info("VideoBridge.startSending (auth=\(AVCaptureDevice.authorizationStatus(for: .video).rawValue, privacy: .public))")
        videoQueue.async { [weak self] in self?.configureAndStartCapture() }
        if meshSend != nil { return }
        ensureThread()
        if let thread {
            perform(#selector(openOutputOnThread), on: thread, with: nil, waitUntilDone: false)
        }
    }

    func stopSending() {
        sending = false
        videoQueue.async { [weak self] in
            guard let self else { return }
            if self.captureSession.isRunning { self.captureSession.stopRunning() }
        }
        writeLock.lock()
        outputStream?.close()
        outputStream = nil
        writeLock.unlock()
    }

    func stop() {
        stopSending()
        running = false
        inputStream?.close()
        inputStream = nil
    }

    func flipCamera() {
        videoQueue.async { [weak self] in
            guard let self else { return }
            self.cameraPosition = (self.cameraPosition == .front) ? .back : .front
            self.captureSession.beginConfiguration()
            if let input = self.videoInput { self.captureSession.removeInput(input) }
            self.addCameraInput()
            self.captureSession.commitConfiguration()
        }
    }

    private func configureAndStartCapture() {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            reallyConfigure()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
                callLog.info("camera request granted=\(granted, privacy: .public)")
                guard granted, let self else { return }
                self.videoQueue.async { self.reallyConfigure() }
            }
        default:
            callLog.error("camera DENIED — this phone won't send video (enable in Settings)")
        }
    }

    private func reallyConfigure() {
        captureSession.beginConfiguration()
        // Modest capture resolution — JPEG-per-frame over the mesh must stay small
        // to be smooth. (High-res is what made it laggy.)
        if captureSession.canSetSessionPreset(.vga640x480) {
            captureSession.sessionPreset = .vga640x480
        } else {
            captureSession.sessionPreset = .medium
        }
        addCameraInput()
        videoOutput.alwaysDiscardsLateVideoFrames = true
        videoOutput.setSampleBufferDelegate(self, queue: videoQueue)
        if captureSession.canAddOutput(videoOutput) { captureSession.addOutput(videoOutput) }
        captureSession.commitConfiguration()
        captureSession.startRunning()
        callLog.info("camera running, preset=\(self.captureSession.sessionPreset.rawValue, privacy: .public)")
    }

    private func addCameraInput() {
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: cameraPosition)
                ?? AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device),
              captureSession.canAddInput(input) else { return }
        captureSession.addInput(input)
        videoInput = input
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        frameCounter &+= 1
        let mesh = meshSend
        let tier = Self.meshTiers[max(0, min(2, meshTier))]
        let h264 = mesh != nil ? meshH264 : nil
        let every = mesh == nil ? 3 : (h264 != nil ? Self.h264Tiers[max(0, min(2, meshTier))].0 : tier.0)
        if frameCounter % every != 0 { return } // ~10 fps direct; 2 to 8 fps over the mesh

        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let ciImage = CIImage(cvPixelBuffer: pixelBuffer)

        // Rotate the landscape sensor buffer to portrait (mirror the front camera).
        let oriented = ciImage.oriented(cameraPosition == .front ? .leftMirrored : .right)

        // Downscale ONCE, then reuse the small image for both the local preview
        // and transmission — half the Core Image work per frame (less lag).
        let targetWidth: CGFloat = mesh == nil ? 400 : tier.1
        let small: CIImage
        if oriented.extent.width > targetWidth {
            let scale = targetWidth / oriented.extent.width
            small = oriented.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        } else {
            small = oriented
        }

        if let cg = ciContext.createCGImage(small, from: small.extent) {
            onLocalFrame(cg)
        }

        if let h264, let pool = h264.pixelBufferPool {
            // Fill 240x320, centre-cropped, then hand it to the hardware encoder.
            var pb: CVPixelBuffer?
            CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb)
            guard let pb else { return }
            let s = max(240 / oriented.extent.width, 320 / oriented.extent.height)
            let scaled = oriented.transformed(by: CGAffineTransform(scaleX: s, y: s))
            let x = (scaled.extent.width - 240) / 2 + scaled.extent.minX, y = (scaled.extent.height - 320) / 2 + scaled.extent.minY
            let framed = scaled.cropped(to: CGRect(x: x, y: y, width: 240, height: 320))
                .transformed(by: CGAffineTransform(translationX: -x, y: -y))
            ciContext.render(framed, to: pb)
            h264.encode(pb)
            return
        }

        let options: [CIImageRepresentationOption: Any] = [
            CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String): mesh == nil ? 0.4 : tier.2
        ]
        guard let jpeg = ciContext.jpegRepresentation(of: small,
                                                      colorSpace: CGColorSpaceCreateDeviceRGB(),
                                                      options: options) else { return }
        if let mesh {
            if jpeg.count <= tier.3 { mesh(jpeg) } // keep each frame small enough for Bluetooth
            return
        }

        var frame = Data(capacity: jpeg.count + 4)
        var length = UInt32(jpeg.count).bigEndian
        withUnsafeBytes(of: &length) { frame.append(contentsOf: $0) }
        frame.append(jpeg)
        if !loggedFirstSend { loggedFirstSend = true; callLog.info("sending first video frame (\(jpeg.count, privacy: .public) bytes)") }
        enqueue(frame)
    }

    /// Queues a complete length-prefixed frame and kicks the drain on the stream thread.
    private func enqueue(_ frame: Data) {
        queueLock.lock()
        outQueue.append(frame)
        if outQueue.count > maxQueuedFrames { outQueue.removeFirst(outQueue.count - maxQueuedFrames) }
        queueLock.unlock()
        if let thread { perform(#selector(pumpOutput), on: thread, with: nil, waitUntilDone: false) }
    }

    /// Drains queued frames to the output stream, correctly handling partial writes.
    @objc private func pumpOutput() {
        guard let out = outputStream else { return }
        while out.hasSpaceAvailable {
            if partial == nil {
                queueLock.lock()
                if !outQueue.isEmpty { partial = outQueue.removeFirst(); partialOffset = 0 }
                queueLock.unlock()
            }
            guard let frame = partial else { break }
            let written = frame.withUnsafeBytes { raw -> Int in
                let base = raw.bindMemory(to: UInt8.self).baseAddress!.advanced(by: partialOffset)
                return out.write(base, maxLength: frame.count - partialOffset)
            }
            if written > 0 {
                partialOffset += written
                if partialOffset >= frame.count { partial = nil }
            } else {
                break
            }
        }
    }

    // MARK: Receiving

    func attachInputStream(_ stream: InputStream) {
        ensureThread()
        pendingInput = stream
        if let thread {
            perform(#selector(scheduleInputOnThread), on: thread, with: nil, waitUntilDone: false)
        }
    }

    private func ensureThread() {
        guard thread == nil else { return }
        let t = Thread { [weak self] in self?.threadMain() }
        t.name = "MeshVideoStreams"
        thread = t
        running = true
        t.start()
    }

    private func threadMain() {
        while running {
            RunLoop.current.run(mode: .default, before: Date(timeIntervalSinceNow: 0.2))
        }
    }

    @objc private func openOutputOnThread() {
        guard outputStream == nil, let session, let peerID else { return }
        guard let out = try? session.startStream(withName: Self.streamName, toPeer: peerID) else {
            callLog.error("FAILED to open video output stream to \(peerID.displayName, privacy: .public)")
            return
        }
        callLog.info("video output stream opened to \(peerID.displayName, privacy: .public)")
        outputStream = out
        out.delegate = self
        out.schedule(in: .current, forMode: .default)
        out.open()
    }

    @objc private func scheduleInputOnThread() {
        guard let stream = pendingInput else { return }
        pendingInput = nil
        inputStream = stream
        stream.delegate = self
        stream.schedule(in: .current, forMode: .default)
        stream.open()
    }

    func stream(_ aStream: Stream, handle eventCode: Stream.Event) {
        switch eventCode {
        case .hasSpaceAvailable:
            pumpOutput()
        case .hasBytesAvailable:
            guard let input = aStream as? InputStream else { return }
            var chunk = [UInt8](repeating: 0, count: 16384)
            let read = input.read(&chunk, maxLength: chunk.count)
            if read > 0 {
                inbound.append(contentsOf: chunk[0..<read])
                drainFrames()
            }
        case .endEncountered, .errorOccurred:
            // Only the incoming stream ending means their camera went off.
            guard aStream === inputStream else { return }
            aStream.close()
            inputStream = nil
            inbound.removeAll()
            onRemoteEnded()
        default:
            break
        }
    }

    private func drainFrames() {
        while inbound.count >= 4 {
            let length = inbound.prefix(4).reduce(UInt32(0)) { ($0 << 8) | UInt32($1) }
            // A corrupt header would otherwise make us buffer forever.
            guard length <= Self.maxFrameBytes else { inbound.removeAll(); break }
            let total = 4 + Int(length)
            guard inbound.count >= total else { break }

            let payload = inbound.subdata(in: 4..<total)
            inbound.removeSubrange(0..<total)
            if !loggedFirstReceive { loggedFirstReceive = true; callLog.info("received first video frame (\(payload.count, privacy: .public) bytes)") }
            if let ci = CIImage(data: payload), let cg = ciContext.createCGImage(ci, from: ci.extent) {
                onRemoteFrame(cg)
            }
        }
    }
}
