import SwiftUI
import UIKit

struct DashboardView: View {
    let mesh: MeshConnectivityManager
    @State private var selectedTab = 0
    @State private var showSettings = false
    /// The newest message seen in Chat. Unread counts real messages from others
    /// after it, so the badge stays right when history is capped or cleared.
    @State private var lastSeenID: UUID?

    private var unread: Int {
        let msgs = mesh.receivedMessages
        let start = lastSeenID.flatMap { id in msgs.lastIndex { $0.id == id } }.map { $0 + 1 } ?? 0
        guard start < msgs.count else { return 0 }
        return msgs[start...].reduce(0) { $0 + ((!$1.isSystem && $1.sender != mesh.myName) ? 1 : 0) }
    }

    /// Debug-only: steps through tabs for CI screenshots (`-meshTestTabs 0,1,2`).
    private func runScreenshotTour() async {
        #if DEBUG
        guard let seq = UserDefaults.standard.string(forKey: "meshTestTabs") else { return }
        let waitForSOS = UserDefaults.standard.bool(forKey: "meshTestTabsAfterSOS")
        while mesh.connectedPeers.isEmpty || (waitForSOS && mesh.emergencyBuddies.isEmpty) {
            try? await Task.sleep(for: .seconds(1))
        }
        try? await Task.sleep(for: .seconds(5))
        for tab in seq.split(separator: ",").compactMap({ Int($0) }) {
            selectedTab = tab
            mesh.note("SHOT tab \(tab)")
            // Long enough for the CI script to spot the marker in the log and take the picture.
            try? await Task.sleep(for: .seconds(28))
        }
        #endif
    }

    var body: some View {
        TabView(selection: $selectedTab) {
            HomeTab(mesh: mesh, showSettings: $showSettings, selectedTab: $selectedTab)
                .tabItem { Label("Home", systemImage: "antenna.radiowaves.left.and.right") }
                .tag(0)

            FullChatTab(mesh: mesh)
                .tabItem { Label("Chat", systemImage: "bubble.left.and.bubble.right.fill") }
                .badge(unread)
                .tag(1)

            FullMapTab(mesh: mesh)
                .tabItem { Label("Map", systemImage: "map.fill") }
                .tag(2)
        }
        .tint(NoBarsTheme.accent)
        .onAppear { applyTabBarStyle() }
        .task { await runScreenshotTour() }
        .onAppear { lastSeenID = mesh.receivedMessages.last?.id }
        .onChange(of: selectedTab) { _, tab in if tab == 1 { lastSeenID = mesh.receivedMessages.last?.id } }
        .onChange(of: mesh.receivedMessages.last?.id) { _, id in if selectedTab == 1 { lastSeenID = id } }
        .sensoryFeedback(.selection, trigger: selectedTab)
        .overlay(alignment: .bottom) {
            if let msg = mesh.toast {
                Text(msg)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 18).padding(.vertical, 12)
                    .background(.black.opacity(0.85), in: Capsule())
                    .padding(.bottom, 90)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .id(msg)
            }
        }
        .animation(.spring(duration: 0.3), value: mesh.toast)
        .sheet(isPresented: Binding(get: { mesh.voice.isInCall }, set: { if !$0 { mesh.endCall() } })) {
            CallView(voice: mesh.voice, onAccept: { mesh.acceptCall() })
        }
        .sheet(isPresented: $showSettings) { SettingsView(mesh: mesh) }
    }

    private func applyTabBarStyle() {
        let bar = UITabBarAppearance()
        bar.configureWithDefaultBackground()
        bar.backgroundEffect = UIBlurEffect(style: .systemUltraThinMaterialDark)
        bar.backgroundColor = UIColor(white: 0.02, alpha: 0.6)
        UITabBar.appearance().standardAppearance = bar
        UITabBar.appearance().scrollEdgeAppearance = bar
    }
}

// MARK: - Home tab

