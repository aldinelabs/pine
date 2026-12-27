// pine-live-context: captures the microphone and/or system audio and either
// transcribes them on device with SpeechAnalyzer or sends the audio to Pine,
// as JSON Lines on stdout.
//
// Commands arrive as JSON Lines on stdin:
//   {"type":"start","sources":["mic","system"],"locale":"zh-CN"}
// With "audio":true nothing is transcribed; the audio goes to Pine instead,
// 16 kHz mono 16-bit samples with the time they began, in ms since the start:
//   {"type":"audio","source":"mic","t":1200,"pcm":"<base64>"}
// Such a source can be transcribed here for a while, beginning with audio of
// up to half a minute ago:
//   {"type":"transcribe","source":"mic","locale":"zh-CN","from":1200}
//   {"type":"transcribe","source":"mic","stop":true}
// "echo":true reports mic audio that is the loudspeaker's:
//   {"type":"echo","source":"mic","t0":1500,"t1":3000}
// An optional "micDevice" names the microphone by the id `--input-devices`
// prints; without it, or while it is not connected, the system's is used.
//   {"type":"pause"} {"type":"resume"} {"type":"stop"} {"type":"check"}
// While listening it also sends each source's input level 25 times a second:
//   {"type":"level","levels":{"mic":{"rms":0.021,"peak":0.134}}}
// Closing stdin stops the capture and exits, so the helper never outlives Pine.
//
// `--transcribe x.wav --locale zh-CN` transcribes one recording, prints
// one transcript and exits (FileTranscription.swift).
//
// For a terminal test, `--start --sources mic,system --locale zh-CN` starts
// at once (`--mic-device <id>` picks the microphone), `--check` prints what
// this Mac supports and `--input-devices` its microphones. `--file x.wav`
// (with `--speed 4`) plays a file into the first source instead of a device,
// `--mic-file`/`--system-file` into that source (both at once to test echo);
// `--audio` and `--echo` are the start command's fields.
import AVFoundation
import Foundation
import Speech

let protocolVersion = 1

final class Controller: @unchecked Sendable {
  private var taps: [String: SourceTap] = [:]
  /// Transcribers that left a source and still finish their last words.
  private var finishing: [Task<Void, Never>] = []
  private var captures: [String: AudioCapture] = [:]
  private var state = "idle"
  private var startedAt = Date()
  private var silenceTask: Task<Void, Never>?
  private var levelTask: Task<Void, Never>?
  private var micDevice: String?
  /// Testing: feed these files instead of devices.
  var fileInputs: [String: URL] = [:]
  var fileSpeed = 1.0
  var onFileEnd: (@Sendable () -> Void)?

  func handle(_ command: [String: Any]) async {
    switch command["type"] as? String {
    case "check": await check()
    case "start":
      let sources = (command["sources"] as? [String]) ?? ["mic"]
      let locale = (command["locale"] as? String) ?? Locale.current.identifier
      await start(
        sources: sources, localeIdentifier: locale, sendsAudio: command["audio"] as? Bool ?? false,
        reportsEcho: command["echo"] as? Bool ?? false,
        micDevice: command["micDevice"] as? String)
    case "transcribe":
      guard let source = command["source"] as? String, let tap = taps[source], tap.sendsAudio
      else { return }
      if command["stop"] as? Bool == true {
        endTranscribing(tap)
      } else {
        beginTranscribing(
          tap, localeIdentifier: (command["locale"] as? String) ?? Locale.current.identifier,
          from: (command["from"] as? NSNumber)?.intValue ?? 0)
      }
    case "pause": await pause()
    case "resume": resume()
    case "stop": await stop()
    default: Output.error("unknown_command", "Unknown command.")
    }
  }

  func check() async {
    let supported = await SpeechTranscriber.supportedLocales.map { $0.identifier(.bcp47) }
    let installed = await SpeechTranscriber.installedLocales.map { $0.identifier(.bcp47) }
    Output.emit([
      "type": "capabilities",
      "available": SpeechTranscriber.isAvailable,
      "supportedLocales": supported.sorted(),
      "installedLocales": installed.sorted(),
      "microphone": MicrophoneCapture.authorization(),
      // macOS cannot report it; silence on the system source means "not granted".
      "systemAudio": "unknown",
    ])
  }

