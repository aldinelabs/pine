import AppKit
import ApplicationServices

// Ported from trycua/cua's cua-driver, `key_focus_guard.rs` (MIT, Copyright (c)
// 2025 Cua AI, Inc.), introduced in https://github.com/trycua/cua/pull/4943.

/// Keeps the person's key window while a background app opens a menu.
///
/// When an app that is not in front opens a menu (a popup button, a context
/// menu), AppKit's menu tracking steals key focus. WindowServer tells the app
/// in front that it lost key focus and routes the keyboard to the menu until it
/// closes, so the person's window goes inactive and their typing goes to the
/// menu.
///
/// While the agent acts on a background app, this holds an event tap for focus
/// notices only on the app in front. When that app is told it lost key focus to
/// the guarded target, the tap drops the notice and the theft is released by
/// its id. The menu stays open and works through accessibility.
///
/// Only the thief learns a theft's id, and ids come from one session-wide
/// counter. After the theft is seen, the server steals and releases key focus
/// itself, which takes the next id, and then releases the newest live theft
/// below it. By then the menu already has the keyboard, so this costs the
/// person nothing. The target would close its menu on being told of the
/// server's own theft, so a second tap hides that notice from it.
///
/// Anything missing (the private calls, the tap) leaves the action as it was.
/// `COMPUTER_USE_KEY_FOCUS_GUARD=0` turns the guard off.
final class KeyFocusGuard: @unchecked Sendable {
    static let shared = KeyFocusGuard()

    /// How long a target stays guarded after an action: AppKit opens a pressed
    /// popup's menu shortly after the press returns.
    static let tail: TimeInterval = 3
    /// How long the target's tap hides the server's own theft.
    static let lookupWindow: TimeInterval = 0.5
    /// Longest wait for the menu's window before releasing the theft. Released
    /// earlier, AppKit raises the target's window along with its menu.
    static let menuWait: TimeInterval = 0.15
    /// Older ids tried after the newest, in case another app stole in between.
    static let idSlack: Int32 = 3
    /// A mouse press or modifier change this recent means the person may have
    /// switched to the target themselves.
    static let userSwitchWindow: TimeInterval = 1

    /// The focus notice WindowServer sends an app, and its fields.
    static let noticeType: UInt32 = 21
    static let lostKeyFocus: Int64 = 0x4000
    static let subtypeField = CGEventField(rawValue: 64)
    static let thiefField = CGEventField(rawValue: 73)

    enum Notice { case pass, dropOwn, releaseAndDrop }

    static func classify(type: UInt32, subtype: Int64, thief: Int64, own: pid_t, guarded: (pid_t) -> Bool) -> Notice {
        guard type == noticeType, subtype == lostKeyFocus, let thief = pid_t(exactly: thief) else { return .pass }
        if thief == own { return .dropOwn }
        return guarded(thief) ? .releaseAndDrop : .pass
    }

    /// Release the newest live theft older than `own`; `release` returns 0 for
    /// an id that was live.
    static func releaseNewest(below own: Int32, _ release: (Int32) -> Int32) -> Bool {
        (1...(idSlack + 1)).contains { back in
            let id = own &- back
            return id != 0 && release(id) == 0
        }
    }

    private final class Tap {
        let pid: pid_t
        var port: CFMachPort?
        var runLoop: CFRunLoop?
        init(pid: pid_t) { self.pid = pid }

        func stop() {
            if let port { CGEvent.tapEnable(tap: port, enable: false) }
            if let runLoop { CFRunLoopStop(runLoop) }
        }
    }

    private let lock = NSLock()
    private var frontTap: Tap?
    private var targetTaps: [pid_t: Tap] = [:]
    /// Guarded target and when its guard ends.
    private var guarded: [pid_t: Date] = [:]
    private var lookupUntil = Date.distantPast

    private init() {}

    /// Guard the person's key focus while the agent acts on `target`. Never
    /// moves key focus itself.
    func protect(_ target: pid_t) {
        guard !envFlagDisabled("KEY_FOCUS_GUARD"), SkyLight.keyFocusTheftAvailable,
              let front = SkyLight.frontPid(), front != target, front != getpid(),
              // A panel that took the keyboard without activating (Spotlight)
              // holds it instead of the app in front; leave that alone.
              SkyLight.keyFocusPid() == front
        else { return }
        lock.withLock { guarded[target] = Date().addingTimeInterval(Self.tail) }
        scheduleTeardown()
        guard ensureFrontTap(front) else { return }
        ensureTargetTap(target)
    }

    /// Stop guarding. Called when the server itself brings an app forward: key
    /// focus moving to it is then intended.
    func standDown() {
        lock.withLock { guarded = [:] }
    }