private struct HomeTab: View {
    let mesh: MeshConnectivityManager
    @Binding var showSettings: Bool
    @Binding var selectedTab: Int
    @State private var draft = ""
    @State private var showCompass = false
    @State private var selectedBuddy: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 0) {
                    if mesh.meshStartError != nil {
                        errorBanner
                            .padding(.horizontal, 16)
                            .padding(.top, 12)
                    }
                    if mesh.isLive && mesh.isBluetoothOff {
                        OfflineBanner(icon: "antenna.radiowaves.left.and.right.slash",
                                      title: "Bluetooth is off",
                                      detail: "NoBars needs Bluetooth to reach phones nearby. Wi-Fi and mobile data can stay off.",
                                      action: "Settings") { mesh.openSystemSettings() }
                            .padding(.horizontal, 16)
                            .padding(.top, 12)
                    }
                    radarSection

                    VStack(spacing: 14) {
                        if mesh.isLive && mesh.connectedPeers.isEmpty { inviteCard }
                        if !mesh.connectedPeers.isEmpty || !mesh.meshBuddies.isEmpty { peopleStrip }
                        chatSection
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 20)
                    .padding(.bottom, 32)
                }
            }
            .scrollDismissesKeyboard(.immediately)
            .noBarsBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { showSettings = true } label: {
                        Image(systemName: "gearshape.fill")
                            .font(.subheadline)
                            .foregroundStyle(.white.opacity(0.55))
                    }
                    .accessibilityLabel("Settings")
                }
                ToolbarItem(placement: .principal) {
                    Text(mesh.groupCode.isEmpty ? "NoBars" : "#\(mesh.groupCode)")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white.opacity(0.45))
                }
                ToolbarItem(placement: .primaryAction) {
                    Button {
                        MeshConnectivityManager.haptic()
                        mesh.toggleLocationSharing()
                    } label: {
                        Image(systemName: mesh.isSharingLocation ? "location.fill" : "location")
                            .foregroundStyle(mesh.isSharingLocation ? NoBarsTheme.mint : .white.opacity(0.55))
                            .symbolEffect(.pulse, isActive: mesh.isSharingLocation)
                    }
                    .accessibilityLabel(mesh.isSharingLocation ? "Stop sharing location" : "Share location with the group")
                }
            }
        }
    }

    // MARK: Radar section (full-width immersive)

    private var ringColor: Color {
        !mesh.connectedPeers.isEmpty ? NoBarsTheme.mint : (mesh.isLive ? NoBarsTheme.accent : .white)
    }

    private var radarSection: some View {
        VStack(spacing: 18) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(mesh.myName)
                        .font(.system(size: 26, weight: .bold))
                        .foregroundStyle(.white)
                    HStack(spacing: 5) {
                        Image(systemName: mesh.groupCode.isEmpty ? "globe" : "lock.fill").font(.system(size: 10, weight: .bold))
                        Text(mesh.groupCode.isEmpty ? "Open mesh" : mesh.groupCode)
                    }
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(.white.opacity(0.45))
                }
                Spacer()
                statusPill
            }
            .padding(.horizontal, 20)
            .padding(.top, 8)

            MeshRadarView(mesh: mesh, size: 300) { selectedBuddy = $0 }
                .padding(.vertical, 4)

            VStack(spacing: 4) {
                Text(headline)
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(.white)
                    .contentTransition(.numericText())
                Text(subline)
                    .font(.system(size: 13))
                    .foregroundStyle(.white.opacity(0.45))
                    .multilineTextAlignment(.center)
            }
            .padding(.horizontal, 24)

            HStack(spacing: 10) {
                MeshStat(value: "\(mesh.connectedPeers.count)", label: "Nearby", icon: "person.2.fill")
                MeshStat(value: "\(mesh.meshBuddies.count)", label: "Via mesh", icon: "point.3.connected.trianglepath.dotted")
                MeshStat(value: "\(mesh.bluetoothLinkCount + mesh.wifiLinkCount)", label: linksLabel, icon: "dot.radiowaves.left.and.right")
            }
            .padding(.horizontal, 16)

            HStack(spacing: 0) {
                QuickAction(icon: "bubble.left.and.bubble.right.fill", label: "Chat") { selectedTab = 1 }
                    .frame(maxWidth: .infinity)
                QuickAction(icon: "map.fill", label: "Map") { selectedTab = 2 }
                    .frame(maxWidth: .infinity)
                QuickAction(icon: "location.north.line.fill", label: "Find") { showCompass = true }
                    .frame(maxWidth: .infinity)
                QuickAction(icon: "sos", label: mesh.isPanicBroadcasting ? "Stop SOS" : "SOS",
                            tint: NoBarsTheme.alert, filled: mesh.isPanicBroadcasting) { mesh.togglePanic() }
                    .frame(maxWidth: .infinity)
            }
            .padding(.horizontal, 12)

            goLiveButton
                .padding(.horizontal, 16)
                .padding(.bottom, 6)
        }
        .frame(maxWidth: .infinity)
        .navigationDestination(isPresented: $showCompass) { CompassView(mesh: mesh) }
        .confirmationDialog(selectedBuddy ?? "", isPresented: Binding(get: { selectedBuddy != nil }, set: { if !$0 { selectedBuddy = nil } }),
                            titleVisibility: .visible, presenting: selectedBuddy) { name in
            Button("Message") { selectedTab = 1 }
            Button("Call") { mesh.startCall(with: name) }.disabled(mesh.voice.isInCall)
            if mesh.canVideoCall(name) {
                Button("Video call") { mesh.startCall(with: name, video: true) }.disabled(mesh.voice.isInCall)
            }
            if mesh.buddyLocations[name] != nil { Button("Find on compass") { showCompass = true } }
        } message: { name in
            Text(mesh.linkLabel(for: name))
        }
    }

    private var headline: String {
        if !mesh.isLive { return "Mesh is off" }
        let n = mesh.connectedPeers.count + mesh.meshBuddies.count
        if n == 0 { return "Looking for your crew" }
        return n == 1 ? "1 buddy in reach" : "\(n) buddies in reach"
    }

    private var subline: String {
        if !mesh.isLive { return "Go live to join phones around you. No internet needed." }
        if mesh.connectedPeers.isEmpty && mesh.meshBuddies.isEmpty { return "Keep Bluetooth on. Phones in your group link up automatically." }
        return "Messages, location and calls reach everyone in your group, hop by hop."
    }

    private var linksLabel: String {
        let bt = mesh.bluetoothLinkCount, wifi = mesh.wifiLinkCount
        if bt == 0 && wifi == 0 { return "Links" }
        return [bt > 0 ? "BT \(bt)" : nil, wifi > 0 ? "Wi-Fi \(wifi)" : nil].compactMap { $0 }.joined(separator: " · ")
    }

    private var goLiveButton: some View {
        Button {
            MeshConnectivityManager.haptic()
            if mesh.isLive { mesh.leaveMesh() } else { mesh.startHosting(); mesh.startBrowsing() }
        } label: {
            HStack(spacing: 9) {
                if mesh.isLive {
                    Circle()
                        .fill(mesh.connectedPeers.isEmpty ? Color.yellow : NoBarsTheme.mint)
                        .frame(width: 8, height: 8)
                }
                Text(mesh.isLive ? (mesh.connectedPeers.isEmpty ? "Scanning… tap to go offline" : "Live · tap to go offline") : "Go Live")
                    .font(.headline.weight(.semibold))
            }
            .foregroundStyle(mesh.isLive ? .white : .black)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 17)
            .background(
                mesh.isLive
                    ? AnyShapeStyle(.white.opacity(0.06))
                    : AnyShapeStyle(LinearGradient(colors: [.white, Color(white: 0.85)], startPoint: .top, endPoint: .bottom)),
                in: RoundedRectangle(cornerRadius: 18, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(.white.opacity(0.1), lineWidth: 1)
            )
        }
    }

    private var statusPill: some View {
        HStack(spacing: 5) {
            Circle()
                .fill(statusColor)
                .frame(width: 7, height: 7)
            Text(statusLabel)
                .font(.caption.weight(.semibold))
                .foregroundStyle(.white.opacity(0.72))
        }
        .padding(.horizontal, 12).padding(.vertical, 6)
        .background(.white.opacity(0.09), in: Capsule())
        .overlay(Capsule().stroke(.white.opacity(0.09), lineWidth: 1))
    }

    private var statusColor: Color {
        !mesh.connectedPeers.isEmpty ? NoBarsTheme.mint : (mesh.isLive ? .yellow : .white.opacity(0.25))
    }
    private var statusLabel: String {
        !mesh.connectedPeers.isEmpty ? "\(mesh.connectedPeers.count) online" : (mesh.isLive ? "Scanning" : "Offline")
    }

    // MARK: Invite card

    private var inviteCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 8) {
                Image(systemName: "antenna.radiowaves.left.and.right")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(NoBarsTheme.accent)
                Text("Scanning for buddies…")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                Spacer()
            }
            Text("Share your group code so friends can join.")
                .font(.caption)
                .foregroundStyle(.white.opacity(0.5))

            HStack(spacing: 10) {
                HStack(spacing: 6) {
                    Image(systemName: mesh.groupCode.isEmpty ? "globe" : "lock.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(NoBarsTheme.accent)
                    Text(mesh.groupCode.isEmpty ? "Open mesh" : mesh.groupCode)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(NoBarsTheme.accent)
                }
                .padding(.horizontal, 12).padding(.vertical, 7)
                .background(NoBarsTheme.accent.opacity(0.1), in: Capsule())

                Spacer()

                ShareLink(item: inviteText) {
                    Label("Invite", systemImage: "person.badge.plus")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 14).padding(.vertical, 7)
                        .background(NoBarsTheme.brandGradient, in: Capsule())
                }
            }
        }
        .padding(16)
        .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(NoBarsTheme.accent.opacity(0.18), lineWidth: 1)
        )
    }

    private var inviteText: String {
        mesh.groupCode.isEmpty
            ? "Join my NoBars mesh! Download the app, go live, and we'll connect automatically nearby. No internet needed."
            : "Join my NoBars mesh! Download NoBars, open the app, and enter group code \"\(mesh.groupCode)\". No internet needed."
    }

    // MARK: Error banner

    private var errorBanner: some View {
        HStack(spacing: 12) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(NoBarsTheme.alert)
            VStack(alignment: .leading, spacing: 2) {
                Text("Local network blocked")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                Text(mesh.meshStartError ?? "")
                    .font(.caption).foregroundStyle(.white.opacity(0.65))
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer()
            Button("Fix") { mesh.openSystemSettings() }
                .font(.caption.weight(.bold))
                .foregroundStyle(NoBarsTheme.alert)
                .padding(.horizontal, 12).padding(.vertical, 6)
                .background(NoBarsTheme.alert.opacity(0.15), in: Capsule())
        }
        .padding(14)
        .background(NoBarsTheme.alert.opacity(0.07), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(NoBarsTheme.alert.opacity(0.18), lineWidth: 1))
    }

    // MARK: People strip

    private var peopleStrip: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("CREW")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.35))
                    .tracking(1)
                Spacer()
                Text(mesh.meshBuddies.isEmpty ? "\(mesh.connectedPeers.count) online" : "\(mesh.connectedPeers.count) nearby \u{00B7} \(mesh.meshBuddies.count) via mesh")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(NoBarsTheme.mint)
            }
            .padding(.horizontal, 2)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(mesh.connectedPeers, id: \.self) { peer in
                        PeerChip(mesh: mesh, name: peer, onMessage: { selectedTab = 1 })
                    }
                    ForEach(mesh.meshBuddies, id: \.self) { peer in
                        PeerChip(mesh: mesh, name: peer, viaMesh: true, onMessage: { selectedTab = 1 })
                    }
                }
                .padding(.horizontal, 2)
                .padding(.vertical, 2)
            }
        }
    }

    // MARK: Chat section

    private var recentRealMessages: [MeshMessage] {
        mesh.receivedMessages.filter { !$0.isSystem }.suffix(3).reversed()
    }

    private var chatSection: some View {
        VStack(spacing: 0) {
            HStack {
                Text("CHAT")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.35))
                    .tracking(1)
                Spacer()
                if !mesh.receivedMessages.filter({ !$0.isSystem }).isEmpty {
                    Button { selectedTab = 1 } label: {
                        Text("View all →")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(NoBarsTheme.accent)
                    }
                }
            }
            .padding(.horizontal, 16).padding(.top, 14).padding(.bottom, 8)

            Divider().overlay(.white.opacity(0.05))

            if recentRealMessages.isEmpty {
                Text(mesh.connectedPeers.isEmpty ? "Go live to start chatting with nearby phones" : "No messages yet. Say hi!")
                    .font(.caption)
                    .foregroundStyle(.white.opacity(0.3))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 16).padding(.vertical, 14)
            } else {
                ForEach(recentRealMessages) { m in
                    HStack(alignment: .top, spacing: 10) {
                        InitialsAvatar(name: m.sender, size: 32)
                        VStack(alignment: .leading, spacing: 3) {
                            HStack {
                                Text(m.sender == mesh.myName ? "You" : m.sender)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(m.sender == mesh.myName ? NoBarsTheme.accent : .white.opacity(0.8))
                                Spacer()
                                Text(m.date.formatted(date: .omitted, time: .shortened))
                                    .font(.caption2)
                                    .foregroundStyle(.white.opacity(0.45))
                            }
                            Text(m.text)
                                .font(.subheadline)
                                .foregroundStyle(.white.opacity(0.72))
                                .lineLimit(2)
                        }
                    }
                    .padding(.horizontal, 16).padding(.vertical, 10)
                    Divider().overlay(.white.opacity(0.05)).padding(.leading, 58)
                }
            }

            Divider().overlay(.white.opacity(0.05))

            HStack(spacing: 10) {
                TextField("", text: $draft,
                          prompt: Text("Send a message…")
                            .foregroundColor(.white.opacity(0.4)))
                    .textFieldStyle(.plain)
                    .foregroundStyle(.white)
                    .font(.subheadline)
                    .onSubmit(sendMessage)

                Button(action: sendMessage) {
                    Image(systemName: "arrow.up.circle.fill")
                        .font(.system(size: 30))
                        .foregroundStyle(canSend ? NoBarsTheme.accent : .white.opacity(0.12))
                }
                .accessibilityLabel("Send")
                .disabled(!canSend)
                .animation(.easeOut(duration: 0.15), value: canSend)
            }
            .padding(.horizontal, 16).padding(.vertical, 13)
        }
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(.white.opacity(0.07), lineWidth: 1))
    }

    private var canSend: Bool { !draft.trimmingCharacters(in: .whitespaces).isEmpty }
    private func sendMessage() {
        guard canSend else { return }
        mesh.sendMessage(draft)
        draft = ""
        selectedTab = 1
    }
}

