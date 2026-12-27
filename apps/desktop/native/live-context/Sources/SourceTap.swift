import AVFoundation
import Foundation

/// How loud a source is, every 16th sample.
struct LevelMeter {
  private var peak: Float = 0
  private var squares: Double = 0
  private var samples = 0
  private var levelPeak: Float = 0
  private var last: (rms: Float, peak: Float) = (0, 0)

  mutating func add(_ buffer: AVAudioPCMBuffer) {
    guard let channels = buffer.floatChannelData else { return }
    let frames = Int(buffer.frameLength)
    for channel in 0..<Int(buffer.format.channelCount) {
      for frame in stride(from: 0, to: frames, by: 16) {
        let sample = channels[channel][frame]
        let magnitude = abs(sample)
        peak = max(peak, magnitude)
        levelPeak = max(levelPeak, magnitude)
        squares += Double(sample * sample)
        samples += 1
      }
    }
  }

  /// RMS and peak (0…1) since the last call. Buffers arrive less often than
  /// levels are read, so a read between two buffers repeats the last level
  /// instead of dropping to silence.
  mutating func takeLevel() -> (rms: Float, peak: Float) {
    if samples > 0 {
      last = (Float((squares / Double(samples)).squareRoot()), min(1, levelPeak))
    }
    squares = 0
    samples = 0
    levelPeak = 0
    return last
  }

  /// The loudest sample since the last call; 0 means silence (or no access).
  mutating func takePeak() -> Float {
    defer { peak = 0 }
    return peak
  }

  mutating func restart() { last = (0, 0) }
}

/// Any input as 16 kHz mono, otherwise as it was heard: no gain and no noise
/// reduction. The transcription service is made for raw audio, quiet and
/// noisy speech included (docs/live-context.md §3.3). Channels are mixed,
/// as AVAudioConverter by itself keeps only the first; one that never
/// carries sound does not make the others quieter.
struct MonoResampler {
  static let format = AVAudioFormat(
    commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)!
  private var converter: AVAudioConverter?
  private var heard: Set<Int> = []
  private var inputFormat: AVAudioFormat?

  mutating func convert(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
    if inputFormat != buffer.format {
      inputFormat = buffer.format
      converter = nil
      heard = []
    }
    let input = mixed(buffer) ?? buffer
    if converter == nil {
      converter = AVAudioConverter(from: input.format, to: Self.format)
      converter?.sampleRateConverterQuality = AVAudioQuality.high.rawValue
    }
    let ratio = Self.format.sampleRate / input.format.sampleRate
    let capacity = AVAudioFrameCount((Double(input.frameLength) * ratio).rounded(.up)) + 32
    guard let converter,
      let output = AVAudioPCMBuffer(pcmFormat: Self.format, frameCapacity: capacity)
    else { return nil }
    var supplied = false
    let status = converter.convert(to: output, error: nil) { _, outStatus in
      if supplied {
        outStatus.pointee = .noDataNow
        return nil
      }
      supplied = true
      outStatus.pointee = .haveData
      return input
    }
    return status == .error || output.frameLength == 0 ? nil : output
  }

  private mutating func mixed(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
    let channels = Int(buffer.format.channelCount)
    guard channels > 1, let input = buffer.floatChannelData,
      let format = AVAudioFormat(
        standardFormatWithSampleRate: buffer.format.sampleRate, channels: 1),
      let output = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: buffer.frameLength),
      let mono = output.floatChannelData?[0]
    else { return nil }
    let frames = Int(buffer.frameLength)
    let stride = buffer.stride
    output.frameLength = buffer.frameLength
    for channel in 0..<channels where !heard.contains(channel) {
      if (0..<frames).contains(where: { abs(input[channel][$0 * stride]) > 1e-4 }) {
        heard.insert(channel)
      }
    }
    let scale = 1 / Float(max(1, heard.count))
    for frame in 0..<frames {
      var sum: Float = 0
      for channel in heard { sum += input[channel][frame * stride] }
      mono[frame] = sum * scale
    }
    return output
  }
}

/// One source's audio on its way: to the on-device transcriber, to Pine as
/// 16 kHz samples (`audio`), and to the echo check, as the capture asks.
final class SourceTap: @unchecked Sendable {
  let source: String
  /// Sends the audio to Pine, and keeps the last half minute of it so that a
  /// transcriber that joins later can begin with what was just said.
  let sendsAudio: Bool
  private let echo: EchoGuard?
  private let startedAt: Date
  private let lock = NSLock()
  private var meter = LevelMeter()
  private var pipeline: SourcePipeline?
  /// Raised with every `beginJoining` and `detach`, which outdate a joiner.
  private var generation = 0

  static let sampleRate = 16_000
  private static let chunk = 1_600
  private static let keptChunks = 300
  private var resampler = MonoResampler()
  /// The next sample's place on the capture timeline.
  private var nextSample = 0
  private var pending: [Float] = []
  private var kept: [(sample: Int, samples: [Float])] = []

