// Writes the variants of a benchmark clip that decide how Pine should treat
// quiet speech before it is transcribed:
//   levels in.wav out.wav [--attenuate 20] [--gain]
// `--attenuate` makes the clip that many dB quieter, as a distant speaker is,
// and `--gain` then applies the helper's own InputGain in 100 ms blocks.
import AVFoundation

let arguments = CommandLine.arguments
guard arguments.count >= 3 else {
  print("usage: levels in.wav out.wav [--attenuate dB] [--gain]")
  exit(2)
}
let input = try AVAudioFile(
  forReading: URL(fileURLWithPath: arguments[1]), commonFormat: .pcmFormatFloat32,
  interleaved: false)
var settings = input.fileFormat.settings
settings[AVFormatIDKey] = kAudioFormatLinearPCM
settings[AVLinearPCMBitDepthKey] = 16
settings[AVLinearPCMIsFloatKey] = false
var output: AVAudioFile? = try AVAudioFile(
  forWriting: URL(fileURLWithPath: arguments[2]), settings: settings,
  commonFormat: .pcmFormatFloat32, interleaved: false)
let decibels = arguments.firstIndex(of: "--attenuate").flatMap { index in
  index + 1 < arguments.count ? Float(arguments[index + 1]) : nil
}
let factor = pow(10, -(decibels ?? 0) / 20)
var gain = arguments.contains("--gain") ? InputGain() : nil
let block = AVAudioFrameCount(input.processingFormat.sampleRate / 10)
while input.framePosition < input.length,
  let buffer = AVAudioPCMBuffer(pcmFormat: input.processingFormat, frameCapacity: block)
{
  try input.read(into: buffer, frameCount: block)
  for frame in 0..<Int(buffer.frameLength) { buffer.floatChannelData![0][frame] *= factor }
  gain?.apply(to: buffer)
  try output?.write(from: buffer)
}
// The header gets its lengths when the file closes.
output = nil
