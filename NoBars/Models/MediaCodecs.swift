import Foundation
@preconcurrency import AVFAudio
@preconcurrency import VideoToolbox
import CoreMedia
import CoreVideo
import CoreGraphics

// Codecs for mesh calls, shared with Android byte for byte:
//
//  • Voice: Opus, 48 kHz mono, 20 ms frames. One `.voice` packet carries 160 ms
//    (eight frames) packed by `MeshAudioPayload`. About a third of the bytes of
//    the original 8 kHz mu-law, at full-band quality.
//  • Video: H.264 baseline, Annex B with SPS/PPS before every keyframe. Far
//    sharper than JPEG at the same size because only changes are sent.
//
// Older payloads stay valid: a voice payload of exactly `legacyVoiceBytes`
// bytes is mu-law, and a video payload starting FF D8 is a JPEG.

public enum MeshAudioPayload {
    public static let tag: UInt8 = 0x4F      // "O"pus
    public static let version: UInt8 = 1
    public static let legacyVoiceBytes = 1_280

    /// [tag, version, count] then per frame [length hi, length lo, bytes…].
    public static func pack(_ frames: [Data]) -> Data {
        var out = Data([tag, version, UInt8(min(frames.count, 255))])
        for f in frames.prefix(255) {
            out.append(UInt8((f.count >> 8) & 0xFF)); out.append(UInt8(f.count & 0xFF)); out.append(f)
        }
        if out.count == legacyVoiceBytes { out.append(0) } // never mistaken for mu-law
        return out
    }

    public static func isOpus(_ data: Data) -> Bool {
        data.count != legacyVoiceBytes && data.count >= 3 && data[data.startIndex] == tag && data[data.startIndex + 1] == version
    }

    public static func unpack(_ data: Data) -> [Data]? {
        guard isOpus(data) else { return nil }
        let b = [UInt8](data)
        var i = 3, frames: [Data] = []
        for _ in 0..<Int(b[2]) {
            guard i + 2 <= b.count else { return nil }
            let n = Int(b[i]) << 8 | Int(b[i + 1]); i += 2
            guard i + n <= b.count else { return nil }
            frames.append(Data(b[i..<i + n])); i += n
        }
        return frames
    }
}

public enum MeshVideoPayload {
    public static func isJPEG(_ d: Data) -> Bool { d.count > 2 && d[d.startIndex] == 0xFF && d[d.startIndex + 1] == 0xD8 }
    public static func isH264(_ d: Data) -> Bool {
        let b = [UInt8](d.prefix(4))
        return b.count == 4 && b[0] == 0 && b[1] == 0 && (b[2] == 1 || (b[2] == 0 && b[3] == 1))
    }
}

// MARK: Opus

private func opusFormat() -> AVAudioFormat? {
    var asbd = AudioStreamBasicDescription(mSampleRate: 48_000, mFormatID: kAudioFormatOpus, mFormatFlags: 0,
                                           mBytesPerPacket: 0, mFramesPerPacket: 960, mBytesPerFrame: 0,
                                           mChannelsPerFrame: 1, mBitsPerChannel: 0, mReserved: 0)
    return AVAudioFormat(streamDescription: &asbd)
}

public final class OpusVoiceEncoder: @unchecked Sendable {
    public static let sampleRate = 48_000.0
    public static let frameSamples = 960
    /// Samples in one mesh packet: 160 ms.
    public static let packetSamples = 7_680

