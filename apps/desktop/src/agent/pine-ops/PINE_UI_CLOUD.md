## Cloud features

The signed-in Aldine Account of this user has these as well. They go away when
the account signs out or no longer has them.

### Left sidebar

- Project group header: its right-click menu has Make Cloud Project, which
  opens the project's sync setup, or Manage Cloud Sync once the project syncs.
- Conversations on other devices (desktop app only): below the projects, one
  collapsible group per device of the Aldine Account that was connected
  before, with a screen icon and its name, and one for Pine Cloud with a cloud
  icon. A device that cannot be reached stays listed as "Offline" with the
  conversations last known. Beside Pine Cloud stands what it does when it does
  not run: "Asleep", "Waking up…", "Needs permission", "Allowance used up" or
  "Didn’t start"; looking at the list does not wake it. Rows show the title, the same status marks as
  sessions here (running, unread, waiting for approval or an answer),
  sub-sessions under their parent, and Show more; pointing at one names its
  project and device. They have no right-click menu. Clicking one opens it in
  a tab (see Conversations on other devices).
- Projects not downloaded yet (only in Pine Cloud): below the projects, each
  synced project of the account that Pine Cloud has not used so far, in grey
  with a cloud download icon. Clicking one opens a new session in it and
  downloads its files; no folder is asked for. "Send to {name}" in a new
  session lists them too, with "Not downloaded yet".
- Footer line: the line for updates of Pine is about sync first (see Settings
  › Sync), one thing at a time in this order: "Files in conflict: N", a
  problem such as "Sync needs you", "Confirm file deletions" or "Project folder
  not found", "Cloud storage is full", "Unlock to sync", "Choose which settings
  to use", "Syncing" with a ring and the percentage once it takes longer than a
  moment, and only then the update. All but "Syncing" and the update are amber.
  Clicking it opens the Sync dialog.
- Account row: clicking it opens a menu with "Plan and usage", which opens
  Settings › Octavo, and "Your devices" (see below). In a browser or through
  Remote Control there is no menu and the row opens Settings › Octavo.

### Your devices

Your devices (desktop app only), opened from the account's menu in the sidebar
or with "Show devices" below the paired devices in Settings › Remote control: a dialog with the devices signed in to the
same Aldine Account, this one first ("This device"). Each row has the name, an "Online" badge when it can be reached now,
and "Last seen" with the date, "Remote control is off there" or "Browser".
Pine Cloud, where the account has it, is listed with what it does, such as
"Asleep", and cannot be removed.
"Open" shows that device's Pine in a window of its own, titled with the
device's name; it needs Remote control via Aldine and Browser access turned on
there, no QR code. The first time, both screens show the same six digits: the
window says "Allow it on the other device", and the other Pine asks "Allow
“{name}” to use this Pine?" with "Allow" and "Don't allow", in its windows and
in browsers connected to it, for two minutes. While a conversation that is
open on the other Pine is in YOLO, it does not ask: the device is allowed at
once, without digits. A
headless server is answered there with `pine-server remote allow` and the six
digits. It asks about one device at a time; another one meanwhile, or a sixth
try within ten minutes, is told that the device is busy. Later openings do not
ask. The window reconnects by itself; until it is
connected it says why it is not and has "Try again". The trash button removes a
device from the account after asking: it disconnects, leaves the list and does
not come back by itself. Remote control via Aldine turns off on it, and
Settings › Remote control there says "This computer was removed from your
devices". Signing in again on it, or turning the switch on, brings it back;
every device, also those paired by QR code, then has to be allowed or paired
again. A computer that was itself removed says so under the list. Devices that were allowed also appear under the paired devices in
Settings › Remote control; signing out of the Aldine Account disconnects them,
while devices paired by QR code stay.

### Conversations on other devices

A tab can show a conversation that works on another device of the account or in
Pine Cloud. It is opened from the sidebar, by choosing that device for a new
session, or by moving a conversation there. That device's Pine shows it, with
the composer and the workbench (its toggle is at the top right of the tab), in
this window's theme, font size and language. Files, models, skills, memory,
settings and the approval mode are that device's. Several can be open at once.