    private func isGuarded(_ pid: pid_t) -> Bool {
        guard lock.withLock({ (guarded[pid] ?? .distantPast) > Date() }) else { return false }
        // The target came to the front, by itself or because the person
        // switched to it: that is no menu, and it needs its key window.
        return SkyLight.frontPid() != pid && !Self.userMaySwitch()
    }

    static func userMaySwitch() -> Bool {
        [CGEventType.leftMouseDown, .rightMouseDown, .flagsChanged].contains {
            CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: $0) < userSwitchWindow
        }
    }

    // MARK: Notices

    /// On the app in front.
    fileprivate func frontNotice(_ type: CGEventType, _ event: CGEvent) -> CGEvent? {
        if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
            if let port = lock.withLock({ frontTap?.port }) { CGEvent.tapEnable(tap: port, enable: true) }
            return event
        }
        guard let (subtype, thief) = Self.fields(event) else { return event }
        switch Self.classify(type: type.rawValue, subtype: subtype, thief: thief, own: getpid(), guarded: isGuarded) {
        case .pass:
            return event
        case .dropOwn:
            return nil
        case .releaseAndDrop:
            let target = pid_t(thief)
            DispatchQueue.global(qos: .userInteractive).async { self.release(target) }
            return nil
        }
    }

    /// On a guarded target: hide only the server's own theft, and only while it
    /// looks up an id.
    fileprivate func targetNotice(_ type: CGEventType, _ event: CGEvent) -> CGEvent? {
        if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
            let ports = lock.withLock { targetTaps.values.compactMap(\.port) }
            for port in ports { CGEvent.tapEnable(tap: port, enable: true) }
            return event
        }
        guard lock.withLock({ lookupUntil > Date() }), let (subtype, thief) = Self.fields(event) else { return event }
        let notice = Self.classify(type: type.rawValue, subtype: subtype, thief: thief, own: getpid()) { _ in false }
        return notice == .dropOwn ? nil : event
    }

    private static func fields(_ event: CGEvent) -> (Int64, Int64)? {
        guard let subtypeField, let thiefField else { return nil }
        return (event.getIntegerValueField(subtypeField), event.getIntegerValueField(thiefField))
    }

    private func release(_ target: pid_t) {
        _ = waitUntil(Self.menuWait) { menuOpen(in: target) }
        // It came to the front meanwhile: the keyboard is rightly its own.
        if SkyLight.frontPid() == target { return }
        lock.withLock { lookupUntil = Date().addingTimeInterval(Self.lookupWindow) }
        guard let own = SkyLight.stealKeyFocus() else { return }
        _ = SkyLight.releaseKeyFocus(own)
        if !Self.releaseNewest(below: own, SkyLight.releaseKeyFocus) {
            fputs("munim-computer-use: could not hand key focus back after a background menu opened\n", stderr)
        }
    }

    // MARK: Taps

    private func ensureFrontTap(_ pid: pid_t) -> Bool {
        if lock.withLock({ frontTap?.pid == pid }) { return true }
        let tap = Self.start(pid) { _, type, event, _ in
            KeyFocusGuard.shared.frontNotice(type, event).map { Unmanaged.passUnretained($0) }
        }
        let old = lock.withLock { () -> Tap? in
            defer { frontTap = tap }
            return frontTap
        }
        old?.stop()
        return tap != nil
    }

    private func ensureTargetTap(_ pid: pid_t) {
        if lock.withLock({ targetTaps[pid] != nil }) { return }
        guard let tap = Self.start(pid, { _, type, event, _ in
            KeyFocusGuard.shared.targetNotice(type, event).map { Unmanaged.passUnretained($0) }
        }) else { return }
        lock.withLock { targetTaps.updateValue(tap, forKey: pid) }?.stop()
    }

    /// Tap `pid`'s focus notices, and nothing else it receives, on a thread of
    /// its own.
    private static func start(_ pid: pid_t, _ callback: @escaping CGEventTapCallBack) -> Tap? {
        let tap = Tap(pid: pid)
        let ready = DispatchSemaphore(value: 0)
        let thread = Thread {
            guard let port = CGEvent.tapCreateForPid(
                pid: pid, place: .headInsertEventTap, options: .defaultTap,
                eventsOfInterest: CGEventMask(1) << CGEventMask(noticeType), callback: callback, userInfo: nil)
            else {
                ready.signal()
                return
            }
            let source = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, port, 0)
            tap.runLoop = CFRunLoopGetCurrent()
            tap.port = port
            CFRunLoopAddSource(CFRunLoopGetCurrent(), source, .commonModes)
            CGEvent.tapEnable(tap: port, enable: true)
            ready.signal()
            CFRunLoopRun()
            CFMachPortInvalidate(port)
        }
        thread.name = "key-focus-guard"
        thread.start()
        guard ready.wait(timeout: .now() + 1) == .success, tap.port != nil else {
            tap.stop()
            return nil
        }
        return tap
    }

    /// Keep no tap on anyone's app between actions.
    private func scheduleTeardown() {
        DispatchQueue.global().asyncAfter(deadline: .now() + Self.tail + 1) { [self] in
            let idle = lock.withLock { () -> [Tap] in
                guarded = guarded.filter { $0.value > Date() }
                var idle = targetTaps.filter { guarded[$0.key] == nil }.map(\.value)
                targetTaps = targetTaps.filter { guarded[$0.key] != nil }
                if guarded.isEmpty, let frontTap {
                    idle.append(frontTap)
                    self.frontTap = nil
                }
                return idle
            }
            idle.forEach { $0.stop() }
        }
    }
}

