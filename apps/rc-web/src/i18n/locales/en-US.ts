import type zhCN from "./zh-CN";

export default {
  scanCode: "Scan pairing code",
  scanDescription:
    "Point the camera at the pairing code in Pine Settings → Remote Control. If you added Pine Remote to your Home Screen, scan here to save the computer in this app.",
  cameraFailed:
    "Cannot access the camera. Allow camera access in your browser or system settings, then try again.",

  pasteLink: "Paste pairing link",
  pairWithLink: "Pair",

  title: "Pine Remote",
  unsupported:
    "This browser cannot use Remote Control. Use a recent Safari or Chrome.",
  starting: "Starting…",
  pairing: "Reaching your computer…",
  confirmOnComputer: "Click Allow on your computer.",
  connecting: "Connecting to {name}…",
  handshaking: "Setting up an encrypted connection…",
  computer: "Computer",
  device: "Device",
  otherComputers: "Choose another computer",
  retry: "Try again",
  back: "Back",
  reconnect: "Reconnect",
  disconnected: "The connection to {name} was lost.",
  forget: "Remove",
  forgetTitle: "Remove “{name}”?",
  forgetDescription:
    "This device will no longer be able to reach it until you pair again.",
  cancel: "Cancel",
  emptyList:
    "No computers are paired yet. On your computer, open Pine Settings → Remote Control, click Pair a device, and scan the code or open the pairing link.",
  emptyAccountList:
    "No computers to connect to yet. In Pine on your computer, sign in with the same Aldine Account and turn on Remote control via Aldine in Settings → Remote Control. You can also scan a pairing code.",
  lastConnected: "Last connected {date}",
  expired: "This code has expired. Create a new one on your computer.",
  invalid: "This is not a Pine pairing link.",
  network:
    "Cannot reach the signaling service. Check your network and try again.",
  offline:
    "{name} is not answering. Make sure Pine is running on it with Remote control via Aldine turned on.",
  declined: "The pairing was declined on the computer.",
  unavailable:
    "The computer cannot accept devices right now. Make sure browser access is on in Pine.",
  busy: "{name} is handling another connection request, or has received too many in a short time. Try again later.",
  outdated:
    "Remote Control is paused because Pine on {name} is out of date. Update Pine on the computer, then reconnect.",
  "signed-out":
    "Remote Control is paused because Pine on {name} is not signed in to Aldine Account. Sign in on the computer, then reconnect.",
  failed: "Could not connect to the computer. Try again later.",

  signInLead: "Sign in with your Aldine Account to connect to your computers.",
  signInToPair:
    "Sign in to continue pairing. Use the same Aldine Account as Pine on the computer.",
  signInExpired: "Your sign-in has expired. Sign in again.",
  signInCancelled: "The sign-in was cancelled.",
  signingIn: "Opening Aldine Account…",
  accountUnreachable:
    "Cannot reach Aldine Account. Check your network and try again.",
  signingOut: "Signing out…",
  signOutTitle: "Sign out?",
  signOutDescription:
    "This browser will disconnect and forget its saved computers. After you sign in again, each computer has to allow it again.",
  compareCode:
    "Check that {name} shows the same number, then click Allow there.",
  online: "Online",
  notOnline: "Offline",
  notConnectedYet: "Not connected yet",
  remoteControlOff: "Remote Control is off",
  refreshDevices: "Refresh devices",
  devicesFailed: "Could not load the devices of your account. Try again later.",
  deviceRemoved:
    "This browser was removed from your account's devices, so it was signed out. Sign in again to use it.",
  tooManyDevices:
    "Your account has reached its device limit. Remove devices you no longer use, then try again.",
  clockWrong:
    "The clock on this device is wrong. Correct the system time, then try again.",

  cloudTitle: "Pine Cloud",
  cloudEntry: "Works without your computer",
  cloudSignedOut: "Sign in with your Aldine Account to open Pine in the cloud.",
  cloudSignIn: "Sign in with Aldine Account",
  cloudSignInFailed: "The sign-in was not completed. Try again.",
  cloudRefused: "This account cannot use Pine Cloud yet.",
  cloudOtherAccount: "Use another account",
  yourComputers: "Your computers",
  signOut: "Sign out",
  cloudStarting: "Starting Pine…",
  cloudOffline: "The connection was lost. Reconnecting…",
  cloudFailed: "Pine could not start. Try again in a moment.",
  cloudEmpty:
    "Your Octavo allowance is used up, so Pine cannot run in the cloud right now. Your conversations and files are kept.",
  cloudNotReady: "Pine Cloud is not ready yet.",
  cloudUnreachable:
    "Cannot reach Pine Cloud. Check your network and try again.",
  cloudChecking: "Checking…",
  cloudAsleep: "Asleep. It starts when you open it.",
  cloudStopping: "Saving and going to sleep…",
  cloudAwake: "Running",
} satisfies typeof zhCN;
