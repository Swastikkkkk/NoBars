import Foundation
import Observation
@preconcurrency import MultipeerConnectivity
import CoreLocation
import UIKit
import ActivityKit
import AVFoundation
import WidgetKit
import os
import CryptoKit
import UserNotifications

@MainActor
@Observable
final class MeshConnectivityManager: NSObject {

    /// One mesh per app process. Views, App Intents and URL actions all share it.
    static let shared = MeshConnectivityManager()

    // MARK: State

    /// Buddies with a direct link (Wi-Fi/Bluetooth via MultipeerConnectivity, or Bluetooth LE).
    private(set) var connectedPeers: [String] = []
    /// Buddies heard through the mesh in the last two minutes but not directly linked.
    private(set) var meshBuddies: [String] = []
    private(set) var receivedMessages: [MeshMessage] = []
    private(set) var buddyLocations: [String: BuddyLocation] = [:]
    private(set) var isHosting = false
    private(set) var isBrowsing = false
    var isLive: Bool { isHosting || isBrowsing }
    /// Buddies on a direct Wi-Fi link / on a Bluetooth link (a buddy can be on both).
    var wifiLinkCount: Int { peerIDsByName.count }
    var bluetoothLinkCount: Int { Set(bleNameByLink.values).count }
    func linkLabel(for name: String) -> String {
        if peerIDsByName[name] != nil { return "Wi-Fi" }
        if bleNameByLink.values.contains(name) { return "Bluetooth" }
        return "via mesh"
    }
    private(set) var emergencyBuddies: Set<String> = []
    private(set) var isPanicBroadcasting = false
    /// Plain live location for the group (no SOS alert), every few seconds.
    private(set) var isSharingLocation = false
    /// Bluetooth off (or not allowed): the mesh can't reach anyone nearby.
    private(set) var isBluetoothOff = false
    private(set) var deviceHeading: Double = 0
    private(set) var headingActive = false
    var myCoordinate: CLLocationCoordinate2D? { lastKnownCoordinate }

    let voice = MeshVoiceCallManager()
    @ObservationIgnored private let liveActivity = LiveActivityController()

    private(set) var statusLog: [String] = []
    private(set) var toast: String?
    private(set) var meshStartError: String?
    private(set) var myName: String
    private(set) var groupCode: String
    /// Short fingerprint of this phone's signing key, shown in Settings so
    /// buddies can compare it in person.
    var myFingerprint: String { MeshCrypto.fingerprint(signingKey.publicKey.rawRepresentation) }

    // MARK: MPC internals

    private static let serviceType = "nobars-mesh"
    static let nameKey = "nobars.displayName"
    static let groupKey = "nobars.groupCode"
    private static let pinsKeyPrefix = "nobars.pins."
    /// Seconds a new link gets to complete the encrypted hello before it's dropped.
    private static let helloTimeout: Double = 10

    private var myPeerID: MCPeerID
    private var session: MCSession
    private var advertiser: MCNearbyServiceAdvertiser
    private var browser: MCNearbyServiceBrowser
    private let myToken: String
    @ObservationIgnored private var groupKeys: GroupKeys
    @ObservationIgnored private let signingKey = MeshIdentity.loadOrCreate()
    @ObservationIgnored private var pins = KeyPins()
    /// Linked over MultipeerConnectivity but not yet proven to hold the group key.
    @ObservationIgnored private var unverifiedPeers: [String: MCPeerID] = [:]
    @ObservationIgnored private var saveTask: Task<Void, Never>?

    @ObservationIgnored private var router = MeshRouter()
    @ObservationIgnored private var reconnectTask: Task<Void, Never>?
    @ObservationIgnored private let log = Logger(subsystem: "com.swastik.nobars", category: "mesh")
    @ObservationIgnored private let locationManager = CLLocationManager()
    @ObservationIgnored private var lastKnownCoordinate: CLLocationCoordinate2D?
    @ObservationIgnored private var panicTask: Task<Void, Never>?
    @ObservationIgnored private var shareTask: Task<Void, Never>?
    @ObservationIgnored private var lastLocationBroadcast = Date.distantPast
    @ObservationIgnored private var toastTask: Task<Void, Never>?
    @ObservationIgnored private var outbox: [ChatArchive.Queued] = []
    @ObservationIgnored private var peerIDsByName: [String: MCPeerID] = [:]
    @ObservationIgnored private var compassActive = false
    @ObservationIgnored private var compassBroadcastTask: Task<Void, Never>?

    /// A link to one neighbour, over either transport.
    enum MeshLink: Hashable {
        case mc(MCPeerID)
        case ble(UUID)
    }

    @ObservationIgnored private let ble = MeshBLETransport()
    /// Verified Bluetooth LE links and the buddy on the other end.
    @ObservationIgnored private var bleNameByLink: [UUID: String] = [:]
    @ObservationIgnored private var unverifiedBLE: Set<UUID> = []
    /// Bluetooth links to NoBars phones in other groups: we carry each other's sealed traffic.
    @ObservationIgnored private var relayBLE: Set<UUID> = []
    @ObservationIgnored private var relaySeen = RelaySeen()
    private static let maxRelayLinks = 4
    private static let relayDropAbove = 32
    /// Tokens of phones we reach over MultipeerConnectivity, so Bluetooth LE
    /// doesn't open a second, slower link to the same phone.
    @ObservationIgnored private var mcTokenByName: [String: String] = [:]
    @ObservationIgnored private var tokenSeen: [String: String] = [:]
    @ObservationIgnored private var lastHeard: [String: Date] = [:]
    @ObservationIgnored private var expiryTask: Task<Void, Never>?
    private static let meshBuddyWindow: TimeInterval = 120

    // MARK: Init