// MARK: - Peer chip

private struct PeerChip: View {
    let mesh: MeshConnectivityManager
    let name: String
    /// Reached through other phones rather than a direct link.
    var viaMesh = false
    let onMessage: () -> Void

    private var linkIcon: String {
        switch mesh.linkLabel(for: name) {
        case "Wi-Fi": return "wifi"
        case "Bluetooth": return "dot.radiowaves.left.and.right"
        default: return "point.3.connected.trianglepath.dotted"
        }
    }

    private var firstName: String {
        String(name.split(separator: " ").first ?? Substring(name))
    }

    var body: some View {
        VStack(spacing: 8) {
            ZStack(alignment: .bottomTrailing) {
                InitialsAvatar(name: name, size: 52)
                if mesh.emergencyBuddies.contains(name) {
                    Image(systemName: "exclamationmark.triangle.fill")
                        .font(.system(size: 11))
                        .foregroundStyle(NoBarsTheme.alert)
                        .offset(x: 2, y: 2)
                } else if mesh.buddyLocations[name] != nil {
                    Circle().fill(NoBarsTheme.mint).frame(width: 13, height: 13)
                        .overlay(Circle().stroke(.black, lineWidth: 2))
                        .offset(x: 3, y: 3)
                }
            }

            VStack(spacing: 2) {
                Text(firstName)
                    .font(.caption2.weight(.medium))
                    .foregroundStyle(.white.opacity(0.65))
                    .lineLimit(1)
                HStack(spacing: 3) {
                    Image(systemName: linkIcon).font(.system(size: 9, weight: .bold))
                    Text(mesh.linkLabel(for: name))
                }
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(viaMesh ? .white.opacity(0.4) : NoBarsTheme.mint.opacity(0.9))
            }

            HStack(spacing: 6) {
                chipButton("message.fill", label: "Message \(name)") { onMessage() }
                chipButton("phone.fill", label: "Call \(name)") { mesh.startCall(with: name) }
                if mesh.canVideoCall(name) {
                    chipButton("video.fill", label: "Video call \(name)") { mesh.startCall(with: name, video: true) }
                }
            }
        }
        .padding(.vertical, 14)
        .padding(.horizontal, 14)
        .frame(minWidth: 112)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(
            LinearGradient(colors: [.white.opacity(0.14), .white.opacity(0.03)], startPoint: .top, endPoint: .bottom), lineWidth: 1))
    }

    private func chipButton(_ icon: String, label: String, action: @escaping () -> Void) -> some View {
        Button { MeshConnectivityManager.haptic(); action() } label: {
            Image(systemName: icon)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 30, height: 30)
                .background(.white.opacity(0.09), in: Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .disabled(mesh.voice.isInCall && icon != "message.fill")
    }
}

