import SwiftUI

/// Full-screen call UI: ringing (incoming or outgoing) and the live call.
/// Shows the remote video (or an avatar for audio), a local camera preview,
/// and high-contrast controls that stay readable over any video background.
struct CallView: View {

    let voice: MeshVoiceCallManager
    let onAccept: () -> Void
    /// Self-view corner; drag it anywhere and it snaps to the nearest corner.
    @State private var previewCorner: Alignment = .topTrailing
    @State private var previewDrag: CGSize = .zero

    var body: some View {
        ZStack {
            background
            topScrim
            bottomScrim
            VStack {
                header
                Spacer()
                switch voice.phase {
                case .incoming: incomingControls
                case .outgoing: outgoingControls
                default: controls
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 24)
            .padding(.bottom, 28)
        }
        .overlay(alignment: previewCorner) { localPreview.padding(.horizontal, 16).padding(.vertical, 8) }
        .preferredColorScheme(.dark)
        .interactiveDismissDisabled()
    }

    // MARK: Background

    @ViewBuilder
    private var background: some View {
        if let remote = voice.remoteFrame {
            // Standard video-call layout: the remote fills the screen edge-to-edge.
            GeometryReader { geo in
                Image(decorative: remote, scale: 1)
                    .resizable()
                    .aspectRatio(contentMode: .fill)
                    .frame(width: geo.size.width, height: geo.size.height)
                    .clipped()
            }
            .ignoresSafeArea()
        } else {
            ZStack {
                NoBarsBackdrop()
                RadialGradient(colors: [NoBarsTheme.accent.opacity(0.35), .clear], center: .center, startRadius: 10, endRadius: 320)
                    .ignoresSafeArea()
                VStack(spacing: 18) {
                    ZStack {
                        CallPulse(active: voice.phase != .active)
                        InitialsAvatar(name: voice.activePeer ?? "?", size: 116)
                            .shadow(color: NoBarsTheme.accent.opacity(0.5), radius: 30)
                    }
                    .frame(width: 260, height: 260)
                    Text(connectingText)
                        .font(.system(size: 15, weight: .medium))
                        .foregroundStyle(.white.opacity(0.7))
                }
            }
        }
    }

    private var connectingText: String {
        switch voice.phase {
        case .incoming: return voice.wantsVideo ? "Incoming video call" : "Incoming call"
        case .outgoing: return "Ringing\u{2026}"
        default: return voice.isVideoOn ? "Waiting for their camera\u{2026}" : "On call \u{00B7} audio"
        }
    }

    private var topScrim: some View {
        LinearGradient(colors: [.black.opacity(0.55), .clear],
                       startPoint: .top, endPoint: .bottom)
            .frame(height: 180)
            .frame(maxHeight: .infinity, alignment: .top)
            .ignoresSafeArea()
            .allowsHitTesting(false)
    }

    private var bottomScrim: some View {
        LinearGradient(colors: [.clear, .black.opacity(0.65)],
                       startPoint: .top, endPoint: .bottom)
            .frame(height: 220)
            .frame(maxHeight: .infinity, alignment: .bottom)
            .ignoresSafeArea()
            .allowsHitTesting(false)
    }

    // MARK: Header

    private var header: some View {
        VStack(spacing: 6) {
            Text(voice.activePeer ?? "")
                .font(.title2.bold())
                .foregroundStyle(.white)
            if voice.phase == .active, let start = voice.connectedAt {
                TimelineView(.periodic(from: start, by: 1)) { context in
                    Text(Self.duration(context.date.timeIntervalSince(start)))
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.white.opacity(0.85))
                }
            }
            Label(linkText, systemImage: "lock.fill")
                .font(.caption)
                .foregroundStyle(.white.opacity(0.85))
                .padding(.horizontal, 12)
                .padding(.vertical, 5)
                .background(.black.opacity(0.3), in: Capsule())
        }
    }

    private var linkText: String {
        switch voice.mode {
        case .direct: return "Encrypted \u{00B7} direct Wi-Fi"
        case .relay: return "Encrypted \u{00B7} via mesh"
        case nil: return "Encrypted \u{00B7} no internet"
        }
    }

    private static func duration(_ seconds: TimeInterval) -> String {
        let s = max(0, Int(seconds))
        return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
                         : String(format: "%d:%02d", s / 60, s % 60)
    }

    // MARK: Ringing controls