    override init() {
        let token = UUID().uuidString
        let name = UserDefaults.standard.string(forKey: Self.nameKey).flatMap { $0.isEmpty ? nil : $0 } ?? UIDevice.current.name
        let group = UserDefaults.standard.string(forKey: Self.groupKey) ?? ""
        let peerID = MCPeerID(displayName: name)
        let keys = GroupKeys(code: group)
        self.myName = name
        self.groupCode = group
        self.groupKeys = keys
        self.myToken = token
        self.myPeerID = peerID
        self.session = MCSession(peer: peerID, securityIdentity: nil, encryptionPreference: .required)
        // Only the one-way tag is advertised. The group code never leaves the phone.
        self.advertiser = MCNearbyServiceAdvertiser(
            peer: peerID,
            discoveryInfo: ["token": token, "g": keys.discoveryTag],
            serviceType: Self.serviceType
        )
        self.browser = MCNearbyServiceBrowser(peer: peerID, serviceType: Self.serviceType)
        super.init()
        session.delegate = self
        advertiser.delegate = self
        browser.delegate = self
        locationManager.delegate = self
        locationManager.desiredAccuracy = kCLLocationAccuracyBest
        locationManager.distanceFilter = 5
        voice.attach(session: session)
        loadGroupState()
        setUpBLE()
        setUpCalls()
        expiryTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(15))
                self?.refreshMeshBuddies()
            }
        }
    }

    // MARK: Bluetooth LE

    private func setUpBLE() {
        ble.info = { [weak self] in
            guard let self else { return Data() }
            let obj: [String: Any] = ["v": 1, "g": self.groupKeys.discoveryTag, "t": self.myToken]
            return (try? JSONSerialization.data(withJSONObject: obj)) ?? Data()
        }
        ble.shouldLink = { [weak self] tag, token in
            guard let self, token != self.myToken else { return false }
            // Another group: link anyway (a few at most) so the crowd relays for everyone.
            guard tag == self.groupKeys.discoveryTag else { return self.relayBLE.count < Self.maxRelayLinks }
            // Already linked over MultipeerConnectivity: that link is faster.
            return !self.mcTokenByName.values.contains(token)
        }
        ble.onNote = { [weak self] in self?.note($0) }
        ble.onPowerChange = { [weak self] on in self?.isBluetoothOff = !on }
        ble.onLinkUp = { [weak self] id in
            guard let self else { return }
            self.unverifiedBLE.insert(id)
            self.note("Bluetooth link up, checking group key")
            self.sendHello(over: .ble(id))
            Task { [weak self] in
                try? await Task.sleep(for: .seconds(Self.helloTimeout))
                guard let self, self.unverifiedBLE.contains(id) else { return }
                self.reject(.ble(id), reason: "no hello")
            }
        }
        ble.onLinkDown = { [weak self] id in
            guard let self else { return }
            self.unverifiedBLE.remove(id)
            self.relayBLE.remove(id)
            if let name = self.bleNameByLink.removeValue(forKey: id) {
                self.note("Bluetooth link to \(name) closed")
                self.refreshConnected()
            }
        }
        ble.onData = { [weak self] data, id in self?.handleIncoming(data: data, from: .ble(id)) }
    }

    // MARK: Call plumbing

    private func setUpCalls() {
        voice.sendRelayAudio = { [weak self] chunk, seq in
            guard let self, let peer = self.voice.activePeer else { return }
            var packet = MeshRelayPacket(kind: .voice, senderName: self.myName, to: peer, seq: seq, audio: chunk)
            MeshCrypto.sign(&packet, with: self.signingKey)
            self.router.markOwn(packet)
            self.sendAddressed(packet, excluding: nil)
        }
        voice.sendRelayVideo = { [weak self] jpeg, seq in
            guard let self, let peer = self.voice.activePeer else { return }
            self.adaptVideo(to: peer)
            var packet = MeshRelayPacket(kind: .video, senderName: self.myName, to: peer, seq: seq, audio: jpeg)
            MeshCrypto.sign(&packet, with: self.signingKey)
            self.router.markOwn(packet)
            self.sendAddressed(packet, excluding: nil)
        }
        voice.sendSignal = { [weak self] action, peer in self?.sendCallSignal(action, to: peer) }
        voice.onNotice = { [weak self] text in self?.flashToast(text) }
    }

    private func sendCallSignal(_ action: String, to peer: String) {
        var packet = MeshRelayPacket(kind: .call, senderName: myName, text: action, to: peer)
        MeshCrypto.sign(&packet, with: signingKey)
        router.markOwn(packet)
        sendAddressed(packet, excluding: nil)
    }

    /// Every buddy name with a verified direct link, in the order they joined.
    private var linkedNames: Set<String> {
        Set(peerIDsByName.keys).union(bleNameByLink.values)
    }

    /// Recomputes `connectedPeers` from both transports and announces joins and leaves.
    private func refreshConnected() {
        let now = linkedNames
        let old = Set(connectedPeers)
        let joined = connectedPeers.filter { now.contains($0) } + now.subtracting(old).sorted()
        for name in now.subtracting(old).sorted() {
            appendMessage(MeshMessage(sender: "", text: "\(name) joined the mesh", date: Date(), isSystem: true))
            flashToast("\(name) joined the mesh")
            Self.haptic()
            note("Connected: \(name)")
        }
        for name in old.subtracting(now).sorted() {
            appendMessage(MeshMessage(sender: "", text: "\(name) left the mesh", date: Date(), isSystem: true))
            note("Disconnected: \(name)")
        }
        guard joined != connectedPeers else { return }
        connectedPeers = joined
        if !now.subtracting(old).isEmpty {
            flushOutbox()
            startTestSenderIfNeeded()
        }
        refreshMeshBuddies()
        publishWidgetState()
        syncLiveActivity()
    }

    private func heard(_ name: String) {
        guard name != myName else { return }
        lastHeard[name] = Date()
        refreshMeshBuddies()
    }

    private func refreshMeshBuddies() {
        let cutoff = Date().addingTimeInterval(-Self.meshBuddyWindow)
        lastHeard = lastHeard.filter { $0.value > cutoff }
        let direct = Set(connectedPeers)
        let list = lastHeard.keys.filter { !direct.contains($0) && $0 != myName }.sorted()
        if list != meshBuddies { meshBuddies = list }
    }

    // MARK: Background alerts

    private func notifyIfBackground(title: String, body: String) {
        guard UIApplication.shared.applicationState != .active else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
    }

    // MARK: Persistence

    /// Loads this group's chat history, unsent messages and trusted keys.
    private func loadGroupState() {
        let archive = ChatStore.load(tag: groupKeys.discoveryTag)
        receivedMessages = archive.messages
        outbox = archive.outbox
        if let data = UserDefaults.standard.data(forKey: Self.pinsKeyPrefix + groupKeys.discoveryTag),
           let saved = try? JSONDecoder().decode(KeyPins.self, from: data) {
            pins = saved
        } else {
            pins = KeyPins()
        }
    }

    private func saveChatSoon() {
        saveTask?.cancel()
        saveTask = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(400))
            guard let self, !Task.isCancelled else { return }
            self.saveChatNow()
        }
    }

    private func saveChatNow() {
        ChatStore.save(ChatArchive(messages: receivedMessages, outbox: outbox), tag: groupKeys.discoveryTag)
    }

    private func savePins() {
        if let data = try? JSONEncoder().encode(pins) {
            UserDefaults.standard.set(data, forKey: Self.pinsKeyPrefix + groupKeys.discoveryTag)
        }
    }

    private func appendMessage(_ message: MeshMessage) {
        receivedMessages.append(message)
        // Keep memory and list rendering bounded the same way the saved file is.
        if receivedMessages.count > ChatArchive.limit {
            receivedMessages.removeFirst(receivedMessages.count - ChatArchive.limit)
        }
        saveChatSoon()
    }

    func clearChatHistory() {
        receivedMessages.removeAll()
        outbox.removeAll()
        ChatStore.delete(tag: groupKeys.discoveryTag)
        flashToast("Chat history cleared")
    }

    /// Forgets every pinned buddy key, e.g. after a friend reinstalls the app.
    func resetTrustedBuddies() {
        pins.removeAll()
        savePins()
        flashToast("Trusted buddies reset")
    }

    func note(_ message: String) {
        log.notice("\(message, privacy: .public)")
        statusLog.append(message)
        if statusLog.count > 40 { statusLog.removeFirst(statusLog.count - 40) }
    }

    // MARK: Utilities

    static func haptic() {
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }

    func flashToast(_ message: String) {
        toast = message
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2.5))
            self?.toast = nil
        }
    }

    func openSystemSettings() {
        if let url = URL(string: UIApplication.openSettingsURLString) {
            UIApplication.shared.open(url)
        }
    }

    var isLocationDenied: Bool {
        locationManager.authorizationStatus == .denied || locationManager.authorizationStatus == .restricted
    }

    private var isLocationAuthorized: Bool {
        let s = locationManager.authorizationStatus
        return s == .authorizedWhenInUse || s == .authorizedAlways
    }

    private func syncLiveActivity() {
        let nearest = nearestBuddyWithDistance()
        liveActivity.update(
            connectedPeers: connectedPeers,
            group: groupCode,
            sharingLocation: isPanicBroadcasting,
            nearestPeer: nearest
        )
    }

    private func nearestBuddyWithDistance() -> (name: String, distance: Double)? {
        guard let myLoc = lastKnownCoordinate else { return nil }
        let myLocation = CLLocation(latitude: myLoc.latitude, longitude: myLoc.longitude)
        return buddyLocations
            .compactMap { name, buddy -> (String, Double)? in
                guard name != myName else { return nil }
                let buddyLoc = CLLocation(latitude: buddy.coordinate.latitude, longitude: buddy.coordinate.longitude)
                return (name, myLocation.distance(from: buddyLoc))
            }
            .min(by: { $0.1 < $1.1 })
    }

    func testLiveActivity() {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            flashToast("Live Activities disabled — go to Settings \u{2192} NoBars \u{2192} Live Activities")
            return
        }
        syncLiveActivity()
        flashToast("Lock your phone — banner appears at the bottom of the lock screen")
    }

    // MARK: Identity

    func configure(name: String? = nil, group: String? = nil) {
        let newName = (name ?? myName).trimmingCharacters(in: .whitespacesAndNewlines)
        let newGroup = (group ?? groupCode).trimmingCharacters(in: .whitespacesAndNewlines)
        let nameChanged = !newName.isEmpty && newName != myName
        let groupChanged = newGroup != groupCode
        guard nameChanged || groupChanged else { return }
        if nameChanged { myName = newName; UserDefaults.standard.set(newName, forKey: Self.nameKey) }
        if groupChanged {
            saveTask?.cancel(); saveChatNow()
            groupCode = newGroup
            UserDefaults.standard.set(newGroup, forKey: Self.groupKey)
            groupKeys = GroupKeys(code: newGroup)
            loadGroupState()
        }
        rebuildNetworking()
        note("Identity: \(myName) \u{00B7} group \u{201C}\(groupCode)\u{201D}")
    }

    func joinMesh(name: String, group: String) {
        configure(name: name, group: group)
        startHosting()
        startBrowsing()
    }

    func leaveMesh() {
        // Nobody can hear us once we leave, so don't leave a call or the compass running.
        if voice.isInCall { voice.endCall() }
        stopCompass()
        stopPanicMode()
        stopLocationSharing()
        stopHosting()
        stopBrowsing()
        session.disconnect()
        reconnectTask?.cancel()
        ble.stop()
        connectedPeers.removeAll()
        meshBuddies.removeAll()
        peerIDsByName.removeAll()
        unverifiedPeers.removeAll()
        bleNameByLink.removeAll()
        unverifiedBLE.removeAll()
        relayBLE.removeAll()
        mcTokenByName.removeAll()
        emergencyBuddies.removeAll()
        publishWidgetState()
        liveActivity.end()
    }

    private func rebuildNetworking() {
        let wasHosting = isHosting; let wasBrowsing = isBrowsing
        stopHosting(); stopBrowsing(); session.disconnect()
        myPeerID = MCPeerID(displayName: myName)
        session = MCSession(peer: myPeerID, securityIdentity: nil, encryptionPreference: .required)
        advertiser = MCNearbyServiceAdvertiser(peer: myPeerID, discoveryInfo: ["token": myToken, "g": groupKeys.discoveryTag], serviceType: Self.serviceType)
        browser = MCNearbyServiceBrowser(peer: myPeerID, serviceType: Self.serviceType)
        session.delegate = self; advertiser.delegate = self; browser.delegate = self
        voice.attach(session: session)
        connectedPeers.removeAll(); peerIDsByName.removeAll(); unverifiedPeers.removeAll(); mcTokenByName.removeAll()
        bleNameByLink.removeAll(); unverifiedBLE.removeAll(); relayBLE.removeAll()
        ble.restart()
        buddyLocations.removeValue(forKey: myName)
        if wasHosting { startHosting() }
        if wasBrowsing { startBrowsing() }
    }

    // MARK: Start / stop

    func startHosting() {
        guard !isHosting else { return }
        meshStartError = nil
        advertiser.startAdvertisingPeer()
        ble.start()
        isHosting = true
        note("Hosting started as \(myName)")
    }

    func stopHosting() {
        guard isHosting else { return }
        advertiser.stopAdvertisingPeer()
        isHosting = false
    }

    func startBrowsing() {
        guard !isBrowsing else { return }
        browser.startBrowsingForPeers()
        isBrowsing = true
        note("Browsing for buddies…")
    }

    func stopBrowsing() {
        guard isBrowsing else { return }
        browser.stopBrowsingForPeers()
        isBrowsing = false
    }

    // MARK: Messaging

    func sendMessage(_ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        var packet = MeshRelayPacket(kind: .message, senderName: myName, text: trimmed)
        MeshCrypto.sign(&packet, with: signingKey)
        router.markOwn(packet)
        let queued = connectedPeers.isEmpty
        var message = MeshMessage(sender: myName, text: trimmed, date: packet.timestamp)
        message.pending = queued
        if queued { outbox.append(.init(packet: packet, messageID: message.id)) }
        appendMessage(message)
        if queued {
            flashToast("Queued — sends when a buddy connects")
        } else {
            broadcast(packet, excluding: nil)
        }
    }

    private func flushOutbox() {
        guard !outbox.isEmpty else { return }
        for item in outbox {
            broadcast(item.packet, excluding: nil)
            if let i = receivedMessages.firstIndex(where: { $0.id == item.messageID }) {
                receivedMessages[i].pending = false
            }
        }
        note("Delivered \(outbox.count) queued message(s)")
        outbox.removeAll()
        saveChatSoon()
    }

    // MARK: Location & panic

    /// Floods our position. The SOS flag always reflects panic mode, so a compass
    /// or timer broadcast can never silently clear an active emergency.
    private func broadcastMyLocation(_ coordinate: CLLocationCoordinate2D, force: Bool = false) {
        lastKnownCoordinate = coordinate
        // GPS can fire every second; a flood every second would crowd out chat
        // and voice on Bluetooth links several hops away.
        guard force || Date().timeIntervalSince(lastLocationBroadcast) >= 2.5 else { return }
        lastLocationBroadcast = Date()
        var packet = MeshRelayPacket(kind: .location, senderName: myName,
                                     latitude: coordinate.latitude, longitude: coordinate.longitude,
                                     isEmergency: isPanicBroadcasting)
        MeshCrypto.sign(&packet, with: signingKey)
        router.markOwn(packet)
        buddyLocations[myName] = BuddyLocation(name: myName, coordinate: coordinate, date: packet.timestamp)
        broadcast(packet, excluding: nil)
    }

    func togglePanic() { isPanicBroadcasting ? stopPanicMode() : startPanicMode() }

    func startPanicMode() {
        guard !isPanicBroadcasting else { return }
        if isLocationDenied { flashToast("Turn on Location in Settings to share"); return }
        isPanicBroadcasting = true
        note("SOS started")
        flashToast("Sharing your live location")
        syncLiveActivity()
        locationManager.requestAlwaysAuthorization()
        locationManager.allowsBackgroundLocationUpdates = true
        locationManager.pausesLocationUpdatesAutomatically = false
        if isLocationAuthorized {
            locationManager.startUpdatingLocation()
            // Send the last fix right away instead of waiting on GPS.
            if lastKnownCoordinate == nil, let cached = locationManager.location { lastKnownCoordinate = cached.coordinate }
            if let coord = lastKnownCoordinate { broadcastMyLocation(coord, force: true) }
        } else if locationManager.authorizationStatus == .notDetermined {
            locationManager.requestWhenInUseAuthorization()
        }
        panicTask?.cancel()
        panicTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(5))
                guard let self, self.isPanicBroadcasting else { return }
                if let coord = self.lastKnownCoordinate ?? self.locationManager.location?.coordinate { self.broadcastMyLocation(coord) }
            }
        }
    }

    func stopPanicMode() {
        guard isPanicBroadcasting else { return }
        isPanicBroadcasting = false
        note("SOS stopped")
        // One last packet without the SOS flag so buddies see the all-clear.
        if let coord = lastKnownCoordinate { broadcastMyLocation(coord, force: true) }
        flashToast(isSharingLocation ? "SOS off. Still sharing your location" : "Stopped sharing location")
        syncLiveActivity()
        panicTask?.cancel(); panicTask = nil
        if !compassActive && !isSharingLocation { locationManager.stopUpdatingLocation() }
        if !isSharingLocation { locationManager.allowsBackgroundLocationUpdates = false }
    }

    // MARK: Live location (no SOS)

    func toggleLocationSharing() { isSharingLocation ? stopLocationSharing() : startLocationSharing() }

    func startLocationSharing() {
        guard !isSharingLocation else { return }
        if isLocationDenied { flashToast("Turn on Location in Settings to share"); return }
        isSharingLocation = true
        note("Location sharing started")
        flashToast("Sharing your location with the group")
        locationManager.allowsBackgroundLocationUpdates = true
        locationManager.pausesLocationUpdatesAutomatically = false
        if isLocationAuthorized {
            locationManager.startUpdatingLocation()
            if lastKnownCoordinate == nil, let cached = locationManager.location { lastKnownCoordinate = cached.coordinate }
            if let coord = lastKnownCoordinate { broadcastMyLocation(coord, force: true) }
        } else if locationManager.authorizationStatus == .notDetermined {
            locationManager.requestWhenInUseAuthorization()
        }
        shareTask?.cancel()
        shareTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(5))
                guard let self, self.isSharingLocation else { return }
                if let coord = self.lastKnownCoordinate ?? self.locationManager.location?.coordinate { self.broadcastMyLocation(coord) }
            }
        }
    }

    func stopLocationSharing() {
        guard isSharingLocation else { return }
        isSharingLocation = false
        note("Location sharing stopped")
        shareTask?.cancel(); shareTask = nil
        if !isPanicBroadcasting {
            flashToast("Stopped sharing location")
            if !compassActive { locationManager.stopUpdatingLocation() }
            locationManager.allowsBackgroundLocationUpdates = false
        }
    }

    // MARK: Compass

    func startCompass() {
        compassActive = true
        if isLocationAuthorized {
            locationManager.startUpdatingLocation()
            if let coord = lastKnownCoordinate { broadcastMyLocation(coord, force: true) }
        } else if locationManager.authorizationStatus == .notDetermined {
            locationManager.requestWhenInUseAuthorization()
        }
        if CLLocationManager.headingAvailable() { locationManager.startUpdatingHeading() }
        compassBroadcastTask?.cancel()
        compassBroadcastTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(3))
                guard let self, self.compassActive else { return }
                if let coord = self.lastKnownCoordinate { self.broadcastMyLocation(coord) }
            }
        }
    }

    func stopCompass() {
        compassActive = false
        compassBroadcastTask?.cancel()
        compassBroadcastTask = nil
        locationManager.stopUpdatingHeading()
        headingActive = false
        if !isPanicBroadcasting && !isSharingLocation { locationManager.stopUpdatingLocation() }
    }

    static func bearing(from: CLLocationCoordinate2D, to: CLLocationCoordinate2D) -> Double {
        let lat1 = from.latitude * .pi / 180, lat2 = to.latitude * .pi / 180
        let dLon = (to.longitude - from.longitude) * .pi / 180
        let y = sin(dLon) * cos(lat2)
        let x = cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(dLon)
        return (atan2(y, x) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360)
    }

    // MARK: Calls

    // Adaptive mesh video: step quality up while the Bluetooth link to the
    // buddy has room, down as soon as frames start backing up. Through other
    // phones it stays at the lightest level so relays aren't swamped.
    @ObservationIgnored private var videoTier = 0
    @ObservationIgnored private var videoBusy = 0
    @ObservationIgnored private var videoTierChecked = Date.distantPast

    private func adaptVideo(to peer: String) {
        guard let link = bleNameByLink.first(where: { $0.value == peer })?.key else {
            if videoTier != 0 { videoTier = 0; voice.setMeshVideoTier(0) }
            return
        }
        let depth = ble.queueDepth(link)
        if depth > 8 { videoBusy += 1 }
        guard Date().timeIntervalSince(videoTierChecked) > 2 else { return }
        videoTierChecked = Date()
        let next = videoBusy > 0 ? max(0, videoTier - 1) : (depth < 4 ? min(2, videoTier + 1) : videoTier)
        videoBusy = 0
        if next != videoTier { videoTier = next; voice.setMeshVideoTier(next); note("Mesh video quality \(next + 1)/3") }
    }

    /// Video calls reach anyone in the mesh: full video over direct Wi-Fi
    /// between iPhones, small frames over Bluetooth and through other phones.
    func canVideoCall(_ name: String) -> Bool { connectedPeers.contains(name) || meshBuddies.contains(name) }

    /// Rings `peerName` through the mesh. Works over any link, to iPhone or Android.
    func startCall(with peerName: String, video: Bool = false) {
        guard !voice.isInCall else { return }
        guard connectedPeers.contains(peerName) || meshBuddies.contains(peerName) else {
            flashToast("\(peerName) isn't reachable right now"); return
        }
        Task {
            guard await Self.microphoneAllowed() else {
                flashToast("Allow Microphone in Settings to call"); return
            }
            if video, AVCaptureDevice.authorizationStatus(for: .video) == .notDetermined {
                _ = await AVCaptureDevice.requestAccess(for: .video)
            }
            guard !voice.isInCall else { return }
            voice.beginOutgoing(to: peerName, video: video)
            sendCallSignal(video ? "invite-video" : "invite", to: peerName)
            note("Calling \(peerName)")
        }
    }

    /// Answers the ringing call. Direct Wi-Fi when we have it, mesh audio otherwise.
    func acceptCall() {
        guard voice.phase == .incoming, let peer = voice.activePeer else { return }
        Task {
            guard await Self.microphoneAllowed() else {
                flashToast("Allow Microphone in Settings to answer")
                voice.endCall()
                return
            }
            if voice.wantsVideo, AVCaptureDevice.authorizationStatus(for: .video) == .notDetermined {
                _ = await AVCaptureDevice.requestAccess(for: .video)
            }
            guard voice.phase == .incoming, voice.activePeer == peer else { return }
            if let peerID = peerIDsByName[peer] {
                sendCallSignal("accept-direct", to: peer)
                voice.connectDirect(peerID: peerID, session: session)
            } else {
                sendCallSignal("accept", to: peer)
                voice.connectRelay()
            }
            note("On a call with \(peer)")
        }
    }

    func declineCall() { voice.endCall() }

    func endCall() { voice.endCall() }

    private static func microphoneAllowed() async -> Bool {
        switch AVAudioApplication.shared.recordPermission {
        case .granted: return true
        case .undetermined: return await AVAudioApplication.requestRecordPermission()
        default: return false
        }
    }

    // MARK: Relay

    /// Seals and sends to every verified neighbour except `excluding`.
    private func broadcast(_ packet: MeshRelayPacket, excluding: MeshLink?) {
        guard let data = MeshCrypto.seal(packet, with: groupKeys.key) else { return }
        let voiceChunk = packet.kind == .voice || packet.kind == .video
        let dropAbove = packet.kind == .video ? 8 : 64
        let mcTargets = peerIDsByName.values.filter { MeshLink.mc($0) != excluding }
        if !mcTargets.isEmpty {
            try? session.send(data, toPeers: Array(mcTargets), with: voiceChunk ? .unreliable : .reliable)
        }
        for id in bleNameByLink.keys where MeshLink.ble(id) != excluding {
            ble.send(data, to: id, droppable: voiceChunk, dropAbove: dropAbove, priority: packet.kind == .voice || packet.kind == .call)
        }
        // Phones in other groups carry it too (sealed, control traffic only).
        if !voiceChunk && !relayBLE.isEmpty {
            _ = relaySeen.insert(packet.id)
            let env = RelayEnvelope.wrap(sealed: data, id: packet.id, ttl: packet.ttl, traffic: .control)
            for id in relayBLE where MeshLink.ble(id) != excluding {
                ble.send(env, to: id, droppable: true, dropAbove: Self.relayDropAbove)
            }
        }
    }

    /// Passes on a sealed packet from another group without reading it.
    private func relayEnvelope(_ env: Data, excluding: MeshLink) {
        for id in Set(bleNameByLink.keys).union(relayBLE) where MeshLink.ble(id) != excluding {
            ble.send(env, to: id, droppable: true, dropAbove: Self.relayDropAbove)
        }
    }

    /// An enveloped packet: ours to read if it's our group, otherwise just pass it on.
    private func handleEnvelope(_ env: RelayEnvelope.Unwrapped, raw: Data, from link: MeshLink) {
        guard relaySeen.insert(env.id) else { return }
        guard var packet = MeshCrypto.open(env.sealed, with: groupKeys.key) else {
            if env.traffic == RelayEnvelope.Traffic.control.rawValue, env.ttl > 1 {
                relayEnvelope(RelayEnvelope.withTTL(raw, env.ttl - 1), excluding: link)
            }
            return
        }
        guard packet.kind != .hello, MeshCrypto.verify(packet), let key = packet.senderKey, packet.senderName != myName else { return }
        if packet.kind != .message, abs(packet.timestamp.timeIntervalSinceNow) > MeshCrypto.maxPositionAge { return }
        switch pins.check(name: packet.senderName, key: key) {
        case .new: savePins()
        case .match: break
        case .mismatch: return
        }
        packet.ttl = min(packet.ttl, env.ttl)
        handleIncoming(packet, from: link)
    }

    /// Call traffic: straight to the addressee when they're a neighbour (the
    /// faster link wins), otherwise flooded through the mesh like anything else.
    private func sendAddressed(_ packet: MeshRelayPacket, excluding: MeshLink?) {
        guard let to = packet.to else { broadcast(packet, excluding: excluding); return }
        let voiceChunk = packet.kind == .voice || packet.kind == .video
        let dropAbove = packet.kind == .video ? 8 : 64
        if let peer = peerIDsByName[to], MeshLink.mc(peer) != excluding {
            guard let data = MeshCrypto.seal(packet, with: groupKeys.key) else { return }
            try? session.send(data, toPeers: [peer], with: voiceChunk ? .unreliable : .reliable)
            return
        }
        if let id = bleNameByLink.first(where: { $0.value == to })?.key, MeshLink.ble(id) != excluding {
            guard let data = MeshCrypto.seal(packet, with: groupKeys.key) else { return }
            ble.send(data, to: id, droppable: voiceChunk, dropAbove: dropAbove, priority: packet.kind == .voice || packet.kind == .call)
            return
        }
        broadcast(packet, excluding: excluding)
    }

    /// Sent straight to a new neighbour. Only a phone holding the group key can
    /// open it, and the signature pins our key to our name on their side.
    private func sendHello(over link: MeshLink) {
        var hello = MeshRelayPacket(kind: .hello, senderName: myName, ttl: 1)
        MeshCrypto.sign(&hello, with: signingKey)
        guard let data = MeshCrypto.seal(hello, with: groupKeys.key) else { return }
        switch link {
        case .mc(let peerID): try? session.send(data, toPeers: [peerID], with: .reliable)
        case .ble(let id): ble.send(data, to: id)
        }
    }

    private func linkLabel(_ link: MeshLink) -> String {
        switch link {
        case .mc(let p): return p.displayName
        case .ble(let id): return bleNameByLink[id] ?? "Bluetooth peer"
        }
    }

    private func isUnverified(_ link: MeshLink) -> Bool {
        switch link {
        case .mc(let p): return unverifiedPeers[p.displayName] == p
        case .ble(let id): return unverifiedBLE.contains(id)
        }
    }

    private func isVerified(_ link: MeshLink) -> Bool {
        switch link {
        case .mc(let p): return peerIDsByName[p.displayName] == p
        case .ble(let id): return bleNameByLink[id] != nil
        }
    }

    private func handleIncoming(data: Data, from link: MeshLink) {
        let name = linkLabel(link)
        if let env = RelayEnvelope.unwrap(data) { handleEnvelope(env, raw: data, from: link); return }
        guard let packet = MeshCrypto.open(data, with: groupKeys.key) else {
            if case .ble(let id) = link, unverifiedBLE.contains(id) {
                // A NoBars phone from another group: keep the link and relay for each other.
                unverifiedBLE.remove(id)
                if relayBLE.count < Self.maxRelayLinks {
                    relayBLE.insert(id); note("Relaying with a nearby phone from another group")
                } else { ble.disconnect(id) }
                return
            }
            note("Dropped unreadable packet from \(name) (wrong group key)")
            if isUnverified(link) { reject(link, reason: "can't prove the group code") }
            return
        }
        guard MeshCrypto.verify(packet), let key = packet.senderKey else {
            note("Dropped unsigned packet from \(name)")
            return
        }
        if packet.kind != .message, abs(packet.timestamp.timeIntervalSinceNow) > MeshCrypto.maxPositionAge {
            note("Dropped stale \(packet.kind.rawValue) packet from \(packet.senderName)")
            return
        }
        if packet.kind == .hello {
            // Over MultipeerConnectivity the link already carries a name, and the hello must match it.
            if case .mc(let p) = link, packet.senderName != p.displayName {
                reject(link, reason: "hello name doesn't match"); return
            }
            if packet.senderName == myName { reject(link, reason: "uses my name"); return }
        }
        if packet.senderName == myName {
            guard key == signingKey.publicKey.rawRepresentation else {
                note("Rejected packet using my name with another key")
                return
            }
        } else {
            switch pins.check(name: packet.senderName, key: key) {
            case .new:
                savePins()
                note("Trusted \(packet.senderName) (key \(MeshCrypto.fingerprint(key)))")
            case .match:
                break
            case .mismatch:
                note("Rejected packet claiming to be \(packet.senderName): key doesn't match")
                flashToast("Someone tried to send as \(packet.senderName). Ignored.")
                if packet.kind == .hello { reject(link, reason: "identity doesn't match") }
                return
            }
        }
        if packet.kind == .hello {
            switch link {
            case .mc(let p): verify(p)
            case .ble(let id): verifyBLE(id, name: packet.senderName)
            }
            heard(packet.senderName)
            return
        }
        // Everything else must come over a verified link.
        guard isVerified(link) else { return }
        handleIncoming(packet, from: link)
    }

    private func reject(_ link: MeshLink, reason: String) {
        note("Dropped link to \(linkLabel(link)): \(reason)")
        switch link {
        case .mc(let peerID):
            unverifiedPeers.removeValue(forKey: peerID.displayName)
            session.cancelConnectPeer(peerID)
        case .ble(let id):
            unverifiedBLE.remove(id)
            ble.disconnect(id)
        }
    }

    private func verifyBLE(_ id: UUID, name: String) {
        unverifiedBLE.remove(id)
        guard bleNameByLink[id] != name else { return }
        bleNameByLink[id] = name
        note("Bluetooth link verified: \(name)")
        refreshConnected()
    }

    private func handleIncoming(_ packet: MeshRelayPacket, from link: MeshLink) {
        guard case .deliver(let forward) = router.receive(packet) else { return }
        heard(packet.senderName)
        switch packet.kind {
        case .hello:
            return
        case .call, .voice, .video:
            guard packet.to == myName else {
                // Not for us: pass it on toward the addressee.
                if let forward { sendAddressed(forward, excluding: link) }
                return
            }
            handleCallPacket(packet)
            return
        case .message:
            if let text = packet.text {
                note("Message from \(packet.senderName) via \(linkLabel(link)): \(text)")
                appendMessage(MeshMessage(sender: packet.senderName, text: text, date: packet.timestamp))
                notifyIfBackground(title: packet.senderName, body: text)
            }
        case .location:
            if let lat = packet.latitude, let lng = packet.longitude {
                buddyLocations[packet.senderName] = BuddyLocation(
                    name: packet.senderName,
                    coordinate: CLLocationCoordinate2D(latitude: lat, longitude: lng),
                    date: packet.timestamp
                )
                let wasEmergency = emergencyBuddies.contains(packet.senderName)
                if packet.isEmergency == true {
                    emergencyBuddies.insert(packet.senderName)
                    if !wasEmergency {
                        flashToast("SOS from \(packet.senderName)")
                        note("SOS from \(packet.senderName)")
                        notifyIfBackground(title: "SOS from \(packet.senderName)", body: "Open NoBars to see where they are.")
                        UINotificationFeedbackGenerator().notificationOccurred(.warning)
                    }
                } else {
                    emergencyBuddies.remove(packet.senderName)
                }
                SharedStore.saveBuddies(buddyLocations.values.map {
                    SharedStore.BuddySnapshot(name: $0.name, lat: $0.coordinate.latitude, lon: $0.coordinate.longitude, date: $0.date)
                })
                if wasEmergency != emergencyBuddies.contains(packet.senderName) { publishWidgetState() }
            }
        }
        if let forward { broadcast(forward, excluding: link) }
    }

    private func handleCallPacket(_ packet: MeshRelayPacket) {
        let from = packet.senderName
        switch packet.kind {
        case .call:
            switch packet.text ?? "" {
            case "invite", "invite-video":
                let video = packet.text == "invite-video"
                if voice.isInCall {
                    if voice.activePeer == from && voice.phase == .outgoing {
                        // We called each other at the same moment: pick up theirs.
                        voice.adoptIncoming(video: video)
                        acceptCall()
                    } else if voice.activePeer != from {
                        sendCallSignal("busy", to: from)
                    }
                    return
                }
                note("\(video ? "Video call" : "Call") from \(from)")
                voice.receiveInvite(from: from, video: video)
                notifyIfBackground(title: "\(from) is calling",
                                   body: video ? "Video call. Open NoBars to answer." : "Open NoBars to answer.")
            case "accept", "accept-direct":
                guard voice.phase == .outgoing, voice.activePeer == from else { return }
                if packet.text == "accept-direct", let peerID = peerIDsByName[from] {
                    voice.connectDirect(peerID: peerID, session: session)
                } else {
                    voice.connectRelay()
                    // They expected Wi-Fi streams we can't open: move them to mesh audio too.
                    if packet.text == "accept-direct" { sendCallSignal("relay", to: from) }
                }
            case "relay":
                if voice.activePeer == from { voice.switchToRelay() }
            case "busy":
                if voice.activePeer == from, voice.phase == .outgoing {
                    voice.endCall(notifyRemote: false, notice: "\(from) is on another call")
                }
            case "end":
                guard voice.activePeer == from else { return }
                let missed = voice.phase == .incoming
                voice.endCall(notifyRemote: false, notice: missed ? "Missed call from \(from)" : "\(from) ended the call")
            case "kf":
                if voice.activePeer == from { voice.peerWantsKeyframe() }
            case let text where text.hasPrefix("caps"):
                guard voice.activePeer == from else { return }
                voice.setPeerCaps(Set(text.split(separator: " ").dropFirst().map(String.init)))
            default:
                break
            }
        case .voice:
            if voice.isRelayCall, voice.activePeer == from, let audio = packet.audio, let seq = packet.seq {
                voice.playRelay(audio, seq: seq)
            }
        case .video:
            if voice.isRelayCall, voice.activePeer == from, let jpeg = packet.audio, let seq = packet.seq {
                voice.showRelayFrame(jpeg, seq: seq)
            }
        default:
            break
        }
    }

    // MARK: Widgets, permissions, deep links

    private func publishWidgetState() {
        SharedStore.saveConnectedPeers(connectedPeers)
        SharedStore.saveEmergencies(Array(emergencyBuddies))
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// Asks for everything up front so the first call or SOS is never blocked
    /// by a prompt the other person can't see.
    func requestPermissions() {
        if locationManager.authorizationStatus == .notDetermined {
            locationManager.requestWhenInUseAuthorization()
        }
        if AVAudioApplication.shared.recordPermission == .undetermined {
            AVAudioApplication.requestRecordPermission { _ in }
        }
        #if DEBUG
        // CI screenshot runs can't answer the notifications prompt, and it would cover every picture.
        if UserDefaults.standard.bool(forKey: "screenshotMode") { return }
        #endif
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    /// `nobars://sos` starts panic mode (used by the Control Center
    /// button and the SOS shortcut). `nobars://open` just opens the app.
    func handle(url: URL) {
        guard url.scheme == "nobars" else { return }
        if !isLive { startHosting(); startBrowsing() }
        if url.host == "sos" { startPanicMode() }
    }

    /// MultipeerConnectivity won't report a peer again while it's still in
    /// range, so after a drop we restart browsing to pick it back up.
    private func scheduleRediscovery() {
        reconnectTask?.cancel()
        reconnectTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2))
            guard let self, self.isBrowsing else { return }
            self.browser.stopBrowsingForPeers()
            self.browser.startBrowsingForPeers()
            self.note("Re-scanning for buddies")
        }
    }

    /// Promotes a linked phone to a buddy once its hello checks out.
    private func verify(_ peerID: MCPeerID) {
        let name = peerID.displayName
        unverifiedPeers.removeValue(forKey: name)
        guard peerIDsByName[name] != peerID else { return }
        peerIDsByName[name] = peerID
        if let token = tokenSeen[name] {
            mcTokenByName[name] = token
            // A Bluetooth LE link to the same phone is now redundant.
            for (id, n) in bleNameByLink where n == name { ble.disconnect(id) }
        }
        refreshConnected()
    }
}