// MARK: - Full Chat tab

private struct FullChatTab: View {
    let mesh: MeshConnectivityManager
    @State private var draft = ""
    @State private var atBottom = true
    @FocusState private var composerFocused: Bool

    /// Grouping for each message in one pass (was a scan per row, which
    /// lagged with a long history).
    private struct ChatRow: Identifiable {
        let message: MeshMessage
        let showAvatar, showName, lastInGroup: Bool
        var id: UUID { message.id }
    }

    private var rows: [ChatRow] {
        let msgs = mesh.receivedMessages
        var nextSender = [String?](repeating: nil, count: msgs.count)
        var upcoming: String?
        for i in msgs.indices.reversed() {
            nextSender[i] = upcoming
            if !msgs[i].isSystem { upcoming = msgs[i].sender }
        }
        var prev: String?
        return msgs.indices.map { i in
            let m = msgs[i]
            let mine = m.sender == mesh.myName
            let nextSame = nextSender[i] == m.sender
            let prevSame = prev == m.sender
            if !m.isSystem { prev = m.sender }
            return ChatRow(message: m, showAvatar: !mine && !nextSame && !m.isSystem,
                       showName: !mine && !prevSame && !m.isSystem, lastInGroup: !nextSame)
        }
    }

    private let quickReplies = [
        "Where are you?",
        "I'm here, come find me",
        "On my way"
    ]

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                messageList
                composerBar
            }
            .noBarsBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    VStack(spacing: 2) {
                        Text("Chat")
                            .font(.headline.weight(.semibold))
                            .foregroundStyle(.white)
                        Text(peerSubtitle)
                            .font(.caption2)
                            .foregroundStyle(.white.opacity(0.4))
                    }
                }
            }
        }
    }

    private var peerSubtitle: String {
        switch mesh.connectedPeers.count + mesh.meshBuddies.count {
        case 0: return "no one in reach yet"
        case 1: return "1 person in reach"
        case let n: return "\(n) people in reach"
        }
    }

    private var messageList: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: 2) {
                    if mesh.receivedMessages.isEmpty {
                        emptyState
                    } else {
                        ForEach(rows) { row in
                            ChatBubble(
                                message: row.message,
                                mine: row.message.sender == mesh.myName,
                                showAvatar: row.showAvatar,
                                showName: row.showName,
                                isLastInGroup: row.lastInGroup
                            )
                            .id(row.id)
                        }
                    }
                }
                .padding(.horizontal, 14)
                .padding(.top, 14)
                .padding(.bottom, 10)
            }
            .scrollDismissesKeyboard(.immediately)
            .defaultScrollAnchor(.bottom)
            .onScrollGeometryChange(for: Bool.self) { geo in
                geo.contentOffset.y + geo.containerSize.height >= geo.contentSize.height - 120
            } action: { _, bottom in atBottom = bottom }
            // Follow new messages when already at the bottom or when it's ours,
            // so reading back through history isn't yanked away.
            .onChange(of: mesh.receivedMessages.last?.id) { _, id in
                guard let id, let last = mesh.receivedMessages.last,
                      atBottom || last.sender == mesh.myName else { return }
                withAnimation(.spring(duration: 0.3)) { proxy.scrollTo(id, anchor: .bottom) }
            }
            .overlay(alignment: .bottomTrailing) {
                if !atBottom, let last = mesh.receivedMessages.last {
                    Button {
                        MeshConnectivityManager.haptic()
                        withAnimation(.spring(duration: 0.3)) { proxy.scrollTo(last.id, anchor: .bottom) }
                    } label: {
                        Image(systemName: "arrow.down")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(width: 38, height: 38)
                            .background(.ultraThinMaterial, in: Circle())
                            .overlay(Circle().stroke(.white.opacity(0.12), lineWidth: 1))
                    }
                    .accessibilityLabel("Jump to latest message")
                    .padding(16)
                    .transition(.scale.combined(with: .opacity))
                }
            }
            .animation(.spring(duration: 0.25), value: atBottom)
        }
    }

    private var emptyState: some View {
        VStack(spacing: 16) {
            ZStack {
                Circle()
                    .fill(NoBarsTheme.accent.opacity(0.08))
                    .frame(width: 90, height: 90)
                Circle()
                    .stroke(NoBarsTheme.accent.opacity(0.12), lineWidth: 1)
                    .frame(width: 90, height: 90)
                Image(systemName: "bubble.left.and.bubble.right.fill")
                    .font(.system(size: 34))
                    .foregroundStyle(NoBarsTheme.accent.opacity(0.55))
            }
            VStack(spacing: 7) {
                Text("Start the conversation")
                    .font(.headline.weight(.semibold))
                    .foregroundStyle(.white.opacity(0.75))
                Text("Messages hop phone-to-phone\nacross everyone on your mesh")
                    .font(.subheadline)
                    .foregroundStyle(.white.opacity(0.3))
                    .multilineTextAlignment(.center)
                    .lineSpacing(2)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 110)
    }

    private var quickReplyRow: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(quickReplies, id: \.self) { reply in
                    Button {
                        MeshConnectivityManager.haptic()
                        mesh.sendMessage(reply)
                    } label: {
                        Text(reply)
                            .font(.caption.weight(.medium))
                            .foregroundStyle(.white.opacity(0.85))
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(.white.opacity(0.09), in: Capsule())
                            .overlay(Capsule().stroke(.white.opacity(0.13), lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 14)
        }
        .padding(.vertical, 8)
        .background(.black.opacity(0.2))
    }

    private var composerBar: some View {
        VStack(spacing: 0) {
            Rectangle().fill(.white.opacity(0.05)).frame(height: 1)
            if !mesh.connectedPeers.isEmpty {
                quickReplyRow
            }
            HStack(spacing: 10) {
                TextField("", text: $draft,
                          prompt: Text("Message…").foregroundColor(.white.opacity(0.4)))
                    .textFieldStyle(.plain)
                    .foregroundStyle(.white)
                    .font(.subheadline)
                    .focused($composerFocused)
                    .onSubmit(send)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                    .background(.white.opacity(0.07), in: Capsule())
                    .overlay(
                        Capsule().stroke(.white.opacity(composerFocused ? 0.18 : 0.07), lineWidth: 1)
                    )

                Button(action: send) {
                    ZStack {
                        Circle()
                            .fill(canSend ? NoBarsTheme.accent : Color.white.opacity(0.08))
                            .frame(width: 38, height: 38)
                        Image(systemName: "arrow.up")
                            .font(.system(size: 15, weight: .bold))
                            .foregroundStyle(canSend ? .white : .white.opacity(0.2))
                    }
                }
                .accessibilityLabel("Send")
                .disabled(!canSend)
                .animation(.spring(duration: 0.2), value: canSend)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(.black.opacity(0.35))
        }
    }

    private var canSend: Bool { !draft.trimmingCharacters(in: .whitespaces).isEmpty }
    private func send() { guard canSend else { return }; MeshConnectivityManager.haptic(); mesh.sendMessage(draft); draft = "" }
}

// MARK: - Full Map tab

private struct FullMapTab: View {
    let mesh: MeshConnectivityManager

    var body: some View {
        NavigationStack {
            BuddyMapView(mesh: mesh)
                .navigationTitle("Live Map")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button {
                            MeshConnectivityManager.haptic()
                            mesh.toggleLocationSharing()
                        } label: {
                            Label(mesh.isSharingLocation ? "Sharing" : "Share",
                                  systemImage: mesh.isSharingLocation ? "location.fill" : "location")
                                .foregroundStyle(mesh.isSharingLocation ? NoBarsTheme.mint : .primary)
                                .symbolEffect(.pulse, isActive: mesh.isSharingLocation)
                        }
                        .accessibilityLabel(mesh.isSharingLocation ? "Stop sharing location" : "Share location with the group")
                    }
                    ToolbarItem(placement: .primaryAction) {
                        NavigationLink { CompassView(mesh: mesh) } label: {
                            Image(systemName: "location.north.line.fill")
                        }
                    }
                }
        }
    }
}