    public let pcmFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 48_000, channels: 1, interleaved: false)!
    private let opus: AVAudioFormat
    private let converter: AVAudioConverter

    public init?(bitRate: Int = 24_000) {
        guard let f = opusFormat(), let c = AVAudioConverter(from: pcmFormat, to: f) else { return nil }
        opus = f; converter = c
        if let rates = c.applicableEncodeBitRates?.map(\.intValue), !rates.isEmpty {
            c.bitRate = rates.min(by: { abs($0 - bitRate) < abs($1 - bitRate) })!
        }
    }

    /// Encodes mono float samples (a multiple of 960) into Opus frames.
    public func encode(_ samples: [Float]) -> [Data] {
        guard !samples.isEmpty, let input = AVAudioPCMBuffer(pcmFormat: pcmFormat, frameCapacity: AVAudioFrameCount(samples.count)) else { return [] }
        input.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer { src in input.floatChannelData![0].update(from: src.baseAddress!, count: samples.count) }
        let packets = samples.count / Self.frameSamples + 2
        let maxPacket = max(converter.maximumOutputPacketSize, 1_500)
        let out = AVAudioCompressedBuffer(format: opus, packetCapacity: AVAudioPacketCount(packets), maximumPacketSize: maxPacket)
        var fed = false
        var error: NSError?
        _ = converter.convert(to: out, error: &error) { _, status in
            if fed { status.pointee = .noDataNow; return nil }
            fed = true; status.pointee = .haveData; return input
        }
        guard error == nil, let descs = out.packetDescriptions else { return [] }
        return (0..<Int(out.packetCount)).map { i in
            let d = descs[i]
            return Data(bytes: out.data.advanced(by: Int(d.mStartOffset)), count: Int(d.mDataByteSize))
        }
    }
}

public final class OpusVoiceDecoder: @unchecked Sendable {
    public let pcmFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 48_000, channels: 1, interleaved: false)!
    private let opus: AVAudioFormat
    private let converter: AVAudioConverter

    public init?() {
        guard let f = opusFormat(), let c = AVAudioConverter(from: f, to: pcmFormat) else { return nil }
        opus = f; converter = c
    }

    /// Decodes Opus frames to 48 kHz mono float samples.
    public func decode(_ frames: [Data]) -> [Float] {
        let frames = frames.filter { !$0.isEmpty }
        guard !frames.isEmpty else { return [] }
        let total = frames.reduce(0) { $0 + $1.count }
        let input = AVAudioCompressedBuffer(format: opus, packetCapacity: AVAudioPacketCount(frames.count), maximumPacketSize: max(frames.map(\.count).max()!, 1))
        var offset = 0
        for (i, f) in frames.enumerated() {
            f.withUnsafeBytes { input.data.advanced(by: offset).copyMemory(from: $0.baseAddress!, byteCount: f.count) }
            input.packetDescriptions![i] = AudioStreamPacketDescription(mStartOffset: Int64(offset), mVariableFramesInPacket: 0, mDataByteSize: UInt32(f.count))
            offset += f.count
        }
        input.packetCount = AVAudioPacketCount(frames.count)
        input.byteLength = UInt32(total)
        guard let out = AVAudioPCMBuffer(pcmFormat: pcmFormat, frameCapacity: AVAudioFrameCount(frames.count * 960 + 960)) else { return [] }
        var fed = false
        var error: NSError?
        _ = converter.convert(to: out, error: &error) { _, status in
            if fed { status.pointee = .noDataNow; return nil }
            fed = true; status.pointee = .haveData; return input
        }
        guard error == nil, let ch = out.floatChannelData else { return [] }
        return Array(UnsafeBufferPointer(start: ch[0], count: Int(out.frameLength)))
    }
}

// MARK: H.264

public final class H264Encoder: @unchecked Sendable {
    public let width: Int32, height: Int32
    private var session: VTCompressionSession?
    private let lock = NSLock()
    private var forceKey = true
    private var frameIndex: Int64 = 0
    private var fps: Int32

    /// Called with each encoded frame as Annex B, and whether it is a keyframe.
    public var onFrame: ((Data, Bool) -> Void)?