// MARK: - CI hooks (Debug builds only)
//
// Used by Tests/sim-mesh-test.sh to drive several simulators without touching
// the UI. `-meshTestOnly Bob,Carol` limits who this phone links to (forcing a
// chain so multi-hop is really exercised), `-meshTestSend text` sends a few
// chat messages once connected. Release builds ignore both.

extension MeshConnectivityManager {
    private static var testSending = false

    fileprivate func testAllows(_ name: String) -> Bool {
        #if DEBUG
        if let only = UserDefaults.standard.string(forKey: "meshTestOnly") {
            return only.split(separator: ",").map(String.init).contains(name)
        }
        #endif
        return true
    }

    fileprivate func startTestSenderIfNeeded() {
        #if DEBUG
        guard !Self.testSending else { return }
        Self.testSending = true
        let text = UserDefaults.standard.string(forKey: "meshTestSend")
        let script = UserDefaults.standard.string(forKey: "meshTestScript")
        let sos = UserDefaults.standard.bool(forKey: "meshTestSOS")
        Task { [weak self] in
            if let text {
                for i in 1...6 {
                    try? await Task.sleep(for: .seconds(8))
                    self?.sendMessage("\(text) \(i)")
                }
            }
            if let script {
                let delay = UserDefaults.standard.double(forKey: "meshTestScriptDelay")
                if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
                for line in script.split(separator: "|") {
                    try? await Task.sleep(for: .seconds(6))
                    self?.sendMessage(String(line))
                }
            }
            if sos {
                try? await Task.sleep(for: .seconds(5))
                self?.startPanicMode()
            }
        }
        #endif
    }

}

