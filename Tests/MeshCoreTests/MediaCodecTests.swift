import XCTest
import CoreVideo
import CoreGraphics
@testable import MeshCore

/// Opus and H.264 for mesh calls: round trips, and the cross-platform check
/// against files the Android app encoded on an emulator (MEDIA_VECTORS dir).
/// When MEDIA_OUT is set, writes iPhone-encoded files for Android to decode.
final class MediaCodecTests: XCTestCase {

    private func sine(_ hz: Double, samples: Int, amp: Float = 0.5) -> [Float] {
        (0..<samples).map { amp * Float(sin(2 * .pi * hz * Double($0) / 48_000)) }
    }

    private func dominantHz(_ x: [Float]) -> Double {
        let body = Array(x.dropFirst(min(4_800, x.count / 4)))
        var crossings = 0
        for i in 1..<body.count where (body[i - 1] < 0) != (body[i] < 0) { crossings += 1 }
        return Double(crossings) / 2 / (Double(body.count) / 48_000)
    }

    private func rms(_ x: [Float]) -> Float { sqrt(x.reduce(0) { $0 + $1 * $1 } / Float(max(1, x.count))) }

    /// Same bytes as Android's RelayEnvelopeTest: proves both phones agree.
    func testRelayEnvelopeMatchesAndroid() throws {
        let id = try XCTUnwrap(UUID(uuidString: "00112233-4455-6677-8899-AABBCCDDEEFF"))
        let env = RelayEnvelope.wrap(sealed: Data([1, 2, 3]), id: id, ttl: 7, traffic: .control)
        XCTAssertEqual(env.map { String(format: "%02x", $0) }.joined(), "4e4252310007" + "00112233445566778899aabbccddeeff" + "010203")
        let u = try XCTUnwrap(RelayEnvelope.unwrap(env))
        XCTAssertEqual(u.id, id); XCTAssertEqual(u.ttl, 7); XCTAssertEqual(u.traffic, 0); XCTAssertEqual(u.sealed, Data([1, 2, 3]))
        XCTAssertEqual(RelayEnvelope.unwrap(RelayEnvelope.withTTL(env, 3))?.ttl, 3)
        XCTAssertNil(RelayEnvelope.unwrap(Data([9, 9, 9])))
        var seen = RelaySeen(cap: 2)
        XCTAssertTrue(seen.insert(id)); XCTAssertFalse(seen.insert(id))
    }

    func testAudioPayloadPacking() {
        let frames = [Data([1, 2, 3]), Data(repeating: 7, count: 300), Data()]
        let packed = MeshAudioPayload.pack(frames)
        XCTAssertTrue(MeshAudioPayload.isOpus(packed))
        XCTAssertEqual(MeshAudioPayload.unpack(packed), frames)
        XCTAssertFalse(MeshAudioPayload.isOpus(Data(repeating: 0x4F, count: 1_280)), "1280 bytes is always mu-law")
    }

    func testOpusRoundTrip() throws {
        let enc = try XCTUnwrap(OpusVoiceEncoder(), "Opus encoder unavailable")
        let dec = try XCTUnwrap(OpusVoiceDecoder())
        let tone = sine(440, samples: OpusVoiceEncoder.packetSamples * 6)
        var bytes = 0, out: [Float] = []
        for k in 0..<6 {
            let chunk = Array(tone[(k * 7_680)..<((k + 1) * 7_680)])
            let frames = enc.encode(chunk)
            let payload = MeshAudioPayload.pack(frames)
            bytes += payload.count
            out += dec.decode(try XCTUnwrap(MeshAudioPayload.unpack(payload)))
        }
        XCTAssertLessThan(bytes / 6, 900, "a 160 ms packet should be well under mu-law's 1280 bytes")
        XCTAssertGreaterThan(out.count, 7_680 * 4)
        XCTAssertGreaterThan(rms(out), 0.15)
        XCTAssertEqual(dominantHz(out), 440, accuracy: 25)
    }