  func start(
    sources: [String], localeIdentifier: String, sendsAudio: Bool = false,
    reportsEcho: Bool = false, micDevice: String? = nil
  ) async {
    guard state == "idle" else {
      Output.error("already_started", "A capture is already running.")
      return
    }
    guard sendsAudio || SpeechTranscriber.isAvailable else {
      Output.error("unavailable", "On-device transcription is not available on this Mac.")
      return
    }
    self.micDevice = micDevice
    state = "preparing"
    Output.status("preparing")
    var locale: Locale?
    if !sendsAudio {
      locale = await SpeechTranscriber.supportedLocale(
        equivalentTo: Locale(identifier: localeIdentifier))
      guard let locale else {
        state = "idle"
        Output.error("unsupported_locale", "Transcription does not support \(localeIdentifier).")
        return
      }
      do {
        try await installAssets(for: locale)
      } catch {
        state = "idle"
        Output.error("assets_failed", error.localizedDescription)
        return
      }
    }

    var wanted = Array(Set(sources.filter { $0 == "mic" || $0 == "system" })).sorted()
    // A file standing in for the mic (testing) needs no permission.
    let micAllowed =
      wanted.contains("mic") && fileInputs["mic"] == nil ? await microphoneAllowed() : true
    if !micAllowed {
      Output.error("permission_denied", "Microphone access is off for Pine.", source: "mic")
      wanted.removeAll { $0 == "mic" }
    }
    startedAt = Date()
    // Echo needs both sides to compare.
    let echo = reportsEcho && wanted.count == 2 ? EchoGuard() : nil
    for source in wanted {
      do {
        var pipeline: SourcePipeline?
        if let locale {
          pipeline = try await SourcePipeline.start(
            source: source, locale: locale, startedAt: startedAt)
        }
        let tap = SourceTap(
          source: source, startedAt: startedAt, sendsAudio: sendsAudio, echo: echo,
          pipeline: pipeline)
        taps[source] = tap
        let capture = try makeCapture(source)
        try capture.start { tap.append($0) }
        captures[source] = capture
      } catch let error as HelperError {
        Output.error(error.code, error.message, source: source)
      } catch {
        Output.error("capture_failed", error.localizedDescription, source: source)
      }
    }
    guard !captures.isEmpty else {
      await finishTaps()
      state = "idle"
      Output.status("stopped")
      return
    }
    state = "listening"
    Output.status(
      "listening",
      [
        "startedAt": (startedAt.timeIntervalSince1970 * 1000).rounded(),
        "sources": captures.keys.sorted(),
        "locale": locale?.identifier(.bcp47) ?? localeIdentifier,
      ])
    watchSilence()
    reportLevels()
  }

  private var filesPlaying = 0

  private func makeCapture(_ source: String) throws -> AudioCapture {
    if let url = fileInputs[source] {
      let capture = try FileCapture(url: url, speed: fileSpeed)
      filesPlaying += 1
      capture.onEnd = { [weak self] in
        guard let self else { return }
        Task { @MainActor in
          self.filesPlaying -= 1
          if self.filesPlaying == 0 { self.onFileEnd?() }
        }
      }
      return capture
    }
    return source == "mic" ? MicrophoneCapture(deviceUID: micDevice) : SystemAudioCapture()
  }

  private func installAssets(for locale: Locale) async throws {
    try await installTranscriptionAssets(for: SourcePipeline.makeTranscriber(locale: locale))
  }

  private func microphoneAllowed() async -> Bool {
    var status = MicrophoneCapture.authorization()
    if status == "undetermined" {
      Output.emit(["type": "permission", "kind": "microphone", "status": "prompting"])
      status = await MicrophoneCapture.requestAccess() ? "granted" : "denied"
    }
    Output.emit(["type": "permission", "kind": "microphone", "status": status])
    return status == "granted"
  }

  /// A system source that stays silent usually means the permission is off
  /// (or nothing plays); the app decides how to tell the user.
  private func watchSilence() {
    silenceTask?.cancel()
    silenceTask = Task { [weak self] in
      var silentFor = 0
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(1))
        guard let self, self.state == "listening", let system = self.taps["system"]
        else { continue }
        silentFor = system.takePeak() > 0 ? 0 : silentFor + 1
        if silentFor == 10 {
          Output.status("silent", ["source": "system", "seconds": silentFor])
        }
      }
    }
  }

  /// Each source's input level, 25 times a second while listening, for the
  /// app's waveform. Nothing is kept; a paused capture sends none.
  private func reportLevels() {
    levelTask?.cancel()
    levelTask = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: .milliseconds(40))
        guard let self, self.state == "listening" else { continue }
        var levels: [String: Any] = [:]
        for (source, tap) in self.taps where self.captures[source] != nil {
          let level = tap.takeLevel()
          levels[source] = ["rms": roundedLevel(level.rms), "peak": roundedLevel(level.peak)]
        }
        if !levels.isEmpty { Output.emit(["type": "level", "levels": levels]) }
      }
    }
  }

  func pause() async {
    guard state == "listening" else { return }
    for capture in captures.values { capture.stop() }
    for tap in taps.values { tap.pause() }
    // Volatile text stays pending until resume or stop: finalizing the
    // analyzer mid-stream (`finalize(through:)`) either garbles what follows
    // a resume or never returns (macOS 27.0.1).
    state = "paused"
    Output.status("paused")
  }

  func resume() {
    guard state == "paused" else { return }
    for (source, capture) in captures {
      guard let tap = taps[source] else { continue }
      tap.restart()
      do {
        try capture.start { tap.append($0) }
      } catch {
        Output.error("capture_failed", error.localizedDescription, source: source)
      }
    }
    state = "listening"
    Output.status("listening", ["startedAt": (startedAt.timeIntervalSince1970 * 1000).rounded()])
  }

  func stop() async {
    guard state == "listening" || state == "paused" else { return }
    silenceTask?.cancel()
    levelTask?.cancel()
    for capture in captures.values { capture.stop() }
    captures.removeAll()
    for tap in taps.values { tap.pause() }
    await finishTaps()
    state = "idle"
    Output.status("stopped")
  }

  private func finishTaps() async {
    for tap in taps.values { await tap.detach()?.finish() }
    taps.removeAll()
    for task in finishing { await task.value }
    finishing.removeAll()
  }

  /// Pine cannot use its transcription service for this source right now.
  /// The model may have to be downloaded first, so this waits for nothing.
  private func beginTranscribing(_ tap: SourceTap, localeIdentifier: String, from: Int) {
    endTranscribing(tap)
    let generation = tap.beginJoining()
    let startedAt = startedAt
    Task {
      do {
        guard SpeechTranscriber.isAvailable,
          let locale = await SpeechTranscriber.supportedLocale(
            equivalentTo: Locale(identifier: localeIdentifier))
        else {
          throw HelperError(
            "unsupported_locale", "Transcription does not support \(localeIdentifier).")
        }
        try await installAssets(for: locale)
        let pipeline = try await SourcePipeline.start(
          source: tap.source, idPrefix: "\(tap.source)-local\(generation)", locale: locale,
          startedAt: startedAt)
        if !tap.join(pipeline, from: from, generation: generation) { await pipeline.finish() }
      } catch let error as HelperError {
        Output.error(error.code, error.message, source: tap.source)
      } catch {
        Output.error("assets_failed", error.localizedDescription, source: tap.source)
      }
    }
  }

  private func endTranscribing(_ tap: SourceTap) {
    guard let pipeline = tap.detach() else { return }
    finishing.append(Task { await pipeline.finish() })
  }
}

