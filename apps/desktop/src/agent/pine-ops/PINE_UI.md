# Pine UI Reference

This is the structure of Pine's own desktop interface: what each region does,
what it contains, and how regions relate. Labels are the English UI strings;
the interface is also available in Simplified and Traditional Chinese, Japanese,
Korean, Spanish, French, German and Russian, with translated labels in the same
places. "Mod" means
Cmd on macOS and Ctrl on Windows and Linux.

Use this reference to explain Pine's interface to the user, to tell them where
a control lives, or to plan changes to what they see. It describes the UI; it
does not by itself change anything. Pine operations that act on the UI may be
added to this session later; until then, change the UI only through tools that
are already available (for example the `ui_workbench_*` tools,
`ui_present_file`, `ui_submit_artifact` and `ui_open_guide`, which opens one
of the Guides below at a chosen step), and otherwise tell the user where to
click.

## Concepts

- Project: a named set of folders the agent may access (one default folder plus
  optional context folders, each read-only or read-write), with its own
  sessions, Skills, MCP servers, icon and accent color. "No Project" holds quick
  work that belongs to no project.
- Session (conversation): one agent conversation inside a project.
- Sub-session: a session another session started to work for it, like a
  helper. It belongs to its parent and goes only one level deep; when it
  finishes a turn or stops on an approval, Pine tells the parent.
- Automation: work Pine does unattended when a schedule, a folder change, a
  system event or a website or feed check calls for it. Each run is a session
  in the project, marked with a workflow icon.