    private func pixelBuffer(_ w: Int, _ h: Int, frame: Int, pool: CVPixelBufferPool?) -> CVPixelBuffer {
        var pb: CVPixelBuffer?
        if let pool { CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb) }
        if pb == nil {
            CVPixelBufferCreate(nil, w, h, kCVPixelFormatType_32BGRA, [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary, &pb)
        }
        let buf = pb!
        CVPixelBufferLockBaseAddress(buf, [])
        if CVPixelBufferGetPixelFormatType(buf) == kCVPixelFormatType_32BGRA, let base = CVPixelBufferGetBaseAddress(buf) {
            let row = CVPixelBufferGetBytesPerRow(buf)
            let p = base.assumingMemoryBound(to: UInt8.self)
            for y in 0..<h { for x in 0..<w {
                let o = y * row + x * 4
                p[o] = UInt8((x + frame * 6) & 0xFF); p[o + 1] = UInt8(y & 0xFF); p[o + 2] = UInt8(((x + y) / 2) & 0xFF); p[o + 3] = 255
            } }
        } else if let y = CVPixelBufferGetBaseAddressOfPlane(buf, 0) {
            // NV12 pool: a moving luma gradient, neutral chroma.
            let rowY = CVPixelBufferGetBytesPerRowOfPlane(buf, 0), py = y.assumingMemoryBound(to: UInt8.self)
            for r in 0..<h { for x in 0..<w { py[r * rowY + x] = UInt8((x + r + frame * 6) & 0xFF) } }
            if let uv = CVPixelBufferGetBaseAddressOfPlane(buf, 1) {
                let rowUV = CVPixelBufferGetBytesPerRowOfPlane(buf, 1)
                memset(uv, 128, rowUV * (h / 2))
            }
        }
        CVPixelBufferUnlockBaseAddress(buf, [])
        return buf
    }

    private final class Sink: @unchecked Sendable { var frames: [(Data, Bool)] = []; let lock = NSLock() }

    func testH264RoundTrip() throws {
        let enc = try XCTUnwrap(H264Encoder(width: 320, height: 240, bitRate: 120_000, fps: 4, keyframeInterval: 8), "H.264 encoder unavailable")
        let sink = Sink()
        enc.onFrame = { d, k in sink.lock.lock(); sink.frames.append((d, k)); sink.lock.unlock() }
        for f in 0..<12 { enc.encode(pixelBuffer(320, 240, frame: f, pool: enc.pixelBufferPool)) }
        enc.flush()
        XCTAssertGreaterThanOrEqual(sink.frames.count, 10)
        let first = try XCTUnwrap(sink.frames.first)
        XCTAssertTrue(first.1, "stream starts with a keyframe")
        XCTAssertTrue(MeshVideoPayload.isH264(first.0))
        XCTAssertTrue(H264Decoder.nalUnits(first.0).contains { $0.first.map { $0 & 0x1F } == 7 }, "keyframe carries SPS")
        let dec = H264Decoder()
        let images = sink.frames.compactMap { dec.decode($0.0) }
        XCTAssertGreaterThanOrEqual(images.count, sink.frames.count - 1)
        XCTAssertEqual(images.first?.width, 320)
        XCTAssertLessThan(sink.frames.dropFirst().map(\.0.count).max() ?? 0, 16_000, "frames fit a Bluetooth video packet")
        if let dir = ProcessInfo.processInfo.environment["MEDIA_OUT"] {
            try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
            for (i, f) in sink.frames.enumerated() {
                try f.0.write(to: URL(fileURLWithPath: dir).appendingPathComponent(String(format: "ios-h264-%02d.bin", i)))
            }
            let opus = try XCTUnwrap(OpusVoiceEncoder())
            let tone = sine(440, samples: 7_680 * 4)
            for k in 0..<4 {
                let payload = MeshAudioPayload.pack(opus.encode(Array(tone[(k * 7_680)..<((k + 1) * 7_680)])))
                try payload.write(to: URL(fileURLWithPath: dir).appendingPathComponent("ios-opus-\(k).bin"))
            }
        }
    }

    func testDecodesAndroidMedia() throws {
        guard let dir = ProcessInfo.processInfo.environment["MEDIA_VECTORS"] else { throw XCTSkip("no Android media vectors") }
        let files = try FileManager.default.contentsOfDirectory(atPath: dir).sorted()
        let opusFiles = files.filter { $0.hasPrefix("android-opus-") }
        let h264Files = files.filter { $0.hasPrefix("android-h264-") }
        XCTAssertFalse(opusFiles.isEmpty, "Android Opus vectors present"); XCTAssertFalse(h264Files.isEmpty, "Android H.264 vectors present")
        let dec = try XCTUnwrap(OpusVoiceDecoder())
        var pcm: [Float] = []
        for f in opusFiles {
            let d = try Data(contentsOf: URL(fileURLWithPath: dir).appendingPathComponent(f))
            pcm += dec.decode(try XCTUnwrap(MeshAudioPayload.unpack(d), "\(f) is an Opus payload"))
        }
        XCTAssertGreaterThan(rms(pcm), 0.1, "Android Opus decodes to sound")
        XCTAssertEqual(dominantHz(pcm), 440, accuracy: 30, "Android's 440 Hz tone survives")
        let vdec = H264Decoder()
        var shown = 0
        for f in h264Files {
            let d = try Data(contentsOf: URL(fileURLWithPath: dir).appendingPathComponent(f))
            if let img = vdec.decode(d) { shown += 1; XCTAssertGreaterThan(img.width, 0) }
        }
        XCTAssertGreaterThanOrEqual(shown, h264Files.count - 1, "Android H.264 frames decode on Apple")
    }
}
