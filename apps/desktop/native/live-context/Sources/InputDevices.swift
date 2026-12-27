import CoreAudio
import Foundation

/// An audio device that can record, by its Core Audio UID, which stays the
/// same when the device is unplugged and connected again.
struct InputDevice {
  let objectID: AudioObjectID
  let uid: String
  let name: String
  let isDefault: Bool
}

/// Reads what is connected; this neither opens a device nor asks for access.
enum InputDevices {
  static func all() -> [InputDevice] {
    let system = AudioObjectID(kAudioObjectSystemObject)
    let defaultID: AudioObjectID? = value(system, kAudioHardwarePropertyDefaultInputDevice)
    return objectIDs(system, kAudioHardwarePropertyDevices).compactMap { id in
      guard
        !objectIDs(id, kAudioDevicePropertyStreams, scope: kAudioObjectPropertyScopeInput).isEmpty,
        (value(id, kAudioDevicePropertyIsHidden) ?? UInt32(0)) == 0,
        let uid = string(id, kAudioDevicePropertyDeviceUID),
        let name = string(id, kAudioObjectPropertyName)
      else { return nil }
      return InputDevice(objectID: id, uid: uid, name: name, isDefault: id == defaultID)
    }
  }

  static func emit() {
    Output.emit([
      "type": "input-devices",
      "devices": all().map { ["id": $0.uid, "name": $0.name, "default": $0.isDefault] },
    ])
  }

  private static func address(
    _ selector: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope
  ) -> AudioObjectPropertyAddress {
    AudioObjectPropertyAddress(
      mSelector: selector, mScope: scope, mElement: kAudioObjectPropertyElementMain)
  }

  private static func objectIDs(
    _ object: AudioObjectID, _ selector: AudioObjectPropertySelector,
    scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal
  ) -> [AudioObjectID] {
    var address = address(selector, scope)
    var size = UInt32(0)
    guard AudioObjectGetPropertyDataSize(object, &address, 0, nil, &size) == noErr, size > 0
    else { return [] }
    let stride = MemoryLayout<AudioObjectID>.stride
    var ids = [AudioObjectID](
      repeating: AudioObjectID(kAudioObjectUnknown), count: Int(size) / stride)
    guard AudioObjectGetPropertyData(object, &address, 0, nil, &size, &ids) == noErr
    else { return [] }
    // A device can go between the two calls.
    return Array(ids.prefix(Int(size) / stride))
  }

  private static func value(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector)
    -> UInt32?
  {
    var address = address(selector, kAudioObjectPropertyScopeGlobal)
    var value = UInt32(0)
    var size = UInt32(MemoryLayout<UInt32>.size)
    return AudioObjectGetPropertyData(object, &address, 0, nil, &size, &value) == noErr
      ? value : nil
  }

  private static func string(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector)
    -> String?
  {
    var address = address(selector, kAudioObjectPropertyScopeGlobal)
    var value: Unmanaged<CFString>?
    var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
    guard AudioObjectGetPropertyData(object, &address, 0, nil, &size, &value) == noErr
    else { return nil }
    return value?.takeRetainedValue() as String?
  }
}