- The approval mode button names the device. Its menu has "Environment", which
  opens the list of devices, and that device's approval modes. "This device" in
  the list is the one the user sits at. A new session can go to another device
  until something is typed or attached. After that "Move to…" works as
  described under Environment, but without "Stop", "Set up" and "Review".
- A file or sub-session opened from the conversation covers it, with "Back to
  conversation" above.
- Until it shows, the tab says "Opening on {device}…". A device that is
  connected for the first time asks to be allowed there and shows the same six
  digits as the tab. When it cannot connect, the tab says why, with "Try
  again", and "Continue on this device" for a new session, which keeps the
  text and attachments. When Pine there is too old, it offers "Open in its own
  window".
- Pine Cloud sleeps while nobody uses it and nothing runs in it. Opening one
  of its conversations, sending something there or moving one there wakes it;
  the tab says "Waking Pine Cloud" meanwhile. A tab that is open stays as it
  is while Pine Cloud sleeps, and a click or key in it wakes it again. When
  the Octavo allowance is used up it saves the work and stops, and the tab
  says so, as it does when Pine Cloud couldn’t start, both with "Try again".
  When it cannot open a private account yet, the tab says so with "Sync
  settings".
- When the connection drops, the page stays, with what was typed, under
  "Reconnecting to {device}…"; after a while it says "Can’t reach {device}"
  with "Try again".
- In the tab bar such a conversation has a screen icon, or a cloud for Pine
  Cloud, and no More actions.

### Session tab

- Environment: shown only when the account has another device with remote control on, or Pine Cloud. The approval
  mode button then also says where the conversation works, as in "Local ·
  Auto Approve", "Cloud · Auto Approve" or another device's name. Its one
  icon shows that place, in the approval mode's color. Its menu has an Environment part above
  Approval mode. Scrolling over the button and /mode only change the
  approval mode. The Orchestrator and the quick composer have no
  Environment part.
  - In a new session it lists This device, the other devices and Pine
    Cloud. One that is Offline is listed but cannot be picked, nor can
    Pine Cloud with "Allowance used up"; asleep, it wakes when it is used.
    With private mode on, "Allow Pine Cloud to open" stands below it until
    it was chosen once, and says that the service that runs Pine Cloud can
    then read the synced projects and settings. It is also below the
    devices of "Move to…" and in Settings › Sync. Picking
    another keeps the draft in the same tab, with its text, attachments
    and approval mode, and the conversation begins on that device with
    the first message (see Conversations on other devices). Attachments
    that could not go along are named in a message. In a browser other
    devices cannot be picked for a draft.
  - Once the session has started it shows This device and "Move to…",
    which opens the list of devices. A device that is Offline, does not have
    the project or was never connected to ("Connect to it once first":
    starting a new session on it does that) cannot be picked. When the
    conversation cannot leave, "Move to…" says why, with a button where one
    step helps: "Set up" (the project does not sync with the cloud; opens
    the dialog that sets it up), "Review" (the account's key changed; opens
    Settings › Sync, where it is confirmed), "Sync now" (its files are not
    fully synced), "Stop" (a response is running). Conversations in No
    Project cannot move, a sub-session moves with its conversation, and the
    Orchestrator stays.
  - "End background processes?" asks before running background processes
    end, except in YOLO. API keys, unsent drafts, background processes
    and automations do not move.
  - From then on a card takes the composer's place on this device:
    "Moving to {device}" with the progress and "Waiting for {device}",
    both with Cancel move, then "This conversation continues on
    {device}" with Move back and Open (not in a browser). A tab that was
    open during the move shows the conversation on the other device by
    itself; Open does the same in a tab opened later. The conversation
    can be read but not continued or edited here. Move back needs the other
    device online.
  - When a moved conversation used a model this device does not have, the
    Model control says Choose model, and nothing is sent until the user
    picks one. What was approved on the other device is asked again.
- In a narrow composer the environment is the first label of the approval mode
  button to go.
- In Pine Cloud, the place where a reply will appear says at once that the
  project's files are downloading (with the amount) or that its latest files
  are being fetched; the message starts once they are there, or after half a
  minute if they were there before.

### Workbench

- Files: in a project that syncs, a crossed-out cloud at the end of a row marks
  what is not synced and an amber icon a file in conflict; other files have no
  mark. The right-click menu then says how the item syncs and has "Always sync"
  and "Don't sync", which also cover everything inside a folder and apply on
  every device.

