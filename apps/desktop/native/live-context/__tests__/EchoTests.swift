import Foundation
import Testing

@testable import pine_live_context

/// Speech-like loudness: a tone whose level changes every 80 ms.
private func babble(seconds: Double, seed: UInt64) -> [Float] {
  var state = seed
  var level: Float = 0
  return (0..<Int(seconds * 16000)).map { index in
    if index % 1280 == 0 {
      state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
      level = Float(state >> 40 & 0xFF) / 255 * 0.3
    }
    return level * sin(Float(index) * 0.17)
  }
}

private func echoes(mic: [Float], system: [Float]) -> [(from: Int, to: Int)] {
  let echo = EchoGuard()
  var found: [(from: Int, to: Int)] = []
  for start in stride(from: 0, to: min(mic.count, system.count) - 1600, by: 1600) {
    for (source, audio) in [("system", system), ("mic", mic)] {
      audio[start..<(start + 1600)].withUnsafeBufferPointer {
        echo.push(source, samples: $0, sample: start, at: Double(start) / 16000)
      }
    }
    found += echo.newEchoes()
  }
  return found + echo.newEchoes(final: true)
}

@Suite struct EchoTests {
  @Test func findsTheLoudspeakerInTheMicrophone() {
    let system = babble(seconds: 9, seed: 7)
    // 100 ms later and quieter.
    let mic = [Float](repeating: 0, count: 1600) + system.map { $0 * 0.3 }
    let found = echoes(mic: mic, system: system)
    let covered = found.reduce(0) { $0 + $1.to - $1.from }
    #expect(covered > 5 * 16000)
  }

  @Test func leavesOtherVoicesAlone() {
    let found = echoes(mic: babble(seconds: 9, seed: 7), system: babble(seconds: 9, seed: 99))
    #expect(found.isEmpty)
  }

  @Test func leavesTheMicrophoneAloneWhileTheMacIsQuiet() {
    let found = echoes(
      mic: babble(seconds: 6, seed: 7), system: [Float](repeating: 0, count: 6 * 16000))
    #expect(found.isEmpty)
  }
}
