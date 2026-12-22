import SwiftUI
import CoreLocation

/// The live mesh on the home screen: a radar sweep, you in the middle, buddies
/// you reach directly on the inner ring and buddies reached through other
/// phones on the outer ring, each linked back to you.
struct MeshRadarView: View {
    let mesh: MeshConnectivityManager
    var size: CGFloat = 300
    /// Tapping a buddy on the radar.
    var onSelect: ((String) -> Void)? = nil
    @Environment(\.scenePhase) private var scenePhase

    private struct Blip: Identifiable {
        let id: String
        let angle: Double
        let radius: CGFloat
        let viaMesh: Bool
        let sos: Bool
    }

    private var blips: [Blip] {
        let direct = mesh.connectedPeers, far = mesh.meshBuddies
        func place(_ names: [String], ring: CGFloat, offset: Double, viaMesh: Bool) -> [Blip] {
            names.enumerated().map { i, name in
                // Real bearing when both positions are known, else spread evenly.
                var angle = offset + Double(i) / Double(max(1, names.count)) * 2 * .pi
                if let me = mesh.myCoordinate, let them = mesh.buddyLocations[name]?.coordinate {
                    angle = MeshRadarView.bearing(from: me, to: them) - .pi / 2
                }
                return Blip(id: name, angle: angle, radius: ring, viaMesh: viaMesh, sos: mesh.emergencyBuddies.contains(name))
            }
        }
        return place(direct, ring: size * 0.27, offset: -.pi / 2, viaMesh: false)
            + place(far, ring: size * 0.43, offset: -.pi / 3, viaMesh: true)
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: !mesh.isLive || scenePhase != .active)) { context in
            let t = context.date.timeIntervalSinceReferenceDate
            let current = blips  // once per frame, not once per use
            ZStack {
                rings
                if mesh.isLive { sweep(t) }
                links(current)
                ForEach(current) { b in blip(b, t: t) }
                center(t)
            }
            .frame(width: size, height: size)
        }
        .animation(.spring(duration: 0.5), value: mesh.connectedPeers)
        .animation(.spring(duration: 0.5), value: mesh.meshBuddies)
    }

    private var rings: some View {
        ZStack {
            ForEach(0..<4, id: \.self) { i in
                Circle()
                    .stroke(.white.opacity(i == 3 ? 0.10 : 0.06), style: StrokeStyle(lineWidth: 1, dash: i == 1 ? [2, 5] : []))
                    .frame(width: size * CGFloat(0.25 + Double(i) * 0.25), height: size * CGFloat(0.25 + Double(i) * 0.25))
            }
            // Crosshair
            Rectangle().fill(.white.opacity(0.04)).frame(width: size, height: 1)
            Rectangle().fill(.white.opacity(0.04)).frame(width: 1, height: size)
        }
    }

    private func sweep(_ t: Double) -> some View {
        Circle()
            .fill(AngularGradient(
                gradient: Gradient(stops: [
                    .init(color: NoBarsTheme.accent.opacity(0.0), location: 0.0),
                    .init(color: NoBarsTheme.accent.opacity(0.0), location: 0.70),
                    .init(color: NoBarsTheme.accent.opacity(0.35), location: 0.995),
                    .init(color: .white.opacity(0.6), location: 1.0),
                ]),
                center: .center, startAngle: .zero, endAngle: .degrees(360)))
            .frame(width: size, height: size)
            .rotationEffect(.radians(t.truncatingRemainder(dividingBy: 4) / 4 * 2 * .pi))
            .mask(Circle())
            .blendMode(.plusLighter)
    }

    private func links(_ blips: [Blip]) -> some View {
        Canvas { ctx, sz in
            let c = CGPoint(x: sz.width / 2, y: sz.height / 2)
            for b in blips {
                let p = CGPoint(x: c.x + cos(b.angle) * b.radius, y: c.y + sin(b.angle) * b.radius)
                var path = Path(); path.move(to: c); path.addLine(to: p)
                ctx.stroke(path, with: .linearGradient(Gradient(colors: [.white.opacity(0.25), (b.sos ? NoBarsTheme.alert : NoBarsTheme.accent).opacity(0.55)]),
                                                       startPoint: c, endPoint: p),
                           style: StrokeStyle(lineWidth: 1, dash: b.viaMesh ? [3, 4] : []))
            }
        }
        .frame(width: size, height: size)
        .allowsHitTesting(false)
    }

    private func blip(_ b: Blip, t: Double) -> some View {
        let pulse = 0.5 + 0.5 * sin(t * 2.4 + b.angle)
        let tint = b.sos ? NoBarsTheme.alert : (b.viaMesh ? Color.white.opacity(0.7) : NoBarsTheme.mint)
        return ZStack {
            Circle().fill(tint.opacity(0.18 + 0.12 * pulse)).frame(width: 46, height: 46).blur(radius: 6)
            InitialsAvatar(name: b.id, size: b.viaMesh ? 30 : 36)
                .overlay(Circle().stroke(tint, lineWidth: 1.5))
            Text(b.id.split(separator: " ").first.map(String.init) ?? b.id)
                .font(.system(size: 10, weight: .semibold))
                .foregroundStyle(.white.opacity(0.75))
                .lineLimit(1)
                .fixedSize()
                .offset(y: b.viaMesh ? 26 : 29)
        }
        .contentShape(Circle().inset(by: -6))
        .onTapGesture { MeshConnectivityManager.haptic(); onSelect?(b.id) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(b.id), \(b.sos ? "SOS" : (b.viaMesh ? "via mesh" : "nearby"))")
        .accessibilityAddTraits(.isButton)
        .offset(x: cos(b.angle) * b.radius, y: sin(b.angle) * b.radius)
        .transition(.scale.combined(with: .opacity))
    }

    private func center(_ t: Double) -> some View {
        let beat = mesh.isLive ? 0.5 + 0.5 * sin(t * 3) : 0
        return ZStack {
            Circle().fill(NoBarsTheme.accent.opacity(0.18 + 0.15 * beat)).frame(width: 74, height: 74).blur(radius: 10)
            Circle()
                .fill(LinearGradient(colors: [Color(white: 0.20), Color(white: 0.08)], startPoint: .top, endPoint: .bottom))
                .frame(width: 58, height: 58)
                .overlay(Circle().stroke(.white.opacity(0.18), lineWidth: 1))
            Image(systemName: mesh.isLive ? "dot.radiowaves.left.and.right" : "antenna.radiowaves.left.and.right.slash")
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(.white)
                .symbolEffect(.variableColor.iterative, isActive: mesh.isLive && mesh.connectedPeers.isEmpty)
        }
    }

    static func bearing(from a: CLLocationCoordinate2D, to b: CLLocationCoordinate2D) -> Double {
        let la1 = a.latitude * .pi / 180, la2 = b.latitude * .pi / 180
        let dl = (b.longitude - a.longitude) * .pi / 180
        return atan2(sin(dl) * cos(la2), cos(la1) * sin(la2) - sin(la1) * cos(la2) * cos(dl))
    }
}

/// A small glass stat: big number, short label.
struct MeshStat: View {
    let value: String
    let label: String
    let icon: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Image(systemName: icon)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(.white.opacity(0.45))
            Text(value)
                .font(.system(size: 24, weight: .semibold))
                .foregroundStyle(.white)
                .contentTransition(.numericText())
            Text(label)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(.white.opacity(0.45))
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(.ultraThinMaterial.opacity(0.6), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(.white.opacity(0.08), lineWidth: 1))
    }
}

/// Big round quick action under the radar.
struct QuickAction: View {
    let icon: String
    let label: String
    var tint: Color = .white
    var filled = false
    let action: () -> Void

    var body: some View {
        Button { MeshConnectivityManager.haptic(); action() } label: {
            VStack(spacing: 8) {
                Image(systemName: icon)
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(filled ? .white : tint)
                    .frame(width: 58, height: 58)
                    .background(filled ? AnyShapeStyle(tint.gradient) : AnyShapeStyle(.white.opacity(0.07)), in: Circle())
                    .overlay(Circle().stroke(.white.opacity(filled ? 0 : 0.08), lineWidth: 1))
                Text(label)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(.white.opacity(0.7))
            }
        }
        .buttonStyle(.plain)
    }
}