// MARK: - Chat bubble

private struct ChatBubble: View {
    let message: MeshMessage
    let mine: Bool
    let showAvatar: Bool
    let showName: Bool
    let isLastInGroup: Bool

    var body: some View {
        if message.isSystem {
            Text(message.text)
                .font(.caption2)
                .foregroundStyle(.white.opacity(0.35))
                .padding(.horizontal, 12).padding(.vertical, 4)
                .background(.white.opacity(0.05), in: Capsule())
                .frame(maxWidth: .infinity)
                .padding(.vertical, 6)
        } else {
            HStack(alignment: .bottom, spacing: 8) {
                if !mine {
                    Group {
                        if showAvatar {
                            InitialsAvatar(name: message.sender, size: 30)
                        } else {
                            Color.clear.frame(width: 30)
                        }
                    }
                }

                VStack(alignment: mine ? .trailing : .leading, spacing: 3) {
                    if showName {
                        Text(message.sender)
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(.white.opacity(0.42))
                            .padding(mine ? .trailing : .leading, 6)
                    }

                    HStack(alignment: .bottom, spacing: 0) {
                        if mine { Spacer(minLength: 64) }

                        Text(message.text)
                            .font(.subheadline)
                            .foregroundStyle(.white)
                            .padding(.horizontal, 15)
                            .padding(.vertical, 10)
                            .background(
                                mine
                                    ? AnyShapeStyle(LinearGradient(colors: [NoBarsTheme.accent, NoBarsTheme.accentDeep], startPoint: .topLeading, endPoint: .bottomTrailing))
                                    : AnyShapeStyle(Color.white.opacity(0.08)),
                                in: RoundedRectangle(cornerRadius: 22, style: .continuous)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 22, style: .continuous)
                                    .stroke(.white.opacity(mine ? 0.18 : 0.08), lineWidth: 0.75)
                            )

                        if !mine { Spacer(minLength: 64) }
                    }

                    if isLastInGroup {
                        Group {
                            if message.pending {
                                HStack(spacing: 3) {
                                    Image(systemName: "clock").font(.caption2)
                                    Text("Sending…").font(.caption2)
                                }
                                .foregroundStyle(.white.opacity(0.45))
                            } else {
                                HStack(spacing: 4) {
                                    if mine { Image(systemName: "checkmark").font(.system(size: 10, weight: .bold)) }
                                    Text(mine ? "Sent · \(message.date.formatted(date: .omitted, time: .shortened))"
                                              : message.date.formatted(date: .omitted, time: .shortened))
                                }
                                .font(.caption2)
                                .foregroundStyle(.white.opacity(0.45))
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading)
                        .padding(mine ? .trailing : .leading, 6)
                    }
                }
            }
            .padding(.vertical, isLastInGroup ? 4 : 1)
        }
    }
}

