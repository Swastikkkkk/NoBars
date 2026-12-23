import SwiftUI
import MapKit
import Network

/// Whether the phone has internet right now. Only used to explain a blank map:
/// nothing in NoBars needs internet.
@MainActor @Observable
final class InternetStatus {
    static let shared = InternetStatus()
    private(set) var online = true
    @ObservationIgnored private let monitor = NWPathMonitor()
    private init() {
        monitor.pathUpdateHandler = { path in
            let up = path.status == .satisfied
            Task { @MainActor in InternetStatus.shared.online = up }
        }
        monitor.start(queue: DispatchQueue(label: "nobars.internet"))
    }
}

struct BuddyMapView: View {
    let mesh: MeshConnectivityManager
    @State private var camera: MapCameraPosition = .automatic
    @State private var focused: String?
    private let internet = InternetStatus.shared

    /// A buddy's last position counts as current for 10 minutes.
    private static let staleAfter: TimeInterval = 600

    private var buddies: [BuddyLocation] {
        mesh.buddyLocations.values
            .filter { $0.name != mesh.myName }
            .sorted { a, b in
                let sa = mesh.emergencyBuddies.contains(a.name), sb = mesh.emergencyBuddies.contains(b.name)
                return sa != sb ? sa : a.name < b.name
            }
    }

    private func tint(_ b: BuddyLocation) -> Color {
        if mesh.emergencyBuddies.contains(b.name) { return NoBarsTheme.alert }
        return isStale(b) ? .gray : NoBarsTheme.accent
    }

    private func isStale(_ b: BuddyLocation) -> Bool { Date().timeIntervalSince(b.date) > Self.staleAfter }

    private func distanceText(_ b: BuddyLocation) -> String? {
        guard let me = mesh.myCoordinate else { return nil }
        let meters = CLLocation(latitude: me.latitude, longitude: me.longitude)
            .distance(from: CLLocation(latitude: b.coordinate.latitude, longitude: b.coordinate.longitude))
        let deg = (MeshRadarView.bearing(from: me, to: b.coordinate) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360)
        let dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
        let dir = dirs[Int((deg / 45).rounded()) % 8]
        let dist = meters < 1000 ? "\(Int(meters.rounded())) m" : String(format: "%.1f km", meters / 1000)
        return "\(dist) \(dir)"
    }

    var body: some View {
        Map(position: $camera) {
            UserAnnotation()
            ForEach(buddies) { buddy in
                Marker(buddy.name, systemImage: mesh.emergencyBuddies.contains(buddy.name) ? "sos" : "person.fill",
                       coordinate: buddy.coordinate)
                    .tint(tint(buddy))
            }
        }
        .mapControls {
            MapUserLocationButton()
            MapCompass()
        }
        .overlay {
            if buddies.isEmpty {
                ContentUnavailableView(
                    "No one on the map yet",
                    systemImage: "mappin.slash",
                    description: Text("Tap Share to show your location to the group. Buddies who share show up here.")
                )
            }
        }
        .safeAreaInset(edge: .top) {
            if !internet.online {
                OfflineBanner(icon: "map", title: "Offline map",
                              detail: "Street maps need internet, so the background may be blank. Pins, distance and direction still work.")
                    .padding(.horizontal, 12)
                    .padding(.top, 4)
            }
        }
        .safeAreaInset(edge: .bottom) {
            if !buddies.isEmpty { buddyList }
        }
    }

    @ViewBuilder
    private var buddyList: some View {
        Group {
            if buddies.count > 4 {
                ScrollView { rows }.frame(height: 228)
            } else {
                rows
            }
        }
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(.white.opacity(0.1)))
        .padding(.horizontal, 12)
        .padding(.bottom, 4)
    }

    private var rows: some View {
        VStack(spacing: 0) {
            ForEach(buddies) { buddy in
                Button {
                    MeshConnectivityManager.haptic()
                    focused = buddy.name
                    withAnimation(.easeInOut(duration: 0.6)) {
                        camera = .region(MKCoordinateRegion(center: buddy.coordinate, latitudinalMeters: 400, longitudinalMeters: 400))
                    }
                } label: {
                    HStack(spacing: 12) {
                        InitialsAvatar(name: buddy.name, size: 34)
                            .overlay(Circle().stroke(tint(buddy), lineWidth: 1.5))
                        VStack(alignment: .leading, spacing: 2) {
                            Text(buddy.name).font(.callout.weight(.semibold)).foregroundStyle(.white)
                            HStack(spacing: 4) {
                                if mesh.emergencyBuddies.contains(buddy.name) {
                                    Text("SOS").fontWeight(.bold).foregroundStyle(NoBarsTheme.alert)
                                }
                                Text(buddy.date, style: .relative)
                            }
                            .font(.caption)
                            .foregroundStyle(.white.opacity(0.55))
                        }
                        Spacer()
                        if let d = distanceText(buddy) {
                            Text(d)
                                .font(.subheadline.weight(.semibold).monospacedDigit())
                                .foregroundStyle(isStale(buddy) ? .white.opacity(0.4) : .white)
                        }
                        Image(systemName: "scope")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(focused == buddy.name ? NoBarsTheme.accent : .white.opacity(0.35))
                    }
                    .padding(.vertical, 10)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(buddy.name)\(distanceText(buddy).map { ", \($0)" } ?? "")")
                if buddy.id != buddies.last?.id {
                    Divider().overlay(.white.opacity(0.06)).padding(.leading, 46)
                }
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 6)
    }
}
