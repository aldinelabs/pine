## Settings sync

The signed-in Aldine Account of this user has this as well. It goes away when
the account signs out or no longer has it.

- Footer line in the left sidebar: the line for updates of Pine is about sync
  first (see Sync below): "Sync needs you" or another problem, "Unlock to
  sync", "Choose which settings to use" or "Syncing". All but "Syncing" and
  the update are amber. Clicking it opens the Sync dialog, which says more
  about it and has "Sync settings". When the account's settings differ from
  this device's it offers "Choose" and "Don't sync".
- Sync, a page of Pine Settings after Projects: "Sync settings" (on by
  default) makes appearance,
  language, user profile, model choices and agent switches follow the Aldine
  Account, and shows when they last synced; a change from another device shows
  at once. API keys, the microphone, the proxy and folder locations stay on
  each device. If the account already has settings that differ, nothing is
  replaced and sync waits: the sidebar's sync line says "Choose which settings
  to use", and its dialog's "Choose" button, or this switch, lists them and
  asks "Use the account's" or "Use this device's"; the other set is replaced.
  Closing the list changes nothing. An answer to "New default settings
  available" (see Agent above) counts on every device that syncs. Once turned off, sync stays off on this
  device. A spinner beside the switch shows while it is being changed.
- "Private mode", on the same page: what syncs is always
  encrypted before upload; without it Aldine keeps the key, so signing in on
  a new device is enough. "Turn on" (available once something syncs) explains it, shows a recovery code once, asks for the code to be typed
  back, then encrypts everything again and uploads it. If the recovery code
  and every unlocked device are lost, nobody can open the data again,
  including Aldine. With it on, the page lists the ways to unlock (each
  device, the recovery code and any passkeys). "Add passkey" opens a page of
  Aldine Account in the browser: choose or create a passkey there, then type
  the code the page shows into its request on this page and choose
  "Approve". Some browsers and password managers cannot do this; the page
  says so. A passkey's trash button only stops that passkey from unlocking.
  The trash button beside another device
  removes it, for one that was lost: Pine explains it, shows a new recovery
  code (the old one stops working), asks for it to be typed back, then
  encrypts everything again with a new key. Other devices stay unlocked; the
  removed one keeps what it has and stays signed in. If the device that
  began goes offline or quits, another unlocked one goes on by itself after
  about ten minutes without progress. The page also
  lists requests from other devices: type the code that device shows and choose
  "Approve", or "Refuse". On a locked device the
  page takes the recovery code, "Ask another device", which shows a code to
  type on an unlocked device within 15 minutes, or, once a passkey was added,
  "Unlock with a passkey", which opens a page in the browser that asks for
  that code and the passkey. In a browser or through Remote Control, private
  mode and
  unlocking are not available.
  "Sync stopped and needs you" replaces the whole page on a device that used
  private mode when the sync service says the account has no key, or offers
  one that Aldine can open. Nothing is uploaded until the user decides:
  "Check again", or "I did this…" with a confirmation if they made that change
  themselves. With no key, confirming turns sync off on this device ("Stop
  syncing"; what is on it stays, and it can be turned on again); with a new key it goes
  on ("Go on syncing"). If they did not make the change, advise them not to
  go on.