// MARK: - MCSessionDelegate

extension MeshConnectivityManager: MCSessionDelegate {

    nonisolated func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        Task { @MainActor in
            switch state {
            case .connected:
                self.meshStartError = nil
                // Not a buddy yet: both sides first swap an encrypted, signed hello.
                self.sendHello(over: .mc(peerID))
                // Their hello can land before this callback runs.
                guard self.peerIDsByName[peerID.displayName] != peerID else { return }
                self.unverifiedPeers[peerID.displayName] = peerID
                self.note("Linked to \(peerID.displayName), checking group key")
                Task { [weak self] in
                    try? await Task.sleep(for: .seconds(Self.helloTimeout))
                    guard let self, self.unverifiedPeers[peerID.displayName] == peerID else { return }
                    self.reject(.mc(peerID), reason: "no hello")
                }
            case .notConnected:
                let name = peerID.displayName
                self.unverifiedPeers.removeValue(forKey: name)
                guard self.peerIDsByName[name] == peerID else { self.scheduleRediscovery(); return }
                self.peerIDsByName.removeValue(forKey: name)
                self.mcTokenByName.removeValue(forKey: name)
                // A direct call keeps going over the mesh if the Wi-Fi link drops.
                if self.voice.activePeer == name, self.voice.mode == .direct {
                    self.voice.switchToRelay()
                    self.sendCallSignal("relay", to: name)
                }
                self.refreshConnected()
                self.scheduleRediscovery()
            case .connecting:
                self.note("Connecting to \(peerID.displayName)…")
            @unknown default:
                break
            }
        }
    }

    nonisolated func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        Task { @MainActor in self.handleIncoming(data: data, from: .mc(peerID)) }
    }

    nonisolated func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) {
        // The stream is handed straight to the call thread and never touched here again.
        nonisolated(unsafe) let stream = stream
        Task { @MainActor in
            // Calls only from buddies who passed the hello check.
            guard self.peerIDsByName[peerID.displayName] == peerID else { stream.close(); return }
            self.voice.handleIncomingStream(stream, name: streamName, from: peerID, session: session)
        }
    }

    nonisolated func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {}
    nonisolated func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {}
}