// MARK: - Key focus, as WindowServer has it

extension SkyLight {
    private typealias ConnectionFn = @convention(c) () -> UInt32
    private typealias StealFn = @convention(c) (UInt32, UInt32, UnsafeMutablePointer<Int32>) -> Int32
    private typealias ReleaseFn = @convention(c) (Int32) -> Int32
    private typealias GetKeyFocusFn = @convention(c) (UnsafeMutableRawPointer, UnsafeMutableRawPointer) -> Int32

    private static let mainConnection: ConnectionFn? = load("SLSMainConnectionID", skyHandle)
    private static let stealFn: StealFn? = load("SLPSStealKeyFocusReturningID", skyHandle)
    private static let releaseFn: ReleaseFn? = load("SLPSReleaseKeyFocusWithID", skyHandle)
    private static let getKeyFocus: GetKeyFocusFn? = load("SLPSGetKeyFocusProcess", skyHandle)

    static var keyFocusTheftAvailable: Bool {
        mainConnection != nil && stealFn != nil && releaseFn != nil && getKeyFocus != nil
    }

    private static func pid(ofPSN psn: [UInt8]) -> pid_t? {
        guard let getProcessPID, psn.contains(where: { $0 != 0 }) else { return nil }
        var pid: pid_t = 0
        let found = psn.withUnsafeBufferPointer { getProcessPID(UnsafeRawPointer($0.baseAddress!), &pid) == noErr }
        return found && pid > 0 ? pid : nil
    }

    /// The process that gets the keyboard: normally the one in front, or a
    /// menu or panel that took it. Nil when WindowServer will not say.
    static func keyFocusPid() -> pid_t? {
        guard let getKeyFocus else { return nil }
        var psn = [UInt8](repeating: 0, count: 8)
        var connection = [UInt64](repeating: 0, count: 2)
        let answered = psn.withUnsafeMutableBytes { p in
            connection.withUnsafeMutableBytes { c in getKeyFocus(p.baseAddress!, c.baseAddress!) == 0 }
        }
        return answered ? pid(ofPSN: psn) : nil
    }

    /// The process in front now. `NSWorkspace` learns of a change only later.
    static func frontPid() -> pid_t? {
        guard let getFrontProcess else { return nil }
        var psn = [UInt8](repeating: 0, count: 8)
        let answered = psn.withUnsafeMutableBytes { getFrontProcess($0.baseAddress!) == 0 }
        return answered ? pid(ofPSN: psn) : nil
    }

    /// Steal key focus for this process, as AppKit does for a menu, and return
    /// the theft's id.
    fileprivate static func stealKeyFocus() -> Int32? {
        guard let mainConnection, let stealFn else { return nil }
        var id: Int32 = 0
        return stealFn(mainConnection(), 0xC80, &id) == 0 && id != 0 ? id : nil
    }

    fileprivate static func releaseKeyFocus(_ id: Int32) -> Int32 {
        releaseFn?(id) ?? -1
    }
}

// MARK: - Chromium

/// Whether `pid` draws its pages with Chromium (a browser, Electron, CEF): its
/// bundle carries a framework with Chromium's interface images.
func isChromiumApp(_ pid: pid_t) -> Bool {
    guard let bundle = NSRunningApplication(processIdentifier: pid)?.bundleURL else { return false }
    return isChromiumBundle(bundle)
}

func isChromiumBundle(_ bundle: URL) -> Bool {
    let frameworks = bundle.appendingPathComponent("Contents/Frameworks")
    let names = (try? FileManager.default.contentsOfDirectory(atPath: frameworks.path)) ?? []
    return names.contains {
        $0.hasSuffix(".framework") && FileManager.default.fileExists(
            atPath: frameworks.appendingPathComponent($0).appendingPathComponent("Resources/chrome_100_percent.pak").path)
    }
}