    public init?(width: Int32, height: Int32, bitRate: Int, fps: Int32, keyframeInterval: Int32) {
        self.width = width; self.height = height; self.fps = fps
        var s: VTCompressionSession?
        let status = VTCompressionSessionCreate(allocator: nil, width: width, height: height, codecType: kCMVideoCodecType_H264,
                                                encoderSpecification: nil, imageBufferAttributes: nil, compressedDataAllocator: nil,
                                                outputCallback: nil, refcon: nil, compressionSessionOut: &s)
        guard status == noErr, let s else { return nil }
        session = s
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_ProfileLevel, value: kVTProfileLevel_H264_Baseline_AutoLevel)
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_MaxKeyFrameInterval, value: NSNumber(value: keyframeInterval))
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: NSNumber(value: fps))
        setBitRate(bitRate)
        VTCompressionSessionPrepareToEncodeFrames(s)
    }

    deinit { if let session { VTCompressionSessionInvalidate(session) } }

    public var pixelBufferPool: CVPixelBufferPool? { session.flatMap { VTCompressionSessionGetPixelBufferPool($0) } }

    public func setBitRate(_ bitRate: Int) {
        guard let session else { return }
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AverageBitRate, value: NSNumber(value: bitRate))
        // Hard cap per second, so a burst can't flood the Bluetooth link.
        let cap = [NSNumber(value: bitRate / 8 * 3 / 2), NSNumber(value: 1)] as CFArray
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_DataRateLimits, value: cap)
    }

    public func setFrameRate(_ fps: Int32) { lock.lock(); self.fps = fps; lock.unlock() }
    public func requestKeyframe() { lock.lock(); forceKey = true; lock.unlock() }

    public func encode(_ pixelBuffer: CVPixelBuffer) {
        guard let session else { return }
        lock.lock()
        let key = forceKey; forceKey = false
        let pts = CMTime(value: frameIndex, timescale: max(1, fps)); frameIndex += 1
        lock.unlock()
        let props: CFDictionary? = key ? [kVTEncodeFrameOptionKey_ForceKeyFrame: kCFBooleanTrue!] as CFDictionary : nil
        VTCompressionSessionEncodeFrame(session, imageBuffer: pixelBuffer, presentationTimeStamp: pts, duration: .invalid,
                                        frameProperties: props, infoFlagsOut: nil) { [weak self] status, _, sample in
            guard status == noErr, let sample, let self, let out = Self.annexB(sample) else { return }
            self.onFrame?(out.0, out.1)
        }
    }

    /// Waits for frames in flight (tests and shutdown).
    public func flush() { if let session { VTCompressionSessionCompleteFrames(session, untilPresentationTimeStamp: .invalid) } }

    static func annexB(_ sample: CMSampleBuffer) -> (Data, Bool)? {
        guard let block = CMSampleBufferGetDataBuffer(sample) else { return nil }
        let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[CFString: Any]]
        let key = !(attachments?.first?[kCMSampleAttachmentKey_NotSync] as? Bool ?? false)
        let start: [UInt8] = [0, 0, 0, 1]
        var out = Data()
        if key, let fmt = CMSampleBufferGetFormatDescription(sample) {
            for i in 0..<2 {
                var ptr: UnsafePointer<UInt8>?; var size = 0
                if CMVideoFormatDescriptionGetH264ParameterSetAtIndex(fmt, parameterSetIndex: i, parameterSetPointerOut: &ptr,
                                                                      parameterSetSizeOut: &size, parameterSetCountOut: nil,
                                                                      nalUnitHeaderLengthOut: nil) == noErr, let ptr {
                    out.append(contentsOf: start); out.append(ptr, count: size)
                }
            }
        }
        var length = 0; var raw: UnsafeMutablePointer<CChar>?
        guard CMBlockBufferGetDataPointer(block, atOffset: 0, lengthAtOffsetOut: nil, totalLengthOut: &length, dataPointerOut: &raw) == noErr,
              let raw else { return nil }
        let bytes = UnsafeRawPointer(raw).assumingMemoryBound(to: UInt8.self)
        var i = 0
        while i + 4 <= length {
            let n = Int(bytes[i]) << 24 | Int(bytes[i + 1]) << 16 | Int(bytes[i + 2]) << 8 | Int(bytes[i + 3])
            i += 4
            guard n > 0, i + n <= length else { break }
            out.append(contentsOf: start); out.append(bytes + i, count: n)
            i += n
        }
        return (out, key)
    }
}

public final class H264Decoder: @unchecked Sendable {
    private var sps: Data?, pps: Data?
    private var format: CMVideoFormatDescription?
    private var session: VTDecompressionSession?
    /// False until a keyframe arrives; frames before it can't be shown.
    public private(set) var synced = false

    public init() {}
    deinit { if let session { VTDecompressionSessionInvalidate(session) } }