### Pine Settings and dialogs

- Sync, after Projects: "Sync settings" (on by default) makes appearance,
  language, user profile, model choices and agent switches follow the Aldine
  Account, and shows when they last synced; a change from another device shows
  at once. API keys, the microphone, the proxy and folder locations stay on
  each device. If the account already has settings that differ, nothing is
  replaced and sync waits: the sidebar's sync line says "Choose which settings
  to use", and its dialog's "Choose" button, or this switch, lists them and
  asks "Use the account's" or "Use this device's"; the other set is replaced.
  Closing the list changes nothing. Once turned off, sync stays off on this
  device. A spinner beside the switch shows while it is being changed.
  "Projects in the cloud"
  lists the account's synced projects with size and last update: "Add to this
  device" asks for a folder and makes the project's folder inside it, and the
  trash button deletes the cloud copy after asking (every device stops
  syncing, files on the devices stay). Below are "Cloud storage" (used and
  total) and "Sync now". "Private mode": files and settings are always
  encrypted before upload; without it Aldine keeps the key, so signing in on
  a new device is enough. "Turn on" (available once settings or a project
  sync) explains it, shows a recovery code once, asks for the code to be typed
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
  removed one keeps what it downloaded and stays signed in. Until everything
  has the new key, projects say "Changing to the new key, then syncs", or
  "Another device is changing the key; syncs after that". If the device that
  began goes offline or quits, another unlocked one goes on by itself after
  about ten minutes without progress. The page also
  lists requests from other devices: type the code that device shows and choose
  "Approve", or "Refuse". "Allow Pine Cloud to open" stands below with
  "Allow" while Pine Cloud cannot open the account. On a locked device the
  page takes the recovery code, "Ask another device", which shows a code to
  type on an unlocked device within 15 minutes, or, once a passkey was added,
  "Unlock with a passkey", which opens a page in the browser that asks for
  that code and the passkey. In a browser or through Remote Control, private
  mode and
  unlocking are not available.
  In Pine Cloud settings sync is on from the
  start. "Projects in the cloud" offers "Download" instead of asking for a
  folder, and cannot delete cloud copies. Private mode is turned on and
  managed on the user's own devices. While it is on, Pine Cloud has to be
  unlocked once, with the recovery code, "Ask another device" or a passkey; the page
  says that the service that runs Pine Cloud can read the projects and
  settings afterwards.
  "Sync stopped and needs you" replaces the whole page on a device that used
  private mode when the sync service says the account has no key, or offers
  one that Aldine can open. Nothing is uploaded until the user decides:
  "Check again", or "I did this…" with a confirmation if they made that change
  themselves. With no key, confirming turns sync off on this device ("Stop
  syncing"; files stay, and it can be turned on again); with a new key it goes
  on ("Go on syncing"). If they did not make the change, advise them not to
  go on.
- Sync a project ("Set up sync" beside "Cloud sync" in Edit Project of an existing
  project): counts what will be uploaded
  and what stays on this device, before anything is sent. "Files that are not
  synced" are grouped by reason: may hold passwords or keys, very large files,
  marked by the project itself, can be made again (dependencies, caches, build
  results), system and temporary files; a switch syncs an item anyway. Links
  and special files can't be synced. "Start syncing" is unavailable when the
  cloud has too little space left. Once it syncs, the same dialog ("Manage")
  shows progress, conflicts, the files that are not synced and those only on
  other devices. "Stop syncing" asks whether to keep or delete the cloud copy (Pine Cloud can
  only keep it);
  the files on this device stay either way.
- Sync dialog (the sync line in the left sidebar's footer): conflicts,
  problems and progress of each project, with "Manage", and "Sync settings". A
  file changed on two devices keeps both versions in the folder until one of
  "Let the agent merge" (starts a new conversation in the project), "Keep this
  device's", "Keep the other one" or "Keep both" is chosen; a file deleted on
  one device and changed on another offers "Keep the file" and "Delete the
  file". Before many files are deleted at once Pine stops and offers "Bring
  files back" and "Go on deleting". When the account's settings differ from this
  device's it offers "Choose" and "Don't sync".