// MARK: - Initials avatar

struct InitialsAvatar: View {
    let name: String
    var size: CGFloat = 40

    private var initials: String {
        let letters = name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
        return letters.isEmpty ? "?" : letters
    }
    /// Same colours for the same name on every launch (hashValue is randomised per run).
    private var palette: [Color] {
        let all: [[Color]] = [
            [Color(red: 0.55, green: 0.42, blue: 1.0), Color(red: 0.33, green: 0.22, blue: 0.86)],
            [Color(red: 0.25, green: 0.70, blue: 1.0), Color(red: 0.12, green: 0.40, blue: 0.90)],
            [Color(red: 0.25, green: 0.88, blue: 0.62), Color(red: 0.07, green: 0.55, blue: 0.45)],
            [Color(red: 1.0, green: 0.55, blue: 0.40), Color(red: 0.90, green: 0.28, blue: 0.40)],
            [Color(red: 1.0, green: 0.78, blue: 0.30), Color(red: 0.95, green: 0.50, blue: 0.15)],
            [Color(red: 0.95, green: 0.45, blue: 0.85), Color(red: 0.60, green: 0.25, blue: 0.85)],
        ]
        let sum = name.unicodeScalars.reduce(0) { ($0 &* 31 &+ Int($1.value)) & 0x7fff_ffff }
        return all[sum % all.count]
    }