// MARK: - MCNearbyServiceAdvertiserDelegate

extension MeshConnectivityManager: MCNearbyServiceAdvertiserDelegate {

    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        let parts = (context.flatMap { String(data: $0, encoding: .utf8) } ?? "").split(separator: "|", omittingEmptySubsequences: false)
        let theirTag = parts.first.map(String.init) ?? ""
        let theirToken = parts.count > 1 ? String(parts[1]) : nil
        Task { @MainActor in
            guard self.testAllows(peerID.displayName) else { invitationHandler(false, nil); return }
            if let theirToken { self.tokenSeen[peerID.displayName] = theirToken }
            guard theirTag == self.groupKeys.discoveryTag else {
                self.note("Invitation from \(peerID.displayName) ignored (different group)")
                invitationHandler(false, nil)
                return
            }
            self.note("Invitation from \(peerID.displayName) → accepting")
            invitationHandler(true, self.session)
        }
    }

    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) {
        let msg = error.localizedDescription
        Task { @MainActor in
            self.note("Advertise failed: \(msg)")
            self.meshStartError = "Local Network access is off. Enable it in Settings so nearby phones can find you."
        }
    }
}

// MARK: - MCNearbyServiceBrowserDelegate

extension MeshConnectivityManager: MCNearbyServiceBrowserDelegate {

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        let theirToken = info?["token"]; let theirTag = info?["g"] ?? ""
        Task { @MainActor in
            guard theirTag == self.groupKeys.discoveryTag, self.testAllows(peerID.displayName) else { return }
            if let theirToken { self.tokenSeen[peerID.displayName] = theirToken }
            self.note("Found \(peerID.displayName)")
            if let theirToken, self.myToken >= theirToken {
                self.note("Waiting for \(peerID.displayName) to invite (tie-break)")
                return
            }
            self.note("Inviting \(peerID.displayName)…")
            browser.invitePeer(peerID, to: self.session, withContext: Data("\(self.groupKeys.discoveryTag)|\(self.myToken)".utf8), timeout: 30)
        }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        Task { @MainActor in self.note("Lost \(peerID.displayName)") }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        let msg = error.localizedDescription
        Task { @MainActor in
            self.note("Browse failed: \(msg)")
            self.meshStartError = "Local Network access is off. Enable it in Settings so nearby phones can find you."
        }
    }
}

// MARK: - CLLocationManagerDelegate

extension MeshConnectivityManager: CLLocationManagerDelegate {

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        Task { @MainActor in
            guard self.isLocationAuthorized else { return }
            if self.isPanicBroadcasting || self.compassActive || self.isSharingLocation {
                self.locationManager.startUpdatingLocation()
            }
            if self.compassActive && CLLocationManager.headingAvailable() {
                self.locationManager.startUpdatingHeading()
            }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = locations.last else { return }
        Task { @MainActor in
            self.lastKnownCoordinate = location.coordinate
            if self.isPanicBroadcasting || self.compassActive || self.isSharingLocation {
                self.broadcastMyLocation(location.coordinate)
            }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        guard newHeading.headingAccuracy >= 0 else { return }
        let value = newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading
        Task { @MainActor in
            self.deviceHeading = value
            self.headingActive = true
        }
    }
}