- Memory: notes Pine keeps across sessions about the user's preferences,
  decisions and what it has learned. Each note is either a project note (seen
  in that project's sessions) or a global note (seen in every project). Later
  sessions start with the list of notes and read a note in full when it is
  relevant. Pine saves a note when asked to remember something or when it
  learns something worth keeping; saving or deleting a note shows as a tool
  call in the conversation. Automation runs neither see nor save notes.
- Manage with Pine: starts a new session whose composer already has Pine's
  authoring tools on for a Skill, an automation or an MCP server.
- Content tab: a session or a file opened in the main content area. The window
  shows the project of the active tab. A session or file opened casually (from
  the sidebar, search, the file tree or a tool marker; a tool marker also
  opens a scratch file in the project's temporary folder) opens as the preview
  tab and is replaced by the next casual open; keeping it (for example by
  working in it) makes it an ordinary tab.
- Workbench: the right-hand panel beside the active session.
- Side chat: a read-only conversation about the active session, shown as a
  workbench card. It can read files and search the web but cannot change
  anything. A follow-up is a side chat anchored to a passage of the
  transcript, saved with the session and highlighted in the text.
- Quote: a passage selected in the transcript and attached to the next message
  as a chip in the composer.
- User: one person's Pine on a computer that several people share (Pine
  Settings › Multiple users). Each user has their own conversations,
  projects, memory, Skills, MCP servers, automations, remote control and
  WeChat bindings, model connections and settings. Users have no passwords;
  they keep things apart, not private. Pine runs as one user at a time, and
  only that user's automations and WeChat remote run. With a single user
  (the default) none of this shows anywhere except that Settings section.
- Guide button: a question-mark icon and a label naming what it explains,
  as the first item of a composer menu or popover above a divider (for
  example "How approval modes work" in the approval mode menu, "How context
  works" in the Context usage popover), or as a small labelled badge beside
  a manager dialog's title ("How automations work", "How Skills work",
  "How MCP servers work", "How memory works"). It opens an illustrated
  guide (see Guides under Dialogs and overlays) on top of whatever is open;
  closing the guide returns there. Guide buttons can be hidden everywhere with Guide buttons in
  Pine Settings › General.
- One-time tip: a muted bar with a lightbulb, one line of text, "Show me"
  (opens the related guide) and "Got it", shown where a feature first
  appears until either button is clicked, then never again for that user.
  Where they appear, with the guide each opens:
  - the top of the first approval card ("First approval? See when Pine
    asks you, and why."; the approval card step);
  - below a completed compaction marker (the compaction step);
  - the top of the Artifacts list once it has files (the Artifacts step);
  - the sidebar, below a session's last sub-session ("Sub-sessions");
  - below an automation run's opening card in its session ("This is an
    automation run: Pine did this work on its own."; the runs step of
    "Automations");
  - below a finished tool call or folded run that saved a memory note
    ("Memory"), used a Skill ("Skills") or called an MCP tool ("MCP
    servers"); in the standard transcript, below the work block with that
    call, whether the block is open or not;
  - below a "Stopped" marker ("Stopped. Changes so far are kept; just say
    what's next."; the stopping step of "Steering and stopping");
  - below staged steering messages while they wait (the steering step).
    Each tip shows on its own, whatever other tips are on screen; where its
    moment appears several times (for example two approval cards in one
    conversation), only the first place shows it. Guide buttons off hides them all; Pine Settings ›
    General › One-time tips › Show again brings them back.
- Octavo usage tip: a bar in the style of a one-time tip, amber or, once the
  allowance is used up, red. It stands above the composer in an open
  conversation on a model of the user's Octavo account when the allowance is nearly or fully
  used up, or at least half used and going much faster than the week passes.
  It names the share used or left and the reset, and never shows while Usage
  Credits remain, as they pay from then on. Its buttons open Settings ›
  Octavo with the plan or the credits outlined: "Subscribe" and "Buy credits"
  on Free, "Upgrade to" the next larger plan and "Buy credits" on a paid plan,
  "Buy credits" alone on the largest. From which share on it shows is set by
  Octavo and can change.
  "Got it" hides it until the next reset, a change of plan, or until it gets
  worse. Guide buttons off does not hide it. In a conversation on a test model
  of Octavo's it names that model's own limit instead of the allowance,
  also while Usage Credits remain, and has only "Got it", as nothing can be
  bought for it.
- Octavo service notice: while Octavo has something to say about itself, such
  as maintenance, Pine shows it after Octavo's next reply to a signed-in
  user, in one of two forms. A bar in the style of a one-time tip stands above
  the composer in conversations on a model of the user's Octavo account: gray
  for information, amber for a warning, red for an error. Or a dialog with one
  button opens over the main window. "Got it" closes either for good, in every
  window; a different notice shows again. It goes by itself once Octavo no
  longer sends it. The words come from Octavo and can depend on Pine's
  version. Guide buttons off does not hide it.
- Phone layout: below a phone-sized width (also when Pine is opened on a
  paired device) dialogs fill the screen and show lists and details one at a
  time, the new-session background animation is off, and keyboard shortcut
  hints appear only after a physical keyboard has been used.

## Who's using Pine?

With more than one user, Pine opens on "Who's using Pine?" before anything
else: one round tile per user (their emoji, or the first letter of their name,
on their colour, with the name below; the user who has never been named shows
as "Me") and an "Add user" tile that opens the Add a user dialog (name,
avatar, colour; it does not copy model connections). The user who used Pine
last has focus. Arrow keys move between tiles, Return or Space opens the
focused one, and 1–9 open that user directly. "Remember my choice on this
computer" at the bottom makes Pine open as the last user from then on, without
asking; turning "Ask who's using Pine when it opens" back on in Settings ›
Multiple users brings the question back. Picking a user loads their Pine into
the same window. Pine skips this screen when it restarts to switch users.

## Main window

When Pine opens on macOS or Windows, the two halves of its logo fly together in
the middle of the screen, with no window around them; clicks go through to
whatever is underneath. The window then fades in behind the logo, showing only
the Pine logo on a plain background, and once the projects, tabs and layout are
ready, that fades away to the full window. If this takes longer, the logo gently
pulses. Windows opened later fade in without the animation, as does the first
one when Pine asks who is using it. On Linux and in a browser, there is only the
pulsing logo on a plain background until everything is ready. With reduced
motion turned on, the halves do not fly in and the logo stays still. Startup
animation in Appearance settings turns the flying logo off.

On macOS, scrolling uses normal inertia and native rubber-banding at the
content's edges. Scrollable dialog bodies use an overlay scrollbar at their
outer edge rather than taking width from the text or graph. Headings and action
buttons stay outside the body scroll area.

```
window
├── title bar
│   ├── leading: [Windows: Pine logo, Pine Settings] · Toggle left sidebar
│   └── trailing: Toggle workbench · [macOS/Linux: Pine Settings]
├── left sidebar                      (Mod+B)
│   ├── top menu: Orchestrator · Search sessions · New session · Projects · More
│   │   └── More menu (opens to the right): Automations · Skills · MCP servers · Memory · Usage · Guides
│   ├── session list (all projects)
│   │   ├── Pinned (collapsible, only with pinned sessions) → session items
│   │   └── project group (collapsible)
│   │       ├── session folder (collapsible) → session items
│   │       ├── session items
│   │       └── Show more
│   └── rail (click or drag to toggle)
├── content area
│   ├── tab bar "Open content": tabs · Add session tab · More actions
│   │   · [Switch computer, browser only]
│   └── active tab
│       ├── session tab: transcript · status cards · composer
│       └── file tab: file preview
└── workbench                         (Mod+Alt+B)
    └── up to two cards (top, bottom), each showing one panel
```

### Title bar

- Toggle left sidebar: shows or hides the left sidebar.
- Toggle workbench: shows or hides the workbench; pressed while it is open.
  While no tab is open it folds out of the title bar, since the workbench has
  nothing to show then, and comes back when a tab opens.
- Pine Settings (gear): opens the Pine Settings dialog (Mod+,); holding
  Cmd/Ctrl shows the shortcut below the gear.

### Left sidebar

Top menu:

- Orchestrator: opens the Orchestrator's tab (see Orchestrator tab). It stays
  above every project. Its row shows a small spinner while
  the Orchestrator works and a breathing amber dot while its conversation waits
  for the user's approval or answer. Right-clicking it offers Export and
  Clear conversation (as the tab's More actions menu).
- Search sessions: opens the session search overlay, which searches titles and
  conversation content across every project.
- New session: opens a new session tab.
- Projects: opens Pine Settings › Projects.
- More: opens the managers to the right of the sidebar as a menu of its own;
  picking one closes it and opens that manager. While it is closed, its count of
  unread automation runs plus automation approvals stays on the row.

Session list, one collapsible group per project, below Pinned:

- Pinned: the sessions the user pinned, from every project, above all project
  groups; it is there only while something is pinned. The latest pin comes
  first, and new activity does not reorder them. A pinned session is listed
  here instead of in its project or folder, with its sub-sessions under it;
  hovering it also names its project. Unpinning puts it back where it was.
- Projects are listed most recently opened first, below No Project, which
  always stays on top. Dragging a project's title with the mouse puts the
  project somewhere else instead: while it is dragged it folds to its title,
  the others step aside, and the list scrolls near its top and bottom edges;
  Esc puts it back. Option+Up / Option+Down (Alt+Up / Alt+Down) on a focused
  title does the same one place at a time. The arranged order is temporary:
  it belongs to this window and holds, whatever is opened meanwhile, until
  the window reloads or closes, Pine restarts, or the user picks Sort by most
  recent. A project created meanwhile appears first. Only this list is
  affected, not the project menus elsewhere.
- Project group header: right-click for Edit (opens Edit Project), Make Cloud
  Project (only where Pine has a sync service; opens the project's sync setup,
  or the Sync settings to sign in; Manage Cloud Sync once it syncs), Sort by
  most recent (only after projects were rearranged) and Delete
  Project. Its action button creates a session folder in that project.
- Session folder: right-click for Rename folder and Delete folder (its
  conversations move back to the project). Empty folders show "No conversations
  in this folder".
- Session item: click to open it in a tab of this window, also while another
  Pine window has its project open. A session open in two windows shows the
  same conversation in both: messages, replies and approvals appear in each,
  and either can answer. The indent to the left of each
  title, under the project icon, shows the session's status (sub-sessions
  too), inside the row's highlight: a breathing amber dot (still when reduced
  motion is on) while the session waits on the user ("Waiting for your approval" or
  "Waiting for your answer"); otherwise a small accent-coloured spinner while
  it runs (a still ring when reduced motion is on); otherwise an
  accent-coloured dot when a run finished while the user was not looking at
  that session ("Unread"). Each state morphs into the next (finishing turns
  the spinner into the dot); opening the session, or returning to its window,
  clears the unread dot, which survives a restart. In a browser, including
  through Remote Control, reading the session on the computer or in another
  browser clears it too. A running session's title
  also shimmers. An automation run shows a workflow
  icon and, when idle, the time it started. A session started from WeChat
  shows a chat-bubble icon ("From WeChat"); one WeChat later sent a message to
  shows the same icon labelled "Used from WeChat". A session the Orchestrator
  dispatched shows the Orchestrator's network icon ("From Orchestrator").
  In a project that syncs with the cloud, the conversations of the user's other
  devices are listed as well, with a small screen icon, or a cloud for Pine
  Cloud, at the end of the row ("On {device}"). They can be read here, also
  offline; the row shows when they run there or wait for the user. They appear
  after their first response has ended. A session with sub-sessions shows
  a chevron at the end of its row ("Show sub-sessions ({count})" / "Hide
  sub-sessions ({count})") that expands or collapses them (clicking the row of the
  session already open, or the Right and Left arrow keys while the row has
  focus, also do this); sub-sessions are indented
  one level under their parent, joined to it by a tree line, and open like
  any session. A parent shows its five most recent sub-sessions, with a Show
  more row under them that reveals five more; collapsing and expanding the
  parent goes back to five. Right-click for Pin conversation / Unpin
  conversation (sub-sessions have neither, as they follow their parent), Rename
  conversation (not for one that is on another device), Export conversation (Markdown), Move to folder / Remove from
  folder (not while pinned), and Delete conversation (permanent). Deleting a session also deletes its
  sub-sessions, and the confirmation says how many ("Sub-sessions deleted with
  it: {count}."). In a project that syncs, deleting a conversation deletes it
  on every device, while one that is on another device is only removed from
  this one; the confirmation says which.
- Show more: reveals five more older sessions of the project; collapsing and
  expanding the project goes back to five.
- Conversations on other devices (desktop app only): below the projects, one
  collapsible group per device of the Aldine Account that was connected
  before, with a screen icon and its name, and one for Pine Cloud with a cloud
  icon. A device that cannot be reached stays listed as "Offline" with the
  conversations last known. Conversations already listed in a project here are
  left out. Beside Pine Cloud stands what it does when it does
  not run: "Asleep", "Waking up…", "Needs permission", "Allowance used up" or
  "Didn’t start"; looking at the list does not wake it. Rows show the title, the same status marks as
  sessions here (running, unread, waiting for approval or an answer),
  sub-sessions under their parent, and Show more; pointing at one names its
  project and device. They have no right-click menu. Clicking one opens it in
  a tab (see Conversations on other devices).
- Projects not downloaded yet (only in Pine Cloud): below the projects, each
  synced project of the account that Pine Cloud has not used so far, in grey
  with its icon and a cloud download icon at the end. Clicking one opens a new session in it and
  downloads its files; no folder is asked for. "Send to {name}" in a new
  session lists them too, with "Not downloaded yet".

Footer: a line on top, above the account, while an update of Pine downloads or
is ready; it opens the update dialog. It shows "Downloading update" with a
progress ring as large as the account's picture and the percentage, then
"Preparing update", then "Update ready to install". With "Download updates
automatically" off (Settings › About) it says "New Pine version available"
until the user starts the download. A failed download is not mentioned here,
only in Settings › About. The same line is about sync first (see Settings ›
Sync), one thing at a time in this order: "Files in conflict: N", a problem
such as "Sync needs you", "Confirm file deletions" or "Project folder not found",
"Cloud storage is full", "Unlock to sync", "Choose which settings to use",
"Syncing" with a ring and the percentage once it takes longer than a moment, and
only then the update. All but "Syncing" and the update are amber. Clicking it opens the Sync dialog. Below
it the Aldine Account, missing where Pine knows no account service.
Signed in, one row with the person's picture (the first letter of their name
when they have none or it does not load), the name, and at its end the plan (such as Free, Plus, Pro or Max) beside a ring like the composer's context
usage ring, which fills with the share of the Octavo allowance used. Pointing at
the row shows a tooltip as wide as the row with, for each allowance, the share
used, a bar whose line marks where even use would be by now ("Projected by
now"), and "Next reset" with the time left; below, the credits left, if any. Plan and ring turn red once the allowance is used up. Clicking the row opens
a menu with "Plan and usage", which opens Settings › Octavo, and "Your devices"
(see Your devices). In a browser or through Remote Control there is no menu and
the row opens Settings › Octavo. Signed out, the row says "Not signed in", with a
key and "BYOK" (bring your own key) where the plan would be; clicking it asks
"Sign in to Aldine Account?", and "Sign in" opens the browser to do so. In a
browser or through Remote Control it says to sign in on the computer that
runs Pine instead. While signing in the row says "Signing in…" and opens
Settings › Octavo, where it can be cancelled.

Your devices (desktop app only), opened from the account's menu in the sidebar
or from Settings › Remote control: a dialog with the devices signed in to the
same Aldine Account, this one first ("This device"). Signed out, it offers to
sign in. Each row has the name, an "Online" badge when it can be reached now,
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

Below it, only with more than one user: the current user's avatar and name.
Clicking it opens a menu headed "Using Pine as {name}" that lists the other
users (picking one restarts Pine as them, asking first if sessions are running
or remote control is on) and "Manage users…" (opens Pine Settings › Multiple
users).

More menu:

- Automations: opens the Automations manager. A badge next to it counts unread
  runs plus automation approvals waiting for the user.
- Skills: opens the Skills manager for the active tab's project.
- MCP servers: opens the MCP servers manager for the active tab's project.
- Memory: opens the Memory manager for the active tab's project.
- Usage: opens the Usage dialog, which covers every project.
- Guides: opens the Guides overview (see Guides under Dialogs and
  overlays). It stays in the menu with Guide buttons off.

### Content area

Tab bar ("Open content"):

- Each tab is a session or a file; each has a close button ("Close {name}")
  that appears over the end of the title on hover or keyboard focus, without
  changing the tab's size. Tabs are as wide as their titles within a minimum
  and maximum; the selected tab may be wider than the others. A title that
  does not fit fades out at its end instead of ending in "…".
  Tabs can be dragged to reorder. When space runs short, the other tabs shrink
  to their minimum width first; only then does the bar scroll sideways with
  faded edges, keeping the selected tab in view. Opening or closing a
  sidebar keeps the selected
  tab in its place in the visible strip, fully shown.
- Add session tab: always opens and selects a fresh session tab, keeping
  existing drafts and preview tabs open. Each click adds another tab. Its
  project defaults to the most recent session activity, falling back to the
  last project chosen for a draft when history is not available.
- More actions: for a file tab, Open, Reveal, Copy path, New folder, Rename,
  Refresh and Move to trash; for a session tab, Rename, Export and Delete;
  for the Orchestrator's tab, Export and Clear conversation.
- A running session's tab title shimmers; a tab for an automation run keeps a
  workflow icon until the user replies to it. A sub-session's tab (one another
  session started) shows two speech bubbles instead of the single bubble of
  other session tabs. The Orchestrator's tab is titled "Orchestrator" with a
  network icon (one node branching to others); a session the Orchestrator dispatched shows the same network
  icon.
- A conversation on another device has a screen icon, or a cloud for Pine
  Cloud, and no More actions.
- Switch computer: shown only when Pine is opened in a browser through Remote
  Control and at least one computer is paired; returns to the list of
  computers. The workbench header has the same button.
- With no tabs open the area shows "No tabs open" and the shortcut hints
  (new tab, close tab, new window, toggle left sidebar). The workbench closes
  with the last tab and cannot be opened until a tab is open again; the next
  tab brings back its own workbench.

#### Conversations on other devices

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

#### Session tab

From top to bottom:

1. Transcript. Empty sessions show, just above the composer,
   Pine's face and "Dare the impossible" at the left and a short line at the
   right (below the title, at the left too, where both don't fit).
   They fade out as the first message is sent. Behind them, a gradient in the
   project's accent color (grey for Neutral) drifts under a grid of text
   characters, which scramble where the pointer passes or clicks. In December
   and January, by the computer's date, pixel snow falls over it and the
   pointer pushes it aside. Both fade out above the composer, the gradient at
   the top too, and stand still while another window has the focus or with
   reduced motion turned on. On Windows and Linux they also stand still while
   the user types, and go on a second after the last key. Otherwise the transcript lists messages in
   order:
   - user messages, with Delete message, Copy message and Edit message
     (editing resends) to the left of the message while it is hovered.
     Delete message (a trash icon, leftmost) first asks: its icon turns red
     and it reads "Confirm delete", and a second click deletes. Moving the
     pointer away or pressing Esc withdraws it. Deleting removes that message
     and everything the agent did for it, up to the user's next message, from
     the conversation, its saved file and what the agent knows from then on;
     it cannot be undone. The messages fade out and the rest moves into their
     place. Files the agent changed and the session's cost stay as they are,
     and a summary from an earlier compaction may still mention it. Delete
     and Edit are unavailable while a reply is running; side chats have no
     Delete;
   - assistant replies, with reasoning markers ("Thinking…", "Thought for …").
     Clicking a web link in a reply asks "Open external link?" before it
     opens in the browser. A link that names a file path (relative to the
     project's default folder, absolute, or a file: URL) instead opens that
     file in the workbench preview; one outside the project's folders shows
     "Couldn't open this file. It may be outside the project's folders.". A
     link to an Octavo plan opens Settings › Octavo, with that plan scrolled
     into view and outlined until settings close;
     consecutive reasoning summaries share one marker, and empty reasoning
     payloads do not add markers. Reasoning separated by a reply or tool call
     has its own expandable content and live timing. A reasoning panel opens
     while it streams. While the model is thinking the reasoning streams into
     it as it is written, updated a few times a second, and the panel scrolls
     smoothly to follow the newest line; scrolling up in the panel stops it
     following, and scrolling back to the bottom resumes. With reduced motion
     enabled, the panel jumps instead of scrolling smoothly. It collapses when
     output follows that panel, without repeating other panels' content or
     timing.
     Web sources appear as inline
     citation cards (hover for title and URL, click to open). Source definitions
     are not repeated below the message and do not leave a trailing blank gap.
     A citation appears once its source has been written (sources come at the
     end of a reply), and a citation whose source is never written does not
     show.
     Clicking a table's column header sorts the rows by that column
     (ascending, descending, then the original order); an arrow on the
     header shows the order. A table with more than 10 rows is as tall as
     its first 10 and the rest scroll inside it, with the header staying in
     view and the rows fading out at an edge where more can be scrolled to.
     Scrolling up or down past a table's edge carries on into the
     conversation.
     Above such a table, a "Search rows" box on the left filters its rows,
     and on the right the row count (which becomes "N of M rows" while
     searching) sits beside an Export menu that offers
     CSV (.csv), Excel (.xlsx) and Image (.jpg), asks where to save the
     file and saves the rows as currently filtered and sorted. A table too
     long for one image asks to be exported as CSV or Excel instead;
   - opening approach: unless it can answer right away, the agent opens its
     turn with a short paragraph on how it will go about the request: for a
     task, the rough plan and the boundaries and principles it will follow;
     for a question, how it will look into it. It is either ordinary text
     between steps or an interim answer;
   - interim answers: when Interim answers is enabled in Pine Settings › Agent
     (the default), the agent may give a preliminary answer to a question that
     needs slow work such as a web search. It may also post key steps along
     the way, such as an initial conclusion, the cause of a problem, a finished
     part or a finding that changes the direction of the work, and keep working
     in the same turn. An interim answer appears as ordinary reply text,
     streams in like a reply, and can be selected, quoted, searched and
     exported like one. It is not shown as a tool call
     and never asks for approval; further reasoning, tool calls and the final
     reply follow below it. Sub-sessions and automation runs do not post
     interim answers;
   - standard transcript: with Transcript style set to Standard in Pine
     Settings › Appearance, everything an assistant turn does before its
     final answer folds into one work block instead of the reasoning markers,
     tool call groups and in-between reply text described here (which is
     the Verbose style). While the turn works, the block is two lines. The
     first names the latest step (the tool call as its marker words and
     styles it, with file names and commands in monospace,
     "Thinking (…)" with the running time as the reasoning markers show it,
     then "Thought for …" once it ends, "Writing" while text that may be the
     final answer is being written, or "Preparing a tool call" while the
     agent is still writing a tool call's arguments) and switches as each
     new step starts, the whole line, arrow included, crossfading in
     place; a failed tool call shows a red "Failed" badge
     before the arrow. When the agent calls several tools at once, each call
     gets a row: as it starts writing the next one, the first line slides
     down and uncovers the call it has just written above it, so the latest
     stays on the line with the arrow. Each row shows its own call's state, and
     clicking it opens Tool call details. Past about five rows the list
     above the line scrolls, following the newest. The rows fold back into
     the one line when the agent goes on to its next step or the turn ends,
     and while the block is open, where the panel lists them. While the
     agent is thinking, "Thinking (…)" is
     followed by its latest finished reasoning paragraph, cut off at the end
     of the line, so it stays one paragraph behind; a new paragraph
     crossfades with the last while "Thinking (…)" stays. The second line shows
     the latest text the agent wrote between steps, looking like reply text
     (interactive interface blocks in it render live, as in a reply),
     fading out as a newer one fades in. A tool call appears once its
     parameters are complete; reasoning streams only in the opened block. When a turn starts with text and then
     calls a tool, the block's first line unfolds smoothly above that text.
     Text written after the latest step
     streams into the second line; if the agent then goes on working it
     stays there, and if it is the final answer it stays where it is as the
     reply. When the turn is done the first line becomes the icons of the
     tools it used (each tool's icon once) and a summary of the steps (for
     example "Read 3 files, ran 2 commands"; when that does not fit on one
     line, only how many, such as "Took 24 steps", and when even that does
     not fit, it goes on a second line below the icons), a brain icon and "Thought for …"
     (its total thinking time) when it only thought, or a check and
     "Worked" when it only wrote text, and the second line goes away. If a
     message sent while the agent works (steering) arrives before it has
     answered, the block above that message keeps its second line, with the
     last text written before it. The marker of a background process that
     ended or of a sub-session's report stays on a line of its own as in
     Verbose, and does the same: the block above it keeps its second line,
     or the answer above it stays, and the work after it starts a new work
     block below. Clicking the first line opens the block's steps in order, in a panel of limited height
     that scrolls: tool calls with their kind icons (clicking one opens Tool
     call details), each reasoning run as one line without an icon (its text
     lined up with the tools' text), cut off at the end (clicking it opens
     a "Reasoning" dialog with the whole run), and the text written between
     steps in grey behind a message icon, also lined up with the tools'
     text. Reasoning still being written shows in full instead: under
     "Thinking (…)", it streams into a smaller scrolling panel that follows
     its newest line, until the user scrolls up in it (back at the bottom, it
     follows again). When that reasoning ends, the panel folds up smoothly as
     "Thinking (…)" fades into the one line; with reduced motion enabled, it
     changes at once. A block that only thought and called no tool shows its
     whole reasoning in the open panel instead, with its paragraphs and
     lists as in Verbose, also while it is written; should a tool call
     follow, it folds into the one line. While the turn works, the panel opens at its
     newest step and scrolls smoothly to each new one, until the user scrolls up in it (back at the bottom, it
     follows again), and its last row says what is going on now: the running
     tool call, the reasoning being written, "Writing",
     "Preparing a tool call", or "Working" between steps. An interim answer stays in the
     transcript as reply text, and the work after it starts a new work block
     below it. An interim answer streams in right below its block; the
     block's second line then fades out as the answer moves up into its
     place. Each work block has the wider gap of a new reply above it,
     and what follows it in the turn sits close under it. Errors, stops
     and compactions show as in Verbose;
   - for a session started from WeChat or sent a message from WeChat, a small
     "From WeChat" or "Used from WeChat" label above the first message;
   - for an automation run, a card at the top with the automation's name,
     trigger and start time; "Instructions" expands what it was asked to do;
   - tool call groups; clicking a call opens Tool call details (status,
     approval, parameters, result). Parameters and results without a
     dedicated view show as syntax-highlighted, indented JSON with long lines
     wrapped and a copy button on hover; a text result that is itself JSON is
     shown the same way, while plain text and Markdown results stay as text. With Guide buttons on, a call the
     approval model or the sandbox blocked shows "Why was this blocked?"
     beside its approval; it closes the details and opens the approval modes
     step of "Tool calls and approvals" or the sandbox step of "Projects and
     folder access". When a call has automatic review records,
     Review history lists each Decisions screening or approval-model attempt,
     its actual model and provider, outcome and reason. Each outcome is shown in
     bold with its own icon and colour: green "Allowed", amber "Denied", blue
     "User confirmation required", grey "Sent for model review" and red "Review
     failed". Pine's own screening reasons, review failures and denial
     reasons (for example "Auto-review unavailable: …" or "The auto-reviewer
     denied this call.") follow the interface language, also on the approval
     card's Details and the WeChat `.N` view; reasons written by the review
     model and provider error messages are shown as written. It keeps failed
     attempts and handoffs to detailed model review; Approval status shows when the call
     is awaiting user approval or was decided by the user. These records remain
     available when reopening the conversation. Older calls without review
     records do not show a model inferred from current settings. During automatic
     review and approval waits, tool targets keep their monospace styling within
     the shimmering label. A call the user's Stop cut off (still running, or
     not yet started) stops shimmering and shows a stop icon with its label
     followed by "· Stopped" in muted text, not the red failure style; its
     details show the status "Stopped". It stays that way when the
     conversation is reopened;
   - file search calls ("Found files for …", "Searched code for …"), which
     show the searched name or text and how many files or lines matched; their
     details list each file, line number and matching line;
   - audio and video the agent listens to or watches itself ("Read audio
     interview.m4a", "Read video demo.mp4 2:34–2:59 · 25 frames"), with an
     icon for each. A video names the stretch the agent asked for, if not the
     whole clip, and how many frames Pine took from it, if it was not sent as a
     whole file. Clicking a finished one
     previews the file in the workbench, as for other files read. Stopping the
     response ends the reading at once;
   - Computer Use and webpage key presses ("Pressed a key ⌘ + F"), which
     show the whole key combination with its modifiers: ⌃ ⌥ ⇧ ⌘ in that
     order on macOS, Ctrl / Alt / Shift / Win elsewhere;
   - markers for automation actions, model lookups and MCP configuration
     calls (for example "Ran 3 automation actions");
   - memory calls ("Saved memory release-flow", "Read memory …",
     "Removed memory …", "Listed memories"), which name the note; a folded
     run counts them as "Used memory 2 times";
   - artifact submissions ("Submitted 3 files report.md, data.csv, chart.png",
     or "Submitted 2 of 3 files …" when some were rejected), naming the files
     added to Artifacts by the titles the agent gave them, or else by file
     name. Clicking a submission of one file previews it in the workbench as
     that submission left it: the version it kept, shown with the version bar
     (see Artifact versions), or the file itself when it has not changed
     since or no copy was kept. A submission of several files opens its
     details, which list them under "Submitted files" (title and
     description); clicking one opens it the same way;
   - markers for context compaction, errors, stopped responses and background
     process events. When a response ends on a model or provider error,
     including after automatic retries ran out, the last error has a Retry
     button below it. Retry repeats the failed request and continues below the
     error: no message is added, and tool calls that finished keep their
     results and do not run again. It uses the model and approval mode now
     chosen in the composer. The button is hidden while Pine works or retries
     on its own, and is still there when the conversation is reopened. The
     notice that a response reached the maximum output length has no Retry,
     and neither do errors in side chats. While Pine repeats a request whose
     connection broke, the first line of the work block at the end of the
     reply says "Network problem. Retrying (attempt 1 of 3)…" as its latest
     step; without such a block (no step yet), a plain marker says it. It
     goes once the reply comes through. When the model provider or Octavo is busy or failed for a
     moment, the text is "The model service is busy. Retrying (attempt 1
     of 3)…" instead; this does not mean that the user sent too much. Only
     when the retries run out does a red error show what went wrong; for a
     lost connection it says to check the network, with the technical message
     in small type below it. An error from Octavo through an
     Aldine Account says in the app's language what to do, such as that the
     allowance is used up and when it resets, or to sign in again in
     Settings › Octavo. An error from Command Code does the same when the API
     key is not accepted, the plan has no API access (its Go plan has none) or
     the plan does not include the model;
   - a temporary "Pine is still waiting for the model provider to respond. …"
     note where the reply will appear, when about five seconds pass after a
     message is sent without any reply, reasoning or tool call arriving. Its
     second line suggests checking the network connection and the model
     provider's availability if it stays for tens of seconds. In Pine Cloud
     the same place says at once that the project's files are downloading (with
     the amount) or that its latest files are being fetched; the message starts
     once they are there, or after half a minute if they were there before. It
     disappears at once when the first content arrives or the run ends, fails or
     is stopped, and is not kept in the conversation. While Pine holds the
     message back because the Octavo plan runs no more at once, the note says
     "This sub-session is waiting for its turn." or "This reply is waiting
     for its turn." instead, and that it goes on by itself;
   - interactive answer blocks when interactive answers are enabled in Pine
     Settings › Agent: layout (cards, grids, tabs, accordions, a horizontally
     scrolling carousel with Previous/Next arrows, popovers that open on
     clicking a dotted-underlined term), text (headings, quotes, highlighted
     code with a copy button, KaTeX formulas, timelines, links, images),
     inputs (buttons, text fields, pickers, sliders, a date picker, a
     countdown timer with Start, Pause and Reset), forms that show a
     message under each field that still needs an answer and only send once
     they are complete, data (tables, bar/line/area/pie/donut/scatter
     charts, numbered steps) and study aids (flashcards that flip when
     clicked, confetti when a goal is reached, none with reduced motion).
     A button that sends an answer sends its text as the user's message. What
     was picked or filled in shows above that message as small chips with a
     check mark, in the words of the fields (a field's label in grey, then
     the answer); boxes left unticked and empty fields are not listed.
     A link in a block asks "Open external link?" before it opens in the
     browser. An image in a block can show a web picture, a file in the
     project's folders or a scratch file the agent saved in the project's
     temporary folder; one that cannot load shows a crossed-out picture
     with the reason (for example the file is outside the project's
     folders) and its path, also shown on hover.
     "Load earlier messages" appears at the top of long sessions. The
     Conversation outline, the short bars at the right edge of a conversation
     with at least three user messages, opens on hover and lists the user's
     turns for quick jumping; the one being read is shaded. Each has up to
     three lines: the message, the icons of the tools used in that turn
     (each once, a warning-colored shield for a denied call) and the start
     of the last reply text. A turn that used no tools or ended without a
     reply leaves that line out. The running turn says "Working" until it
     has written something, then shows its latest text so far. A reply that
     is only an interactive block reads "[Interactive content]".
     Selecting text in the transcript shows a popover with Quote (adds it to
     the composer) and Follow up (opens a follow-up side chat on the passage).
     Follow up is unavailable while a reply is running, in a session with no
     message yet, or over text already in a follow-up. Clicking a highlighted
     passage reopens its follow-up.
   - Staged steering messages sit above the status cards. A message sent
     while the agent runs rises from the composer into them and fades in,
     together with its Withdraw and Send now buttons, which sit below each
     message, aligned to the right, and wrap when needed. The messages
     already staged glide to make room for it, and glide together again when
     one is withdrawn or sent. A new message scrolls a full list to its end.
     After Send now, the message stays staged until the agent takes it: a
     step already running (such as a tool call) finishes first, and until
     then the message can still be withdrawn.
     Enter in the empty text box sends all staged messages now, in order and
     together. As with Send now, running shell commands move to the background
     and any other work is interrupted; while the context is being compacted,
     they go out together once that is done.
     Their attachments, quotes and text use the same layout as sent messages.
     When the agent consumes one, its complete content moves smoothly into
     the transcript and blends into the sent message without stretching text
     or attachments, or delaying the response. Ordinary sent messages rise
     together with their attachments and quotes from the composer. The
     conversation scrolls smoothly to each new turn while the message arrives,
     unless it was sent with Option+Enter (Alt+Enter); a steer sent with
     Enter also scrolls back to the end of the reply.
     Once a turn is positioned, folding thinking or tool details above it
     keeps its position steady.
     When thinking folds as an answer begins, the conversation keeps
     following the end of the reply, with no blank space held below it.
     Scrolling that cannot move the conversation does not stop it following
     the reply: sideways scrolling over a wide table or code block, scrolling
     inside the thinking panel, or scrolling while a new conversation's first
     reply is still too short to scroll.
     Alternating short thinking and tool runs follows their actual height
     without reserving extra blank space. The last tool runs still fold with
     smooth scroll following as a reply finishes.
     Scrolling up releases unused space below a newly positioned turn; a quick
     downward scroll cannot return to that discarded blank area or snap the
     conversation back to the bottom.
     Scrolled well up from the bottom (about a screen's height, at least
     400px), a round "Scroll to bottom" button with a down chevron, the size of
     the composer's Send button, fades in at the bottom right of the
     conversation (bottom left in right-to-left languages), lined up with the
     right edge of the messages, just above the composer; clicking it scrolls smoothly to
     the end and keeps following the reply. It fades out once the reader is
     back within half that distance of the bottom, never appears just
     because a reply grows below, and never shows in an empty session.
     With reduced motion enabled, messages and scroll positions appear at once.
2. Status cards above the composer, shown when relevant. The row sizes itself
   to its content, up to the available width; a lone card is not stretched to
   fill the conversation. When both cards compete for room, space is reserved
   for each and long labels truncate rather than crowding out the other card.
   On a phone a card is never wider than the screen and long labels truncate;
   with both cards, the row scrolls horizontally when together they exceed the
   width, and the edge of the next card stays in view. Swiping across the row
   keeps the cards in place; vertical gestures scroll the transcript. The
   row leaves room around the card edges so their outlines stay visible.
   - Todos: progress of the agent's task list, one line per task with its
     number and name; opens All todos. Completed
     tasks leave the card when the next turn starts; once every task is
     completed, the card disappears when the turn ends. They stay away when the
     session is opened again; All todos keeps them. The dialog is
     a larger version of the card: full task numbers, names and progress labels
     on the left, with the same dependency graph on the right. Wrapped rows
     keep their graph nodes aligned. The heading stays visible while the list
     scrolls internally; deleted tasks are omitted.
   - Background processes: running and finished processes started by the
     agent. Finished entries fade from this card when a turn ends with no
     processes still running; the workbench Tasks panel keeps the session's
     retained entries. A process opens an inspector with command, output, Copy path and,
     while running, Stop. Long details scroll inside the inspector while its
     title and action buttons stay visible. Output scrolls separately and
     follows new lines unless you scroll up to read earlier output.
3. Composer ("Session message"):
   - Approval required card, when a tool call needs the user (starting live
     context shows its settings and Start instead of Approve; see Live
     context under Workbench): Approve, Reject,
     Reject with guidance (multi-line: Enter sends, Shift+Enter adds a line,
     Esc returns to the buttons). When the automatic reviewer (Auto Approve)
     sent the call to you, the card leads with the approval model's
     plain-language account: one sentence on what the operation does and a
     short Risks list. Its wording follows the Technical background setting in
     Preferences (everyday words for a General user, precise terms for a
     Professional user). A small "Explained by the approval model" label
     explains on hover or tap that what actually runs is the original
     parameters. One "Technical details" toggle (collapsed) shows Why Pine
     asked, the Agent's description, the Original parameters and Reviewer
     notes. With the Decisions path Pine waits up to about 10 seconds for the
     account before showing the card (the call shows "Automatic approval in
     progress" meanwhile); if it is not ready in time, the card appears with
     Technical details open and "The approval model is describing this
     operation…" until it arrives, and if none arrives the card shows the
     description and parameters directly. Cards without an account show why
     Pine asked under the title, then the description and parameters;
     Technical details then holds only the Reviewer notes (the sandbox or
     policy evidence and the reviewer's reason) and appears only when there
     are any. Adding, changing, renaming or turning on an MCP server
     asks in every mode but YOLO, with a card that says which server Pine wants to add
     or change, the command it runs on this computer (with the user's
     permissions, outside Pine's sandbox) or the address it connects to, where
     it is available (All projects or This project only) and the names of the
     credentials it receives (values hidden); Technical details holds the
     Server definition. When enabling a new tool would make the provider reprocess a
     very long context at full price, the card offers Activate now, Compress,
     then continue, or stopping the run.
   - Automation approval card, in place of the composer, when the agent asks to
     create, change, turn on or delete an automation, except in YOLO, where
     it does so without asking: it lists the triggers,
     what the automation reads, writes and can reach, and warnings; Approve
     (or Turn on / Delete), Reject, or Reject with guidance. A request made
     in a session WeChat started or used adds the line "Requested from
     WeChat"; such approvals are still answered only on this computer.
   - Questionnaire card, when the agent asks questions: Previous, Next, Cancel,
     Submit, plus a free-text answer.
   - Chip ("Creating a skill / an automation / an MCP server
     with Pine"), on a draft started from Manage with Pine; its remove button
     turns the draft into an ordinary conversation.
   - Attachment list (files, folders, conversations, projects, pasted text and images),
     a chip for selected content sent from a preview, and "Quoted passages"
     chips, each with Remove quote. Comment chips sent from a file preview's
     Comments card show the file, the comment's location and the comment. When
     the attachments are wider than the composer, the list glides to the one
     just added. The composer
     resizes smoothly as these
     appear and disappear.
   - Text box. Enter sends (Steer response while the agent works) and
     scrolls the conversation to the new message; Option+Enter (Alt+Enter)
     sends without moving the conversation, which keeps following the reply
     only if it was already at the bottom; Shift+Enter starts a new line.
     With the text box empty (no text, attachment or quote) and messages
     staged above it, Enter sends all of those now.
     Send, where the composer has it (see Dictate), behaves like Enter; its
     tooltip lists both: "Send message ↵" and
     "Send without scrolling to the bottom ⌥ ↵" (Alt ↵ on Windows and Linux),
     or the Steer response equivalents while the agent works. In a new
     session with no project, typing `@`
     chooses the project.
   - Slash commands: typing `/` first in the text box lists commands above it;
     typing on narrows the list by name or by what the command is called in
     the interface language. Up / Down choose, Enter or a click runs, Tab
     fills in the name, Esc closes the list and keeps the text as an ordinary
     message until the name after the slash is changed. A command is never sent to the agent, and attachments and
     quotes stay in the composer. Other text that starts with `/`, such as a
     path, is sent as a message. Other names a command answers to are shown
     in grey at the end of its row.
     - Text after the name goes with the command, whose row then says what
       it is for. `/stop` and `/export` take none.
     - Session: `/compact` (Compact context now; text after it says what the
       summary should focus on, and the model then writes that summary even
       where compaction is set to Semantic algorithm), `/stop`, `/rename`
       (opens the Rename dialog, or `/rename new name` renames at once),
       `/export`,
       `/side` (side chat; `/side question`, or `/btw question`, asks it
       there at once, or leaves the question in its text box while it is
       still answering).
     - Message: `/model`, `/effort`, `/mode` (approval mode) and `/attach`
       each open a second list with the choices and a check on the current
       one; more text filters it, and `/model` then searches every model of
       the connected providers. Choosing works as in the menus below the text
       box, with the same confirmations.
     - Pine: `/new` (text after it is sent as the new session's first
       message), `/orchestrator` (text is sent to it), `/search` (text is
       searched for), `/automations`, `/skills`, `/mcp`, `/memory`,
       `/usage`, `/help` (Guides) and `/settings`. Enter on one of the last
       seven opens it as its button does; a space after the name also lists
       what is in it, and choosing one opens that automation, Skill, server,
       note, time range, guide or settings section directly. More text
       filters the list.
     - What cannot run now is left out of the full list. Typing its name shows
       it greyed out with the reason, such as `/compact` while the agent
       works or before the first message.
     - The Orchestrator's composer has no `/compact`, `/rename`, `/side` or
       `/orchestrator`; the quick composer has only the Message commands.
   - Dictate (the Mac app on macOS 26 or later, in every interface language
     but Russian): a microphone button in place of Send and Steer response,
     which stay on Enter; its tooltip lists "Dictate ⌘ D" and those keys. Cmd+D
     does the same, also while the agent works and the button is Stop
     response. What is said is transcribed on this Mac in Pine's interface
     language and appears at the caret as it is spoken, replacing selected
     text; the text can be edited meanwhile. Words that may still change are
     grey, as in the Live context card, and take the normal text colour once
     settled or when dictation ends. While listening the button ("Stop
     dictation") opens leftwards into a red pill with a waveform that follows
     the voice, the time so far and a stop square, what sits left of it (the
     project picker or Optimize prompt) fades out until it ends, and an empty
     text box reads "Listening…". Clicking it, Cmd+D or Esc stops and keeps
     the text. Holding the button down instead listens until it is let go,
     and sliding left while holding ("Cancel") stops and puts back what the
     text box held before. While listening, Enter stops, waits for the last
     words and sends. It also stops
     after a minute without speech, and when the user switches tabs or the
     quick composer closes. Neither audio nor a transcript is saved. The first
     time, macOS asks to let Pine use the microphone and may download a
     speech model (shown with its progress). It listens to the microphone set
     as Dictation microphone in Pine Settings › General. If access is off, "Microphone
     access is off" offers Open System Settings. On Windows, on Linux, on
     earlier macOS versions, in a browser and on a phone the button stays Send.
   - Optimize prompt (or Cmd+Enter / Ctrl+Enter in the text box). In a new
     session it is a sparkles button with its label in a peach-to-blue
     gradient, right of the approval mode; holding Cmd/Ctrl shows the
     shortcut beside it. Once the session has started it sits left of the
     action button (also while the agent works, for a steering message), as
     an outlined pill holding its sparkles icon and a "⌘↵" (Windows and
     Linux: "Ctrl ↵") key, in the same gradient; the pill sits as far from the action button as the action
     button is from the composer's edge. Hovering it or reaching it with Tab blurs the key away in place
     and brings in the label "Optimize prompt" in the gradient as the button
     widens to the left, over the end of the text box without moving
     anything; it
     stays open while optimizing and closes again when the pointer or focus
     leaves. It has no tooltip, since its label names it; in a narrow
     composer (a phone or narrow window) it is just the icon, and only there
     a tooltip names it ("Optimize prompt ⌘ ↵"). Undo optimization rests as
     its icon and opens its label the same way, with a tooltip likewise only
     in a narrow composer. The
     prompt optimization model rewrites what was typed into a clearer, more
     specific prompt, following prompt-writing best practices, and keeps
     the same language. It also reads the project's name and folders, the
     session's opening request and its latest three turns (each request with
     the agent's final reply), and the names of
     attached files and quoted passages, to resolve references such as
     "that file" or "like before" without repeating them. Details only the user can supply are left as `[[…]]`
     blanks; the first one is selected afterwards. The button then becomes
     Undo optimization, which restores the original text, until the text
     box is emptied or sent; Cmd/Ctrl+Z in the text box also brings it back.
     While it works the text box, Send and Add attachment are disabled, the
     button reads "Optimizing…" (the gradient flows through it in a new
     session; it shimmers in a session), and the working light runs along
     the border in the same gradient instead of the accent color, growing in
     and fading out the same way; Esc cancels. It needs typed text. While
     the agent works it rewrites a steering message as a short, direct
     correction to the running turn rather than a full task brief, and Steer
     response waits until it is done. Attachments and quotes are
     kept as they are.
   - Reply suggestion: when the agent finishes answering in a session, the
     prompt optimization model suggests the next message the user might
     send, or stays silent when a suggestion would not help. Nothing shows
     while it is being written. As soon as the suggestion is
     written, it fades in where the placeholder was
     (after the placeholder fades out), in the same grey, followed by a
     "Tab →" key cap. Tab or → puts the suggestion in the
     text box and uses it up. On a phone or other touch device, an arrow
     button at the end of the row does this instead of the key cap. Any typing, including text an input method is
     still composing, replaces it at once and stops it from arriving; if the text box is emptied
     without using it, the same suggestion comes back at once, without the
     placeholder showing in between, until a new run starts. An unused
     suggestion is kept with the conversation: closing its tab or quitting
     Pine and reopening it later shows it again, until the user sends a
     message, uses it with Tab or →, or the conversation changes (a newer
     reply, a rewind or a compaction). Suggestions can be turned off with
     Reply suggestions in Pine Settings › Agent. They are written in the
     user's own style, with a batch of up to 60 of the user's recent short
     messages from all projects sent to the prompt optimization model as a
     reference; the batch is replaced at least hourly while in use. Match my
     prompt style in Pine Settings › Agent turns that off.
   - While the agent is working, a thin light runs clockwise along the text
     box's border, in the project's accent color (or, with "Pine Default",
     the Pine default color theme from Appearance settings; grey for
     Neutral), with a soft glow just around it. It grows out from the text
     box's bottom-right corner when the run starts and shrinks and fades away
     when the run ends. It is not shown while an approval or questionnaire
     card takes the text box's place or while the session's tab is in the
     background. With reduced motion turned on in the system, the light stays
     still at the bottom-right corner. It can be turned off with Working glow
     in Appearance settings. The quick composer and side chats don't show it.
   - Add attachment menu: File, Folder, Conversation, Project. Files can also be
     dropped or pasted; a session dragged from the sidebar is attached as a
     conversation. An attached conversation shows as a chip with its title
     ("Untitled conversation" when it has none) and its project's name;
     in a sent message, clicking the chip opens that session in a tab. The
     agent reads an attached conversation with its session tools, without
     asking for approval.
     Project opens "Add a project", a searchable list of the other projects
     with their folders ("There is no other project to add." when there is
     none; No Project is not offered). The picked project shows as a chip with
     its icon and name, marked "Project". Once the message is sent, the agent
     can work in that project's folders as well as its own for the rest of the
     conversation, with the access each folder has in that project's settings:
     read-only folders stay read-only. The conversation stays in its own
     project, with its own working directory, memory and skills. Changes to
     the attached project's folders apply from the agent's next step. Deleting
     the message that attached it, or editing that message and sending it
     without the project, takes the access away. The
     Orchestrator hands an attached project to the session it dispatches.
     With a model that hears and sees media natively (GPT-6.3 Astra), the
     agent listens to attached audio (WAV, MP3, M4A, OGG) itself. With an
     OpenAI key the file is uploaded to OpenAI; with the ChatGPT sign-in
     (OpenAI Codex) audio up to 36 MiB is sent with the request. For an
     attached video (MP4, MOV, WebM) Pine takes up to 32 frames, one per
     second at most, plus the soundtrack, on this computer, and sends those;
     the agent can ask for a shorter stretch to look more closely. These
     frames are taken in the desktop app only.
     With an Octavo model that watches video (Kimi K3.2 Flash), the agent
     watches an attached video (MP4, MOV, WebM) itself: the whole file is
     sent, up to 14 MB and 500 seconds. The videos of a conversation share
     500 seconds and a 20 MB request, and the oldest are left out first; for
     a longer or larger video the agent is told to make a shorter or smaller
     copy. Other models work from the file's name and any transcript instead.
   - Footer controls: project target ("Send to {name}", beside the action
     button in a new session), Model, Reasoning effort, approval mode, the
     Optimize prompt button in a new session or Context usage once the
     session has started, and the action button. Mod+R opens the approval
     mode menu, Mod+I the model menu and Mod+. the project target menu of a
     new session; holding Cmd/Ctrl slides each menu's shortcut in beside its
     arrow. The Model control starts with the
     selected model's provider icon (e.g. OpenRouter), drawn in a single
     colour that matches the control's text.
     A new session starts on the Default model from Models settings when
     one is set, otherwise on the model last picked in any Model menu (a
     new session's or a running one's), remembered as soon as it is picked.
     When no model was ever picked and an Aldine Account is signed in, that is
     Octavo's default chat model.
   - Narrow composer (a phone, a split or narrow window): the footer
     compacts step by step instead of letting controls overlap. The "Cache
     expired" badge shrinks to an amber database icon, then the environment
     and after it the approval mode show only their icons, then Context usage drops the session cost and its badges, the
     Model control drops the reasoning effort ("· High"), Context usage drops
     its percentage (leaving the ring), and at the narrowest the Model control
     shows only the provider icon and arrow. In between, the model name is
     cut short with "…". The hidden details stay in the Context usage
     popover and the Model menu.
   - Approval modes: Let Me Review (ask before risky actions), Auto Approve
     (balance autonomy and control), Autonomous Work (maximize autonomy
     without user action), YOLO (no permission constraints: Pine never
     asks for approval, with no exceptions; the agent can still ask questions
     of its own). Switching to YOLO
     asks for confirmation the first time after Pine starts, and not again
     until Pine is restarted; with the dialog's Don't show again checkbox
     ticked, Enable stops it from ever asking again. The choice is saved
     with the conversation and shared between desktop and remote devices. With Guide buttons on
     (General settings), the first item of the approval mode menu, "How
     approval modes work", above a divider, opens the "Tool calls and
     approvals" guide.
   - Environment: shown only when the user is signed in to an Aldine Account
     and has another device with remote control on, or Pine Cloud. The approval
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
     - Where cloud sync is not available, a session that has started has no
       Environment part.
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
     - While it moves, a card takes the composer's place: "Moving to
       {device}" with the progress and "Waiting for {device}", both with
       Cancel move. Then the tab shows the conversation on the other device
       by itself.
     - A conversation of a synced project that is on another device can be
       read here and updates by itself. Instead of the composer a card says
       "This conversation is on {device}", with "Open on {device}" (not in a
       browser), which shows it there in the same tab, and "Continue here",
       which makes it this device's; the other one can then only show it.
       The other device does not have to be online. While it works there the
       card says "{device} is working on this conversation" and "Continue
       here" waits until it stops. When that device went away in the middle
       ("{device} went away while it was working"), it can be continued after
       about fifteen minutes, maybe without the last part.
     - When a conversation went on in two places, such as on a device that was
       offline, nothing is lost: what only one device had becomes a
       conversation of its own, with the device's name after its title.
     - When a moved conversation used a model this device does not have, the
       Model control says Choose model, and nothing is sent until the user
       picks one. What was approved on the other device is asked again.
   - Model menu: Favorites (when there are none, Octavo's models, or Recently
     used without those), above them "Current model" when the model in use is
     not among them, Browse all models…, and a Reasoning effort slider, from
     Faster to Smarter with a dot per level, when the model offers more than
     one level. The chosen level's name is centered above it; Off turns the
     slider red and Maximum purple, and hovering the handle there explains the
     trade-off. With Guide buttons on, it starts with "How models work", which
     opens the "Models and providers" guide, and, when the slider is shown,
     "How reasoning effort works", which opens the "Reasoning effort" guide,
     above a divider. Pine remembers the reasoning effort last picked for each
     model: switching to a model, including a new session going back to the
     default model, restores that effort; a model never picked before starts
     on its usual default.
   - Model and approval wheels: scrolling up or down with the pointer on the
     Model control turns a curved wheel of the Model menu's models at the
     right of the conversation, and on the approval mode control a wheel of
     the approval modes at its left; the option it stops on is selected, and
     for YOLO a hint above the composer tells about it (see below). Swiping
     sideways with two fingers on a touchpad, or tilting a mouse wheel, opens them too, also
     anywhere in the conversation: left for the models, right for the approval
     modes. Over something that scrolls sideways itself, such as a wide table
     or a code block, the swipe scrolls that instead. With the models open,
     another swipe left widens the wheel with the finger and brings a smaller
     wheel of the model's reasoning efforts out at its right, highest at the
     top; models with a single level have none. The opposite swipe goes one
     level back, and closes the wheel from the models or the approval modes.
     Each swipe has to be a clear one, and goes one level only; going on to
     the next level the same way takes another swipe. Opening a wheel with a
     touchpad takes a nearly level swipe, begun with the fingers set down
     anew: scrolling up or down that drifts sideways opens none. While a wheel
     is open, scrolling up or down in the conversation turns it. A Mac
     trackpad with haptic feedback taps the finger with each option and level.
     With the pointer on a wheel it stays open and also takes clicks and
     drags; otherwise it leaves after a moment, on a click elsewhere or on
     typing. There are none while an approval or a question waits in the
     composer's place, none in the quick composer and none on a phone.
     "Swipe gestures" in Pine Settings › General turns them off, haptic
     feedback included; the menus are then the only way to change these.
   - Hints above the composer, bars in the style of a one-time tip:
     - "Connect a model to start talking with Pine.", for as long as no model
       is connected. It has no close button. "Connect a model" opens a
       dialog of that name over the conversation, with the two cards of Set
       up Pine's first step (see Dialogs and overlays). "Cancel" closes it,
       and reads "Done" once a model is connected; a click beside it does
       nothing.
     - Red, after picking YOLO on the wheel, when the menu's dialog would ask:
       YOLO is on at once and the hint only says so, with its risk. "Got it"
       hides it, and it goes by itself on changing to another mode, by any
       way, and once a message is sent. Don't show again works as in the
       dialog.
     - Amber, after switching to another model on the wheel in a conversation
       with a long context (from 131,072 tokens, as for the card about new
       tools): the switch applies, but the new model can't use the prompt
       cache. It says that the next message can be much slower and more
       expensive, or for a model from Octavo use up far more of the allowance,
       and that the model may perform less consistently. "Switch back"
       returns to the model and reasoning effort before, "Got it" hides the
       hint. It goes by itself on returning to that model, by any way, and
       once a message is sent.
     - The red and the amber one never show for a pick in the menus, which asks in a dialog before
       anything changes: YOLO as described above, and a model from the Model
       menu or Browse all models… in such a long conversation with "Switch
       to …?", the same explanation, a Don't show again checkbox, Cancel and
       Switch. With the box ticked, Switch stops both this dialog and the
       amber hint for good, in every conversation; the cache warning icon
       (see Context usage) still shows.
   - Sessions the agent starts: when asked, the agent can start a separate
     session that works in the background in this or another project. It
     appears in the left sidebar without opening a tab or changing the active
     session; open it from there. Its approval mode is the asking session's
     or a stricter one, never a looser one. In Let Me Review, starting it
     shows an Approval required card with its first message. When the user
     asks for a lighter or a different model, the agent picks the model and
     reasoning effort it runs on from the models the user has set up;
     otherwise it uses the default model (for sub-sessions of a conversation
     on an Octavo account's model, see below). That session's Model
     control shows the choice, the user can change it there like any other,
     and the "Started a session" marker names the model. The agent can also
     search the user's sessions in every project.
   - Sub-sessions: the agent can start the new session as a sub-session of
     the current one (the usual choice) or as a sibling; a sub-session can
     start only siblings, not sub-sessions of its own. The agent starts
     sub-sessions on its own when they help, without being asked: for
     independent pieces of work in parallel, for a long side investigation,
     or, on a substantial task when Web search is available, for one
     background sub-session that researches how others approach this kind of
     task while the agent keeps working, then folds the findings in. It does
     not start them for quick edits or simple questions.
     In a conversation on a model of the user's Octavo account, the plan
     limits how many sub-sessions run at once: 1 on Free, 3 on Plus, 8 on
     Pro; more wait in line and start by themselves as others finish. The
     agent decides when to start them, with the plan in mind. Which model
     they use when the user names none: the conversation's own on the largest
     plan, and Octavo's default model on the smaller ones. Pine also runs up to 3, 8 or 20
     requests to Octavo at once by plan, and lets the rest wait. The numbers
     come from Octavo and can change. When a conversation starts to use
     such a model, Pine tells the agent the plan and the percentage of the
     allowance left, and leaves it to the agent how to plan the work with
     that. When the user switches to a model of another service, Pine tells
     the agent that this no longer applies. The percentage is not updated later in the conversation, so
     Settings › Octavo has the current figure. Below the largest plan the agent may
     mention a larger one, once at most, when the plan clearly holds the task
     back. Conversations on other services have none of these limits.
     The agent can list a
     session's parent, sub-sessions and siblings, see what a running one is
     doing at that moment (thinking, writing a message, calling a tool or
     waiting for one), read their messages, including the text of a message
     still being written, and send them messages. It can also read any other session it found by
     searching, but only after a review, as for other access beyond the
     current work: in Let Me Review an Approval required card ("Read session
     …"), in Auto Approve and Autonomous Work the approval reviewer, in YOLO
     none. It can message those sessions too, reviewed the same way for
     every message ("Message session …"); when a message of yours clearly
     belongs to another session, the agent may forward it there and say
     where it went. The agent can also stop a session's current turn, as
     pressing Stop in it would; pending approvals and questions there end
     unanswered, and the session stays in the sidebar to be messaged again.
     Its own sub-sessions stop without asking; any other session is
     reviewed the same way first ("Stop session …"). The marker reads
     "Stopped session {name}", or "Nothing to stop in session {name}" when
     it was idle. A session cannot stop itself. When a
     sub-session finishes a turn its parent (or another session) started,
     fails in it, or waits for an approval in it, the
     parent's transcript shows a marker ("Sub-session {name} finished",
     "Sub-session {name} failed", "Sub-session {name} is waiting for your
     approval") that opens the sub-session, and the parent's agent reads
     the sub-session's reply and continues, even when the parent has no tab
     open. When the user writes in a sub-session themselves, the turns that
     follow add no marker and do not wake the parent, not even for an
     approval. The parent's agent learns of them without anything showing in
     its transcript: with the next message the parent gets, or before its
     next step while it is working, it reads which sub-sessions had updates,
     what the user said there and the last reply, all in one summary. Updates
     not passed on yet survive a restart of Pine. Sessions the Orchestrator
     dispatched differ: it hears of every turn, the user's own included. When
     the user presses Stop in a sub-session, the parent shows
     "You stopped sub-session {name}" instead, and its agent does not pick
     the work up on its own: it finishes any step it is in the middle of,
     then asks the user what to do next (resume or redirect the
     sub-session, take the work over, or drop it). A sub-session the
     parent's agent stopped itself adds no marker. A message one session sends another, and a
     sub-session's first message, show in the receiving transcript under a
     small "Started by {name}" or "From {name}" line that opens the sending
     session. Approvals of a sub-session are answered in its own tab.
   - Session titles: Pine titles a new session after its first exchange.
     When a later message starts a different task, the agent may update the
     title in the sidebar and tab to the work it is now doing. A title the
     user set with Rename conversation is never replaced silently: the
     agent's new title waits in a card at the end of the transcript, above
     the status cards ("Rename this session to “…”?", noting that the user
     named the session), with Don't suggest again, Not now and Rename.
     Rename applies the title (it then counts as the user's own), Not now
     keeps the current title, and Don't suggest again also stops the agent
     from proposing titles for that session. Renaming the session by hand
     closes an open suggestion.
   - Sessions the agent organizes: when asked, the agent can create, rename
     and delete session folders, move sessions into or out of folders, and
     rename sessions; the left sidebar updates at once. In Let Me Review this
     shows an Approval required card listing the changes. Deleting a session
     shows an Approval required card in every mode but YOLO; a session open
     in a tab stops and its tab closes once it is deleted.
   - Projects the agent manages: when asked, the agent can create a project
     from folders, rename one, add or remove its folders, change its working
     folder, set its icon and accent color (the same choices as Edit Project,
     including "Pine Default"), or delete it. Each change shows an Approval
     required card in every mode but YOLO; its Details list what will
     change. Deleting a project deletes its sessions but keeps its folders on
     disk; the agent cannot delete the project it runs in, No Project, or a
     project with a session still working. Renaming or changing the folders of
     the agent's own project takes effect when its reply ends and restarts that
     project's sessions, like saving in Edit Project; an icon or accent color
     change applies at once, even alongside a rename (the icon in the sidebar
     and project pickers, the accent color across the window while that
     project is active), and restarts nothing.
   - Computer Use (only while Settings › Agent › Tools › Computer use is on): the
     first control action requests permission to control
     desktop apps and browser tabs for the current task. Let Me Review shows
     one Approval required card; Auto Approve and Autonomous Work review the
     task grant automatically. Ordinary clicks, typing, scrolling, app switching,
     and navigation then continue without per-action reviews. The grant ends
     when the run finishes, Stop response is used, or the approval mode changes;
     it is not restored when reopening a session. OS permission requests,
     browser extension installation, and attaching files from this computer to
     a web page are approved separately; every file attachment shows its own
     Approval required card listing the files, even during an approved task
     (YOLO excepted). When the agent needs a sign-in in a Pine browser tab, a
     small Chrome window naming the site asks the user for the credentials;
     what the user types goes straight into the page and is never shown to the
     agent. If the user signs in on the page itself instead, or the page moves
     on, that window closes by itself. Pine's browser tabs sit in a Pine tab
     group and close when the session ends; the agent can hand one the user
     should keep over to the user, which moves it out of the group and leaves
     it open. A previously registered Pine browser extension is re-pointed at
     the current Pine app automatically when Computer Use starts. The extension is
     not installed by the agent: after its separately approved setup step,
     Pine shows the extension folder in Finder (File Explorer on Windows) and
     the agent tells the user how to load it from `chrome://extensions` with
     Developer mode and Load unpacked. That folder lives in Pine's support
     data (on macOS, `~/Library/Application Support/Pine/computer-use/chrome-extension`),
     so it stays valid across Pine updates. The agent is
     instructed to ask before consequential actions not already authorized,
     such as payments, sending, publishing, irreversible deletion, security
     changes, or sharing sensitive information with a new recipient. This
     depends on the agent's judgment, not an independent check on each click.
   - Context usage: the button shows a ring and the share of the context
     window in use, followed by the conversation's cost so far (e.g.
     "10% | ¥0.63", with the bare currency symbol, "<¥0.01" for tiny amounts)
     once a priced model has
     charged anything; models without pricing show no cost, and turning off
     Show cost in Pine Settings › General hides it here. With a DeepSeek model
     (by its name, from any provider but Octavo), an amber "Peak" badge follows the cost,
     here and in the popover, during DeepSeek's peak hours, when it charges
     double (Octavo always charges the lower price): 9:00-12:00 and 14:00-18:00 Beijing time, Monday to Friday, except
     China's public holidays. An amber warning icon comes last on the
     button, also without a cost, and a "Cache expired" badge with the reason
     beside the popover's Context usage heading, when the next message can't use the prompt cache, so it can be
     slower and use more of the allowance or cost more: with a model from
     Octavo, once the conversation has been idle for as long as Octavo keeps
     its cache (it says so with each reply; five minutes when it does not, and
     no warning when it keeps none), and with any model after switching to
     another one in a conversation with a long context (from 131,072 tokens).
     In such a long conversation it also appears after changing the reasoning
     effort, except with models known to keep the cache then: newer Claude
     models (unless thinking is turned on or off) and GPT-6 and later. Through
     Octavo, and through the OpenAI provider signed in with ChatGPT, it appears
     for these too.
     It appears by itself when the time runs out, also in a conversation
     opened again later, and goes once a message is sent, or on switching
     back to the model or effort of the last reply while the cache still
     lasts. In the popover a line under each
     badge explains it: that DeepSeek charges double at this time of day; that
     the model has to process the whole conversation again after it was idle,
     that the new model has to process it first, or that the model may have
     to process it again at the new effort, so the next message can be
     slower and use more of the allowance, or cost more. The button opens a
     popover with a Context usage section (a round dial with the share of the
     context window in use, red from 80% or once the cost limit is reached,
     then tokens used, context window, cache hit rate, Response speed, Compact
     context now) and a Cost section (conversation cost, in the currency chosen in Pine Settings ›
     General) with a Session cost limit switch and amount. Response speed is
     an estimate ("≈ 82 tok/s") for the last response alone: the output
     tokens the provider reported over the time they took to arrive, without
     the wait before the first one. Reasoning the provider hides or only
     summarizes is left out. The row is absent when the last response was
     stopped, failed, was too short or arrived all at once, when the provider
     reports no usable token count, and after Pine restarts until the next
     response. Reaching the limit
     stops the running session and blocks new prompts until the limit is raised
     or cleared; it can be set before a session starts. The notice that says
     so has "Learn why" (with Guide buttons on), which opens the tokens and
     cost step of "Context and tokens". The popover does not show Octavo's own usage: the
     plan's is in the sidebar's account row and Settings › Octavo. With a model from Octavo the conversation's cost and its limit work as with any
     other model: Octavo states what each reply cost, at the list price of the
     model's maker, which is also what counts towards the plan or the credits.
     It is not charged on top. A reply that was cut off adds no cost here.
     With Guide buttons on, the popover starts with an item above a divider,
     "How context works", which closes it and opens the "Context and tokens"
     guide.
   - Action button: Send message when idle; Steer response (adds the message
     to the running turn) or Stop response while the agent works. Where
     dictation is available, Dictate takes the place of Send and Steer (see
     Dictate above); Stop response stays while the message is empty. The Send
     and Steer tooltips also show Option+Enter (Alt+Enter), which sends
     without scrolling to the bottom; Stop's shows esc.

#### Orchestrator tab

The Orchestrator is one lasting conversation: the user says what they need, it
hands the work to a session in the right project and reports back. It never
does the work itself. It is kept in No Project but listed nowhere: No
Project's session list, history and search never show it; only its sidebar
entry opens it. There is only one Orchestrator conversation; every message
sent to the Orchestrator, from the sidebar entry, the quick composer or
WeChat, goes into it.

It is an ordinary session tab, pinned to the sidebar entry, with these
differences:

- Empty, it shows Pine's face in the middle with the title "What needs
  doing?" below it and a line saying it hands the work to a session in the right
  project, follows up, and comes back here when it's done or needs the
  user's call.
- The composer is the usual one, with the placeholder "Hand off a task the
  way you'd brief a colleague…". It has the usual attachments ("+") menu
  (files, folders, sessions and projects), drag and drop and pasted images, but no
  folder picker or @ mentions. The Orchestrator does not open attachments: it
  sees each one's name, type and size, and hands them to the session it
  dispatches, which can open them. Files sent from WeChat while plain text
  goes to the Orchestrator are attached the same way. The other way, it can send
  a file a session made to the user's WeChat, for example when they ask for
  it there; this needs "Allow sending files to WeChat" on, and a file from a
  session it did not dispatch is sent only after the user confirms on an
  Approval required card. Its model and
  permission mode menus work as in any session and are kept with the
  conversation; YOLO is not offered. The permission mode is also the most
  any session the Orchestrator dispatches may use (WeChat's Highest mode can
  lower it further).
- The tab's More actions menu (and the sidebar entry's right-click menu) has
  Export and Clear conversation; it has no Rename. Clear conversation asks
  first ("Clear the Orchestrator's conversation?", confirmed with Clear): the
  messages are cleared, sessions it dispatched stay where they are as
  ordinary sessions that no longer report here or show "From Orchestrator",
  and its notes in Memory are kept. The tab stays open on the empty Orchestrator, and the next message starts
  a new conversation.
- When a dispatched session finishes a turn, fails or is stopped, the
  Orchestrator reads the result and may carry the work on, with follow-ups
  to that session or new sessions in the same or other projects, over many
  rounds for large or cross-project work. It speaks of the work as its own
  and names a session only when the user needs to find it (an approval, a
  failure, a file, or when asked). It replies on its own once the work is
  done, something failed or stopped, it reaches a milestone worth hearing, or
  the user's call is needed, and tells the user what came of it, where
  the work was asked for: in WeChat for work asked in WeChat (or as a desktop
  notification when WeChat cannot take more messages now), otherwise in the
  conversation with a desktop notification. Dispatched sessions raise no
  completion sound or notification of their own; the user hears their
  results only from the Orchestrator. A session waiting for approval shows
  its own approval card and notification instead.
- It remembers like any No Project session: its notes (such as what the
  user calls a project) are No Project's notes, the This project notes of the
  Memory manager opened from its tab, and it reads the All projects notes too.
- The conversation reads like a chat: the Orchestrator's replies sit in
  grey bubbles on the left, and the user's messages sit in dark (light, in
  dark mode) bubbles on the right. Only its written replies show: its
  thinking, tool calls, dispatches and the reports of dispatched sessions do
  not, and the typing bubble notes them while they happen.
- The conversation never needs clearing or compacting by hand. When the user
  comes back after some hours, or the conversation has grown long, the
  Orchestrator starts its next turn with only the latest messages in mind;
  nothing is deleted, no compaction marker shows, and it looks up earlier
  messages when they come up. Quoting an older message, on the desktop or in
  WeChat, brings that message's context along.
- It scrolls like a chat: it opens at the end, and a sent message joins
  the bottom of the conversation instead of moving to the top with empty
  room held below it.
- Replies the Orchestrator sends one after another, with nothing shown
  between them, join into one bubble shape: a thin seam and small corners
  where they meet. When a new reply joins one already shown, that bubble's
  corners ease into the joined shape. The typing bubble joins a reply above
  it the same way, fading in under it rather than rising from the composer.
- While the Orchestrator works, a grey bubble at the end of the conversation
  (rising up from the composer and fading in along with the user's sent message) shows three animated typing dots, with a short note of its latest step
  ("Thinking", or a tool such as "Looking over Pine", then "Looked over Pine"
  once done) until the next step replaces it. A reply is not shown word by
  word: once written, it grows smoothly out of the typing bubble, note and
  all, into the whole message.
- Each user message shows where it came from, "From desktop" or "From
  WeChat", above the whole message, attachments included.
- A message sent while the Orchestrator works (from the desktop or from
  WeChat) waits above the composer in the user's own bubble color with a
  dashed edge, under its "From desktop" or "From WeChat" label, with the
  usual Withdraw and Send now buttons. Withdraw puts its text back in the
  composer as a desktop message.
- A report does not always get a reply. When a dispatched session reports,
  the typing bubble shows while the Orchestrator decides; if the report needs
  nothing from the user yet (for example, other sessions of the same request
  are still running), it sends no message: no WeChat message, no desktop
  notification, and the typing bubble sinks back into the composer as it
  fades out. The
  Orchestrator tells the user about reports held this way the next time it
  writes. When the user writes, the Orchestrator always answers.
- Approvals the Orchestrator needs use the usual Approval required card; only
  the user can answer it. The Orchestrator asks this way before it sends to,
  stops or renames a session it did not dispatch, and before it runs an
  automation now.
- Besides dispatching, the Orchestrator can on request list automations, turn
  one off or run one now (only when its permission mode and, from
  WeChat, WeChat's limit allow Autonomous Work), list, create (in a folder
  the user names) and rename projects, read settings, and list what is
  waiting for approval. It cannot turn automations on, create or edit them,
  delete projects, change settings or answer approvals: for those it points
  the user to the place on the computer (for example More › Automations, or
  `.auto <name> on` in WeChat).

A session the Orchestrator dispatched shows "Dispatched by the Orchestrator", with its network icon, at the
top of its transcript; clicking it opens the Orchestrator's tab. When it
also has a WeChat label, the two sit in one row with a dot between them. Its first
message shows only the task the Orchestrator handed over, and until the
session is titled its tab and sidebar entry show that task.

#### File tab

A preview of one file, with controls that depend on the format: Rendered or
Text view, page navigation, search, zoom, fit width, rotate, invert colors,
media player controls, sheet and layer pickers, and Open with default
application. "Send to tab…" or "Send selection to tab…" attaches the file or
the selected content to a session tab, or creates a session for it.

While a file tab is in front, Pine's right sidebar (the workbench column)
shows cards for that file instead of the session's cards: for project files
that can take comments, Comments on top and Details below, with the same
handle to resize them; other files show Details alone. It is closed by default for each file tab; the
footer's Comments button (Details for files that cannot take comments; with
the number of comments when there are any), the title bar's workbench button
and Mod+Alt+B open and close it, and the X on either card closes it. Each
file tab remembers whether it is open until the tab closes; switching to a
session tab brings back that session's own workbench. A new conversation
starts with the workbench closed, keeping the card arrangement of the session
it was started from. While a file tab shows
a kept version (see Artifact versions) it has no cards of its own: the
footer's Comments / Details button is hidden, the sidebar shows the
session's workbench as it was, and the footer's left side reads the file's
type and size instead.

The Details card lists the file's Type, Size (also in bytes), Modified,
Created (where the file system records it) and Location (its path in the
project, or its full path), then what the preview measured — Encoding and
Lines for text, Dimensions, Duration, Pages, Rows and Columns — and what the
format itself records, such as a document's title, author, application and
word count, a photo's camera, date taken, color mode and resolution, a
recording's codec and tags, an email's sender and recipients, or an
archive's entries.
In the Rendered view of a Markdown file, clicking an image (or focusing it
and pressing Enter) enlarges it: the window is blurred and the image moves
from its place in the document to the middle of the window. Its alt text or
file name is shown at the top with a close button (X) at the top right; a
floating toolbar at the bottom has previous and next buttons with the image
number ("2 / 5", only when the document has several images), Fit to window,
Zoom out, the zoom percentage and Zoom in. Mod + scroll also zooms; a
zoomed image can be scrolled around. Clicking outside the image, the close
button or Esc closes it, and the image returns to its place in the document.
Images that failed to load, are still loading or are links do not open.

Audio and video play in Pine's own player: a timeline (click or drag to
seek) above a row with Play/Pause, the current time and length, Comment on
this moment, Loop, Playback speed (a menu of speeds), Mute with a Volume
slider, and for video Picture in picture and Full screen. In full screen the
video fills a black screen and the same controls float over its bottom edge;
while it plays they and the pointer hide after a few seconds, and moving the
pointer or pressing a key brings them back. Commenting there leaves full
screen to show the comment box. The player's
keyboard shortcuts work while the preview is the active tab and focus is not
in a text field.

Right-clicking an image or a video opens the system's own context menu. This
works in file previews, in the enlarged Markdown image, and for images in
conversations (Markdown images, agent-built UI images and attachment
thumbnails). For an image: Copy Image, Save Image As…, then Copy File Path
and Show in Finder (Show in File Explorer on Windows, Show in Folder on Linux)
for a local file, or Copy Image Address for a web image. For a video: Save
Video As…, then Copy File Path and Show in Finder, or Copy Video Address. On
macOS a Share submenu below them shares the real file (or the web address)
through the system's share services such as AirDrop, Messages and Mail.
Images Pine decoded itself (such as TIFF and HEIC previews) offer only Copy
Image. Right-clicking text, links or empty space still shows no menu.

##### Comments

In a preview of a project file, comments collect change requests on parts of
the file and send them to a session together. What can be commented depends
on the format:

- Text: text, code, Markdown (Text or Rendered view), HTML, Word and other
  word-processor documents (DOCX, DOC, ODT, RTF, Pages), PDF, slides (PPTX,
  PPT, Keynote), EPUB e-books and email (EML, MSG).
- Cells: spreadsheet workbooks (XLSX, Numbers), CSV/TSV and other data
  tables, and SQLite tables.
- Areas: images, PDF pages, slides, PSD, OFD, Typst, PostScript, draw.io,
  Mermaid and other diagrams, and mind maps (XMind and similar).
- Time spans: audio and video.

How to comment:

- Selecting text shows a small floating menu under the selection with
  Comment. Choosing it, or pressing Mod+Alt+M, replaces the menu with a comment
  box ("Add a comment…") with Cancel and Comment. Enter saves, Shift+Enter
  starts a new line, and Esc cancels. Editing a comment in the panel works the
  same way. A selection that runs onto the next page or slide comments only
  on the part on the first one. In rendered Markdown, a math formula is
  commented on whole: selecting any part of it takes all of it, and the
  comment quotes the formula's TeX source.
- Selecting cells in a table shows the same Comment menu; the comment box
  names the range ("B2:D5", with the sheet name in workbooks).
- In formats with areas, a "Comment on area" button floats at the bottom
  right of the preview, whether or not the sidebar is open. It turns the
  pointer into a crosshair with "Drag to box an area" and Cancel at the top
  of the preview (Esc cancels too); dragging a box on an image, page or slide opens
  the comment box for that area.
- In audio and video, "Comment on this moment" in the player comments on the
  current time. To comment on a span, Shift-drag along the timeline, or press
  I at its start and O at its end; the button then reads "Comment on
  0:12–0:30" and Esc clears the marks. Commented spans show as amber bars
  above the timeline; clicking one jumps there and opens its comment.
- Commented passages are highlighted in amber, and commented cells and areas
  are boxed in amber. Clicking one opens the right sidebar at that comment.
- Saving the first comment on a file opens the right sidebar with that
  comment highlighted; later comments are highlighted there without
  reopening it.
- The Comments card (with the number of comments in its header) lists the
  comments in document order. Each shows its
  location — "Line 12" or "Lines 12–18", "Page 3", "Slide 2", a chapter or
  sheet name, cells ("B2:D5"), "Area", or a time span ("0:12–0:30") — a
  "Source view" or "Rendered view" tag when it was made in the other view,
  the quoted text (not for time spans; for an area, the text inside its box,
  if it has any that can be selected), the comment, and Edit and Delete (editing offers Cancel and Save). "Original
  text changed" marks a comment whose passage is no longer in the file after
  it changed; "File changed" marks an area comment made before the file
  changed. Clicking a comment
  scrolls to its passage, page, cells, area or time, switching view if
  needed. With no comments the card shows "No comments yet" and how to add one.
- At the bottom of the card, "Send N comments" opens a list of the project's
  session tabs and New session. Choosing one puts the comments into that
  session's composer as comment chips (file, location and comment), opens the
  session, and clears the comments from the preview. Clear all asks "Clear
  all comments?" before removing them.
- Area comments also add images to the composer's attachments, taken when the
  box was drawn: the whole page, slide or image with every box outlined, and
  a close-up of the area. Boxes on the same page share one page image and are
  numbered in it; boxes that overlap or sit close share a close-up, and a box
  over most of the page has none. A page gets at most 4 close-ups. One send
  makes at most 20 images, or one per page when the comments are on more than
  20 pages. If the file changed since, the agent is told to go by the images.
  A model without image input still gets each area's position and the text
  inside it. Removing a comment chip also removes the images only it used.
- A file holds up to 50 comments. Comments last until they are sent or
  cleared; they are not kept when Pine quits.

### Workbench

A resizable panel on the right of the window, kept per session. When it is open,
resizing the window changes this panel's width first, keeping the conversation
width until the panel reaches its minimum or maximum width. Resizing back
restores the previous proportions. Its leading edge can still be dragged to
trade width with the conversation. On narrow screens it opens as an overlay
without the width resize handle. The user's width is shared by all sessions. The agent can
widen the panel for its own session, usually with Preview as the only card
while one file is being worked on, and set it back afterwards. The window
grows and shrinks with it, so the conversation keeps its width; a window that
is maximized or fullscreen, or already as wide as the screen, takes the extra
width from the conversation instead, which stays readable, and so does Pine in
a browser. A widened panel is never narrower than the usual width; restoring a
window that was maximized meanwhile brings the panel back to it. Switching between sessions of different widths resizes the window
the same way. Dragging the edge of a widened panel changes that session only;
double-clicking the edge first restores the shared width, then the default.
After the user drags the edge, the agent leaves the width in that session
alone unless asked. The panel holds one or two cards stacked top and
bottom, with a handle to resize them. Each card header
has a panel switcher and buttons to open the content in a tab, add a card and
close the card. Closing the last card collapses the workbench; the next time
it opens it shows the default cards (Artifacts on top, Preview below) rather
than the card that was closed. Collapsing it any other way keeps its cards. The panels are:

- Artifacts: the session's deliverables, the files the agent submitted as
  results anywhere in the conversation, also before the messages that are
  loaded (newest first, each file once, with the agent's title and a one-line
  description when given); Preview in workbench. Files the agent only
  presents (to show progress or comparisons) are not listed. Conversations
  from before this feature list the files the agent presented.
  The agent can file deliverables into folders (nested, such as
  Reports › Week 1); folders are listed before files, newest activity first,
  and only group the list (the files stay where they are on disk). Click a
  folder to collapse or expand it; Pine remembers this per conversation.
  Files without a folder stay at the top level. Folders can't be created,
  renamed or rearranged by hand; ask the agent to refile deliverables.
  Each submission keeps a copy of the file (files up to 25 MB; up to 1 GB
  of copies per project, the oldest removed first); a file with more than
  one kept version shows a clock badge with the number of versions.
  Hovering a file, or moving keyboard focus to it, shows an Open button with
  a dropdown arrow over the right end of its row; the text and clock badge
  beneath fade out there and do not move.
  Open opens the file with the system's default application; the arrow (More
  actions) lists Show in file manager, Copy path, Preview in workbench, Open
  in tab, Version history (submitted files), Rename and Move to Trash (both
  only for files in a read-write project folder). Right-clicking the row
  lists the same actions, with Open first. In the web interface and over
  remote control, Open is Download file and there is no Show in file manager;
  touch screens show no button, and a long press opens the menu.
  Version history previews the file with the Version history menu open (see
  Preview). Deleting a conversation deletes its versions.
  Files can be dragged out of the list: onto Finder, the desktop or another
  app (as the real file), or into the message box or the Files tree (like a
  file dragged from the tree). In the web interface only files inside the
  project folders can be dragged, and only within Pine.
- Background processes: processes started by the agent, with their output.
- Preview: the file last presented by the agent or picked from Artifacts;
  Open in tab. For a submitted file, the header also has Version history (a
  clock button; see Artifact versions below). A file the agent presented
  gains it as soon as the agent submits that file, and each later
  submission joins the list right away, without reopening the preview.
  A bar below the preview has Open with default application (Download file in
  the web interface and over remote control) and, for project files in a
  format that takes comments, Comment. Comment opens the file in a tab with
  the Comments card beside it, where comments are made and sent (see
  Comments); the Preview card keeps the file. The bar is hidden while the
  card shows a kept version.
- Files: the project's file tree, with its folders and access levels. In a
  project that syncs, a crossed-out cloud at the end of a row marks what is not
  synced and an amber icon a file in conflict; other files have no mark. The
  right-click menu then says how the item syncs and has "Always sync" and
  "Don't sync", which also cover everything inside a folder and apply on every
  device.
- Live context (macOS 26 or later; listed only when available): marked
  with a small grey "BETA" badge beside its name, both in the card title
  and in the panel switcher's menu. It transcribes the microphone and/or
  system audio for the active conversation. Signed in to Aldine Account,
  Octavo does this by default: the audio is sent to Octavo, which tells
  speakers apart and recognizes languages by itself, also several in one
  conversation, and it counts towards the Octavo usage. Otherwise, or when
  "On this Mac" is chosen, this Mac transcribes in the one language
  chosen, free and offline, without telling speakers apart. Audio is
  never saved, only the text.
  The transcript fills the card; the controls sit in a row at the bottom of
  the card, like the composer, and stay there while the transcript scrolls.
  Before a capture the row shows two toggle buttons, Microphone and System
  audio (icons; each turns its source on or off on its own, and the last
  one on stays on), then
  Translate (a languages icon toggle, off by default and remembered; its
  tooltip says "Translate into {language}", and adds that nothing will be
  translated when the speech is already in that language), a button that
  shows "Octavo", or on this Mac the spoken language as a short code such
  as "EN (US)", "ZH (CN)" or "JA (JP)" (hover for the full name), and Start ("Continue" when the conversation already has a
  transcript). When the card is too narrow for its label, Start shows
  only its microphone icon (hover for "Start" or "Continue"); the
  button beside it is always shown in full. That button opens a menu:
  "Transcribe with" offers "Octavo" ("Tells speakers apart and recognizes
  the language") and "On this Mac" ("Free, and works offline"), and the
  choice is remembered; signed out, "Sign in to use Octavo" stands there.
  Below are the languages by their full names, such as "Chinese (China)";
  with Octavo they are under "Language if this Mac takes over". Then comes
  "Translate into" with
  the target's short code, a submenu of Pine's interface languages
  (default: the interface language). When this Mac transcribes and the spoken
  language and the target are the same, the menu says nothing will be
  translated.
  On a new session's page, Start first creates an empty conversation in the
  project the composer shows, opens it in that tab and captures into it;
  messages sent later go to that conversation, which stays in the session
  list even if no message is ever sent. Until its first message, that
  conversation's transcript area is blank: it never shows the new-session
  welcome heading and description, even after reopening it.
  While capturing, the row becomes a bar: a softly pulsing red dot and the
  listening time (paused time not counted), a waveform of the last few
  seconds of sound, the Translate toggle (turns translation on or off for
  the running capture at once), a pause button and a stop button (square
  icon). The
  waveform shows the microphone in the text colour and system audio in
  grey; silence is a flat line. Hovering the time shows the sources and
  what transcribes (Octavo, or this Mac and the language). While Pine
  connects to Octavo the dot is amber and "Connecting…" shows beside it;
  what is said meanwhile is not lost.
  Paused shows an amber dot, "Paused", a still waveform and a play button
  to resume. "Preparing…" shows while it gets ready. While macOS
  downloads the speech model for the language, the same row shows a small
  progress ring with "Downloading speech model…" and the percent.
  Only one conversation captures at a time; others show "Another
  conversation is capturing live context." with the capturing
  conversation's name, Show (opens it) and Stop, in place of the row.
  Notices appear just above the row: "Microphone access is off" or "System
  audio access is off" with Open System Settings (opens the matching
  Privacy & Security pane); "No system audio yet" with Open
  System Settings while capturing; other problems ("Live context ran into a
  problem", unsupported language, model download failed) with the details;
  and "This Mac is transcribing now", a plain notice with the reason, when
  Octavo cannot go on: the usage is used up (with the time it returns), the
  plan doesn't include Octavo at the moment, the person is signed out, or
  Octavo can't be reached for about 12 seconds. The capture goes on in the
  chosen language without telling speakers apart, and returns to Octavo by
  itself when it is reachable again or the usage is back. Error notices
  close with the × (Dismiss) at their top right. Translation problems show
  a plain grey notice with an amber languages icon: "No model to translate
  with" (choose a live translation model in Settings › Models, then turn
  translation on again) or "Translation isn't working right now" (Pine
  keeps trying); transcription goes on either way, and the × dismisses it.
  While this Mac transcribes and about 15 seconds of speech sound like
  another language than the one chosen (for example an English lecture captured as Chinese), a plain
  grey notice with an amber languages icon says "Sounds like <language>"
  with "Switch to <language>": it stops and restarts the capture in that
  language, with the same sources, and the transcript goes on in the same
  conversation. The × closes it for that conversation until Pine
  restarts; Pine never switches on its own.
  Before any text the transcript explains what live context does and where
  the audio goes (or says
  "Listening for the first words…" while capturing). Each block starts
  with who spoke and the time; a speaker's consecutive lines stay under
  one label until someone else speaks or two minutes pass. When this Mac
  transcribes, the label is "Me" (microphone) or "Others" (system audio).
  Words still forming are grey with a blinking caret at the end. The card
  follows new text while it is scrolled to the bottom. Scrolled well up
  (a card height, at least 400px), the same round "Scroll to bottom"
  button as the conversation's (a down chevron) fades in at the bottom right
  of the transcript, above the controls; it goes away near the bottom and
  when the transcript is deleted. The transcript's
  top and bottom edges fade wherever more text is hidden past them.
  With Octavo, labels are colored "Speaker n" pills (a microphone or speaker
  icon shows the source), also on words still forming; there they can still
  change. The microphone and system audio number their speakers separately.
  "?" means the voice is not known yet. Two labels found to be one voice
  later show as one name throughout. After stopping and continuing, or a
  long interruption, the same person may get a new number; Merge into joins
  them. "· Echo of system audio" with dimmed text
  marks other people's audio picked up by the microphone. Speaker labels
  look clickable (pointer, hover tint, tooltip "Click to rename or merge");
  clicking one opens Rename, "Use “Speaker n”" (once renamed) and Merge into
  (each target shows its microphone or speaker icon). Rename turns the label
  into a small field in place: Enter or clicking away saves, Esc cancels,
  and an empty name goes back to "Speaker n". Names are trimmed and at most
  40 characters; two speakers may share a name (merge them if they are one
  person). A new name shows on every block of that speaker, in every
  window, and stays after Stop and restarts. "Me" and "Others" (shown when this Mac transcribes) stand for the microphone and system audio, not
  people, and cannot be renamed.
  The agent can start live context itself when asked (for example "take
  notes of this class"): an Approval required card appears in every
  approval mode but YOLO, reading "Pine wants to start live context in this
  conversation.", listing Sources, "Transcribe with" (Octavo or On this
  Mac) and, on this Mac, Language (full name), saying where the audio goes,
  with a note that it can be paused or stopped from
  the Live context card, and Start in place of Approve. After Start the
  Live context card opens and pulses. The agent can pause, resume and stop
  this conversation's capture without asking, but never another
  conversation's; its calls show as "Started live context", "Paused live
  context", "Resumed live context" or "Stopped live context".
  The conversation's agent sees the transcript: each message the user
  sends carries the lines finalized since the previous message (only the
  most recent part when there is a lot) and the words being said right then, with the speaker names the card
  shows, and the agent can read earlier or complete ranges
  itself, which shows in the transcript as "Read the live context
  transcript" with an audio-lines icon. Nothing shows in the conversation
  when lines are attached. Other conversations, side chats and
  sub-sessions do not see it; after the transcript is deleted the agent is
  told to disregard it.
  With Translate on, each finished line gets its translation underneath in
  smaller grey text a few seconds later (words still forming are never
  translated); a short grey placeholder bar holds the place while it is
  translating. Turning it on during a capture also translates the last
  few lines said; Stop or turning it off drops what was still waiting.
  Translations are saved with the transcript and show again whenever
  Translate is on with the same target language; a speaker rename or merge
  does not translate again.
  Once the conversation has a transcript, a "…" button (Live context
  actions) sits in the card header beside Add card (in a narrow card the
  title shortens first, so the buttons stay visible), with:
  - Speakers (shown once speakers are labeled): a popover listing every
    speaker with its color and source icon, its name in a field (empty
    shows "Speaker n"; Enter or leaving the field saves, Esc puts it back),
    how many segments it speaks in, and a Merge into button.
  - Delete live context: asks first ("Delete this live context?"): the
    conversation's transcript, speaker names and translations are permanently
    deleted and it can't be undone; while this conversation is capturing,
    the dialog adds "The capture stops first." and Delete stops it before
    deleting.
    The card then shows its setup row again.
- Comments and Details: shown only while a file tab is in front, in place of
  the session's cards (see File tab); they have no panel switcher or Add
  card.
- Side chat: opened by the user only (panel switcher, Add card, or Follow up
  in the transcript); the agent's `ui_workbench_*` tools cannot open it. A
  card for the whole conversation shows "Not saved" and is discarded when
  closed or when its tab closes (both ask first); a follow-up card shows
  "Follow-up", is saved with the session, and has Delete follow-up (asks
  first). Questions can be edited and resent. It needs a session with at least
  one message.

Above the cards, the workbench's title bar shows Pine's version ("Version
X.Y.Z"), and nothing about updates; clicking it opens Pine Settings › About
and checks for updates there.

#### Artifact versions

The Version history menu (in the Preview card's header, and in the footer of
a file tab opened from Artifacts or from the Preview card's Open in tab)
lists Current file, then the kept versions newest first, each with its time,
what the agent said about that submission (up to two lines; hover for all of
it), its size and a "Current" badge on the one matching the file on disk. A
copy kept before a restore shows "Before restore". A note says when the file changed since
its last submission or no longer exists. Versions removed to save space, too
large to keep or not kept are listed but cannot be picked.

Picking a version shows that copy read-only in the same preview, with a bar
on top: "Version from …", a Compare with current switch (in the narrow
Preview card it is labelled with a compare icon; turned on, it shows the
changes from that version to the current file in place of the preview, for
text files up to 1 MB; turned off, the preview comes back. A Markdown file's
comparison is rendered: the document as it reads, with added blocks tinted
green, removed ones red, and edited headings, paragraphs and list items as
plain text with the changed words marked; tables, code and formulas that
changed show their old and new form. In a file tab, turning off the footer's
Rendered switch shows the line changes instead), Restore (asks first; only for
files in a read-write project folder) and an X for Back to current file.
Restoring first keeps the current file as a "Before restore" version, so it
can be undone, then shows the file as restored. While a file tab shows a
version, comments and Send to tab are hidden, and Open with default
application gives way to a Save as… button at the footer's right end (asks
where to save a copy of that version; in the browser it downloads the copy).
Picking another file in the Preview card returns it to the current file.

When the agent opens a card, or presents a file in the Preview card, that
card pulses in yellow until the user hovers or focuses it. A file the agent
presents fullscreen opens as a tab behind the active one, never taking
focus; the tab bar scrolls to show it, and the tab pulses the same way until
the user opens it. Cards or tabs
the user opens themselves do not pulse.

## Dialogs and overlays

- Pine Settings. The menu on the left lists the sections (General,
  Appearance, User profile, Models, Octavo, Agent, Projects, Sync, Remote control,
  Multiple users, About), and under each, always listed, the groups inside it, such as
  Interface, Notifications and System under General. The groups under Octavo
  depend on whether the user is signed in and has a key. On the right, all
  sections follow one another on one page in the menu's order, each under its
  title, from General at the top to About at the bottom. The page has no
  scroll bar: choosing a section or group in the menu goes to it, and as the
  page scrolls the menu marks the section and group being read and scrolls
  along to keep them in view.
  "Search settings" at
  the bottom of the menu lists matching sections and single settings in place
  of the menu; choosing one (Enter takes the first) scrolls to the section or
  setting, and Escape or the X clears the search. A phone shows
  a plain list of the sections first, then one section at a time. Settings with a few fixed choices, such as
  color mode, are dropdowns, except in User profile, where they are buttons
  side by side. The sections:
  - General: language (dropdown), currency (follows the system region by
    default; used for cost and cost limits at the European Central Bank's daily
    rate, US dollars when rates are unavailable; also picks which Octavo
    price is shown), Show cost (on by default;
    off hides the conversation cost beside Context usage at the bottom left
    of the composer, in every open window; the Context usage popover still
    shows it), Swipe gestures (on by default, not shown on a phone; off,
    neither swiping sideways in a conversation nor scrolling over the Model
    or approval mode control opens the model and approval wheels, in every
    open window), Guide buttons (on by
    default; off hides every button and menu item that opens a guide, and
    the one-time tips, in every open window), One-time tips (shown while
    Guide buttons is on; Show again, enabled once a tip was dismissed,
    shows them all again), Setup assistant (Run again closes the settings and
    opens the Set up Pine page), completion signal, attention
    notifications, quick composer shortcut, "Quick composer captures the app
    in front" (macOS desktop app only; on by default, greyed out while the
    quick composer is off; see Quick composer window), Dictation microphone
    (only where Dictate is available), keep running in the background (macOS
    and Windows desktop app), "Keep the computer awake while an agent works" (desktop
    app only; on by default; see Tray and menu bar), Proxy, diagnostic logging.
    "Dictation microphone" is a dropdown of the microphones connected now,
    read again each time it opens. "Follow system", the default, names the
    one macOS uses. Another choice applies from the next dictation, in every
    window; while it is not connected it is marked "(not connected)" and
    dictation uses the system's. Live context always uses the system's.
    "Proxy" shows the choice in use ("Follow system" by default, the
    manual proxy's address, or "Don't use a proxy"), and its "Set up" button
    opens the Proxy settings dialog with these three choices. "Follow
    system" uses the proxy from the operating system's settings for each
    address, PAC files and exceptions included, and follows a change without
    a restart; HTTP, HTTPS and SOCKS5 proxies without a sign-in work. On a
    Pine server it uses the variables `HTTP_PROXY`, `HTTPS_PROXY` and
    `NO_PROXY` the server was started with. "Set manually" shows Proxy
    address, "Connect directly to" and Save; it takes an HTTP or HTTPS proxy
    without a sign-in, such as `127.0.0.1:7890`, not SOCKS. "Don't use a
    proxy" always connects directly. A choice applies at once, except a first
    manual address, which applies on Save; the address is kept while another
    choice is in use. The setting covers Pine's
    own requests: models and provider sign-in, web search, remote MCP
    servers, Remote Control's signaling, WeChat, web images in replies and
    update checks and downloads. Commands the agent runs, local MCP servers
    and Amazon Bedrock models are not affected. This computer (localhost) is
    always reached directly.
  - Appearance: color mode (System, Light, Dark), Font size (a slider on
    its own row with ticks at 85%, 90%, 100%, 110%, 120% and 130%; 100% by
    default; drag it, click a tick or use the arrow keys; a drag applies when
    released; scales text together with controls and spacing everywhere in
    Pine, in every open window;
    pages shown in file previews keep their own size and have their own
    zoom), Pine default color theme
    (Neutral unless changed; the palettes are Neutral, Olive, Red, Rose,
    Orange, Green, Blue, Yellow, Violet), Working glow (the light running
    along the composer's border while the agent works; on by default,
    applies to every open window), Startup animation (macOS and Windows
    desktop app; on by default; off, the logo does not fly together when
    Pine opens and the window just fades in, from the next start on),
    sidebar blur (macOS), Monet font family
    (a switch, off by default: a serif reading font for assistant replies,
    session titles, headings, input placeholders and the model picker; your
    own messages, buttons, menus and the sidebar keep the interface font; it
    changes only how Pine looks, not how it writes), and under Reading:
    Transcript style (Standard or Verbose; Standard by default, see the
    standard transcript under the session transcript; applies to every open
    window; the Orchestrator's conversation is not affected) and inverted
    documents in dark mode.
  - Models: first "Default model": "Not specified" by default, so a new
    session starts on the model last picked in any Model menu. "Choose
    model" sets one, and from then on every new session starts on it (the
    Model menu of a new session can still change it for that session, and
    the next new session starts on the default again); "Clear" goes back to
    "Not specified". Then model catalog refresh; "Pi providers (CC
    Switch)" (desktop app only): a "Use providers from Pi" switch, off by
    default, that adds the
    providers in Pi's models.json (as set up in Pi or CC Switch), the file's
    path, how many providers were added and which were skipped and why, "Show
    in folder", "Choose folder…" and, after choosing one, "Use default
    folder" (the default is `PI_CODING_AGENT_DIR` or `~/.pi/agent`). Pine only
    reads that file, follows changes to it within a moment, never runs a key
    written as a `!command` (that provider is skipped), and cannot edit, sign
    in to or remove these providers; change them in Pi or CC Switch. Then
    title generation model, approval model, prompt optimization model (used
    by the composer's Optimize prompt; without one it uses the title
    generation model), live translation model (translates live context when
    its translation is on; without one it uses the title generation model).
    For each of these four that the user never picked, Pine uses the model
    Octavo recommends for that work, if there is one, when it would otherwise
    use an Octavo model from the Aldine Account or none at all, and never in
    place of another service's model. Each row shows the model in use. When the
    user picked none, a badge after the name of the kind of work says where
    the model comes from: "Follows title generation" (approval, prompt
    optimization, live translation), "Follows new sessions" (title
    generation), "Recommended by Octavo", or "Default" (images and Decisions;
    the Decisions row also has it after OpenRouter's default was picked by
    hand). On this
    page Aldine's logo stands left of the name of every kind of work that uses
    an Octavo model, picked or automatic. Next come
    image generation model (an OpenRouter image model by default, or "GPT
    Image" under a "ChatGPT" group, which runs on the user's ChatGPT plan
    through the OpenAI Codex sign-in and whose row reads "Newest model on
    your ChatGPT plan · uses Codex usage"; it is never picked automatically, its
    row is greyed out with "Sign in to OpenAI Codex to use it" until that
    sign-in exists, and once picked the setting explains that pictures use
    the plan's Codex usage and that the route is ChatGPT's own rather than a
    public API, so a later update may adjust it; ChatGPT chooses its newest
    image model itself and the agent's result names the one it used; the
    approval card for such a call says "on the ChatGPT subscription"), video
    generation model, Decisions model. Image, video and Decisions models come
    from OpenRouter and, while an Aldine Account is signed in, from Octavo as
    far as it offers that kind; Octavo's use the plan's weekly allowance and
    then Usage Credits. Until the user picks one, images and Decisions use
    OpenRouter's default model when OpenRouter is connected and otherwise
    Octavo's, the first in its list; a video model is never picked
    automatically. Picking the model that is Octavo's default for titles,
    approvals, prompt optimization, live translation, images or Decisions, by
    hand or with Octavo's optimized setup, follows that default: when Octavo
    changes it, Pine uses the new one and shows it here. Any other pick stays,
    unless Octavo no longer offers it (images excepted). The model of a
    conversation, and of new ones, does not follow; when it is gone, Pine says
    so and asks to choose another. An account that was signed in before
    0.40.3 is moved to Octavo's setup once, at the first start since, for all
    this work and for new conversations; open ones keep their models. Where the model's provider keeps content, the row says so
    after the model's name. While OpenRouter
    (or, for images, OpenAI Codex) is not set up and Octavo offers none, the
    image and video rows say so. The Decisions row says so while the service
    of the picked model is not connected; for an Octavo model it asks to sign
    in to the Aldine Account. The "Manage providers and models" in these
    sentences is a link that opens the model picker straight at its provider
    list.
  - Octavo: the official service that adds to Pine. It is
    used by signing in to an Aldine Account, which comes with a plan. Pine
    running as a server has no accounts, so the page is missing there (unless
    an old key is still saved, see below).
    "Aldine Account" has "Sign in", which
    opens the system browser; the page says "Finish signing in in your browser."
    with Cancel until that is done. Then Pine asks "Use Octavo's optimized
    setup?" and lists the models: the current model, title generation,
    approval, prompt optimization, live translation, image generation and
    Decisions, as far as Octavo names one. "Use setup" picks them all, for the
    open conversation and new ones, replacing earlier picks but not the way
    Auto Approve checks; "Not now" changes nothing. Signed in, the page shows the person's
    picture or initial, name and email with "Sign out" and "Manage account",
    which opens the account page in the browser, where the picture is uploaded
    and changed. Pine shows the change when the user comes back to it.
    Signed in or not, "Preferences" near the end of the page has the switch
    "Share anonymous analytics data", on by default. At most once a day, while
    Octavo is in use, Pine tells Octavo which of its addresses this computer
    could reach, how often that worked and how fast. Nothing about the
    account, the computer or conversations is sent. Octavo reads the province
    and the carrier from the connection and does not store the IP address.
    Only direct connections to Octavo that Pine makes anyway count, never
    those through a proxy; after a report Pine may also try one more address
    that Octavo names, once. Off, nothing is counted or sent, and results not
    sent yet are deleted. The choice is kept on this computer.
    Signed in, the page also has:

    - Plan: the plans, their names, usage and prices, and the notes below them
      come from Octavo and can change without an update of Pine; without a
      connection Pine shows what it read last. The plans are Free, Plus, Pro
      and Max; this describes Plus and Pro, and any two paid plans work the same way. First the present plan (such as "Octavo Free" or "Octavo Pro")
      with a line that says when it renews, ends or changes to Plus, that the
      last payment failed, that it is paused, or that the paid plan is not
      active right now. An account with a subscription has "Manage
      subscription", which opens the payment provider's page in the browser;
      cancelling (back to Free) and replacing the payment method are done
      there. Right below come its usage (see Usage) and then a list of the
      plans with the price a month and
      the usage as a multiple of Free's (Plus 10x, Pro 20x, Max 40x), "Current plan" on
      the present one. Prices, here and for Usage Credits, come from Octavo
      before tax, in the currency chosen in General when there is a price set
      for it and otherwise in US dollars, never converted; the buyer's country
      decides the currency and tax that are charged, so the payment page can
      differ. A price that is not known is left out. On Free, "Choose
      Plus" and "Choose Pro" open the payment page in the browser. On Plus,
      "Upgrade to Pro" first asks, showing the exact amount: "Pay" charges the
      saved payment method at once, without another page, and Pro starts within
      about a minute, during which the line says the plan is being updated. On
      Pro, "Switch to Plus" charges nothing: Pro stays until the next renewal,
      Plus shows "From" that date, and "Stay on Pro" takes it back. A
      subscription that was cancelled but has not ended yet has "Resume
      subscription" on its plan, which charges nothing and renews on the date
      it would have ended, and on Plus still "Upgrade to Pro", which resumes
      it too and charges the difference; both ask first and name the date and
      plan of the next renewal. These
      buttons are missing while the subscription is paused or unpaid.
      What went wrong, such as a declined payment, shows in red below the
      list. When Free takes no new accounts, the page says so and offers the
      paid plans and Usage Credits, and Usage is hidden until some are bought.
    - Usage, below the present plan's name: "Weekly allowance", which conversations and web searches use
      together, with the share used, a bar with six dots that cut it into roughly the week's days, and when it resets, then when it was
      last updated and Refresh. Plans are paid by the month, and each month is
      cut into four equal weeks with a quarter of its usage, so the allowance
      resets every 7 to 8 days, not always at the same hour; what is left over
      is not carried on. After an upgrade the running week grows for the days
      left, and the next one has all of Pro's usage. Only
      shares are shown, never amounts of money. Once the allowance is used up,
      the line below its bar says "Using credits now." when there are Usage
      Credits, and "Nothing is left of this allowance." otherwise. The used
      part of the bar is made of coloured segments, the largest first, for what
      the allowance was used for:
      Conversations (sky blue), Images (violet), Videos (pink), Decisions
      (screening of tool calls, amber), Web search (green), Reading web pages
      (orange) and Other (use of a kind this version of Pine does not know,
      gray). Pointing at a segment, or reaching it with Tab, shows a tooltip
      with its name and its percentage of the whole weekly allowance, such as
      "Web search 1.9%"; together they make the percentage used. While less
      than 10% is used, the used part is too short to divide: it has one
      colour, and pointing at it shows a tooltip that lists every kind with its
      percentage. It also has one colour, without a tooltip, when Octavo does
      not say what it was for. The smaller usage bars elsewhere have no
      segments.
    - Usage Credits: "Credits left" and the packs on sale, each with its
      number of credits, after it in small green how many times its price it
      pays for, such as "1.2×", its price, and
      "Buy", which opens the payment page in the browser. A pack is bought
      once, any number of times, by anyone signed in, also on Free; it is not a
      subscription. Conversations and web searches use the weekly allowance
      first and credits after it is used up, without anything to switch on,
      and the allowance again once it resets. Each purchase
      expires a year after its payment, and the credits that expire first are
      used first; "Next to expire" below the number says how many and on which
      day. The new
      number shows a little after the payment. When the packs cannot be read,
      "Retry" stands beside the reason.
    - Test models: only for the few accounts to which Octavo opened models
      that are being tried out. Each has a row with its name, the share used
      of a limit of its own and the reset, or "One-time limit, never resets"
      where it is not a weekly one. Using one takes nothing from
      the plan or Usage Credits, and neither pays once its limit is used up;
      other models still work then. Octavo can add and remove them at any time.
    - Available models: first "Octavo's optimized setup" with "Use setup",
      which asks the same question as after signing in, with the list of
      models, before it changes anything. Then all models by kind: Conversations, Specialized
      models, Images, Videos and Decisions, as far as there are any. A line
      here and below the plans says that a paid plan
      used in full on conversations gives far more inference, at the chat
      models' official prices, than the plan costs. It does not cover images
      and other uses.

    Problems with signing in show in red below the account. On another device
    using Pine through remote control the page shows the same, but signing in, signing
    out, the plan and the subscription are changed, and Usage Credits bought,
    only on the computer that runs Pine. The account's models are in the model picker under "Octavo
    (Aldine Account)", and are paid from the plan and Usage Credits; the cost
    shown beside Context usage is not charged on top. While signed in, Web search works without a key of
    its own (see Tools). Signing out takes these models and the search
    through Octavo away.
    A line on a usage bar marks the projected use, which is what even use would
    come to by now in the limit's reset period: a bar that ends before the line
    is behind that pace, one that goes past it is ahead. The bar turns red when
    the limit is used up. Without a known reset date there is no line.
    "Octavo (Aldine Account)", while signed in, comes first in the provider
    list of the model picker, set apart by a border and carrying the Aldine
    symbol as its icon. It has no sign-in or disconnect action there; that is
    done on this page. Its models appear in every model picker for chat models.
    Models added to or removed from the plan show up by themselves: Pine looks
    again when it starts and when a model picker or Settings opens. Context
    window, thinking levels and image input come from Octavo and Pi's model
    catalog.
    Octavo no longer works with a key ("Octavo by Aldine" in the model picker
    of earlier versions). At the first start after the update, someone who
    saved one and is not signed in sees the dialog "Octavo now works with an
    Aldine Account" on the computer that runs Pine: "Sign in" opens the
    browser as above, "Not now" closes it. It does not come back after either;
    signing in stays possible on this page and in the sidebar's account row.
    Conversations that used the key all open and go on with another connected
    model, so check the Model menu; models picked for new conversations or
    special work that were the key's are back on their defaults, and an
    automation set to one runs on the model of new conversations. Pine neither
    uses the saved key nor deletes it by itself: while it is still on this
    computer, the page has a "Key" part with "Remove key", which asks first
    and cannot be undone. The part is gone after that.

  - Agent, in two titled groups:
    - Behavior: Interactive answers switch (enabled by default;
      in WeChat an interactive answer arrives as text, lists and tables; its
      buttons, or the options of a block's only picker, are numbered and the
      user answers by replying with the number; other controls work only in
      Pine), Interim answers switch (enabled by default; applies
      from the next message), Reply suggestions switch (suggest the next
      message in the composer after the agent answers; on by default),
      Match my prompt style switch (write those suggestions the way the user
      writes, by sending a batch of their recent short messages from all
      projects to the prompt optimization model; on by default, unavailable
      while Reply suggestions is off),
      Remember across sessions switch (enabled by default, applies from the
      next message; off, Pine neither reads nor saves memory notes, which stay
      and can still be managed in the Memory manager; "More › Memory" in its
      description is a link that closes settings and opens the Memory
      manager), Share approximate
      location with AI switch, automatic approval path, context compaction
      strategy and method. With Guide buttons on, the question marks beside
      the approval path and the two compaction settings open a one-page guide
      comparing that setting's options instead of a tooltip; with
      them off, or beside settings without a guide, a question mark shows a
      short description on hover (tap on touch screens).
    - Tools: "Choose what Pine can do. Everything is on by default; a change
      applies from your next message." One row per tool family, each with an
      icon, a one-line description and a switch, all on by default: Shell
      commands, Web search (runs through Parallel or TinyFish, with the user's
      own API key for that service, or through Octavo with an Aldine Account:
      the row's description ends with "Using Parallel.", "Using TinyFish.",
      "Using Octavo by Aldine." or what is missing, and a button before its
      switch, "Add key" or "Change", opens the "Set up web search" dialog.
      This is where to switch between an own key and Octavo. It has the
      Service choice (Parallel, TinyFish, Octavo by Aldine), the API key
      field, which says where to get a key, and Save. Each service keeps its
      own key, so switching back needs no new key: leave the field empty and
      save. Octavo by Aldine can be picked only while signed in to an Aldine
      Account (Settings › Octavo), needs no key, and counts towards the
      plan's allowance like conversations; Pine running as a server does not list it.
      Until the user picks a service, Pine uses a saved key (Parallel first)
      and otherwise Octavo while signed in. Someone who picked Octavo and
      signs out has no web search until they sign in again or pick another
      service here: a saved key is not used by itself, and the row says to
      sign in. Without a key and without an Aldine Account the web tools stay
      unavailable even while the switch is on), Computer use, Image and video
      generation ("Models" in its description is a link to Settings ›
      Models), Artifacts and
      workbench, Live Context (off, Pine also stops seeing the live
      transcript), Sessions, Projects, Skills, Automations, MCP servers.
      Off, the agent gets none of that family's tools; open conversations
      pick the change up when their next message starts, never mid-reply,
      and the agent is told which families are off so it can point the user
      back here. Reading and editing files, the to-do list, the clock,
      questions to the user and Pine's own UI reference have no switch.
  - User profile, top to bottom: Name and pronouns (one field: type
    the name Pine should call you, and pick pronouns from the compact
    dropdown at its right end: Not specified, he/him, she/her, they/them or
    Custom; Custom shows a short text field below for your own wording; Not
    specified by default; Pine uses the pronouns when it refers to you in the
    third person), communication style (Calm & professional, Neutral or Warm
    & friendly), technical background, work style (Full takeover, the
    default: Pine drives the task itself and quotes or summarizes the parts
    of a file it discusses, so you can follow its conclusions and changes
    without opening the file beside the chat; Collaborate: Pine assumes you
    have the file open, points to sections, paragraphs or line numbers
    instead of repeating them, keeps you in the loop and asks before key
    decisions; automations always run as Full takeover), personal details,
    custom instructions. Changes save automatically and apply from the next
    message in every conversation.
  - Multiple users (desktop app only): "Add user" opens the Add a user
    dialog (name, avatar from a grid of emoji or the name's initial, colour,
    and "Copy my model connections", on by default, which copies the API
    keys, sign-ins and model choices and nothing else). Each user is a row
    with their avatar and name; the user Pine runs as is marked "Current".
    The pencil button edits a user's name, avatar and colour; the "…" menu
    of every other user has "Switch to this user" and, except for the first
    user Pine ever had, "Delete user" (confirms, then moves that user's
    conversations, projects, memory and model connections to the Trash).
    With more than one user the section also shows "Ask who's using Pine
    when it opens" (on by default; off, Pine opens as whoever used it last)
    and a note that only the current user's automations and WeChat remote
    run. Switching restarts Pine as that user, asking first if sessions are
    running or remote control is on.
  - Projects: every project with its data usage; New Project, Edit, clear
    temporary files, clear attachments.
  - Sync (only where Pine has a sync service): signed out, it only offers
    "Sign in". Signed in: "Sync settings" (on by default) makes appearance,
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
    lists the account's synced projects with icon, size and last update: "Add to this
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
    In Pine Cloud this page needs no sign-in and settings sync is on from the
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
  - Remote control (desktop app only): at the top, "Keep the computer awake
    while remote control is on" (off by default) keeps the computer from
    sleeping while Browser access is on or WeChat is receiving tasks; the
    display can still turn off and closing the lid still sleeps. While it is
    on and no remote control is on, it notes the computer sleeps as usual. It
    works by itself, whether or not "Keep the computer awake while an agent
    works" in General is on (see Tray and menu bar).
    Below it, "Remote control via Aldine" pairs other devices by QR code or
    pairing link (no port forwarding, end-to-end encrypted) and lists paired devices to rename or remove; it needs Browser
    access turned on. The pairing dialog recommends the system QR scanner
    (usually Camera) and native browser; Chinese text warns against scanners
    in WeChat, Alipay and QQ. Pine Remote's computer list has "Scan pairing
    code", which opens the camera with a Back button and a camera-permission
    error if access fails. Next to it, "Paste pairing link" replaces both buttons
    with a text field, a "Pair" button (or Enter) and Cancel; extra text
    around the link is ignored. Home Screen users scan or paste inside that
    app to save computers there. "Switch computer" returns to this list even with one
    paired computer, so another can be added. Selecting a computer keeps that
    connection until the user switches or it disconnects. When Pine is a big
    release (0.29 to 0.30) behind the remote control page and the newer Pine
    can be downloaded, Remote control via Aldine pauses: connected devices
    disconnect, none can connect or pair, and the switch stays on. A "Remote
    control is paused" notice under the switch names both versions and has
    "Update Pine", which opens the update dialog. Devices are told to update
    Pine on the computer. It resumes by itself after the update, with every
    device still paired. Browser access and WeChat are not affected.
    Below the paired devices, "Your devices" with "Show devices" opens the
    devices of the Aldine Account (see Your devices); missing where Pine knows
    no account service.
    Browser access serves Pine to a browser behind an access
    password. Below it, the "WeChat" group lets the
    user send tasks to Pine from their own WeChat through ClawBot. Not
    connected: "Connect WeChat" opens a dialog with a QR code to scan in
    WeChat (a placeholder of the same size holds its place while it loads),
    a countdown, the phase text (scan,
    "Scanned. Confirm on your phone.", a verification-code field when WeChat
    asks for one), and then a pairing step: "In WeChat, send any message (a
    single dot is enough) to the bot. It replies with a 6-digit code. Enter
    it here." with six slots that fill as digits are typed (digits only;
    pasting the code fills them all; the code is sent as soon as the sixth
    digit is entered, or with Submit), attempts left and a countdown. A wrong
    code empties the slots in red; the right one shows a check mark across
    them, then the dialog closes. "Try again" shows after the code expires. Connected: "WeChat account XXXX-XXXX" with
    a status badge (Online, Connecting, Retrying, Scan again needed, Paused),
    "Scan again" when needed, "Disconnect" (asks first: sessions only WeChat
    holds stop and the WeChat permission settings return to their defaults),
    "Receive tasks from WeChat" (off pauses it; only this computer can turn
    it back on), "Plain messages go to" ("Orchestrator" or "Current session":
    where a WeChat message that is not a dot command goes; the Orchestrator can
    start sessions in any project, relays their approval cards and tells the
    user their results itself, each WeChat reply arriving as one message with no heading, like a message from a person; the sessions it started push no results of their own, and `.u 9` takes over the session it last reported on; new connections start on Orchestrator, connections made before the
    Orchestrator existed stay on Current session and get a one-time note in
    WeChat; in WeChat `.u` talks to a session directly and `.home` (or 指挥中心; the older 指挥 and 助理 still work)
    goes back to the Orchestrator), "Default project" (projects or "No Project"), "Highest
    approval mode" (Let Me Review, Auto Approve, Autonomous Work, YOLO, with
    a warning under YOLO; choosing YOLO asks for confirmation first),
    "Default approval mode" (only modes within the
    highest), "Allow approving high-risk actions from WeChat" (native
    execution outside the sandbox and destructive commands; off by default;
    an approval card from Auto Approve carries the reviewer's one-line
    summary ("Reviewer: …"), and .N also lists its risks),
    "Allow sending files to WeChat" (the session's artifacts, up to 100 MB;
    off by default; when on, up to three files a task submitted or opened
    are also sent right after its result, and the rest stay on `.o`; a file
    that cannot be sent is named in a reply). "Good to know" notes say it works only while Pine runs
    and the computer is awake, messages pass through Tencent's servers, the
    account can read session titles, search results and replies of every project, a proxy may be
    blocked, one WeChat account connects to one computer, in WeChat .help
    (or .?) lists the commands, plain text goes where "Plain messages go
    to" says, and replying 批准 12 or .y 12 approves card 12 (拒绝 12 or .d 12
    rejects it; only the whole message counts, never a voice message, and
    the Orchestrator can never approve),
    and tasks that reach Pine more than 10 minutes after they were sent wait
    until they are confirmed in WeChat. Below the notes, the "Run Pine on a
    server" row has a "View docs" button that opens the server guide. If the
    settings could not be read, the
    group says they were reset and WeChat remote is paused. WeChat remote
    always raises a system notification, even with attention notifications
    off, when a session is started from WeChat, an existing session is first
    used from WeChat, a high-risk action is approved from WeChat, a file is
    sent to WeChat, a session is deleted from WeChat, an automation is run
    from WeChat, a session is switched to YOLO from WeChat, WeChat needs a new
    scan, WeChat remote is paused, or its settings were reset. Clicking one
    brings Pine's window forward. The tray menu has a "WeChat remote" switch
    (see Tray and menu bar). A WeChat voice message is sent to the session
    as plain text (never as a command): WeChat's own transcript when it has
    one; otherwise, on macOS 26 or later, Pine transcribes the recording on
    this computer (in Pine's language, or the language it hears) and its
    reply starts with "(Transcribed on this computer)" and the text it heard.
    When that is not possible, the reply asks the user to type instead.
  - About (always last): Pine's icon, "Version X.Y.Z", "By" followed by the
    Aldine logo (light or dark to match the theme) and
    a one-line description. "Check for updates" (desktop app only) opens the
    update dialog when a release is available and otherwise says "Pine is up
    to date." (fading out after five seconds) or that the check failed.
    "Download updates automatically" (desktop app only, on by default, for
    everyone using Pine on this computer) downloads new versions in the
    background; while the last download failed, the reason shows under it and
    Pine tries again by itself. Turned off, Pine still looks for new versions
    and leaves the download to the user. Links: Documentation (the Chinese
    guide for Chinese interfaces, else English), Source code, Release notes
    and Report an issue open in the browser. License shows "GNU Affero
    General Public License v3.0 or later" with the copyright line; selecting
    it opens Pine's LICENSE file on GitHub. "Open-source software" lists,
    after a short loading placeholder, a search field (name or license),
    "Adapted and bundled projects" (ported code, UI components, fonts, native
    libraries and speech models, each with its license) and "Packages (N)",
    grouped by license into collapsed groups with counts that fold open and
    closed smoothly; searching opens every matching group. Selecting any
    entry opens its project page in the browser (a package without a
    homepage opens on npm).
- New Project / Edit Project: name, icon, accent color (a row of round
  swatches, each named on hover: "Pine Default" first, with a dashed edge,
  which follows the Appearance setting, then Neutral, Olive, Red, Rose,
  Orange, Green, Blue, Yellow and Violet; the chosen one has a ring), default
  folder,
  additional context folders with access (Read only, Read and write); the
  question mark beside "Additional context folders" opens the "Projects and
  folder access" guide (with Guide buttons on). A project's folders can't
  repeat or sit inside one another: choosing a new default folder (Change)
  removes any folder that contains it or lies inside it (moving the default
  from A to A/B drops A, while the old default otherwise stays as a context
  folder), and "Add folders" skips such folders with a notice. Saving
  a new name or folders restarts the project's sessions; a save that changes
  only the icon or accent color applies at once and leaves open sessions and
  their tabs as they are. Edit Project of an existing project also has "Cloud
  sync" where Pine has a sync service: its state, and "Set up sync" or
  "Manage" (signed out, the button leads to Settings › Sync).
- Sync a project ("Set up sync" in Edit Project): counts what will be uploaded
  and what stays on this device, before anything is sent. The project's
  conversations are uploaded too and use cloud storage, as the dialog says; its
  name and icon stay the same on every device. "Files that are not
  synced" are grouped by reason: may hold passwords or keys, very large files,
  marked by the project itself, can be made again (dependencies, caches, build
  results), system and temporary files; a switch syncs an item anyway. Links
  and special files can't be synced. "Start syncing" is unavailable when the
  cloud has too little space left. Once it syncs, the same dialog ("Manage")
  shows progress, conflicts, the files that are not synced and those only on
  other devices. "Stop syncing" asks whether to keep or delete the cloud copy (Pine Cloud can
  only keep it);
  the files on this device stay either way, and so do the conversations, which
  can then all be continued here.
- Sync dialog (the sync line in the left sidebar's footer): conflicts,
  problems and progress of each project, with "Manage", and "Sync settings". A
  file changed on two devices keeps both versions in the folder until one of
  "Let the agent merge" (starts a new conversation in the project), "Keep this
  device's", "Keep the other one" or "Keep both" is chosen; a file deleted on
  one device and changed on another offers "Keep the file" and "Delete the
  file". Before many files are deleted at once Pine stops and offers "Bring
  files back" and "Go on deleting". When the account's settings differ from this
  device's it offers "Choose" and "Don't sync".
- Automations manager ("How automations work" beside the title opens the
  "Automations" guide), with tabs: Activity (runs with status such as Running,
  Found something, Nothing new, Failed; Refresh, Mark all as read, Show runs
  with nothing new; opening a run opens its session), Automations (each with
  its triggers and permissions, On/Off/Paused state, Run now, Edit
  definition as JSON with Check, Delete, and a "Tell the Orchestrator"
  switch, on by default: after each run that found something or failed,
  the Orchestrator hears how it went and tells the user when it matters,
  or keeps quiet when it does not) and Secrets (named values such as API
  tokens that automations may use, stored encrypted on this computer and
  changeable only in the desktop app). Manage with Pine starts an automation
  draft. Automations run only while Pine is open unless keeping Pine running
  in the background is on.
- Skills manager ("How Skills work" beside the title opens the "Skills"
  guide): global and project Skills; create, edit, enable per project,
  delete; Manage with Pine.
- MCP servers manager ("How MCP servers work" beside the title opens the
  "MCP servers" guide): servers for this project or all projects; add, edit,
  enable, remove, refresh status; Manage with Pine.
- Memory manager ("How memory works" beside the title opens the "Memory"
  guide): the saved notes in tabs, This project and All projects; each note
  with its name, one-line summary, an Unverified badge
  when Pine has not confirmed it, and an Edit button. Edit opens Edit memory
  with Summary, Details and a Verified switch, plus Delete, which asks first.
  Refresh memories reloads the list. It works whether or not Remember across
  sessions is on (Pine Settings › Agent). Notes are created by Pine, not here.
- Usage: opened from the sidebar's More menu › Usage. What every model used
  and cost, in all projects and with any provider. 7 days, 30 days (the
  default), 90 days or All time sets the period; three figures show its Cost,
  Tokens (with the share of input that came from the cache) and Requests.
  Model, Purpose or Project groups the chart and the list below it, and Cost
  or Tokens sets what they measure. The chart has a bar for each day, or for
  each month over a long time; hovering over a bar shows its parts. The five
  largest groups have a color and the others are gray. Purpose tells apart
  Conversations, Side chats, Context compaction, Keeping the cache, Titles,
  Approval reviews, Prompt optimization and reply suggestions, Live
  translation, Image generation and Video generation. Work beside the
  conversations, such as titles, is Not tied to a project. The list shows the
  six largest and Show all has the rest. Deleted conversations are not
  included. Titles, approval reviews, prompt optimization, live translation
  and image generation are counted only since this dialog was added to Pine.
  Costs follow list prices or what the service states and are not a bill:
  models used through a subscription are not charged this way. "–" means a
  model is free or its price is unknown. While signed in to an Aldine Account,
  All models and Octavo switch between what this computer counted and
  Octavo's own records, which cover every computer of the account and add web
  search and reading pages, both without a cost. They cannot be grouped by
  Project, are not added to All models, and begin when Octavo started keeping
  them (the dialog names the date); if Octavo cannot show them, the dialog
  says so with Retry. How much of an Octavo plan is used is shown under
  Settings › Octavo instead.
- Session search overlay: search across all projects, open a result.
- Model picker, provider sign-in, custom model and custom provider dialogs,
  opened from the composer's Model control or Pine Settings › Models.
  Providers and models from Pi's models.json carry a "Pi" badge, their
  provider IDs start with `pi-`, and they have no sign-in or disconnect
  action. Command Code connects like the other providers, with an account and
  plan of the user's own that includes Provider API access: "Sign in with
  browser" shows Open browser and connects by itself once the user has signed in
  there, or takes a pasted key when the browser is on another computer; "API
  key" takes a key directly. Pine does not pick up a key saved by Command Code's own tool.
  Every model list starts with Octavo's models, set apart by a border around
  the whole group, while an Aldine Account is signed in and
  Octavo has models of that kind. The chat model list goes on with
  the user's "Favorites", then the other providers' models. The
  composer's Model menu lists Octavo's models first too, in the same border,
  among the favorites it shows, or all of them when there are no favorites.
  Chat model rows start with their provider's icon (e.g. OpenRouter). In the
  decisions, image and video generation model pickers, where models come
  from OpenRouter and Octavo (plus the opt-in ChatGPT group in the image
  picker), each
  row instead starts with the icon of the company that
  makes the model (Google, OpenAI, Black Forest Labs, …), or a generic shield,
  image or video icon when Pine doesn't recognize the maker. "The provider
  keeps prompts and results for a time" below a model's ID marks an Octavo
  model whose provider does not delete them at once. Octavo decides which of
  its models, chat models included, carry such a note and what it says. Octavo's
  models keep Octavo's order, its default first. Octavo's specialized models
  are only for work such as titles and approvals: they appear in those pickers
  but not in the Model menu, Browse all models… or the Default model's picker.
  Some carry a "Default",
  "Light" or "Flagship" badge (blue, green and violet), and a test model opened to the
  account a "Test" badge (amber), beside the name, in every model list, the
  composer's Model menu and the available models under Settings › Octavo. A test
  model is never a default: Pine uses one only where it was picked. The selected
  model's row shows a check mark in its place.
- Guides overview: opened from the sidebar's More menu › Guides. Every
  guide in one list, grouped under Getting started, Working with Pine,
  Extending Pine and Settings explained; each row shows the guide's icon,
  title and one-line summary. Clicking a row opens that guide on top of the
  list; closing the guide returns to the list. The first row, "Set up Pine",
  is not a guide: it closes the list and opens the Set up Pine page.
- Set up Pine: a page that fills the whole window rather than a dialog. It
  opens by itself the first time Pine starts without a model connected, and
  any time from the first row of the Guides overview, or with Setup assistant ›
  Run again in Settings › General. It has four steps,
  and one more after signing in to an Aldine Account,
  listed on the left beside Pine's face, or above the step in a narrower
  window and on a phone; a step that is done shows a check mark. Below
  the steps on the left drift ribbons of fine fibers in several
  colors. The whole page keeps Pine's neutral color whatever the
  project's. At the
  bottom, "Skip" passes over a step and "Back" returns to the one before.
  One step fades out, shrinking and blurring slightly, before the next fades
  in the opposite way.
  The page has no close button: it ends with its last step, by "Done",
  or by "Skip" where that step can be skipped, and then does not open by itself again. Its two sides then
  slide out to the left and right, the logo comes together on the plain window
  as at startup, with "Welcome" below it (not with Startup animation turned off), and that fades away;
  with reduced motion the page just closes. The window still moves
  by its top edge. While the page is open, the keyboard shortcuts for tabs,
  panels and dialogs do nothing, except that Mod+W closes the window. When
  the page opens by itself, a workbench that was left open appears, and widens
  the window, only once the page is gone.
  - Model, "Connect a model": two equal cards. "Aldine Account" signs in
    through the browser with "Sign in", to use Octavo's models and web search
    without a key. "My own
    subscription or API key" opens the list of providers with "Connect". A
    card reads "Connected", and the step counts as done, only once its models
    can be used. "Current model", with its provider's icon and "Choose
    model", then appears below. On another device than Pine's computer, signing in to an account happens on
    that computer.
  - Octavo, "Octavo's optimized setup is on": a step that is only there after
    signing in to an Aldine Account on this page. Pine applies Octavo's
    optimized setup at once, without the question that follows a sign-in
    elsewhere, and this step lists each kind of work with its model.
    "Continue" keeps it. "I'll use my own settings later" puts the models back
    as they were before signing in and goes on; someone who had none keeps
    Octavo's chat model as the current one. If not all of it could be applied,
    the step says so and offers "Try again" and "Skip".
  - About you, "How should Pine talk with you?": name and pronouns,
    communication style, technical background and work style. They are the
    settings of the same names in Settings › User profile, which has more.
    "Continue" saves the choices, "Skip" leaves everything as it was.
  - How Pine works, "Choose how Pine works": the approval mode (Let Me Review,
    Auto Approve, marked "Recommended", or Autonomous Work; YOLO is only in
    the composer's menu). It applies to the conversation started from here;
    later ones begin with Auto Approve.
  - Start, "Start a conversation": "Create" beside "Create a project" opens the
    dialog that creates projects elsewhere too, and the conversation then
    starts in the new project; "Start" begins without one. "Done" just closes the
    page. The other two close it and put the cursor in the
    composer of a new session.
  - Someone who already has a model provider connected sees it by itself once
    too, to confirm the setup: "Check your models" shows what is connected and
    "Check how Pine talks with you" the current choices of the About you
    step; the two steps after it are left out. "Continue" and "Done" keep
    everything that was not changed.
- Guides: one dialog that teaches a feature in plain language, opened from a
  guide button or menu item such as "How approval modes work", or from the
  Guides overview. An animated
  picture fills the top (it holds still with reduced motion); below it a
  small line names the guide and the step ("Tool calls and approvals · Step 1
  of 4"; one-page guides show only the name), then the step's title, a few paragraphs, sometimes a bullet list,
  and a highlighted tip (lightbulb) or caution (amber warning sign). The
  footer has one dot per step (click to jump; none for a one-page guide), Previous (from the second
  step), and Next, which reads Done on the last step and closes the guide.
  Left and Right arrows move between steps. The dialog keeps one height, and
  longer text scrolls. Guides so far: "Tool calls and
  approvals" (what tool calls are, the four approval modes, the approval
  card, good habits), "Context and tokens" (what the context is, tokens
  and cost, compaction, keeping the context lean), "Models and providers"
  (where models come from, connecting a provider, picking a model, good
  habits), "Reasoning effort" (thinking before answering, setting the
  effort, good habits), "Steering and stopping" (steering while Pine works,
  Withdraw and Send now, Enter to send all waiting messages, stopping, what a
  stop keeps, good habits) and
  "Projects and folder access" (projects as sets of folders, Read only and
  Read and write, the sandbox, good habits),
  "Memory" (asking Pine to remember, project and global notes, the Memory
  manager, Unverified notes, turning memory off),
  "Sub-sessions" (one page: splitting work into sub-sessions, where they
  appear in the sidebar, notices to the parent, limits),
  "Orchestrator" (one page: handing work to the Orchestrator, dispatch cards,
  "From Orchestrator" marks, approvals, its model and mode, what else it can
  manage, what stays with the user),
  "Workbench" (the workbench and its panels; Artifacts with folders,
  versions and dragging files out),
  "Work style" (one page: work style, communication style, technical
  background),
  "Skills" (one page: what a Skill is, how Pine picks one, global and
  project Skills, creating one with Pine),
  "MCP servers" (one page: what MCP servers add, Project and All
  projects servers, adding one with Pine, status),
  "Automations" (what automations are, triggers, creating one with Pine; how
  runs work, Activity, Secrets, running in the background),
  "Working well with an agent" (one page: stating the goal, giving material,
  room to work, having Pine check its work, keeping what works),
  plus three one-page guides opened from settings' question marks:
  "Automatic approval path" (Model
  review versus Decision model (Beta), which screens calls first and hands
  unclear ones to the approval model, falling back to model review without
  a connected service), "Context compaction strategy" (recommended settings versus
  Passive compaction) and "Context compaction method" (Model versus Semantic
  algorithm (Beta) and its recall tool). The steering guide has no
  button of its own; it opens from the Guides overview. The agent can also open any guide at a chosen step, shown
  only while its conversation is on screen; the transcript then reads
  "Opened the “…” guide". Their text is written in Simplified Chinese and English;
  Traditional Chinese shows the Simplified text and other languages show
  English, while the dialog's buttons follow the interface language.
- Update dialog: release notes and installing an update. Pine checks at
  start, every hour, and when the user or the network comes back. It downloads
  a new version in the background without opening anything; the line in the left sidebar's footer follows it and opens
  this dialog, as does "Check for updates" in Settings › About. The notes cover
  every version released after the installed one, up to the new version, newest
  first, each under its own version heading and date, in the interface
  language (English when that language has no notes). Pine usually downloads
  only what changed since the installed version; when that is not possible,
  such as from a much older version, it downloads all of Pine. While
  downloading, a bar shows the amount and the percentage, such as "1.2 MB /
  4.8 MB · 25%"; it can start again with a larger amount when Pine turns to the
  full download. At 100% it says "Preparing update" until the update is ready.
  A download has no time limit, reconnects by itself, and continues after Pine
  was closed. After a failure Pine tries again by itself, sooner when the
  connection was lost than after another error; the dialog shows the reason and
  "Download update" tries at once. "Download in background" or closing the
  dialog leaves the download running. A version that comes out while another
  one is ready replaces it, and Pine downloads that one.
  "Restart and install" appears once the update is ready; Pine never restarts
  by itself. Quitting Pine while an update is ready installs it without opening
  Pine again, so the next start is the new version. On a Mac this is skipped
  when it would need an administrator's password, when Pine is opened again
  before it is done, and when the computer shuts down; the update then stays
  ready to install. On a Mac "Restart and install" asks for the password of an administrator only when
  the user may not change the Applications folder or the installed Pine; when
  that is cancelled or the installation fails, the installed version opens
  again. Closing the dialog when nothing is downloading while Remote control via
  Aldine is paused because Pine is too old (see Settings › Remote control)
  opens "Remote control is paused", which explains the pause, with "Later" and
  "Update Pine" (returns to the update dialog and, if the update is not
  downloaded yet, starts the download).
- "Pine is now version X.Y.Z": opens by itself when Pine first starts after an
  update, with the notes of every version since the one used before. "Got it"
  or closing it ends it for good.
- Quit confirmation, when sessions are still running, Remote Control is on, or
  WeChat remote is listening ("WeChat remote is on. Tasks sent from WeChat
  will not arrive after you quit."; not shown while it is paused or needs a
  new scan).
  Pine then closes its sessions and ends the commands and MCP servers it
  started. That is quick as a rule; when something no longer responds, Pine
  ends it by force and is gone within 20 seconds. Restarting into an
  update and switching users close Pine the same way.
- Confirmation dialogs for deleting projects, sessions, folders, Skills and
  memories,
  and for enabling YOLO (once after each start of Pine).

## Quick composer window

A floating composer opened with a global shortcut from any app (set in Pine
Settings › General). On macOS it captures the frontmost app's window and
selected text as context when the user grants the screen and accessibility
permissions; with "Quick composer captures the app in front" off in Pine
Settings › General it captures nothing, shows no context strip and asks for
neither permission. It then hands the new conversation to the main window. Its project picker also
offers "Orchestrator" ("Hands the work to the right project"): the message then
goes to the Orchestrator's conversation with its attachments and captured
context, as to any conversation. The context shows as a
strip above the input: from the moment the composer appears, a grey placeholder
holds its place while the app is captured, and the screenshot, app and window
name fill it in once ready. The × button at the strip's right end, or Backspace
or \ in an empty message, removes it, also while it is still a placeholder;
what was being captured is then thrown away. Files, pasted images and long
pasted text can be attached before the conversation opens in a window. Enter
opens the conversation in a window. However it is sent, a new conversation joins
the sidebar of every Pine window at once, while Pine is still answering.
Control+Enter (Alt+Enter on Windows and
Linux) sends it in the background instead: the composer disappears at once, no
window comes forward, and on macOS the Dock icon bounces once to confirm it was
sent. The conversation opens in a new tab of a Pine window that is already open,
also a closed one kept in the background; only without any does a new window
take it, out of sight. Context still being captured is waited for and sent
along. When Pine has answered, a system notification titled with the
conversation shows the start of the reply (or says the answer could not be
finished); clicking it opens Pine at that conversation. This notification comes
even with "Signal when work is done" set to Off, but not while that
conversation's window is in front. The send button's tooltip lists "Send in the
background" with its keys when shortcut hints are on; where dictation is
available that button is the microphone, whose tooltip lists the same keys.

## Tray and menu bar

While an agent works, sub-sessions and automations too, Pine keeps the
computer from going to sleep by itself, unless "Keep the computer awake while
an agent works" is off in Pine Settings › General; it is on by default. The
display can still turn off, and closing the lid or choosing Sleep still puts
the computer to sleep. It may sleep again once every agent is done or waits
for the user's approval or answer. A background task alone does not count.

With "Keep running in the background" on, closing the last window keeps Pine in
the menu bar (macOS) or notification area (Windows). On macOS the Dock icon and
its running dot stay as well; clicking the Dock icon reopens the window. A
window the quick composer opened does not come back beside it once closed,
unless its conversation is still working; the conversation stays in the sidebar. The
tray menu has Open Pine,
Quick composer, with more than one user a "Switch User" list of every user
(the current one checked; picking another restarts Pine as them), switches
for Browser access, Remote Control via Aldine and
"WeChat remote" (pauses or resumes receiving tasks from WeChat, the same as
"Receive tasks from WeChat" in Settings; greyed out until a WeChat account is
connected), a "Remote Control paused: update Pine" line while Remote Control via
Aldine waits for an update, a "WeChat: scan again needed" line when WeChat's login has to be
renewed, a "Keep computer awake for remote control" checkbox (the same
setting as in Settings › Remote control), "Manage more settings…" (opens
Pine Settings › Remote control), a count of running sessions while any run,
and Quit Pine. Quitting from the menu is the way to stop automations, Remote Control and WeChat remote.

## Keyboard shortcuts

- Mod+N or Mod+T: new tab
- Mod+W: close tab (middle-click a tab also closes it)
- Mod+Shift+W: close the window, the same as its close button (see Tray and
  menu bar for "Keep running in the background")
- Mod+Shift+T: reopen the last closed tab
- Mod+Shift+N: new window
- Mod+Shift+R: reload the window (plain Mod+R never reloads Pine)
- Mod+1 … Mod+8: jump to that tab; Mod+9: the last tab
- Mod+Alt+Left / Right or Mod+[ / Mod+]: previous / next tab
- Mod+B: toggle left sidebar
- Mod+Alt+B: toggle workbench (does nothing while no tab is open)
- Mod+,: Pine Settings
- Mod+K: search sessions
- Mod+P: Pine Settings › Projects
- Alt+Up / Alt+Down on a focused project title in the left sidebar: move the
  project up / down
- Mod+S: Skills manager
- Mod+U: Automations manager
- Mod+/: MCP servers manager
- Mod+L: focus the composer
- Mod+R: open the composer's approval mode menu (outside other text
  fields)
- Mod+I: open the composer's model menu (outside other text fields)
- Mod+.: open a new session's project target menu (outside other text fields)
- Cmd+D: start or stop dictation in the composer (macOS 26 or later, outside
  other text fields); Esc also stops it
- Tab or → in an empty composer showing a reply suggestion: use the
  suggestion
- `/` first in the composer: list slash commands; Up / Down choose, Enter
  runs, Tab fills in the name, a space after it lists or takes what goes with
  the command, Esc closes the list
- Composer text box: Enter sends and scrolls the conversation smoothly to
  the new message; Option+Enter (Alt+Enter) sends without moving the
  conversation; Shift+Enter starts a new line
- Enter in the empty composer while messages are staged: send all of them now
- Mod+Enter: Optimize prompt in the composer; Esc cancels it
- Quick composer: Control+Enter on macOS (Alt+Enter on Windows and Linux)
  sends in the background and notifies with the answer; Backspace or \ in an
  empty message removes the captured context
- Enlarged Markdown image: Left / Right previous / next image; Mod+= / Mod+−
  zoom in / out; Mod+0 fit to window; Esc closes
- File preview with text selected: Mod+Alt+M comments on the selection; in
  the comment box Enter saves, Shift+Enter starts a new line and Esc cancels
- File preview while drawing an area to comment on: Esc cancels
- Guide dialog: Left / Right previous / next step
- Who's using Pine?: arrow keys move between users; Return or Space opens
  one; 1–9 open that user
- Audio and video preview: Space or K play / pause; Left / Right seek 5
  seconds; J / L seek 10 seconds; M mute; F full screen (video); I / O mark
  the start / end of a span to comment on; Esc clears the marks