    var body: some View {
        Text(initials)
            .font(.system(size: size * 0.38, weight: .semibold))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(LinearGradient(colors: palette, startPoint: .topLeading, endPoint: .bottomTrailing), in: Circle())
            .overlay(Circle().stroke(.white.opacity(0.18), lineWidth: 0.5))
    }
}

// MARK: - Settings

private struct SettingsView: View {
    let mesh: MeshConnectivityManager
    @Environment(\.dismiss) private var dismiss
    @AppStorage("nobars.onboarded") private var onboarded = false
    @AppStorage("nobars.walkthroughDone") private var walkthroughDone = true
    @State private var name = ""
    @State private var group = ""
    @State private var showDiagnostics = false
    @State private var confirm: Confirm?

    private enum Confirm: String, Identifiable {
        case reset, clear, leave
        var id: String { rawValue }
        var title: String {
            switch self {
            case .reset: "Reset trusted buddies?"
            case .clear: "Clear chat history?"
            case .leave: "Leave the mesh?"
            }
        }
        var message: String {
            switch self {
            case .reset: "Buddies' keys are learned again the next time you meet. Do this if a friend reinstalled the app."
            case .clear: "Messages on this phone are deleted. Buddies keep their copies."
            case .leave: "You stop relaying and go back to the start screen."
            }
        }
        var action: String {
            switch self {
            case .reset: "Reset"
            case .clear: "Clear"
            case .leave: "Leave"
            }
        }
    }

