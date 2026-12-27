import Foundation

/// Keeps the other side's voice from turning up twice. When the Mac plays a
/// call through its speakers, the mic hears it again a little later; mic
/// audio whose loudness follows the system audio's (normalized
/// cross-correlation of 10 ms envelopes, 0–300 ms behind, at least 0.8) is
/// echo, which Pine is told so that it can leave those words out.
final class EchoGuard: @unchecked Sendable {
  private let lock = NSLock()
  private struct Envelope {
    /// Frame index (10 ms of uptime) of `values[0]`.
    var start = 0
    var values: [Float] = []
    var remainder: [Float] = []
    /// The source's sample index at frame `origin`; frames count samples
    /// from there, so timing follows the audio, not callback jitter.
    var originSample = 0
    var origin = 0
  }
  private var envelopes: [String: Envelope] = [:]
  private static let keep = 2000
  /// Testing with `--file`: the sources play together, at any speed.
  nonisolated(unsafe) static var audioFiles = false

  /// Called on the capture thread with 16 kHz audio, its first sample's
  /// index and when it began.
  func push(_ source: String, samples: UnsafeBufferPointer<Float>, sample: Int, at wall: Double) {
    lock.lock()
    defer { lock.unlock() }
    var envelope = envelopes[source] ?? Envelope()
    let frame = Int((wall * 100).rounded())
    let counted = envelope.origin + (sample - envelope.originSample) / 160
    // Device clocks drift a little; resync when they are half a second
    // apart (never for test files, which may play faster than real time).
    let drifted = !Self.audioFiles && abs(frame - counted) > 50
    if envelope.values.isEmpty || drifted
      || sample != envelope.originSample + (envelope.start - envelope.origin + envelope.values.count) * 160
        + envelope.remainder.count
    {
      // A gap (pause, device change) or drift: start over from here.
      envelope = Envelope(start: frame, originSample: sample, origin: frame)
    }
    envelope.remainder.append(contentsOf: samples)
    var index = 0
    while envelope.remainder.count - index >= 160 {
      var sum: Float = 0
      for i in index..<(index + 160) { sum += envelope.remainder[i] * envelope.remainder[i] }
      envelope.values.append(sqrt(sum / 160))
      index += 160
    }
    envelope.remainder.removeFirst(index)
    if envelope.values.count > Self.keep {
      let excess = envelope.values.count - Self.keep
      envelope.values.removeFirst(excess)
      envelope.start += excess
    }
    envelopes[source] = envelope
  }

  /// The mic frame of one of its samples.
  private func micFrame(_ sample: Int) -> Int? {
    guard let mic = envelopes["mic"] else { return nil }
    return mic.origin + (sample - mic.originSample) / 160
  }

  /// The best correlation of mic samples [from, to) with the system audio
  /// shortly before, or nil when the system was quiet.
  func echo(from: Int, to: Int) -> Float? {
    lock.lock()
    defer { lock.unlock() }
    guard let mic = envelopes["mic"], let system = envelopes["system"],
      let a = micFrame(from), let b = micFrame(to)
    else { return nil }
    guard b - a >= 50, a >= mic.start, b <= mic.start + mic.values.count else { return nil }
    let micValues = mic.values[(a - mic.start)..<(b - mic.start)].map { log(1e-4 + $0) }
    var best: Float = -1
    var active = 0
    // The system tap hears audio before the speakers play it; allow a
    // little jitter the other way.
    for lag in -5...30 {
      let s0 = a - lag - system.start
      let s1 = b - lag - system.start
      guard s0 >= 0, s1 <= system.values.count else { continue }
      let slice = system.values[s0..<s1]
      active = max(active, slice.filter { $0 > 0.005 }.count)
      best = max(best, correlation(micValues, slice.map { log(1e-4 + $0) }))
    }
    guard active * 10 >= (b - a) * 4 else { return nil }
    return best
  }

  /// Judged up to here, in mic samples.
  private var judged: Int?
  private static let hop = 24_000
  private static let window = 48_000
  /// The system audio of the same moment may arrive a little later.
  private static let margin = 8_000

  /// Looks at each 1.5 s of new mic audio, with up to 1.5 s before it for
  /// context, and returns those that are echo, as sample ranges.
  func newEchoes(final: Bool = false) -> [(from: Int, to: Int)] {
    var found: [(from: Int, to: Int)] = []
    while let (from, cut, first) = nextHop(final: final) {
      if isAudible(from: from, to: cut),
        let best = echo(from: max(first, cut - Self.window), to: cut), best >= 0.8
      {
        found.append((from, cut))
      }
      lock.withLock { judged = cut }
    }
    return found
  }

  private func nextHop(final: Bool) -> (from: Int, cut: Int, first: Int)? {
    lock.withLock {
      guard let mic = envelopes["mic"], envelopes["system"] != nil else { return nil }
      let first = mic.originSample + (mic.start - mic.origin) * 160
      let end = first + mic.values.count * 160
      let from = max(judged ?? first, first)
      let cut = min(from + Self.hop, final ? end : end - Self.margin)
      guard cut - from >= (final ? Self.hop / 3 : Self.hop) else { return nil }
      return (from, cut, first)
    }
  }

  private func isAudible(from: Int, to: Int) -> Bool {
    lock.withLock {
      guard let mic = envelopes["mic"], let a = micFrame(from), let b = micFrame(to) else {
        return false
      }
      let values = mic.values[max(0, a - mic.start)..<min(mic.values.count, b - mic.start)]
      return values.filter { $0 > 0.0005 }.count * 5 >= values.count
    }
  }

  private func correlation(_ x: [Float], _ y: [Float]) -> Float {
    let n = Float(x.count)
    let mx = x.reduce(0, +) / n
    let my = y.reduce(0, +) / n
    var sxy: Float = 0
    var sxx: Float = 0
    var syy: Float = 0
    for i in x.indices {
      let dx = x[i] - mx
      let dy = y[i] - my
      sxy += dx * dy
      sxx += dx * dx
      syy += dy * dy
    }
    return sxx > 0 && syy > 0 ? sxy / sqrt(sxx * syy) : 0
  }
}