    private var incomingControls: some View {
        HStack(spacing: 60) {
            controlButton("Decline", "phone.down.fill", engaged: false, destructive: true) {
                voice.endCall()
            }
            VStack(spacing: 6) {
                Button { MeshConnectivityManager.haptic(); onAccept() } label: {
                    Image(systemName: voice.wantsVideo ? "video.fill" : "phone.fill")
                        .font(.title2)
                        .foregroundStyle(.white)
                        .frame(width: 60, height: 60)
                        .background(Color.green, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(voice.wantsVideo ? "Accept video call" : "Accept call")
                Text("Accept").font(.caption2).foregroundStyle(.white.opacity(0.85))
            }
            .frame(maxWidth: .infinity)
        }
        .padding(.horizontal, 30)
    }

    private var outgoingControls: some View {
        HStack(spacing: 14) {
            controlButton("Mute", voice.isMuted ? "mic.slash.fill" : "mic.fill",
                          engaged: voice.isMuted) { voice.isMuted.toggle() }
            controlButton("Speaker", voice.isSpeakerOn ? "speaker.wave.3.fill" : "speaker.fill",
                          engaged: voice.isSpeakerOn) { voice.isSpeakerOn.toggle() }
            controlButton("Cancel", "phone.down.fill", engaged: false, destructive: true) {
                voice.endCall()
            }
        }
    }

    // MARK: Local preview

    @ViewBuilder
    private var localPreview: some View {
        if voice.isVideoOn {
            Group {
                if let local = voice.localFrame {
                    Image(decorative: local, scale: 1)
                        .resizable()
                        .aspectRatio(contentMode: .fill)
                } else {
                    ZStack {
                        Color.black.opacity(0.5)
                        Image(systemName: "video.fill").foregroundStyle(.white.opacity(0.6))
                    }
                }
            }
            .frame(width: 104, height: 146)
            .clipShape(RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(.white.opacity(0.5), lineWidth: 1))
            .shadow(color: .black.opacity(0.4), radius: 10, y: 4)
            // Sits inside the safe-area content, so it can't slide off-screen.
            .padding(.top, previewCorner == .topTrailing || previewCorner == .topLeading ? 44 : 0)
            .padding(.bottom, previewCorner == .bottomTrailing || previewCorner == .bottomLeading ? 150 : 0)
            .offset(previewDrag)
            .onTapGesture(count: 2) { MeshConnectivityManager.haptic(); voice.flipCamera() }
            .gesture(
                DragGesture()
                    .onChanged { previewDrag = $0.translation }
                    .onEnded { g in
                        // Pick the corner the preview was thrown toward.
                        let right = previewCorner == .topTrailing || previewCorner == .bottomTrailing
                        let top = previewCorner == .topTrailing || previewCorner == .topLeading
                        let endX = g.predictedEndTranslation.width, endY = g.predictedEndTranslation.height
                        let goRight = abs(endX) > 80 ? endX > 0 : right
                        let goTop = abs(endY) > 120 ? endY < 0 : top
                        withAnimation(.spring(duration: 0.35, bounce: 0.2)) {
                            previewCorner = goTop ? (goRight ? .topTrailing : .topLeading) : (goRight ? .bottomTrailing : .bottomLeading)
                            previewDrag = .zero
                        }
                        MeshConnectivityManager.haptic()
                    }
            )
            .accessibilityLabel("Your camera")
            .accessibilityHint("Double tap to flip the camera")
        }
    }

    // MARK: Controls

    private var controls: some View {
        HStack(alignment: .top, spacing: 14) {
            controlButton("Mute", voice.isMuted ? "mic.slash.fill" : "mic.fill",
                          engaged: voice.isMuted) { voice.isMuted.toggle() }

            controlButton("Speaker", voice.isSpeakerOn ? "speaker.wave.3.fill" : "speaker.fill",
                          engaged: voice.isSpeakerOn) { voice.isSpeakerOn.toggle() }

            if voice.canVideo {
                controlButton("Video", voice.isVideoOn ? "video.fill" : "video.slash.fill",
                              engaged: voice.isVideoOn) { voice.toggleVideo() }
            }

            if voice.isVideoOn {
                controlButton("Flip", "arrow.triangle.2.circlepath.camera.fill",
                              engaged: false) { voice.flipCamera() }
            }

            controlButton("End", "phone.down.fill", engaged: false, destructive: true) {
                voice.endCall()
            }
        }
    }

    private func controlButton(_ label: String,
                               _ symbol: String,
                               engaged: Bool,
                               destructive: Bool = false,
                               action: @escaping () -> Void) -> some View {
        VStack(spacing: 6) {
            Button { MeshConnectivityManager.haptic(); action() } label: {
                Image(systemName: symbol)
                    .contentTransition(.symbolEffect(.replace))
                    .font(.title2)
                    .foregroundStyle(iconColor(engaged: engaged, destructive: destructive))
                    .frame(width: 60, height: 60)
                    .background(fill(engaged: engaged, destructive: destructive), in: Circle())
                    .overlay(Circle().stroke(.white.opacity(0.15), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(label)
            .accessibilityAddTraits(engaged ? .isSelected : [])
            Text(label)
                .accessibilityHidden(true)
                .font(.caption2)
                .foregroundStyle(.white.opacity(0.85))
        }
        .frame(maxWidth: .infinity)
    }

    private func fill(engaged: Bool, destructive: Bool) -> Color {
        if destructive { return NoBarsTheme.alert }
        return engaged ? .white : .white.opacity(0.18)
    }

    private func iconColor(engaged: Bool, destructive: Bool) -> Color {
        if destructive { return .white }
        return engaged ? .black : .white
    }
}


/// Soft rings that radiate from the avatar while a call rings or connects.
private struct CallPulse: View {
    let active: Bool
    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: !active)) { ctx in
            let t = ctx.date.timeIntervalSinceReferenceDate
            ZStack {
                ForEach(0..<3, id: \.self) { i in
                    let p = (t / 2.4 + Double(i) / 3).truncatingRemainder(dividingBy: 1)
                    Circle()
                        .stroke(.white.opacity(active ? 0.22 * (1 - p) : 0.06), lineWidth: 1)
                        .frame(width: 120 + 140 * p, height: 120 + 140 * p)
                }
            }
        }
    }
}
