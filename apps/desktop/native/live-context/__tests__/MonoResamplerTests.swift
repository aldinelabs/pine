import AVFoundation
import Testing

@testable import pine_live_context

/// 100 ms at 48 kHz with a 440 Hz tone at each channel's amplitude.
private func buffer(_ amplitudes: [Float], interleaved: Bool = false, from: Int = 0)
  -> AVAudioPCMBuffer
{
  let format = AVAudioFormat(
    commonFormat: .pcmFormatFloat32, sampleRate: 48_000,
    channels: AVAudioChannelCount(amplitudes.count), interleaved: interleaved)!
  let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 4800)!
  buffer.frameLength = 4800
  for (channel, amplitude) in amplitudes.enumerated() {
    for frame in 0..<4800 {
      buffer.floatChannelData![channel][frame * buffer.stride] =
        amplitude * sin(Float(from + frame) * 2 * .pi * 440 / 48_000)
    }
  }
  return buffer
}

/// The level of the last of ten blocks, once the converter has settled.
private func level(_ amplitudes: [Float], interleaved: Bool = false) -> Float {
  var resampler = MonoResampler()
  var last: Float = 0
  for block in 0..<10 {
    guard
      let output = resampler.convert(
        buffer(amplitudes, interleaved: interleaved, from: block * 4800))
    else { continue }
    let samples = UnsafeBufferPointer(
      start: output.floatChannelData![0], count: Int(output.frameLength))
    last = samples.map(abs).max() ?? 0
  }
  return last
}

@Suite struct MonoResamplerTests {
  @Test func keepsAVoiceThatIsOnlyOnTheRight() {
    #expect(abs(level([0, 0.2]) - 0.2) < 0.01)
    #expect(abs(level([0, 0.2], interleaved: true) - 0.2) < 0.01)
  }

  @Test func mixesWithoutClipping() {
    #expect(abs(level([0.9, 0.9]) - 0.9) < 0.02)
  }

  @Test func leavesQuietSpeechAsQuietAsItWas() {
    #expect(abs(level([0.008]) - 0.008) < 0.001)
  }
}