/// A level to three decimals: enough for a waveform, short on the wire (a
/// Double would print as 0.54900000000000004).
func roundedLevel(_ value: Float) -> NSDecimalNumber {
  NSDecimalNumber(string: String(format: "%.3f", value.isFinite ? max(0, value) : 0))
}

func argument(_ name: String) -> String? {
  let arguments = CommandLine.arguments
  guard let index = arguments.firstIndex(of: name), index + 1 < arguments.count else { return nil }
  return arguments[index + 1]
}

signal(SIGPIPE, SIG_IGN)
let controller = Controller()
Output.emit(["type": "ready", "protocol": protocolVersion, "pid": ProcessInfo.processInfo.processIdentifier])

if CommandLine.arguments.contains("--check") {
  await controller.check()
  exit(0)
}

if CommandLine.arguments.contains("--input-devices") {
  InputDevices.emit()
  exit(0)
}

// A WeChat voice message: one file in, one transcript out.
if let file = argument("--transcribe") {
  exit(
    await FileTranscription.run(
      path: file, localeIdentifier: argument("--locale") ?? Locale.current.identifier))
}

// Testing: files stand in for devices, whether the capture starts from the
// command line or from Pine. `--file` is the first source's.
let firstSource = (argument("--sources") ?? "mic").split(separator: ",").map(String.init).sorted()
  .first ?? "mic"
for (flag, source) in [("--file", firstSource), ("--mic-file", "mic"), ("--system-file", "system")] {
  if let file = argument(flag) { controller.fileInputs[source] = URL(fileURLWithPath: file) }
}
if !controller.fileInputs.isEmpty {
  EchoGuard.audioFiles = true
  controller.fileSpeed = argument("--speed").flatMap(Double.init) ?? 1
  controller.onFileEnd = {
    Task {
      // Let the last words settle before stopping.
      try? await Task.sleep(for: .seconds(2))
      await controller.stop()
      exit(0)
    }
  }
}

let stopSignal = DispatchSource.makeSignalSource(signal: SIGINT, queue: .main)
signal(SIGINT, SIG_IGN)
stopSignal.setEventHandler {
  Task {
    await controller.stop()
    exit(0)
  }
}
stopSignal.resume()

if CommandLine.arguments.contains("--start") {
  await controller.start(
    sources: (argument("--sources") ?? "mic").split(separator: ",").map(String.init),
    localeIdentifier: argument("--locale") ?? Locale.current.identifier,
    sendsAudio: CommandLine.arguments.contains("--audio"),
    reportsEcho: CommandLine.arguments.contains("--echo"),
    micDevice: argument("--mic-device"))
  if let seconds = argument("--seconds").flatMap(Double.init) {
    Task {
      try? await Task.sleep(for: .seconds(seconds))
      await controller.stop()
      exit(0)
    }
  }
}

Task.detached {
  do {
    for try await line in FileHandle.standardInput.bytes.lines {
      guard
        let data = line.data(using: .utf8),
        let command = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
      else {
        Output.error("bad_command", "Commands are JSON objects, one per line.")
        continue
      }
      await controller.handle(command)
    }
  } catch {}
  // Pine went away (or closed stdin): never keep listening on our own.
  if !CommandLine.arguments.contains("--start") {
    await controller.stop()
    exit(0)
  }
}

// Top-level code runs on the main actor; keep it alive without blocking the
// main queue (dispatchMain() is not allowed from async top-level code).
while true { try? await Task.sleep(for: .seconds(3600)) }