    private var canSave: Bool {
        let n = name.trimmingCharacters(in: .whitespaces), g = group.trimmingCharacters(in: .whitespaces)
        return !n.isEmpty && (n != mesh.myName || g != mesh.groupCode)
    }

    private var groupLabel: String { group.trimmingCharacters(in: .whitespaces) }
    private var shareText: String {
        groupLabel.isEmpty
            ? "Join my NoBars mesh! Download the app and go live. We'll connect nearby automatically, no internet needed."
            : "Join my NoBars mesh! Download NoBars, open the app, and enter group code \"\(groupLabel)\". No internet needed."
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Identity") {
                    LabeledContent("Name") {
                        TextField("Your name", text: $name).multilineTextAlignment(.trailing)
                    }
                    LabeledContent("Group code") {
                        TextField("blank = open mesh", text: $group)
                            .multilineTextAlignment(.trailing).autocorrectionDisabled()
                            .textInputAutocapitalization(.never)
                    }
                    Button("Save changes") { mesh.configure(name: name, group: group); dismiss() }
                        .disabled(!canSave)
                }

                Section("Invite friends") {
                    LabeledContent("Group code") {
                        Text(mesh.groupCode.isEmpty ? "Open mesh" : mesh.groupCode)
                            .foregroundStyle(.secondary)
                    }
                    ShareLink(item: shareText) {
                        Label("Share invite", systemImage: "square.and.arrow.up")
                    }
                    Text(mesh.groupCode.isEmpty
                         ? "You're on an open mesh. Any nearby NoBars phone can find you."
                         : "Only phones with code \"\(mesh.groupCode)\" can join your mesh.")
                        .font(.footnote).foregroundStyle(.secondary)
                }

                Section("Live Activity") {
                    Button("Test lock-screen banner") { mesh.testLiveActivity() }
                }

                Section {
                    LabeledContent("Your key", value: mesh.myFingerprint)
                        .font(.body.monospaced())
                    Button("Reset trusted buddies") { confirm = .reset }
                    Button("Clear chat history", role: .destructive) { confirm = .clear }
                } header: {
                    Text("Privacy")
                } footer: {
                    Text("Messages are encrypted with your group code and signed by each phone. A buddy's key is trusted the first time you meet. Reset if a friend reinstalls the app.")
                }

                Section("App") {
                    Button("Replay tutorial") {
                        walkthroughDone = false
                        dismiss()
                    }
                }

                Section {
                    DisclosureGroup("Diagnostics", isExpanded: $showDiagnostics) {
                        if mesh.statusLog.isEmpty {
                            Text("No activity yet.").foregroundStyle(.secondary)
                        } else {
                            ForEach(Array(mesh.statusLog.suffix(20).enumerated()), id: \.offset) { _, line in
                                Text(line).font(.caption.monospaced()).foregroundStyle(.secondary)
                            }
                        }
                    }
                }

                Section {
                    Button(role: .destructive) {
                        confirm = .leave
                    } label: {
                        Label("Leave mesh & reset", systemImage: "rectangle.portrait.and.arrow.right")
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .noBarsBackground()
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
            .onAppear { name = mesh.myName; group = mesh.groupCode }
            .alert(confirm?.title ?? "", isPresented: Binding(get: { confirm != nil }, set: { if !$0 { confirm = nil } }),
                   presenting: confirm) { what in
                Button(what.action, role: .destructive) {
                    switch what {
                    case .reset: mesh.resetTrustedBuddies()
                    case .clear: mesh.clearChatHistory()
                    case .leave: mesh.leaveMesh(); onboarded = false; dismiss()
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: { what in
                Text(what.message)
            }
        }
    }
}

// MARK: - Offline banner

/// A calm, one-line state for something the user can fix (Bluetooth off, no map tiles).
struct OfflineBanner: View {
    let icon: String
    let title: String
    let detail: String
    var action: String? = nil
    var onAction: (() -> Void)? = nil

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: icon)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(.white.opacity(0.8))
                .frame(width: 22)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                Text(detail).font(.caption).foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            if let action, let onAction {
                Button(action) { onAction() }
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 12).padding(.vertical, 6)
                    .background(.white.opacity(0.12), in: Capsule())
            }
        }
        .padding(14)
        .background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(.white.opacity(0.1), lineWidth: 1))
    }
}
