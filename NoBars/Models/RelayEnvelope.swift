import Foundation

/// Outer wrapper for packets carried by phones outside your group.
///
/// A sealed packet can only be opened with the group key, so a stranger's phone
/// can't read it, or see its hop count. The envelope adds what a relay needs and
/// nothing more: which kind of traffic it is, hops left, and the packet id to
/// avoid sending it twice. Byte for byte the same on Android:
///
///   "NBR1" (4) | traffic (1) | ttl (1) | packet id (16, UUID bytes) | sealed packet
public enum RelayEnvelope {
    public static let magic: [UInt8] = [0x4E, 0x42, 0x52, 0x31]
    /// Strangers carry control traffic only (chat, location, SOS, call signals),
    /// never voice or video, so they aren't asked to stream for others.
    public enum Traffic: UInt8 { case control = 0, voice = 1, video = 2 }

    public static func wrap(sealed: Data, id: UUID, ttl: Int, traffic: Traffic) -> Data {
        var out = Data(magic)
        out.append(traffic.rawValue)
        out.append(UInt8(max(0, min(255, ttl))))
        withUnsafeBytes(of: id.uuid) { out.append(contentsOf: $0) }
        out.append(sealed)
        return out
    }

    public struct Unwrapped { public let traffic: UInt8; public let ttl: Int; public let id: UUID; public let sealed: Data }

    public static func unwrap(_ data: Data) -> Unwrapped? {
        let b = [UInt8](data)
        guard b.count > 22, Array(b[0..<4]) == magic else { return nil }
        let u = Array(b[6..<22])
        let id = UUID(uuid: (u[0], u[1], u[2], u[3], u[4], u[5], u[6], u[7], u[8], u[9], u[10], u[11], u[12], u[13], u[14], u[15]))
        return Unwrapped(traffic: b[4], ttl: Int(b[5]), id: id, sealed: Data(b[22...]))
    }

    /// Same envelope with a new hop count.
    public static func withTTL(_ data: Data, _ ttl: Int) -> Data {
        var d = data
        d[d.startIndex + 5] = UInt8(max(0, min(255, ttl)))
        return d
    }
}

/// Remembers recently relayed packet ids so a packet is passed on once.
public struct RelaySeen {
    private var set: Set<UUID> = []
    private var order: [UUID] = []
    private let cap: Int
    public init(cap: Int = 4_096) { self.cap = cap }
    public mutating func insert(_ id: UUID) -> Bool {
        guard set.insert(id).inserted else { return false }
        order.append(id)
        if order.count > cap { set.remove(order.removeFirst()) }
        return true
    }
}
