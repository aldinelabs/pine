export const GET_REMOTE_CONTROL_CHANNEL = "remote-control:get";
export const SET_REMOTE_CONTROL_ENABLED_CHANNEL = "remote-control:set-enabled";
export const START_REMOTE_PAIRING_CHANNEL = "remote-control:start-pairing";
export const CANCEL_REMOTE_PAIRING_CHANNEL = "remote-control:cancel-pairing";
export const RENAME_REMOTE_DEVICE_CHANNEL = "remote-control:rename-device";
export const REMOVE_REMOTE_DEVICE_CHANNEL = "remote-control:remove-device";
export const REMOTE_CONTROL_CHANGED_CHANNEL = "remote-control:changed";
export const MAX_REMOTE_DEVICE_NAME_LENGTH = 100;

export interface RemoteDevice {
  id: string;
  name: string;
  pairedAt: number;
  lastSeenAt?: number;
  online: boolean;
}

/** What the settings page shows about devices that control this computer. */
export interface RemoteStatus {
  enabled: boolean;
  /** Present while a QR code is waiting to be scanned. */
  pairing?: { url: string; expiresAt: number; fingerprint: string };
  devices: RemoteDevice[];
  /** Devices reach Pine through the local web server, so it must be running. */
  webAccessOn: boolean;
  /**
   * Present while Remote Control is on but paused, because this Pine is a big
   * release behind the remote page. Updating Pine ends it.
   */
  outdated?: { installedVersion: string; pageVersion: string };
  /**
   * Present while Remote Control needs an Aldine Account and nobody is signed
   * in to one. It cannot be turned on then, and is paused if it is on.
   */
  needsAccount?: true;
  /** It went off because this device was taken out of the account. */
  takenOut?: true;
}

export interface RenameRemoteDeviceRequest {
  id: string;
  name: string;
}

export const DEFAULT_REMOTE_STATUS: RemoteStatus = {
  enabled: false,
  devices: [],
  webAccessOn: false,
};