  init(
    source: String, startedAt: Date, sendsAudio: Bool = false, echo: EchoGuard? = nil,
    pipeline: SourcePipeline? = nil
  ) {
    self.source = source
    self.startedAt = startedAt
    self.sendsAudio = sendsAudio
    self.echo = echo
    self.pipeline = pipeline
  }

  /// Called on the capture thread. The buffer may not outlive this call.
  func append(_ buffer: AVAudioPCMBuffer) {
    lock.lock()
    defer { lock.unlock() }
    guard buffer.frameLength > 0 else { return }
    meter.add(buffer)
    guard sendsAudio || echo != nil || source == "system" else {
      pipeline?.append(buffer)
      return
    }
    let duration = Double(buffer.frameLength) / buffer.format.sampleRate
    let began = Int(
      (Date().timeIntervalSince(startedAt) - duration) * Double(Self.sampleRate))
    // Callbacks come a little early or late; only a gap (a pause, a device
    // that went away) moves the audio on the timeline.
    if began - nextSample > Self.sampleRate * 3 / 10 {
      flush()
      nextSample = began
    }
    guard let mono = resampler.convert(buffer), let channel = mono.floatChannelData?[0]
    else { return }
    let samples = Array(UnsafeBufferPointer(start: channel, count: Int(mono.frameLength)))
    pipeline?.append(mono, at: Double(nextSample) / Double(Self.sampleRate))
    if let echo {
      samples.withUnsafeBufferPointer {
        echo.push(
          source, samples: $0, sample: nextSample,
          at: ProcessInfo.processInfo.systemUptime - duration)
      }
      if source == "mic" { report(echo.newEchoes()) }
    }
    nextSample += samples.count
    guard sendsAudio else { return }
    pending.append(contentsOf: samples)
    while pending.count >= Self.chunk { send(Self.chunk) }
  }

  /// The first `count` pending samples, to Pine and into what is kept.
  private func send(_ count: Int) {
    let samples = Array(pending.prefix(count))
    let sample = nextSample - pending.count
    pending.removeFirst(count)
    kept.append((sample, samples))
    if kept.count > Self.keptChunks { kept.removeFirst(kept.count - Self.keptChunks) }
    let pcm = samples.map { Int16(max(-32768, min(32767, ($0 * 32768).rounded()))).littleEndian }
    Output.emit([
      "type": "audio", "source": source, "t": milliseconds(sample),
      "pcm": pcm.withUnsafeBytes { Data($0) }.base64EncodedString(),
    ])
  }

  private func flush() {
    if !pending.isEmpty { send(pending.count) }
  }

  private func report(_ echoes: [(from: Int, to: Int)]) {
    for echo in echoes {
      Output.emit([
        "type": "echo", "source": source, "t0": milliseconds(echo.from),
        "t1": milliseconds(echo.to),
      ])
    }
  }

  private func milliseconds(_ sample: Int) -> Int { sample * 1000 / Self.sampleRate }

  // MARK: A transcriber that joins later

  func beginJoining() -> Int {
    lock.withLock {
      generation += 1
      return generation
    }
  }

  /// Hands the audio kept since `from` (ms) and all that follows to the
  /// transcriber. False when it is no longer wanted.
  func join(_ pipeline: SourcePipeline, from: Int, generation: Int) -> Bool {
    lock.withLock {
      guard generation == self.generation else { return false }
      for (sample, samples) in kept + [(nextSample - pending.count, pending)]
      where !samples.isEmpty && milliseconds(sample) >= from {
        guard
          let buffer = AVAudioPCMBuffer(
            pcmFormat: MonoResampler.format, frameCapacity: AVAudioFrameCount(samples.count))
        else { continue }
        buffer.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer {
          buffer.floatChannelData![0].update(from: $0.baseAddress!, count: samples.count)
        }
        pipeline.append(buffer, at: Double(sample) / Double(Self.sampleRate))
      }
      self.pipeline = pipeline
      return true
    }
  }

  func detach() -> SourcePipeline? {
    lock.withLock {
      generation += 1
      defer { pipeline = nil }
      return pipeline
    }
  }

  // MARK: Capture

  func takeLevel() -> (rms: Float, peak: Float) { lock.withLock { meter.takeLevel() } }
  func takePeak() -> Float { lock.withLock { meter.takePeak() } }

  /// The capture paused or ends: nothing more comes for now.
  func pause() {
    lock.withLock {
      flush()
      if source == "mic", let echo { report(echo.newEchoes(final: true)) }
    }
  }

  /// A restarted capture starts a new stream of buffers.
  func restart() {
    lock.withLock {
      resampler = MonoResampler()
      meter.restart()
      pipeline?.resetConverter()
    }
  }
}