    /// Splits Annex B into NAL units (without start codes).
    public static func nalUnits(_ data: Data) -> [Data] {
        let b = [UInt8](data)
        var starts: [(Int, Int)] = [] // (start code index, payload index)
        var i = 0
        while i + 3 <= b.count {
            if b[i] == 0 && b[i + 1] == 0 && b[i + 2] == 1 { starts.append((i > 0 && b[i - 1] == 0 ? i - 1 : i, i + 3)); i += 3 } else { i += 1 }
        }
        return starts.enumerated().map { k, s in
            let end = k + 1 < starts.count ? starts[k + 1].0 : b.count
            return Data(b[s.1..<max(s.1, end)])
        }
    }

    /// Decodes one Annex B frame. Returns nil for frames it can't show yet
    /// (no keyframe seen, or a frame went missing: call `resync`).
    public func decode(_ annexB: Data) -> CGImage? {
        var slices: [Data] = []
        var isKey = false
        for nal in Self.nalUnits(annexB) where !nal.isEmpty {
            switch nal[nal.startIndex] & 0x1F {
            case 7: if nal != sps { sps = nal; session = nil; format = nil }
            case 8: if nal != pps { pps = nal; session = nil; format = nil }
            case 5: isKey = true; slices.append(nal)
            case 1: slices.append(nal)
            default: break
            }
        }
        if isKey { synced = true }
        guard synced, !slices.isEmpty, makeSession() else { return nil }
        var avcc = Data()
        for s in slices {
            var n = UInt32(s.count).bigEndian
            withUnsafeBytes(of: &n) { avcc.append(contentsOf: $0) }
            avcc.append(s)
        }
        var block: CMBlockBuffer?
        let len = avcc.count
        guard CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: len, blockAllocator: nil,
                                                 customBlockSource: nil, offsetToData: 0, dataLength: len, flags: 0,
                                                 blockBufferOut: &block) == noErr, let block else { return nil }
        avcc.withUnsafeBytes { _ = CMBlockBufferReplaceDataBytes(with: $0.baseAddress!, blockBuffer: block, offsetIntoDestination: 0, dataLength: len) }
        var sample: CMSampleBuffer?
        var size = len
        guard CMSampleBufferCreateReady(allocator: nil, dataBuffer: block, formatDescription: format, sampleCount: 1,
                                        sampleTimingEntryCount: 0, sampleTimingArray: nil, sampleSizeEntryCount: 1,
                                        sampleSizeArray: &size, sampleBufferOut: &sample) == noErr,
              let sample, let session else { return nil }
        let box = ImageBox()
        let status = VTDecompressionSessionDecodeFrame(session, sampleBuffer: sample, flags: [], infoFlagsOut: nil) { status, _, image, _, _ in
            guard status == noErr, let image else { return }
            var cg: CGImage?
            VTCreateCGImageFromCVPixelBuffer(image, options: nil, imageOut: &cg)
            box.image = cg
        }
        VTDecompressionSessionWaitForAsynchronousFrames(session)
        if status != noErr { synced = false }
        return box.image
    }

    /// A frame went missing: wait for the next keyframe.
    public func resync() { synced = false }

    private func makeSession() -> Bool {
        if session != nil { return true }
        guard let sps, let pps else { return false }
        var fmt: CMVideoFormatDescription?
        let ok = sps.withUnsafeBytes { s in pps.withUnsafeBytes { p in
            let ptrs = [s.bindMemory(to: UInt8.self).baseAddress!, p.bindMemory(to: UInt8.self).baseAddress!]
            let sizes = [sps.count, pps.count]
            return CMVideoFormatDescriptionCreateFromH264ParameterSets(allocator: nil, parameterSetCount: 2, parameterSetPointers: ptrs,
                                                                       parameterSetSizes: sizes, nalUnitHeaderLength: 4, formatDescriptionOut: &fmt)
        } }
        guard ok == noErr, let fmt else { return false }
        let attrs = [kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_32BGRA] as CFDictionary
        var s: VTDecompressionSession?
        guard VTDecompressionSessionCreate(allocator: nil, formatDescription: fmt, decoderSpecification: nil,
                                           imageBufferAttributes: attrs, outputCallback: nil, decompressionSessionOut: &s) == noErr, let s else { return false }
        format = fmt; session = s
        return true
    }

    private final class ImageBox: @unchecked Sendable { var image: CGImage? }
}
