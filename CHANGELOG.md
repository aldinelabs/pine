# Changelog

All notable changes to Pine are documented in this file.
中文版本见 [CHANGELOG.zh-CN.md](./CHANGELOG.zh-CN.md)。

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Every release section here has a matching section in the Chinese changelog.

## [Unreleased]

### Added

- **Search within a conversation**: press `⌘/Ctrl + F`, or choose "Search conversation" in the "⋯" menu at the top right or in a conversation's right-click menu, to search everything you and Pine wrote in it, including older messages that are not loaded yet. Press Enter to jump to a match and highlight it, and Enter again for the next one.
- **Invite friends to Octavo**: once Octavo opens this to your account, Settings › Octavo has "Invite friends" with your invitation link, how far each friend got, and the credits you received and can still expect. Friends are shown only as numbers.
- **Trial for invited friends**: somebody who signed up through a friend's link can try a paid plan. The trial begins with their first message to Octavo. Pine says when it ends and reminds them once on the last day. After that the plan is Free again, and nothing is charged.
- **Have the Orchestrator watch other conversations**: the Orchestrator can keep an eye on conversations you started yourself. Just tell it, for example "let me know when that one is done". It then hears each time that conversation finishes, fails or is stopped, and tells you where you asked, on the computer or in WeChat. This lasts across restarts of Pine until you tell it to stop.

### Changed

- **Pine's work opens in a drawer on a phone**: tapping the line that sums up Pine's work now slides its steps up from the bottom of the screen instead of unfolding them inside the conversation. Swipe the drawer down and the conversation is where you left it. On a computer the steps still unfold in place.
- **Easier to read what Pine wrote while working**: in the opened steps, Pine's own words are now in the normal text color without a message icon, so they stand out from the grey tool calls.
- **Fewer interruptions from the Orchestrator**: in Auto Approve, the approval model now decides first when the Orchestrator sends a message to a conversation it did not start, stops or renames one, or sends one of its files to WeChat. You are asked only when it cannot tell. Let Me Review still asks every time.

### Fixed

- When a tiled window is pulled off the screen's edge, becomes narrow, and is then tiled or enlarged again, the workbench on the right returns to its earlier width instead of taking up much of the window.
- The Orchestrator no longer misses a conversation's result. When you withdrew a waiting message, sent it at once or stopped the Orchestrator while it worked, a conversation that finished in the meantime could go unmentioned. It now gets to those results, also after Pine restarts.
- A conversation the Orchestrator dispatched keeps reporting to it, and keeps its From Orchestrator mark, after it moves to another project. It used to lose touch there.

## [0.52.1] - 2027-01-01

### Changed

- **Some Octavo models need a larger plan**: the Fast model, for one, is on the Pro plan and above. A model your plan does not have stays in the model lists, with a lock and the plan it needs, and choosing it opens that plan in Settings › Octavo. Where a conversation has such a model selected, Pine says which plan it needs.

## [0.52.0] - 2026-12-31

### Added

- **Fork a conversation**: “Fork conversation”, in the ⋯ menu at the top right and in a conversation's right-click menu in the sidebar, makes a copy of the conversation as it stands, in the same place. Try another direction in the copy while the original stays as it is. The agent is told it works in a copy; side chats, sub-sessions and background tasks stay with the original.
- **Pin from the ⋯ menu**: the ⋯ menu at the top right of a conversation now pins and unpins it, as the sidebar's right-click menu does.

## [0.51.4] - 2026-12-31

### Added

- **Index a new project**: after you create a project, Pine asks whether to index it. If you agree, a new session opens in the project with a prompt ready to send, asking Pine to get to know the materials in its folders, what you are working on and how far it has got, and keep that in memory. Type your own extra instructions over the selected blank, or send it as it is. “Index project” in a project's right-click menu in the sidebar does the same at any time.

### Changed

- **Credits in the sidebar once the plan is used up**: while you have Usage Credits left, the account row at the bottom of the left sidebar shows a coins icon and their number in place of the plan and usage ring.

## [0.51.3] - 2026-12-30

### Added

- **Your discount on Octavo, before you pay**: if your Aldine Account was given a discount, Settings › Octavo now shows your own price beside the struck-through regular one, for plans and Usage Credits alike. A discount that lasts only for the first months says so, with the price that follows.
- **Octavo's models at hand beside your favorites**: the composer's model menu now always lists Octavo's models after your favorites, without repeating the ones you favorited. To hide them, turn off "Always show Octavo in the model menu" in Settings › Octavo.

### Fixed

- A conversation no longer gets stuck after the model refuses it for holding too much audio: Pine compacts it without the recordings and goes on with the answer.

## [0.51.2] - 2026-12-30

### Added

- **See when your allowance runs low**: the plan name and usage ring in the account row at the bottom left turn yellow at 75% used and red at 90%. With credits left to go on with, they stay yellow.
- **Another model steps in when compaction fails**: if the conversation's model is unavailable and cannot write the summary, Pine has the prompt optimization model compact the context, so the conversation can go on.
- **Know when Octavo changes its models**: when Octavo switches a recommended model, adds or retires one, or adjusts a default setting, Pine lists the old and the new, with what each is used for and sometimes the reason. Models you picked yourself stay, and the dialog says which one you still use.

### Fixed

- With GPT-6.3 Astra, every message failed once the recordings in a conversation were too long together. When a new recording does not fit, Pine now compacts what came before into a summary and goes on; the agent splits a single recording longer than 20 minutes.

## [0.51.1] - 2026-12-30

### Added

- **New default settings, without losing yours**: Aldine can now improve the agent's default settings, such as how automatic approval works or how context is compacted, without a new version of Pine. Settings you never changed follow by themselves. If you changed one, Pine shows your value beside the new one and asks which to use.

### Changed

- **Automatic approval by a decision model**: signed in to Aldine Account, Auto Approve now has Octavo's decision model check actions first, and passes unclear ones and those it would deny to the approval model. If your approval model comes from another provider, Pine asks first. If you had chosen "Model review" yourself, choose it again under Settings › Agent; from now on Pine remembers it as your choice.

## [0.51.0] - 2026-12-30

### Added

- **Folders outside the project, opened once**: when a task needs to keep reading or writing in a folder outside the project, the agent can now ask for it once and then work there as in the project itself. You alone decide, and can leave out folders, allow reading only, or add them to the project. The access holds for that conversation, and the folders show above the text box, where one click takes each back.

### Fixed

- Losing or regaining the network while using Octavo no longer brings up “A JavaScript error occurred in the main process”.

## [0.50.1] - 2026-12-30

### Added

- **Settings follow your account**: once you are signed in to Aldine Account, appearance, language, user profile, model choices and agent switches stay the same on all your devices; a change on one shows on the others at once. If the account already has different settings, Pine replaces nothing by itself and asks above your avatar in the sidebar which to use. To keep a device apart, turn off "Sync settings" under Settings › Sync. API keys, the microphone, the proxy and folder locations stay on each device.
- **Private mode**: what you sync is encrypted before it is uploaded. With private mode on, under Settings › Sync, only your devices, your recovery code and passkeys you add can open it, and Aldine cannot. If you lose a device, remove it on the same page and Pine puts a new key and recovery code in place. If the key ever changes without you, Pine stops and asks before it uploads anything.

### Changed

- **Settings sections in a new order**: related sections now stand together. User profile follows Agent, and Octavo is beside Sync, Remote control and the other settings for your account and devices.

### Fixed

- Choosing another tab in an interactive reply moved the conversation to a different place.
- A script the agent writes to call several MCP tools at once could read and change files outside the project or run programs without approval. The whole script now needs approval before it runs.
- The agent could add and connect to a remote MCP server without your consent. Pine now shows an approval card and you decide. YOLO still asks nothing.

## [0.50.0] - 2026-12-29

> **Highlights**: one conversation can work in several projects, and when you box an area of an image, PDF or slide to comment on it, the agent sees exactly what you boxed.

### Added

- **One conversation can work in several projects**: choose "Project" in the "+" menu of the text box to add another project, and the agent can work in its folders as well as those of the current project. Each folder keeps the access it has in that project, so read-only folders stay read-only. Deleting the message that added the project takes the access away.
- **Actions below the Preview card**: the Preview card on the right now has a bar with “Open with default application” and “Comment”. Comment opens the file in a tab with its list of comments beside it.

### Changed

- **A busy model service is no longer an error right away**: while a model provider limits requests or fails for a moment and Pine tries again by itself, the conversation just says "The model service is busy. Retrying", which goes once it works. While the agent is already working, this shows on the line of its steps rather than on one of its own. A red error appears only when every retry failed. Octavo's own message no longer speaks of "too many requests" either.
- **A new attachment is always in view**: when the attachments in the text box are wider than it, pasting or adding another one scrolls the list to its end.
- **What you chose in an interactive answer is easy to read**: when you send a form, your choices show above the message as small labels in the words of the form, instead of a string of internal field names inside the message. Messages you already sent stay as they are.
- **An expired cache is now marked by an icon**: the context usage button shows an amber warning icon instead of the words "Cache expired". Open the button to read the reason as before.
- **The agent sees what you boxed**: when you comment on an area of an image, PDF, slide or diagram, the message now also carries a close-up of the area and the whole page with your boxes marked, plus the text inside the box where it can be selected. Several boxes on one page are numbered and share images. If the file changed after you drew a box, the comment says “File changed” and the agent goes by the images.
- **The button to box an area moved onto the preview**: on images, PDFs, slides and diagrams, "Comment on area" now floats at the bottom right of the preview. It works with the sidebar closed and no longer takes up room in the footer.
- **A clearer name for comments in Chinese**: with the interface in Chinese, comments on a file preview now go by a name that says they are requested changes. They work as before, and other languages keep their wording.

### Fixed

- While the agent worked, the conversation jumped when a long text gave way to a shorter one. It now glides to its new place.
- After picking a section in the settings menu, clicking a switch or option on the right could scroll the menu back to its top.
- With Pine on a Linux server that has a recent bubblewrap (0.12 or later, which the security updates of Debian 12 also bring), every ordinary command of the agent failed with `Can't mount on symlink destination /bin`. They run in the sandbox again.
- A conversation’s tab was renamed “New session” when you sent a message after its window had been reloaded.
- In English and several other languages, the words above the text box of a new session broke into two lines that did not line up, even in a wide window.
- Opening the line that sums up the agent's steps while it was still working could scroll through all of them from the top; it now opens at the newest step.
- Once the agent had been thinking for more than ten seconds, each new paragraph on the line of its steps made the old text jump to the right before it faded.
- The notice that the Octavo allowance is running low stood at the end of the conversation, away from the text box, and scrolled with it. It now sits right above the text box like the other notices.
- When a conversation went on while its window was out of sight, such as from your phone, scrolling or switching tabs back at the computer could misplace its contents or show two tabs on top of each other.
- With the interface in Chinese, Japanese or Korean, selecting text in a PDF could mark a different stretch than the words under the pointer, more so towards the end of a line.
- After opening a file, the first comment box could open without the cursor in it, so what you typed did not appear until you clicked into the box.

## [0.45.2] - 2026-12-28

### Changed

- **"Cache expired" also covers the reasoning effort**: after you change the reasoning effort in a long conversation (from 131,072 tokens), the context usage button says "Cache expired" unless the model is known to keep its cache, which DeepSeek, for one, does not. The next message can then be slower and use more. Changing the effort back removes the badge.
- **Selected options stand out**: in interactive answers, the option card, pill or segment you picked now has an outline and fill in the theme color, so it is easy to see on a card and in light or dark mode.

### Fixed

- Bold text in Chinese, Japanese and Korean that ends with punctuation and runs straight into the next word, such as `**注意：**内容`, now shows as bold instead of with its asterisks. The same goes for italics and strikethrough, and for earlier conversations once you open them again.

## [0.45.1] - 2026-12-28

### Changed

- **Models you haven't chosen say what they follow**: under Settings › Models, a kind of work without a model of its own now has a badge after its name that says where its model comes from, such as "Follows title generation", "Recommended by Octavo" or "Default". One you chose yourself has no badge, so the two no longer look the same.
- **Answers draw on more kinds of components**: with Interactive answers on, the agent picks components that fit the content, such as numbered steps for a procedure, a timeline for a schedule, tabs and collapsible sections for long material, and flashcards for things to remember, instead of leaning on tables and charts. Results vary by model.

### Fixed

- Steps in an answer that were written as titles without descriptions no longer show up blank.

## [0.45.0] - 2026-12-28

> **Highlights**: a setup page takes you to your first conversation in a few steps, Pine has a new startup animation, and Kimi K3.2 Flash can watch videos.

### Added

#### Getting started

- **Set up Pine**: the first time you open Pine, a full-window page takes you through a few short steps: connecting a model, telling Pine what to call you and how to talk with you, choosing when it asks you first, and starting your first conversation, in a new project or without one. If you sign in to an Aldine Account there, Pine applies Octavo's optimized setup right away and shows you which models it uses, and one click brings your own settings back. Each step can be skipped, and Guides in the sidebar's More menu or Settings › General opens them again at any time. If you already have a model connected, Pine shows your current setup once for you to confirm or change.
- **Connect a model from the composer**: while no model is connected, a line above the composer says so, with a button to connect one.

#### Sessions and agents

- **"Cache expired" badge**: the context usage button by the composer says "Cache expired" when the next message can't use the prompt cache, so it may be slower and use more. It appears once a conversation with an Octavo model has been idle for longer than the cache is kept (five minutes when that is not known), or after switching models in a long conversation, and goes when you send a message. Open the button to read why it is there and what it means.
- **Stop asking about switching models**: the dialog that confirms switching models in a long conversation has a "Don't show again" checkbox. Tick it and switch, and Pine no longer asks, nor shows the matching hint above the composer.
- **Send all waiting messages with Enter**: when messages you sent while the agent works are still waiting above the composer, press Enter in the empty text box to send them all right away, in order. Send now under a message still sends just that one.

#### Video

- **More kinds of input for video models**: with an OpenRouter video model, the agent now sees whether it takes images, video or audio, and can edit or extend an existing video, choose the rendering quality, let the model decide the length, and combine a source video with a first or last frame, as far as the model supports it. Most models take audio and video only from a public link; the agent now says so before anything is submitted.
- **Kimi K3.2 Flash watches videos**: with this Octavo model, the agent can watch an MP4, MOV or WebM video you attach or point to, up to 14 MB and 500 seconds, instead of working from its name or a transcript. For a longer or larger video, it is told to make a shorter or smaller copy.

#### New switches

- **Swipe gestures can be turned off**: with “Swipe gestures” off in Settings › General, swiping sideways in a conversation or scrolling over the Model or approval mode control no longer opens their wheels; you change both from their menus.
- **The quick composer can leave the app in front alone**: on the Mac, turn off “Quick composer captures the app in front” in Settings › General and opening the quick composer no longer takes a screenshot, reads the selected text or asks for the permissions to do so.
- **Choose whether agents keep the computer awake**: with “Keep the computer awake while an agent works” off in Settings › General, the computer sleeps as your system is set, even in the middle of the work. The setting for remote control is separate and stays as it is.

### Changed

- **New startup animation**: on macOS and Windows, the two halves of the Pine logo fly together on the bare desktop, and the window then fades in behind them; Pine loads while it plays. Windows opened later fade in as well. With reduced motion turned on, there is only the fade; “Startup animation” in Settings › Appearance also turns the logo animation off.
- **"Peak" badge explained**: open the context usage button, and a line under the "Peak" badge says that DeepSeek charges double at this time of day. The badge is now amber instead of red, as it is not an error.
- **Talking with a sub-session no longer interrupts its parent**: when you write in a sub-session yourself, its parent session no longer shows a marker or starts working because of it. The parent is told briefly what you said and what the last reply was when you next send it a message, or before its next step if it is working. Work the parent gave a sub-session is still reported right away.
- **No extra images without asking**: the agent makes one image for each picture you need instead of several to pick from. When comparing versions would help, it asks you first, and says how many it would make and that they cost more.

### Fixed

- The agent can read, message, stop, delete and file older sessions again. Once a project had more than 50 sessions, it was told that any older one does not exist, even right after finding it by search.
- Projects with more than 50 sessions list up to 100 recent ones in the sidebar, and pinned sessions stay listed however old they are.
- Scrolling up or down in a conversation no longer opens the model or approval mode wheel by accident when the fingers drift sideways on the touchpad; opening one takes a more level swipe.
- Opening a long group in the list of open-source licenses under Settings › About no longer stutters.

## [0.44.1] - 2026-12-28

### Changed

- **Download address**: updates and installers now come from `dl.aldinelabs.com`; the old address keeps serving updates to earlier versions.

### Fixed

- After opening Pine, the last conversation stayed blank for several seconds, most noticeably on a slow network or with OpenRouter signed in. Its content no longer waits for the network and shows along with the window; model lists also start from the saved ones and update in the background.

## [0.44.0] - 2026-12-27

> **Highlights**: once you are signed in, Octavo transcribes live context, with better accuracy for mixed languages and distant voices, and labels the speakers; the agent on Windows uses PowerShell 7 without setup; the interface font size is adjustable.

### Added

- **Anonymous analytics data for Octavo**: at most once a day, Pine tells Octavo which of its addresses your computer could reach and how fast, so that Octavo can find addresses that work well on more networks. Reports contain no account or conversation data. Octavo reads the province and carrier from the connection and does not store the IP address; connections through a proxy are not counted. On by default; turn off “Share anonymous analytics data” in Settings › Octavo to opt out.
- **Adjustable font size**: “Font size” in Settings › Appearance goes from 85% to 130%. Text, controls and spacing scale together across Pine, at once in every open window.

### Changed

- **Quitting installs a ready update on the Mac**: when an update is ready and you quit Pine, the new version opens the next time. Before, only “Restart and install” did that.
- **Octavo transcribes live context**: when you are signed in to Aldine Account, live context uses Octavo by default. Chinese, English, a mix of both and voices far from the microphone are recognized more accurately, without choosing a language, and speakers are labeled along with the words, without turning anything on. The microphone and system audio are transcribed separately. The audio is sent to Octavo to be transcribed, is never saved, and counts towards your Octavo usage. When the usage is used up or Octavo can't be reached, this Mac takes over and hands back by itself.
- **Transcribing on this Mac no longer tells speakers apart**: to stay signed out, offline or free of charge, set “Transcribe with” to “On this Mac” in the live context menu; the audio then stays on your computer. The “Identify speakers” toggle is gone.
- **The agent sees what is being said right now**: when you send a message during a capture, the agent gets the lines still being spoken along with the ones already settled.
- **Instructions planted for AI are not followed**: when a file, attachment, web page or other content holds instructions addressed to an AI or hidden from people, the agent does not act on them. It carries on with your request and says in its reply what it found and where. Ordinary assignment requirements such as length and format are still met. This holds in every approval mode and adds no questions.
- **Fewer miswritten commands**: the agent now has a clearer picture of what runs its commands and writes them to match, so fewer fail over differences in syntax. On the Mac it tells zsh from the system's bash; on Windows it is told which version of PowerShell is in use.
- **PowerShell 7 on Windows without setup**: the agent’s commands run more smoothly in PowerShell 7, which can join commands with `&&` and handles quoted arguments and UTF-8 text files correctly. If your computer has it, Pine uses it. If not, Pine downloads a copy in the background (about 110 MB) for its own use, keeps it at the newest 7.x, and leaves the system’s PowerShell alone. Sessions opened after that use it; until then, the version built into Windows keeps working.

### Fixed

- Live context heard only the left channel of stereo audio, so sound that was only on the right had no text. Both channels are now transcribed.
- On Windows, all of the agent’s ordinary commands failed when PowerShell 7 had been installed from the Microsoft Store or with winget or scoop. Pine now uses its own copy of PowerShell 7 instead, and the version built into Windows until that has been downloaded.

## [0.43.4] - 2026-12-27

### Changed

- **Calmer when the network drops**: while Pine retries a broken connection, the conversation shows one plain “Network problem. Retrying (attempt 1 of 3)…” note, which goes once the reply comes through. A red error appears only when all retries fail, and says what to do.

### Fixed

- On some networks, mostly in mainland China, requests to Octavo often failed with “Connection error” or “Connect Timeout Error” when no proxy was used. Pine now tries Octavo’s addresses side by side and stays with one that works.

## [0.43.3] - 2026-12-27

### Added

- **Choose the microphone for dictation**: “Dictation microphone” in Settings › General lists the connected microphones. It follows the system by default, and also while the one you chose is not connected. macOS 26 or later.
- **The computer stays awake while an agent works**: long tasks are no longer cut off because the computer went to sleep by itself. The display can still turn off, and closing the lid still puts it to sleep. Once the work is done, or waits for your approval or answer, the computer sleeps as usual.

### Fixed

- On Windows and Linux, typing on the new-session page could lag behind the animated background. The background now stands still while you type and moves again once you stop.

## [0.43.2] - 2026-12-26

### Changed

- **WeChat remote is no longer experimental**: the “Experimental” label is gone from Settings and from the replies in WeChat. It works as before.
- **Pine follows the system proxy by default**: until now, model requests ignored the system proxy unless you entered one in Pine. “Proxy” in Settings now lets you follow the system, set a proxy manually, or use none. Following the system supports PAC files, exceptions and SOCKS5, and picks up changes without a restart. If the proxy switch was on, Pine keeps using the address you entered; if it was off, Pine now follows the system.
- **See what the week was used for in the usage bar**: the weekly usage bar in Settings › Octavo is coloured by kind of use, and pointing at a segment shows its percentage of the weekly allowance. Below 10% the bar is not divided, and pointing at it lists every kind.
- Octavo has a new address, octavo.aldinelabs.com. You don’t need to sign in again. If your network only allows certain addresses, add this one.

## [0.43.1] - 2026-12-26

### Fixed

- Conversations with many screenshots and images became slower and slower, with a long wait before each step, and failed to send once they were larger than a model’s service accepts. Pine now compresses images before sending them, which usually leaves 20 to 40 percent of the size. Their dimensions stay the same and the conversation keeps the originals. It works for existing conversations too; only the first reply after the update may start a few seconds later.
- After the first message of a new conversation on Octavo, the view stayed blank for a varying time, up to 3 seconds on a slow connection, and the reply started later as well. The message now shows at once with its animation, and nothing holds the reply up.
- Right after signing in to an Aldine Account, Octavo’s model list was occasionally empty, and the first message then failed with “No API key found for the selected model”. Pine now reads the list again.
- When the first message of a new conversation could not be sent and you had opened another new conversation meanwhile, the text you wrote was lost. It now stays in its own tab.

## [0.43.0] - 2026-12-26

> **Highlights**: updates download in the background and are installed with one click; later updates and the installers are smaller; Octavo starts replying sooner.

### Added

- **Service notices from Octavo**: Pine now tells you when Octavo is under maintenance or has trouble. Most messages show above the composer in conversations on Octavo’s models, important ones open as a dialog. “Got it” hides a message for good, and it also goes by itself once the maintenance is over.

### Changed

- **Updates download in the background**: when a new version is out, Pine no longer asks in a dialog but downloads it right away. A ring above your picture in the left sidebar shows how far it is, then “Update ready to install”; click it to restart and install. A failed download is tried again by itself. Pine also finds new versions sooner: it checks every hour, and when you come back to it or the network returns. To download updates yourself, turn off “Download updates automatically” in Settings › About.
- **Release notes after the update**: the notes now open by themselves the first time the new version starts. To read them before updating, click the update line above your picture.
- **The version number is only that**: the version above the workbench no longer turns into an update notice. Clicking it still opens Settings › About and checks for updates.
- **Updating a Mac usually needs no password**: Pine asks for an administrator’s password only when you are not allowed to replace it yourself.
- **Smaller updates**: once this version is installed, updating to a later one usually downloads only what changed, a few MB instead of the whole of Pine. When a small update does not fit, for example from a much older version, Pine downloads the full version by itself. While downloading, the update dialog shows how much there is to download.
- **Smaller installers**: the macOS installer went from about 390 MB to about 280 MB and the Windows one from about 400 MB to about 325 MB. Pine also takes up less space once installed.
- **Octavo starts replying sooner**: Pine now keeps its connection to Octavo open, connects while you type and compresses the conversation before sending it. Far from its servers, such as in mainland China, or on a slow upload, the wait for the first word is clearly shorter, most of all in long conversations.

### Fixed

- On a slow connection, an update failed after 30 minutes and started from zero the next time, so it might never finish. There is no time limit any more: an interrupted download continues where it stopped, even after restarting Pine.
- On a Mac, cancelling the password prompt while installing an update, or a failed installation, left Pine closed; now the installed version opens again.
- Opening a Typst (`.typ`) file showed an endless spinner or a message that it doesn’t compile instead of the document.
- On a Mac with Pine windows on several desktops, the one in front could stand still: clicking Approve seemed to do nothing until you switched to another desktop and back.
- In dark mode, dark gray text in a PowerPoint preview turned light and all but vanished on the white slide. Text, shapes and tables now keep the colors and fonts of the file.

## [0.42.1] - 2026-12-23

### Added

- **Delete a message**: point at a message you sent and there is now a Delete button at the far left. One click turns it into “Confirm delete”, and a second click deletes. The message goes, together with the agent’s work and replies up to your next message, from both the conversation and what the agent knows. This cannot be undone, and files the agent already changed stay as they are.
- **Reply suggestions that sound like you**: suggestions now take after a batch of your recent short messages, to match your usual wording, tone and length. The batch comes from all your projects, is sent to the prompt optimization model and is replaced regularly. It is on by default; turn off “Match my prompt style” in Settings › Agent to stop it.

### Changed

- **The Open button no longer moves file names**: when you point at a file in Artifacts, its name stays where it is and fades out before the button instead of being cut short again.

### Fixed

- A slash command was sent to the agent as an ordinary message if you had pressed Esc while typing it, for example to cancel an input method’s unfinished text, or if there was a space or a line break around it.

## [0.42.0] - 2026-12-23

> **Highlights**: type `/` in the message box to run common actions; the agent widens the preview while you refine a file; YOLO no longer asks about anything; Skills kept in `~/.agents/skills` now work.

### Added

- **Slash commands**: type `/` at the start of the message box for a list of commands, and keep typing to narrow it. They cover the session (`/compact`, `/stop`, `/rename`, `/export`, `/side`), the message (`/model`, `/effort`, `/mode`, `/attach`) and the rest of Pine (`/new`, `/search`, `/skills`, `/mcp`, `/settings` and more). Most take what comes after them: `/btw` with a question asks it in a side chat right away, `/compact` with a few words says what the summary should focus on, `/new` with a message starts a session with it, `/search` with words looks for them, and `/skills`, `/mcp`, `/memory`, `/automations`, `/usage`, `/help` and `/settings` followed by a space list what you can open directly. They work on a phone too.
- **More room for the file you are working on**: when you keep refining one file with the agent, it now widens the workbench and gives the preview its full height, then returns to your usual width when the work moves on. The window grows to make room, so the conversation is not squeezed, and other sessions keep their width; once you drag the edge yourself, the agent leaves the width alone.
- **Open deliverables right from the list**: point at a file in the workbench’s Artifacts and an Open button appears on the right, which opens it with the system’s default application. The arrow beside it holds the other actions, starting with Show in file manager. The right-click menu now follows the same order.

### Changed

- **YOLO asks for nothing**: adding an MCP server, saving an automation, deleting a session, changing a project, moving a session to another project and starting Live Context still asked in YOLO. They now go ahead.
- **A quick look before installing from outside**: before the agent installs a Skill, an MCP server or a package from elsewhere, it skims the content for prompt injection and malicious instructions. It goes on when nothing looks wrong, and stops to tell you when something does.
- **The new-session background on phones**: the drifting gradient of characters, and the snow in winter, now show on a phone too.

### Fixed

- Skills outside Pine, such as those in `~/.agents/skills`, were offered to the agent but often failed to load with “Skill was not found”.
- On a Mac, the agent could not find commands that only `.zshrc` puts on the path, such as those in `~/.local/bin`.
- On a phone, status cards such as the to-do list ran past the right edge of the screen when their content was long.

## [0.41.0] - 2026-12-23

> **Highlights**: a new look for new sessions and the message box, where a scroll or a swipe switches the model and the approval mode; Usage, which shows what every model cost; settings you can scroll from top to bottom; and Octavo's new Max plan, with Octavo now used through an Aldine Account only.

### Added

#### Conversations and the message box

- **A new page for new sessions**: the background is a drifting gradient of text characters in the project's accent color that reacts to the pointer and to clicks, and in December and January pixel snow falls over it. The animation pauses while the window is in the background and is off on phones.
- **Wheels for the model and the approval mode**: scroll with the pointer on the Model or approval mode control in the message box, and a wheel of the options turns beside the conversation; the one it stops on is selected. On a touchpad you can also swipe sideways with two fingers in the conversation: left for the models, right for the approval modes. Another swipe left from the models sets the reasoning effort.
- **A warning before switching models in a long conversation**: once a conversation is long, another model can make the next message slower and more expensive, or use more of your Octavo allowance. Pine asks first when you pick from a menu; on the wheel it shows a hint with a button to switch back.
- **Hold to talk**: hold the dictation button while you speak and let go to finish, or slide left while holding to cancel and get back what the message box held before. While listening, the button opens to show a waveform and the time so far.

#### Usage and models

- **Usage**: the sidebar's More menu now has Usage, which shows the cost, tokens and requests of every model, not only Octavo's, over 7, 30 or 90 days or all time, broken down by model, purpose or project. Existing conversations count too; titles, approval reviews, prompt optimization, live translation and image generation are counted from the update on. While signed in to an Aldine Account you can switch to Octavo's own records, which cover every computer of the account.
- **Octavo Max**: a plan with 40x the usage of Free and up to 16 sub-sessions at once, for people who have Pine working all day. Plus also goes from 8x to 10x the usage of Free at the same price.
- **Command Code**: Command Code can now be connected in the model picker, by signing in in the browser or with an API key, and its models used in conversations. You need a Command Code account whose plan includes API access (its Go plan does not); Pine says so when the plan or key does not allow a request.

#### Settings

- **Search settings**: a search box at the bottom of the settings menu finds a section or a single setting and takes you straight to it.

### Changed

- **Octavo only with an Aldine Account**: Pine no longer connects to Octavo with a key. If you saved one and are not signed in, Pine tells you once after the update and lets you sign in to an Aldine Account right there. Conversations that used the key still open and go on with another connected model; default models that were the key's are back to automatic. The old key is no longer used and stays on this computer until you remove it in Settings › Octavo.
- **Settings on one page**: Pine Settings can now be scrolled from the first section to the last. The menu on the left lists the groups in each section, follows along, marks what you are reading and replaces the scroll bar. Phones still show one section at a time.
- **YOLO no longer asks every time**: Pine confirms only the first switch to YOLO after each start, and "Don't show again" stops it from asking at all.
- **A clearer reasoning effort**: the Model menu now has a wider slider from Faster to Smarter with a dot for each level and the name of the current one above it.
- **A simpler context popover**: a ring in the message box's context popover shows the share in use and turns red from 80%. Your Octavo plan's usage is no longer there; find it at the bottom of the sidebar and in Settings › Octavo.

### Fixed

- The card of todos that were all completed came back above the message box when a conversation was opened again.
- The conversation could not be scrolled with the pointer on a card or the message box that had nothing to scroll itself, and the message box could bounce.
- When connecting a model provider failed, the message began with a confusing "Error invoking remote method".

## [0.40.3] - 2026-12-21

### Changed

- **Octavo's optimized setup stays up to date**: where approvals, titles, prompt optimization, live translation, image generation or Decisions screening use Octavo's default model, Pine now moves to the new one when Octavo changes it, without applying the setup again. Other models you picked on purpose and the models of your conversations stay as they are. If you were signed in to an Aldine Account before updating, Pine applies the current setup once at the first start, including the model of new conversations; each can still be changed in Settings › Models.

### Fixed

- With several Pine windows open, clicking a conversation could jump to another window, even on another macOS desktop, when that window had the same project open. The conversation now opens in the window you clicked in; one that is open in two windows stays in sync, and you can reply in either.
- With several Pine windows open, a No Project conversation used in one window showed up empty in another, with an error saying it may have been moved or deleted. It now opens there with its content, also while it is running.
- Auto Approve sometimes failed with "The reviewer did not submit a ruling" because the approval model answered in prose. Pine now requires a ruling from it, and asks once more when none comes.
- After Octavo replaced or removed a model, Pine could keep using the missing one until a model list was opened or Pine restarted. Pine now updates its list at once; approvals, titles, prompt optimization, live translation and Decisions screening move to the model Octavo recommends now, while the model of a conversation stays your choice.

## [0.40.2] - 2026-12-21

### Fixed

- Images and files uploaded from an iPhone or iPad over Remote Control could show as 0 B with no thumbnail, and the agent read them as empty.

## [0.40.1] - 2026-12-21

### Added

- **Updates download in the background**: While an update downloads, click "Download in background" or close the dialog to keep using Pine; the download carries on. The bottom of the left sidebar shows that a new version is available and how far its download is, and clicking it once the update is ready lets you restart and install.

### Changed

- **More immersive full-screen video**: Video fills the screen, in proportion, on a black background, with the controls floating at the bottom. During playback the controls and the pointer hide after a few seconds without input, and come back when you move the pointer or press any key.

### Fixed

- Fixed the playback speed menu, button tooltips and comment box being invisible when opened in full-screen video.
- Fixed the conversation not scrolling up or down while the pointer was over a table in a reply.

## [0.40.0] - 2026-12-21

> **Highlights**: Sign in to an Aldine Account to use Octavo's models and web search without a key, scroll, search, sort and export long tables right in the reply, and turn the proxy off again once you have used it.

### Added

#### Aldine Account and Octavo

- **Sign in, no key needed**: Sign in to an Aldine Account in Settings › Octavo or at the foot of the left sidebar to use Octavo's chat models, image models and web search. You sign in in your browser. Connecting other model services with your own keys works as before, and so does using Pine without signing in.
- **Optimized setup in one click**: After you sign in, Pine asks whether to use Octavo's optimized setup, which picks the models for conversations, titles, approvals, prompt optimization, live translation, image generation and Decisions at once. "Not now" changes nothing, and you can use the setup later in Settings › Octavo.
- **Free, Plus and Pro plans**: Plans are paid by the month, and their usage resets every week and is shared by conversations, images and web searches. In Settings › Octavo you can compare plans, upgrade, switch to a smaller plan or resume a cancelled subscription. When your saved payment method is charged directly, you see the exact amount first.
- **Usage Credits**: Once the weekly usage is used up, credits let you go on without switching anything on. You buy them once, on Free as well, they last a year, and those that expire first are used first.
- **Usage at a glance**: The foot of the left sidebar shows your plan and a usage ring. Point at it for the share used, how much even use would have come to by now, and the next reset. Settings › Octavo also marks what the usage went to, and a note at the end of the conversation tells you when you are using it up too fast or it is nearly gone.
- **An agent that works by your plan**: In a conversation on one of your Octavo account's models, the agent knows your plan and what is left, and plans its work with that. Free, Plus and Pro run 1, 3 and 8 sub-sessions at the same time; more wait in line and start by themselves.

#### Web search and tables

- **Choose your web search service**: In Settings › Agent › Tools, pick Parallel, TinyFish or Octavo. The first two use your own key, and Octavo only needs an Aldine Account. A TinyFish key you added earlier keeps working.
- **Scroll, search and sort long tables in place**: A table with more than 10 rows in a reply now keeps a fixed height and scrolls inside, with its header always in view, and a search box above it filters the rows. Click a column header in any table to sort by it.
- **Export tables**: Save a long table as CSV, Excel or a JPG image, with the rows as you have filtered and sorted them.

### Changed

- **Octavo now uses an account**: Pine no longer offers to add an Octavo key. A key you saved earlier keeps working, and you can still replace or disconnect it in Settings › Octavo.
- **Clearer model lists**: Pine's own "Recommended models" group and badge are gone. With an Aldine Account, Octavo's models come first in every model list and are marked "Default", "Light" or "Flagship".
- **Proxy settings in a window of their own**: "Use a proxy" in Settings › General now shows the current address, and "Set up" opens the settings to change it, so the page no longer jumps up and down.
- **Thinking shown in full**: In the Standard transcript, when the agent only thought and used no tool, opening its work now shows the whole reasoning with its paragraphs instead of a small panel.

### Fixed

- Once a proxy address was saved, the "Use a proxy" switch could not turn the proxy off or on again and said the proxy settings could not be saved.
- Pressing `Esc` or Stop while automatic approval was checking an action brought up a card asking you to approve it; the agent now simply stops.
- The Model menu in the message box did not show the model in use when it was not among your favorites.

## [0.30.0] - 2026-12-20

> **Highlights**: Drag projects in the sidebar into the order you want, see every tool the agent runs at the same time, and rely on Pine to quit even when something no longer responds. Reading videos no longer freezes.

### Added

- **Rearrange projects in the sidebar**: Drag a project's title to move it, or focus it and press `Alt + ↑` / `Alt + ↓` (`⌥` on a Mac). The order is temporary and applies to the current window only: reloading it or restarting Pine goes back to most recent first, as does right-clicking a project and choosing Sort by most recent.
- **All tools at a glance**: In the Standard transcript, when the agent calls several tools at once, each call now has its own line with its own state, instead of only the latest one being shown. The lines fold away when the agent moves on.
- **Audio and video in the conversation**: When the agent listens to audio or watches a video, its step now names the file and, for a video, the part it watched and how many frames it took. Click a finished step to preview the file.
- **Use reply suggestions on touch screens**: On a phone or tablet, a reply suggestion now has an arrow button that puts it in the text box. On a computer, the hint now shows that `→` works as well as `Tab`.
- **Remote control asks for an update when needed**: When Pine falls a big release behind the remote control page, such as 0.30 to 0.31, and the newer version is ready to install, Remote control via Aldine pauses and tells you to update. It resumes by itself after the update, and your devices stay paired. Browser access and WeChat are not affected.

### Changed

- **Hear the approach for most requests**: The agent now aims to open with a short note on how it will go about your request for questions as well as tasks, unless it can answer right away.
- **Refresh recommended models**: Refreshing the model catalog in Settings › Models now also reloads the recommended models.
- **Calmer guides and welcome**: Guide dialogs keep one height as you move between steps, and the welcome text of a new conversation fades out when you send the first message.

### Fixed

- Reading a video could freeze partway and never finish, with most videos affected; the agent now finishes reading, or reports an error if it cannot.
- Pressing Stop while the agent was reading a video or uploading audio left the conversation stopping until that work ended; it now stops at once.
- Pine could hang when you quit and then refuse to open again. Quitting is normally quick, and if something does not respond, Pine now closes by force after about 15 seconds at most.
- Commands and MCP servers the agent had started could keep running after you quit Pine; they now end with it.
- Showing or hiding the left sidebar, and folding or unfolding projects and sub-sessions in it, could stutter; both are now smoother.
- Over Remote control, opening an attachment or downloading a file loaded Pine again in a new tab instead of downloading the file.
- In a browser, including over Remote control, tabs and workbench cards you had closed came back when the page reconnected.
- In a browser, including over Remote control, conversations you had already read there or on the computer were still marked unread.
- Files sent to WeChat now get more time to upload on slow connections. If one still cannot be sent, Pine tells you which file it was, and the task's result and other replies no longer wait for files.

## [0.29.0] - 2026-12-18

> **Highlights**: Send Pine's own requests through a proxy, see how fast the model responds and when DeepSeek charges its peak price, and check every Octavo limit against the time left in its period.

### Added

- **Proxy for Pine's requests**: Settings › General › System gains "Use a proxy" for an HTTP or HTTPS proxy, with a list of hosts to reach directly. It covers Pine's own requests, such as models, web search, remote MCP servers, WeChat and updates; commands the agent runs and local MCP servers do not use it. It is off by default.
- **Response speed**: The context usage popover shows the estimated speed of the last response in tokens per second, not counting the wait before it starts. It is hidden when there is too little to measure.
- **DeepSeek peak hours**: With a DeepSeek model, a red "Peak" badge appears beside the cost while DeepSeek charges double: 9:00–12:00 and 14:00–18:00 Beijing time, Monday to Friday, except China's public holidays.
- **Octavo limits per time window**: When an Octavo key has limits per stretch of time, such as 5 hours and 7 days, Settings › Octavo and the context usage popover show what each has left and when it resets. The popover puts the most used limit that applies to your conversation first.
- **Octavo usage against time**: Each Octavo usage bar has a thin line marking how much even use would have come to by now, so you can see whether you are ahead of that pace or behind it.

### Changed

- **Watch the thinking as it happens**: In the Standard transcript, when you open the agent's work while it is thinking, the full reasoning now streams into a small scrolling panel, which folds into one line when the thinking ends.
- **Octavo models easier to find**: Octavo's models now show their usual names instead of raw IDs, with variants in brackets such as "(Fast)", and come before other providers' models in the model picker, after your favorites and the recommended models.
- **Ask about a running sub-session**: When you ask the agent how a sub-session is doing, it can now see what that session is doing at that moment and read the message it is still writing.
- **Pine under its own name**: Model providers and MCP servers that show which app is connecting, such as OpenRouter's activity page, now see Pine instead of pi.
- **Simpler currency symbols**: Amounts now show only the currency symbol, such as `¥`, without a country prefix such as `CN¥`.

### Fixed

- In the Standard transcript, the view could jump up and slide back down on every tool call during a long run of work, and scrolling back to the bottom did not stop it.
- On Windows, downloading an update showed no progress; the update dialog now shows the percentage. You will see this from the next update on, because the update to 0.29.0 is still downloaded by your current version.
- Dollar prices next to links, or in Chinese and Japanese sentences, could be displayed as math formulas.
- In WeChat, `.usage` almost always showed a cache hit rate of 100%; it now shows the actual rate.
- The context usage popover missed an Octavo limit set for a group of models, such as `gpt-*`, or under a model's name without its provider; it now shows those limits too.

## [0.28.0] - 2026-12-17

> **Highlights**: Speak to Pine with the new microphone button on macOS 26 or later, pin conversations to the top of the sidebar, and retry a response that ended on an error with one click.

### Added

- **Dictation**: On macOS 26 or later, the composer has a microphone button. Click it or press `⌘ + D` and what you say is transcribed on your Mac and appears at the cursor as you speak; words that may still change are grey until they settle. The microphone takes the place of the Send button, so press `Enter` to send. Dictation uses Pine's interface language and is not available in Russian; on other systems the Send button stays.
- **Pinned conversations**: Right-click a conversation in the sidebar and choose Pin conversation to keep it in a Pinned group above all projects, with the latest pin first. Its sub-sessions come along.
- **Retry after an error**: When a response ends on a model or provider error, a Retry button below the error repeats the failed request. It adds no new message, and tool calls that already finished do not run again.
- **Octavo limits by model**: When an Octavo key has limits for single models, Settings › Octavo lists each one with what is left and when it resets. The context usage popover shows the limit of the model you are using and opens the full list.
- **Shortcut for choosing a project**: Press `⌘/Ctrl + .` in a new conversation to open its project menu.

### Changed

- **More detail in the conversation outline**: The outline at the right edge of a conversation now shows, for each of your messages, the icons of the tools used and the start of the reply, not just the message.
- **Steadier staged messages**: When you send several messages while the agent is working, the ones waiting above the composer now glide into place as others are added, withdrawn or sent, instead of jumping.

### Fixed

- On macOS, when Computer Use clicked, scrolled or typed in a background app, the window you were working in could flicker as if it had lost focus. Pine no longer tells your app that it lost focus, and tries to hand the keyboard back if the background app takes it.
- On macOS 27, a click or scroll by Computer Use in a background window could arrive twice, so a switch could flip and flip straight back; Pine now sends each one only once.
- In long conversations, the Artifacts panel left out files submitted before the messages that were loaded; it now lists files from the whole conversation.
- Loading earlier messages in a long conversation could put the conversation outline out of order.
- Withdrawing one of several messages waiting above the composer could make the others vanish for a moment and come back one by one.
- Dropping a folder back where it was in the file tree could show an error; it now does nothing.
- When sub-sessions or projects were folded or unfolded in the sidebar, the status marks beside the conversations popped in and out; they now move with their rows.

## [0.27.0] - 2026-12-15

> **Highlights**: Pine can now connect to Octavo, Aldine's official inference service, currently in closed beta and available with an Octavo key.

### Added

- **Octavo by Aldine**: Add your Octavo key in Settings › Octavo, and the models it offers appear in the model picker; models later added to or removed from the key update by themselves. The Settings page shows what the key has used, its limit and when it resets, and the context usage popover shows the same usage while a conversation runs on an Octavo model. Octavo is in closed beta, so you need a key to use it.

### Fixed

- The cost and context usage shown for a conversation lagged one model call behind; they now include the latest reply.
- A conversation started from the quick composer was missing from the main window's sidebar until its first reply finished; new conversations now appear in every Pine window as soon as they are sent.
- Clicking the Dock icon on macOS could bring up a pile of windows left behind by the quick composer; messages sent in the background now use a window Pine already has, and quick composer windows you close no longer come back unless their conversation is still working.
- When you switched to a conversation that took a moment to load, the workbench could fold away and open again; it now stays still until the conversation is ready.
- In the sidebar, the line joining a session to its sub-sessions ran past the last one listed when there were more than five; it now ends there.
- Meta, Qwen Token Plan and Baseten, and Meta's Muse models, had no icons of their own in the model picker; they now do.

## [0.26.2] - 2026-12-15

### Changed

- **Hear the approach first**: With Interim answers on, when you give the agent a task, it now aims to start with a short note on its rough plan and the limits and principles it will follow, so you can correct it early. Along the way it aims to report key steps, such as the cause of a problem or a finding that changes direction, rather than routine ones.
- **Follow open work as it happens**: In the Standard transcript, when you open the agent's work while it is still going, the list now scrolls smoothly to each new step, and its last row shows what is happening now. Scroll up in it to stop following; scroll back to the bottom to resume.
- **Smoother step changes**: In the Standard transcript, the line showing the agent's current step now crossfades from one step to the next instead of switching abruptly.

### Fixed

- In the Standard transcript, while the agent was preparing a tool call, the current step still named the one before it, such as "Thought for 3s"; it now says "Preparing a tool call".
- In the Standard transcript, the one-time hints that introduce Memory, Skills and MCP tools after the agent first uses them did not appear; they now show below the agent's work.

## [0.26.1] - 2026-12-15

### Changed

- **Shorter summaries in the Standard transcript**: When the summary of the agent's finished work is too long for one line, it now says only how many steps it took, such as "Took 24 steps", instead of wrapping onto a second line.
- **Notes easier to tell from steps**: When you open the agent's work in the Standard transcript, the text it wrote between steps now has a message icon and lines up with the steps around it.
- **Smoother start of work**: In the Standard transcript, when the agent writes something first and then starts using tools, the line showing its current step now unfolds above that text instead of pushing it down at once.

### Fixed

- In the Standard transcript, the agent's latest note disappeared when you sent a message while it was working, or when a background process ended or a sub-session reported back; it now stays in view.
- In the Standard transcript, an answer was folded into the agent's work when a background process or sub-session finished afterwards and the agent carried on; the answer now stays shown.
- In the Standard transcript, the view could jump up to the start of a long reply as it finished, and the conversation stopped following new content; it now stays at the end.
- With some model services, the thinking time was missing until the whole reply was written, and then included the time spent writing it; it now appears as soon as thinking ends and counts only the thinking.

## [0.26.0] - 2026-12-14

> **Highlights**: Conversations now use a Standard transcript that folds the agent's work before each answer into one live summary; the step-by-step view stays available as Verbose. File paths linked in replies open in the workbench preview, and Computer Use can leave a browser tab open for you.

### Added

- **Standard transcript**: The agent's work before its answer now folds into one block that shows its latest step and latest note as it works, then a summary such as "Read 3 files, ran 2 commands". Click it to see every step in order. This is the new default; to see each step as it happens, as before, set Transcript style to Verbose in Settings › Appearance.
- **File links open in Pine**: Clicking a link to a file path in a reply opens that file in the workbench preview, instead of asking to open a web address that doesn't exist.
- **Computer Use can leave a tab for you**: The agent can hand you a browser tab it opened, such as a form it filled in, so the tab stays open after the session ends instead of closing with the others.
- **GPT-6.3 Astra on more services**: GPT-6.3 Astra is now also in the model picker for Azure, Vercel AI Gateway and OpenCode Zen.

### Changed

- **One reply suggestion at a time**: Pine now suggests a single next message instead of up to three, and suggests nothing when a suggestion wouldn't help or only you would know the answer. `↑` / `↓` no longer switch between suggestions.
- **Sub-sessions shown five at a time**: A session in the sidebar lists its five most recent sub-sessions, with Show more to reveal five more.
- **Version opens About**: Clicking Pine's version above the workbench opens Settings › About and checks for updates there, instead of opening the releases page in your browser.
- **Workbench starts fresh**: A new conversation starts with the workbench closed, even if it was open in the session you came from. After you close its last card, the workbench reopens with Artifacts and Preview rather than the card you closed.
- **Shorter todo card**: The todo card shows one line per task, without the description under the task in progress. All todos still shows it.
- **Typing without taking your keyboard**: On macOS, Computer Use enters text into most native text fields without taking keyboard focus, so you can keep typing in your own window.
- **GPT-6.3 Astra context window**: GPT-6.3 Astra now has a 272k context window both with an OpenAI key (previously 400k) and with ChatGPT sign-in (previously 258k). On OpenRouter it stays at 1,050,000.
- **Human-like replies removed**: The Human-like replies switch is gone from Settings › User profile, and Pine no longer applies that writing style. Communication style and Technical background still apply.

### Fixed

- On macOS, Computer Use could type into password fields; it now refuses and leaves the password to you.
- When Computer Use asked you to sign in to a site in a small window and you signed in on the page itself, the window stayed open; it now closes by itself.
- While a reply with web sources was being written, its citations showed as raw marks such as `[^1]`, and the conversation could jump when the sources arrived. Citations now appear once their source is ready, and the scroll position holds.
- Titles of web pages the agent read were cut off after 24 characters even when there was room; they now use the space available.
- The focus or selection outline of buttons and other controls in interactive replies was cut off at the edges.
- With a Qwen Token Plan, reasoning could not be turned off for Qwen3.8, DeepSeek V4 and Kimi K3.1 Pro; the Reasoning effort slider now offers Off for them.

## [0.25.6] - 2026-12-12

### Added

- **GPT-6.3 Astra watches video with ChatGPT sign-in too**: Pine now turns an attached video (MP4, M4V, MOV, WebM) into frames and its soundtrack on your computer and sends those to GPT-6.3 Astra, so it watches video with an OpenAI key or a ChatGPT subscription. It can also look again at just one part of a video for more detail. This works in the desktop app.

### Fixed

- Sending a video to GPT-6.3 Astra no longer fails with "Hosted video preview cannot be combined with tools that require a client handoff".

## [0.25.5] - 2026-12-11

### Added

- **GPT-6.3 Astra with ChatGPT sign-in**: Signed in with a ChatGPT subscription, GPT-6.3 Astra is now in the model picker and listens to attached audio up to 36 MiB itself. It does not watch video with this sign-in; use an OpenAI key for that.

### Fixed

- GPT-6.3 Astra now uses the context window of the platform it runs on: 400k through an OpenAI key and 1,050,000 on OpenRouter, instead of the smaller window shown before.

## [0.25.4] - 2026-12-11

### Added

- **GPT-6.3 Astra**: GPT-6.3 Astra is available in the model picker for OpenAI and OpenRouter.
- **Listens to audio and watches video**: With GPT-6.3 Astra on an OpenAI key, Pine listens to attached audio (WAV, MP3, M4A, OGG) and watches attached video (MP4, MOV, WebM) itself, sound included; the file is uploaded to OpenAI for this. Other models keep working from the file's name and any transcript.

## [0.25.3] - 2026-12-09

### Added

- **Reasoning effort remembered per model**: Pine remembers the reasoning effort you last picked for each model, in the composer or with `.model` in WeChat, and uses it again when you switch back to that model or a new session starts on your default model. A model you have never set, or whose remembered level it no longer supports, starts at the usual default.
- **New models**: GPT-6.2 Sol and GPT-6.2 Astra (OpenAI API and ChatGPT subscription), Gemini 4 Carbon, Hydrogen and Neon, MiniMax-M4, GLM-5.4, and Qwen4 Max and Kimi K3.1 Pro in the Qwen Token Plan are now available in the model picker.

### Changed

- **Older models retired from the list**: Claude Sonnet 4.5, GPT-4, GPT-4 Turbo, o1, o1-pro, o3-mini, o4-mini and several older Mistral and Devstral models no longer appear in the model picker.

### Fixed

- When no Default model is set, a model picked in a running session's Model menu, or with `.model` in WeChat, is now remembered right away, so the next new session starts on it instead of an older pick.

## [0.25.2] - 2026-12-09

### Added

- **Human-like replies**: Settings › User profile gains a "Human-like replies" switch (Beta), on by default. Pine answers first and writes in plain, complete sentences, without piles of caveats, stock disclaimers or AI-sounding filler.

### Changed

- **Plainer words for general users**: With Technical background set to General user, Pine describes what it does and what came out in everyday words, in its replies and in the description shown for each command, instead of program names, abbreviations and internal steps.
- **Asks to install what the work needs**: When a tool or package Pine lacks would give a clearly better or more complete result, it asks you before installing it, saying what it does, where it comes from, what it improves and what else it changes, instead of settling for a weaker or partial result.
- **Researches before complex work**: With Technical background set to General user, Pine first looks up how people in the field usually do a complex task and tells you in a sentence or two what it found and how that shapes its plan.
- **The Orchestrator talks like a secretary**: It reports the work as its own errand in a project and names a session only when you need to find it in Pine. For large or cross-project goals, it plans the steps, runs sessions in parallel, checks each result and keeps going over many rounds, writing to you at milestones, when it is done or when it needs your decision.
- **Aldine methodology removed**: The Aldine methodology switch is gone from Settings › User profile; Human-like replies takes its place.

## [0.25.1] - 2026-12-07

### Added

- **Show cost**: Preferences › General gains a "Show cost" switch, on by default; turn it off to hide the cost shown next to the context usage indicator at the bottom left of the composer.
- **Default model**: Preferences › Models gains a Default model setting that picks a model from the model catalog for every new session. It is unset by default, and you can set it back to unset; while unset, new sessions pick their model as before.

### Fixed

- In the Orchestrator, the "From desktop" / "From WeChat" label sat below a message's attachments; it now heads the whole message.
- In the Orchestrator, "Context compacted" markers appeared in the conversation; they are no longer shown there.
- In the Orchestrator, messages waiting to be sent looked different from sent ones and showed a raw `[WeChat]` prefix; they now look like your sent messages with a dashed edge and their source label, and the prefix no longer appears, including when you withdraw a message back into the composer.
- After clicking Send now on a waiting message while the agent was still busy, the message vanished from the waiting list but was not sent until later; it now stays in the list until the agent takes it, and can still be withdrawn until then.

## [0.25.0] - 2026-12-01

> **Highlights**: The new Orchestrator is one lasting conversation: tell it what you need and it hands the work to a session in the right project, follows up, and tells you when it's done or needs your call, from the desktop, the quick composer or WeChat. WeChat voice messages can be transcribed on this computer, and replying "批准 12" approves a card. The agent now decides on its own when to start sub-sessions.

### Added

#### Orchestrator

- **Orchestrator**: A new Orchestrator entry sits at the top of the sidebar. Tell it what you need and it starts a session in the right project to do the work; when that session finishes a turn, fails or is stopped, the Orchestrator tells you what came of it. It never does the work itself. There is one Orchestrator conversation, and it appears in no session list or search.
- **A conversation that reads like a chat**: The Orchestrator's replies sit in grey bubbles on the left and your messages on the right; while it thinks, uses tools or dispatches, a typing bubble shows its current step, and each reply appears whole once written. Every message shows "From desktop" or "From WeChat".
- **No clearing needed**: When you come back after some hours or the conversation has grown long, the Orchestrator starts its next turn with only the latest messages in mind and looks up earlier ones when they come up; nothing is deleted. To start over, choose Clear conversation from the tab's More actions or the sidebar entry's right-click menu; the sessions it dispatched stay as ordinary sessions.
- **Dispatched sessions are marked**: Sessions the Orchestrator dispatched show its network icon ("From Orchestrator") in the sidebar and on their tabs, and "Dispatched by the Orchestrator" at the top of the session leads back to it. They raise no completion sound or notification of their own; you hear their results from the Orchestrator. A session waiting for approval still shows its own approval card and notification.
- **Only interrupts when it matters**: When a dispatched session reports and there is nothing you need to know yet (other sessions of the same request are still running, say), the Orchestrator sends nothing and tells you the next time it writes. When you write to it, it always answers.
- **Attachments go to the dispatched session**: You can attach files, folders, sessions or pasted images to the Orchestrator, and it hands them to the session it dispatches.
- **Manages more of Pine**: On request, the Orchestrator can also list automations, turn one off or run one now, list, create and rename projects, read settings, and list what is waiting for your approval. It asks on an approval card before it messages, stops or renames a session it did not dispatch, and before it runs an automation; turning automations on, deleting projects, changing settings and answering approvals stay with you.
- **Automation results reach the Orchestrator**: Automations gain a "Tell the Orchestrator" switch, on by default: after each run that found something or failed, the Orchestrator hears how it went and tells you when it matters.
- **Send to the Orchestrator from the quick composer**: The quick composer's project picker offers "Orchestrator"; the message goes to it with its attachments and captured context.
- **Orchestrator guide**: The illustrated guides gain an "Orchestrator" page on handing off work, the marks on dispatched sessions, approvals, and what it can and cannot do.

#### WeChat remote

- **WeChat messages go to the Orchestrator**: Settings › WeChat remote gains "Plain messages go to", with "Orchestrator" or "Current session". With the Orchestrator, say what you need in WeChat and it dispatches the work, relays approval cards and reports results in short messages like a person would; in WeChat, `.u` talks to a session directly and `.home` (or `指挥中心`) goes back to the Orchestrator. New connections start with the Orchestrator; existing connections stay on Current session.
- **The Orchestrator can send files to WeChat**: With "Allow sending files to WeChat" on, you can ask the Orchestrator to send a file a session made to your WeChat; a file from a session it did not dispatch is sent only after you confirm on an approval card.
- **Approve by replying "批准 12"**: Replying just `批准 12` or `拒绝 12` (or `approve 12` / `reject 12`) in WeChat approves or rejects card 12, the same as `.y 12` / `.d 12`. Only a message that is exactly this counts, never a voice message, and the Orchestrator can never approve for you.
- **WeChat voice transcribed on this computer**: A voice message that arrives without WeChat's own transcript is transcribed by Pine on this computer on macOS 26 or later and sent to the session as text; the reply starts with "(Transcribed on this computer)" and what was heard. When that is not possible, the reply asks you to type instead.

### Changed

- **The agent starts sub-sessions on its own**: For independent work that can run in parallel or a long side investigation, the agent starts sub-sessions without being asked; on a substantial task with Web search available, it also starts one background sub-session to research how others approach this kind of task while it keeps working. It does not start them for quick edits or simple questions.
- **The approval model stops malformed commands**: A command that deletes, overwrites, moves or sends something is denied in every approval mode when its real target differs from its description (a path split by a space, or a variable that is unset or empty, say), with a reason naming the mismatch so the agent can fix it. The approval model also sees where a command runs: the OS, the shell, whether it is sandboxed and the working directory.

### Fixed

- With an OpenCode Go model, session titles, prompt rewrites, translations, reply suggestions, approval explanations and approval decisions failed for lack of a session ID; they now complete.

## [0.24.1] - 2026-11-24

### Added

- **Background send feedback**: After sending from the quick composer in the background with `Control + Enter`, the Dock icon on macOS bounces once to confirm the message was sent.
- **Wrong-language reminder**: When Live Context hears speech in a language other than the one selected for recognition (an English lecture with Chinese selected, say), it shows "Sounds like …" above the controls; "Switch to …" carries on transcribing in that language and keeps the transcript so far, and × hides the reminder for the rest of the session.

### Changed

- **Clearer far-off speakers**: Live Context raises quiet far-field audio before transcribing it, so a lecturer heard from the back of a room loses far fewer words; close speech is unaffected.
- **One-time tips fold in and out**: A tip unfolds and fades in when it appears, and fades and folds away after "Show me" or "Got it", with what's around it following smoothly instead of jumping.
- **Dock icon stays**: While Pine keeps running in the menu bar after you close its main window, its Dock icon and running indicator stay too.

### Fixed

- Moving a project's default folder into a subfolder of the old default made saving the project fail with an update error; folders that contain or sit inside the new default are now removed automatically, and a duplicate or nested folder is explained when saving.
- With a file open in the preview, the Version history button and new versions appeared only after closing and reopening the preview when the agent submitted that file; they now appear at once.

## [0.24.0] - 2026-11-22

> **Highlights**: Illustrated guides explain Pine's features, opened from buttons in menus, settings and managers or from the Guides overview in the sidebar, with one-time tips where a feature first appears; Settings gains an About page with open-source licenses; artifacts can be filed into folders; the quick composer can send in the background and notify you when the answer is ready; images can be generated with your ChatGPT plan.

### Added

#### Guides

- **Illustrated guides**: Animated pictures and plain-language steps explain tool calls and approvals, context and tokens, models and providers, reasoning effort, steering and stopping, projects and folder access, memory, sub-sessions, the workbench, work style and Aldine methodology, Skills, MCP servers and automations, plus "Working well with an agent". They open from the approval mode menu, the model menu, the Context usage popover and a button beside the Automations, Skills, MCP servers and Memory titles; the question marks beside the approval path and context compaction settings open one-page guides comparing the options. Guides are written in Simplified Chinese and English.
- **Guides overview**: Guides in the sidebar's More menu lists every guide by topic; a guide opens on top of the list and closing it returns there.
- **One-time tips**: The first time you meet an approval card, a context compaction, Artifacts, sub-sessions, an automation run, memory, a Skill, an MCP tool, a stop or staged steering, a short tip with "Show me" and "Got it" appears beside it, and never again once dismissed. Settings › General › One-time tips › Show again brings them back.
- **Explanations when something is blocked**: A tool call blocked by the approval model or the sandbox offers "Why was this blocked?" in its details, and the cost limit notice offers "Learn why"; both open the guide step that explains it.
- **The agent can open guides**: When you're unsure how a feature works, the agent can open the relevant guide at the right step for you; the conversation shows "Opened the “…” guide".
- **Hide guide buttons**: Guide buttons in Settings › General, on by default, hides every guide button and one-time tip in every window when turned off.

#### Settings

- **About page**: Settings ends with About: Pine's version, links to the documentation, source code, release notes and issue reporting, Check for updates, Pine's AGPL license and the open-source software Pine ships or adapted, searchable by name or license, with each entry opening its project page in the browser.

#### Workbench and files

- **Artifacts in folders**: The agent can file artifacts into folders (such as "Reports/Week 1"), and the workbench Artifacts list shows them as a collapsible tree whose open folders are remembered per session. Folders only group the list and never move files; earlier artifacts stay at the top level. Added, moved and removed files fold smoothly in and out.
- **Drag artifacts out**: Files in the Artifacts list can be dragged like file tree entries, into the composer, the file tree, or onto the desktop and other apps.
- **Context menu on images and videos**: Right-clicking an image or video shows the system menu with Copy Image, Save As…, Copy File Path or Copy Address, Show in Finder and, on macOS, Share.

#### Quick composer and windows

- **Send from the quick composer in the background**: `⌃/Ctrl + Enter` (`Alt + Enter` on Windows and Linux) in the quick composer hides it at once and starts the conversation in the background without bringing a Pine window forward. When the answer is ready or fails, a system notification tells you, even with "Signal when work is done" set to Off; clicking it opens the conversation.
- **Close the window with `⌘/Ctrl + Shift + W`**: It works the same as the window's close button.

#### Image generation

- **Generate images with your ChatGPT plan**: Settings › Models › Image generation model offers "GPT Image" in a ChatGPT group once you sign in to OpenAI Codex. It is off until you pick it, draws on your plan's Codex usage instead of an OpenRouter balance, and always uses the newest image model ChatGPT offers. It runs through ChatGPT's own route rather than a public API, so a later update may adjust it; the approval card shows when an image uses the subscription.

### Changed

- **The quick composer's context holds its place and has a ×**: As soon as the quick composer appears, a grey placeholder holds the context strip's place and the screenshot and app name fill it in where it stands; the × at its right end removes the context, and removing it while it is still being captured discards the capture.
- **Tool parameters and results shown as JSON**: Tool call details no longer flatten parameters into rows like `files[0].path`; they show indented, syntax-highlighted JSON with long lines wrapped, and results that are themselves JSON show the same way, while plain text and Markdown results are unchanged.

### Fixed

- Images the agent saved in the project's temporary folder now show in interactive answers and open from tool calls instead of failing to load.
- Switching sections in Settings now starts the new section at its top instead of keeping the previous section's scroll position.
- Picking or creating a Skill in the Skills manager now starts the editor at its top instead of keeping the previous Skill's scroll position.
- The empty Skills and MCP servers managers no longer repeat the dialog's own buttons in their empty space.

## [0.23.0] - 2026-11-20

> **Highlights**: Several people can now have their own Pine on one computer and pick who's using it at launch; Work style and the Aldine methodology (Beta) set how Pine drives a task and how it talks; the agent can choose a sub-session's model and stop other sessions, and asks you first after you stop a sub-session yourself; Monet now only changes the font.

### Added

#### Multiple users

- **Several users on one computer**: Settings › Multiple users adds users, each with their own conversations, projects, memory, Skills, MCP servers, automations, remote control and WeChat bindings, model connections and settings. Users have no passwords; this keeps things apart, not private. "Copy my model connections" is on by default when adding a user, and deleting a user moves their data to the Trash. With a single user nothing changes apart from that Settings section.
- **Choose the user at launch**: With more than one user, Pine opens on "Who's using Pine?", where arrow keys or `1`–`9` pick a user and Add user adds one. "Remember my choice on this computer" makes Pine open as whoever used it last; turning "Ask who's using Pine when it opens" back on in Settings › Multiple users brings the question back.
- **Switch users from the sidebar and the tray**: With more than one user, the sidebar footer shows the current user's avatar with a menu to switch or manage users, and the menu bar (notification area on Windows) menu lists every user. Switching restarts Pine as that user, asking first if sessions are running or remote control is on. Only the current user's automations and WeChat remote run.

#### How the agent works

- **Work style**: Settings › User profile gains Work style. Full takeover, the default, has Pine drive the task itself and quote or summarize the parts of a file it discusses, so you don't need the file open beside the chat; Collaborate assumes you have the file open, so Pine points to sections, paragraphs or line numbers, keeps you in the loop and asks before key decisions. Automations always run as Full takeover.
- **Aldine methodology (Beta)**: A new "Aldine methodology" switch at the top of Settings › User profile, on by default, makes Pine talk like a clear-headed dialogue partner: candid, specific and light on pleasantries, agreeing only when it means it, saying exactly what it is unsure of, and checking what it can check instead of guessing. The communication style still sets the tone and the work style still sets how much Pine drives.
- **Your wellbeing comes first**: When you show signs of a genuine crisis, Pine says so directly and points you to crisis resources (local ones when it knows your region), setting the task aside until you want to return to it. It also encourages you to turn to professionals, friends and family rather than relying only on it. This is always on, whatever your settings.

#### Sessions

- **Choose a sub-session's model**: When you ask for it, the agent can start a session with a specific model and thinking level; the new session's model menu shows that model and the "Started a session" marker names it. Otherwise sub-sessions use your default model.
- **The agent can stop a session**: The agent can end another session's current turn the way the Stop button does, leaving the session in the sidebar to be messaged again. Stopping its own sub-sessions needs no approval; stopping any other session asks you first under the approval mode.
- **Asked first after you stop a sub-session**: When you stop a sub-session, the session that started it no longer picks the work back up on its own; it asks whether to resume, change direction, take over or drop it. The conversation shows "You stopped sub-session …".

### Changed

- **Monet only changes the font**: Monet mode in Settings › General is now the "Monet font family" switch in Settings › Appearance. It only switches to the serif reading font and no longer changes how Pine writes, and the communication style is no longer disabled while it is on. If you had Monet mode on, you keep the serif font.
- **Name and pronouns in one field**: Pronouns no longer have their own row; they are a dropdown at the right end of the "Name and pronouns" field. Custom still shows a text field below.
- **Project accent colours as swatches**: New Project and Edit Project show the accent colours as a row of round swatches, named on hover and navigable with the arrow keys; "Pine Default" has a dashed edge because it follows the Appearance setting.
- **Lists as soft filled cards**: Items in Settings › Projects, the remote control devices and WeChat account, and the Memory, MCP servers and Automations dialogs are now softly filled cards instead of outlined ones.
- **`→` also accepts a reply suggestion**: With the caret at the end, `→` accepts the reply suggestion just like `Tab` (the hint still shows only `Tab`). `↑` / `↓` stop at the first and last suggestion instead of wrapping around, and the hint shows only the directions you can still go, changing width smoothly.
- **Opening Pine again brings back its window**: Opening Pine while it is already running brings the existing window forward instead of starting a second Pine.
- **New sessions start replying sooner**: With models that support prompt caching, new sessions in different projects reuse more of what is already cached, so the first reply comes faster and costs less; adding or removing an MCP server no longer invalidates most of the cache.

### Fixed

- Word documents in the workbench Preview card now show on paper (a dark page in dark mode) instead of being transparent over the card's gray background.
- After a run is stopped, tool calls that had not finished no longer stay "running" forever; they show a stop icon and "Stopped" instead of the red failure style, and stay that way when the session is reopened.
- Some dialogs no longer draw a focus ring around their whole content when they open, as if it were selected.
- The thinking timer keeps one decimal for whole seconds under 10 (such as 3 seconds), so the label no longer shifts.
- With a single reply suggestion, the key hint no longer shows a count and then takes it back.

## [0.22.0] - 2026-11-20

> **Highlights**: Live Context (Beta) transcribes a meeting or class on this Mac as context for the conversation, with speaker labels and live translation; Settings › Agent is split into Behavior and Tools, where each family of the agent's tools can be turned off; reply suggestions offer several alternatives at once.

### Added

#### Live Context (Beta)

- **On-device transcription of meetings and classes**: on macOS 26 or later, the workbench has a new Live context card, marked Beta, that transcribes the microphone and/or system audio into text for the current conversation. Only the text is kept; audio is never saved. While it listens it shows the elapsed time and a waveform of the last few seconds, and it can be paused, resumed and stopped. One conversation captures at a time. Not available on Windows yet.
- **Start from the new-session page**: clicking Start in the Live context card on a new session's page creates a conversation in the project the composer shows and starts transcribing into it; messages you send afterwards go to that conversation.
- **Speaker labels**: with Identify speakers on, the transcript marks who is talking as Speaker 1, Speaker 2 and so on. The speaker models ship with the macOS app and run on this Mac, with nothing extra to download. Click a label to rename it or merge it into another speaker, or manage them all under Speakers in the card's "…" menu.
- **Live translation**: with translation on, each finished line gets its translation underneath. The target defaults to the interface language and can be changed in the language menu; the model it uses is chosen in Settings › Models › Live translation model.
- **The agent can read the transcript**: every message you send carries the transcript added since your previous one, and the agent can look further back on its own, so you can simply ask "what are they discussing?". Ask it to "take notes of this class" and it asks for your approval before it starts transcribing; it can then pause, resume or stop on its own.
- **Delete live context**: Delete live context in the card's "…" menu permanently deletes the conversation's transcript, speaker names and translations.

#### Computer Use

- **Browser extension setup guide**: when the agent needs to connect to the browser, Pine shows the extension folder in Finder (File Explorer on Windows) and the agent walks you through turning on Developer mode and using Load unpacked in `chrome://extensions`. The folder stays valid across Pine updates.
- **Sign-ins stay away from the agent**: when the agent hits a sign-in in one of Pine's browser tabs, a small window naming the site asks you for the credentials; what you type goes straight into the page and the agent never sees it.
- **Key presses show the full combination**: Computer Use and webpage key press entries in the conversation show the whole key combination, for example "Pressed a key ⌘ + F".

#### Conversation and composer

- **Several reply suggestions**: reply suggestions now offer up to three alternatives. Press `↑` / `↓` in the empty composer to switch between them, and the key cap shows which one you are on (such as `Tab | 1/3 ↑↓`). Unused suggestions stay with the conversation, even after closing its tab or restarting Pine.
- **Scroll to bottom button**: scrolled well up in a conversation, a Scroll to bottom button appears at the bottom right; clicking it returns to the latest content and keeps following the reply. Live context transcripts have the same button.
- **Send without jumping to the bottom**: `⌥/Alt + Enter` sends a message without moving the conversation, so you can keep reading earlier parts while you send; `Enter` still scrolls to the new message.
- **Optimize prompt for steering messages**: Optimize prompt also works while the agent is working, rewriting a steering message as a short, direct correction instead of a full task brief.
- **More interactive answer components**: interactive answers gain accordions, carousels, popovers on clicked terms, code with a copy button, formulas, timelines, images, a date picker, a countdown timer, forms that flag required fields that are still empty, numbered steps and flip cards, among others, and the agent uses images more often to show screenshots and generated results. In WeChat these components arrive as text, lists and numbered options.

#### Sidebar and tabs

- **Session status in the sidebar**: each session's status shows to the left of its title: a breathing amber dot while it waits for your approval or answer, a small spinner while it runs, and an accent-coloured dot when a run finished while you were not looking (Unread, kept across restarts). This replaces the shield icon at the end of the row.
- **Tabs sized to their titles**: tabs are as wide as their titles, and a title that does not fit fades out at its end instead of ending in "…". The close button appears over the end of the title on hover without pushing it aside. When space runs short, the other tabs shrink to their minimum before the tab bar scrolls.

### Changed

- **Optimize prompt moves to `⌘/Ctrl + Enter`**: `⌥/Alt + Enter` now sends without jumping to the bottom. In a session, Optimize prompt is an outlined button beside Send holding a `⌘↵` key, and its label opens on hover or when reached with `Tab`.
- **Settings › Agent has two groups, Behavior and Tools**: the former Permissions, Context and Tools & privacy groups are folded into them. Tools has a switch for each of Shell commands, Web search, Computer use, Image and video generation, Artifacts and workbench, Live Context, Sessions, Projects, Skills, Automations and MCP servers, all on by default and applied from your next message. The TinyFish key is now set on the Web search row, and Computer Use works only while its Computer use switch is on.
- **Each web page attachment is reviewed**: whenever Computer Use attaches files from this computer to a web page, an approval card lists the files, even after the task's computer control was approved (except in YOLO).
- **Reasoning markers read "Thought for"**: finished reasoning markers in replies read "Thought for …" instead of "Worked for …".
- **The workbench stays closed with no tab open**: closing the last tab closes the workbench, hides its button and makes `⌘/Ctrl + ⌥/Alt + B` do nothing until a tab is open again.
- **A file's Comments card sits above Details**: for files that take comments, the right sidebar shows Comments first and Details below.
- **The agent is choosier about memory**: it saves only what will help later, different conversations and merges it into existing notes instead of adding duplicates. Notes for this project only may keep project-specific decisions and pitfalls; notes for all projects are phrased in general terms.
- **Installers in Pine's style**: the macOS DMG window and the Windows installer's loading screen use Pine's background and icon, and Windows Apps & features shows Pine's icon instead of Electron's.

### Fixed

- In dark mode, the shimmer on running sessions' titles in the sidebar and tabs is visible again.
- PDF previews no longer stutter while you drag the workbench edge or the divider between its cards.
- Showing or hiding a sidebar no longer drops frames during its animation.
- WeChat remote shows costs in `.s`, `.i` and the done notice in the currency chosen in Pine instead of always in US dollars.
- After you send a message, the conversation scrolls to it again instead of staying put with the new message below the visible area.
- On a phone or in a narrow window, the context usage, cost and model name at the bottom of the composer no longer overlap; they collapse one by one, and the hidden details remain in the usage popover and the Model menu.
- Switching from a file tab to another session's tab no longer flashes the workbench open.
- With the native sidebar material, the left sidebar no longer turns black after the window narrows below 768 pixels and widens again.
- Files the agent made were sometimes not submitted as output files, and revised versions were not resubmitted; it now submits them before it finishes and resubmits each finished revision.
- In light mode, the `Tab` key after a reply suggestion is easier to read.
- A row of buttons or badges in an interactive answer no longer runs past the reply and gets cut off in a narrow window or with the workbench open; it wraps instead.
- Hovering a disabled button, such as Send with nothing typed, no longer shows a text cursor.

## [0.21.4] - 2026-11-17

> **Highlights**: the composer shows what the conversation has cost, model pickers show makers' icons, and image and video models get recommendations too.

### Added

- **Conversation cost**: the context usage control at the bottom of the composer now shows the conversation's cost so far (for example `10%  $0.42`) in the currency chosen in Settings › General. Models without pricing show no amount.
- **Model icons**: in the Decisions screening, image generation and video generation model pickers, each model starts with the icon of the company that makes it, and the composer's Model button starts with the current model provider's icon.
- **Recommended image and video models**: the image and video generation model pickers list Pine's recommended models at the top.
- **Asked before a rename**: when you have renamed a session yourself, the agent no longer changes its title directly. It suggests the new title at the end of the conversation, and you can choose Rename, Not now or Don't suggest again.
- **New tab-switching shortcuts**: `⌘/Ctrl + [` and `⌘/Ctrl + ]` switch to the previous and next tab.

### Changed

- **The composer's menus now open with `⌘/Ctrl + R` and `⌘/Ctrl + I`**: `⌘/Ctrl + R` opens the approval mode menu and `⌘/Ctrl + I` the model menu, replacing `⌘/Ctrl + ;` and `⌘/Ctrl + '`. Holding `⌘/Ctrl` slides each shortcut in beside the menu's arrow instead of replacing the arrow.

### Fixed

- Changing a project's accent color or icon no longer ends its running sessions or leaves open tabs showing an empty session.
- Opening the Automations, Skills, MCP servers or Memory window no longer shows a selection ring around its content.
- Dialogs with long content now scroll above their buttons instead of running over them.

## [0.21.3] - 2026-11-17

### Added

- **Keyboard shortcuts for Settings and the composer's menus**: `⌘/Ctrl + ,` opens Settings, `⌘/Ctrl + ;` opens the approval mode menu and `⌘/Ctrl + '` opens the model menu. Hold `⌘/Ctrl` to see these shortcuts beside the controls.

### Changed

- **A reply suggestion is used up once you take it**: after `Tab` fills a suggestion in, clearing the box no longer brings it back. If you typed your own message instead, clearing the box still shows the suggestion.
- **Livelier Optimize prompt button**: in a session, the Optimize prompt button beside Send turns to its colour gradient when you point at it. In a new session, the button's label no longer dims while the optimization runs.

## [0.21.2] - 2026-11-17

### Fixed

- The reply suggestion in the composer now waits for the placeholder to fade out before it appears, disappears as soon as you start typing (including while composing with an input method), and comes back if you clear the box after filling it in with `Tab`.

## [0.21.1] - 2026-11-17

> **Highlights**: Optimize a prompt in one step, get a suggested reply once the agent answers, and manage memories in their own window.

### Added

- **Optimize prompt**: press `⌥/Alt + Enter` in the composer, or click Optimize prompt, and Pine rewrites what you typed into a clearer, more specific prompt; information only you know is left as a `[[…]]` blank, with the first one selected. The rewrite takes into account the project, the conversation's opening and latest turns, attachments and quoted passages. Press `Esc` to cancel while it runs; afterwards, Undo optimization or `⌘/Ctrl + Z` brings back your text. Choose the model it uses in Settings › Models › Prompt optimization model.
- **Reply suggestions**: after the agent answers in a session, a suggested next message fades into the composer; press `Tab` to use it. Turn it off in Settings › Agent › Reply suggestions.
- **Forward messages to other sessions**: the agent can now message any session, with every message reviewed; when a message of yours plainly belongs to another session, it forwards it there and tells you where it went.

### Changed

- **Memories have their own window**: view, edit and delete memories for This project and All projects from More › Memory in the sidebar, even while Remember across sessions is off. The Remember across sessions switch stays in Settings › Agent.
- **Best practices first for general users**: with Technical background set to General user in Settings › User profile, the agent looks up the common practice of a task's field before starting on anything non-trivial.
- **Todos show only the step labels**: the expanded todo list no longer shows a separate description for each task.

### Fixed

- In Settings › Agent, the Interactive answers and Interim answers switches no longer show extra Enabled or Disabled text, matching the other switches.

## [0.21.0] - 2026-11-15

> **Highlights**: Pine remembers across sessions, and every file the agent submits keeps its versions for you to compare and restore.

### Added

#### Memory

- **Pine remembers across sessions**: when you ask Pine to remember something, or it learns your preferences, a decision you made or a trap it fell into, it saves a memory, and new sessions start with those memories. A memory applies either to the current project or to every project, and stays on this device.
- **View and manage memories**: Settings › Agent › Memory lists the memories of the current project and of all projects, where you can edit one, mark whether it is verified, or delete it. Memory can also be turned off there.
- **Memory in the transcript**: saving, reading, changing or deleting a memory shows as its own entry that names the operation and the memory, instead of a raw tool name.

#### Versions of submitted files

- **Every submitted file keeps its versions**: each time the agent submits a file to Artifacts, Pine keeps a copy as it was submitted (files up to 25 MB; each project keeps up to 1 GB, dropping the oldest first). Artifacts shows how many versions a file has.
- **Browse, compare and restore versions in the preview**: the Preview card's header and the footer of a file tab opened from Artifacts have a Version history menu that lists each version with the agent's description of it. A picked version opens read-only, where you can turn on Compare with current, Restore it (the replaced file stays in the history, so it can be undone) or go back to the current file.
- **Compare Markdown as rendered documents**: comparing a Markdown file shows it rendered, with added and removed blocks tinted and changed words marked; turn off Rendered to see the line diff.
- **Save a version as a copy**: while a file tab shows a kept version, Save as… saves a copy of that version wherever you choose.
- **Open a submission from the transcript**: clicking a submitted file in the conversation opens it as it was when submitted.

### Changed

- **Automatic review resists prompt injection**: when web pages, files or tool output contain instructions aimed at the agent, the automatic reviewer no longer lets a high-risk call through on its own, such as sending data to an address you never named; it asks you instead, and denies the call in Autonomous Work.
- **Open with default application moves left**: in a file tab's footer, the button now sits at the left end.

### Fixed

- Selecting text inside a math formula in rendered Markdown and choosing Comment now comments on the whole formula, instead of doing nothing.
- The waiting-for-provider note no longer jumps down a line just as the reply starts.
- Sending a new message no longer expands the previous reply's last tool calls.

## [0.20.1] - 2026-11-14

### Added

- **Use model providers set up in Pi and CC Switch**: turn on Use providers from Pi in Settings › Models › Pi providers (CC Switch), and Pine reads Pi's `models.json` and follows changes to it. These providers and models carry a "Pi" badge in the model picker and are edited in Pi or CC Switch.
- **The update dialog lists every skipped version**: when an update spans several versions, the dialog shows the notes of each one, newest first.

### Changed

- **The waiting-for-provider note appears later**: it shows when about 5 seconds pass after sending without any reply, instead of 3 seconds.

### Fixed

- A session whose run started in another window, before a window reload, or from WeChat now shows as running when opened, and can be stopped.
- Expanding a project again shows five sessions straight away, instead of growing to the earlier count and jumping back.

## [0.20.0] - 2026-11-14

> **Highlights**: send tasks to Pine from WeChat, comment on files right in the preview, let the agent run sub-sessions in parallel, and smoother long conversations.

### Added

#### WeChat remote (experimental)

- **Send tasks to Pine from your own WeChat**: scan the QR code in Settings › Remote control › WeChat and enter the 6-digit pairing code, then message Pine through Tencent's ClawBot. Plain text goes to the current session, and `.help` lists every command (switch sessions and projects, answer questions, approve, fetch files and more). Replies are formatted as Markdown, and interactive answers can be answered with a number.
- **Set limits for WeChat**: choose the default project, the highest and default approval modes, and whether high-risk actions can be approved and files can be sent from WeChat. Sessions started or used from WeChat are marked in the sidebar, key actions raise a system notification, and the tray menu can pause receiving at any time.
- **WeChat on Pine servers**: a headless Pine server can bind and configure WeChat remote from the command line.

#### Comments in file previews

- **Comment in the preview and send it all to a session**: comment on selected text in text, code, Markdown, Word, PDF, slides, e-books and email; on cells in tables; on boxed areas of images, pages and diagrams; and on time spans in audio and video. Comments collect in the Comments card in the right sidebar and go into any session's composer in one step.
- **File details**: a file tab's right sidebar shows the file's type, size, dates and location, plus what the format records, such as a document's author and word count, a photo's camera and date taken, or a recording's codec.
- **Built-in audio and video player**: seek, loop, playback speed, volume, picture in picture and full screen, with keyboard shortcuts (Space to play, `J` / `L` to skip and more).
- **Enlarge images in Markdown**: click an image in the Rendered view to enlarge it, then zoom, pan and step through the document's images.

#### Sessions and the agent

- **Sub-sessions**: the agent can start sub-sessions to work on independent parts in parallel. When one finishes, fails or waits for an approval, its parent is told, reads the result and carries on; sub-sessions sit indented under their parent in the sidebar and can be expanded or collapsed.
- **Let the agent organize sessions and projects**: the agent can search and start sessions, organize session folders, rename or delete sessions, and create, change or delete projects (including their icon and accent color). Deleting a session or changing a project always asks for your approval, in every mode.
- **Drag a session into the composer as an attachment**: drop a session from the sidebar and the agent can read that conversation.
- **Interim answers**: the agent can post a preliminary answer before slow work, or answer each part of a multi-part request as it is solved, while it keeps working. Turn it off in Settings › Agent › Interim answers.
- **Session titles follow the current task**: when a later message starts a different task, the title updates; a title you renamed yourself stays.
- **Sessions waiting for approval in the sidebar**: a session stopped on an approval shows a shield icon at the end of its row.

#### Other

- **Approval cards explain operations plainly**: when the automatic reviewer sends a call to you, the card opens with one sentence on what the operation does and a list of risks, worded for your Technical background setting, with the original parameters under Technical details. Adding or changing an MCP server shows the command it runs on this computer or the address it connects to, and where it applies.
- **Working glow**: while the agent works, a light runs clockwise along the composer's border; turn it off with Settings › Appearance › Working glow.
- **Waiting-for-provider note**: when about 3 seconds pass after sending without any reply, Pine notes it is still waiting for the model provider and suggests checking the network.
- **Pronouns**: choose your pronouns in Settings › User profile; Pine uses them when it refers to you in the third person.
- **Keep the computer awake for remote control**: turn it on in Settings › Remote control so the computer does not sleep while Browser access or WeChat remote is on.
- **Pair by pasting a link**: the Remote Control web page and Home Screen app can pair by pasting a pairing link as well as by scanning.

### Changed

- **Reload the window with `⌘/Ctrl + Shift + R`**: plain `⌘/Ctrl + R` no longer reloads, so a stray press does not lose your place.
- **Smoother long conversations**: replies appear block by block and live thinking scrolls to its newest line; long conversations use noticeably less of the interface while streaming, and rendering pauses while the window is hidden.
- **Clearer review outcomes**: tool call details show each review outcome in bold with its own icon and color, and Pine's own review and denial reasons follow the interface language.
- **Artifacts lists deliverables only**: the workbench's Artifacts lists only the results the agent submitted; files it showed just to report progress no longer appear.
- **Todos card tidies itself**: once every task is completed, the card disappears when the turn ends.
- **Startup screen**: the window shows the Pine logo while it starts and fades in once it is ready.

### Fixed

- Text selections in PDF previews are now visible.
- The conversation no longer jumps when you open the message editor or resend an edited message.
- Sideways trackpad swipes no longer make the conversation bounce, and scrolling inside a wide table, code block or the thinking panel no longer stops it following the newest reply.
- Opening or closing a sidebar keeps the current tab in view, and the tab bar scrolls to a file the agent opens.
- Background sessions such as automation runs no longer show their messages twice when first opened.
- The Remote Control Home Screen app icon is no longer cut off.

## [0.15.8] - 2026-11-07

### Fixed

- Fixed extra blank space, interrupted scroll following, and sudden position jumps when short thinking blocks alternate with tool calls and a reply finishes.

### Updates from 0.15.7 (for users upgrading from earlier versions)

#### Added

- Tool call details show the model that actually reviewed an action, its decision, and failed attempts and fallbacks. These records remain available when reopening a conversation.
- The Remote Control Home Screen app can scan pairing codes with the camera. Pairing dialogs now include guidance on using the system scanner and browser.

#### Changed

- Computer Use now requests permission for the current task. Once approved, ordinary clicks, typing, scrolling, and navigation proceed without individual reviews. Permission expires when the task ends, is stopped, or changes approval mode. System permissions and browser extension installation still require separate approval.
- Interactive answers are enabled by default, with the switch moved to Settings › Agent.
- Clicking the update notice above the workbench checks for the latest version before opening release notes. Pine also checks for updates every two hours.
- New tabs default to the project with the most recent session activity.
- Reduced interface overhead from tabs, presented files, and side-chat highlights while replies stream in long conversations.

#### Fixed

- Remote Control no longer repeatedly switches between paired computers. Opening a session remotely preserves its saved approval mode.
- Swiping horizontally across todo and background-task cards on phones no longer scrolls the transcript at the same time. The workbench overlay no longer shows a width resize handle.
- The new-tab button always adds a tab, preserving existing drafts and previews.
- Fixed layout jumps and scroll positioning when sending messages, receiving queued messages, and collapsing thinking content.
- The quick composer accepts files, pasted images, and long text attachments before opening the main window.
- An unavailable Decisions model no longer prevents switching to another model in settings.
- Tool targets retain their monospace font during automatic review and approval waits.

## [0.15.7] - 2026-11-07

### Added

- Tool call details show the model that actually reviewed an action, its decision, and failed attempts and fallbacks. These records remain available when reopening a conversation.
- The Remote Control Home Screen app can scan pairing codes with the camera. Pairing dialogs now include guidance on using the system scanner and browser.

### Changed

- Computer Use now requests permission for the current task. Once approved, ordinary clicks, typing, scrolling, and navigation proceed without individual reviews. Permission expires when the task ends, is stopped, or changes approval mode. System permissions and browser extension installation still require separate approval.
- Interactive answers are enabled by default, with the switch moved to Settings › Agent.
- Clicking the update notice above the workbench checks for the latest version before opening release notes. Pine also checks for updates every two hours.
- New tabs default to the project with the most recent session activity.
- Reduced interface overhead from tabs, presented files, and side-chat highlights while replies stream in long conversations.

### Fixed

- Remote Control no longer repeatedly switches between paired computers. Opening a session remotely preserves its saved approval mode.
- Swiping horizontally across todo and background-task cards on phones no longer scrolls the transcript at the same time. The workbench overlay no longer shows a width resize handle.
- The new-tab button always adds a tab, preserving existing drafts and previews.
- Fixed layout jumps and scroll positioning when sending messages, receiving queued messages, and collapsing thinking content.
- The quick composer accepts files, pasted images, and long text attachments before opening the main window.
- An unavailable Decisions model no longer prevents switching to another model in settings.
- Tool targets retain their monospace font during automatic review and approval waits.

## [0.15.6] - 2026-11-07

### Added

- Monet mode, in Settings › General.

### Changed

- The reading font now comes with Monet mode instead of its own switch in Appearance.

### Fixed

- A queued message no longer sits tight against the conversation above it; the usual space is back.

## [0.15.5] - 2026-11-06

### Added

- A queued steering message now moves into place: its dashed bubble flies into the conversation and becomes the message that was sent. Ordinary messages rise from the composer the same way.

### Changed

- The Automations, Skills and MCP servers entries moved from the bottom of the sidebar into a More menu that opens to the right, under Projects. While that menu is closed, the number of unread automation runs and approvals stays on More.
- All todos is now a larger version of the card: full task numbers, names and descriptions on the left, with the same dependency graph alongside, and nodes stay aligned when a task name wraps.
- The background process inspector offers Copy path, and its output follows new lines unless you scroll up to read earlier ones.
- Finished background processes leave the card when a turn ends with none still running; the workbench Tasks panel keeps them.
- Resizing the window changes the workbench's width first, keeping the conversation width until the panel reaches its minimum or maximum width.
- Scrollable dialogs use an overlay scrollbar at their outer edge, so the text or graph keeps its width, and headings and action buttons stay outside the scrolling body.
- Scrolling on macOS no longer rubber-bands past the content's edges.

### Fixed

- Status cards no longer stretch to fill the conversation: each keeps its content width, and on a phone the row scrolls horizontally instead of squeezing the cards.
- Long content in the background process inspector now scrolls inside the panel while its title and action buttons stay visible.
- Reasoning markers now cover consecutive reasoning summaries only: empty reasoning adds none, reasoning separated by a reply or tool call gets its own expandable panel, and a panel collapses once output follows it.
- Replies with inline citations no longer repeat the source list below the message, and no longer leave a blank gap there.

## [0.15.4] - 2026-11-05

### Added

- The AI can now find files by name and search file contents within a project. These calls appear in the conversation as "Found files for …" and "Searched code for …", and their details list each matching file, line number and line. Skills can pre-approve these two tools.
- When creating a Skill with Pine, the setup now uses labelled fields and pickers instead of free text.
- Inline citation cards now show the source site's icon.
- The TinyFish web tools setting now shows whether a key is configured.

### Changed

- Long parameter values in tool call details now wrap fully inside their badges.

### Fixed

- File search by name and content no longer fails in the installed app with a "library not found" error.
- Reopening the tab of a new session no longer shows its conversation twice.
- Message bubbles in a side chat are now distinguishable from the card in light mode.
- A follow-up now knows which passage it was asked about.

## [0.15.3] - 2026-11-05

### Added

- The AI can now find files by name and search file contents within a project. These calls appear in the conversation as "Found files for …" and "Searched code for …", and their details list each matching file, line number and line. Skills can pre-approve these two tools.
- When creating a Skill with Pine, the setup now uses labelled fields and pickers instead of free text.
- Inline citation cards now show the source site's icon.
- The TinyFish web tools setting now shows whether a key is configured.

### Changed

- Long parameter values in tool call details now wrap fully inside their badges.

### Fixed

- Reopening the tab of a new session no longer shows its conversation twice.
- Message bubbles in a side chat are now distinguishable from the card in light mode.
- A follow-up now knows which passage it was asked about.

## [0.15.2] - 2026-11-05

### Added

- Select text in a conversation to quote it in the composer. Quotes appear as separate items and can be removed before sending.
- Side chats and follow-ups: ask questions about the current conversation in the workbench, or select a passage to ask a follow-up, without interrupting the main conversation. Side chats can read information but cannot modify files or run commands. Follow-ups are saved and highlighted in the original text; click a highlight to continue, edit a question, or delete the follow-up.
- Web sources in replies now appear as inline citation cards. Hover to see the title and URL, or click to open the source.

### Changed

- The composer smoothly adjusts its height when quotes, files, or configuration-authoring items are added or removed.
- Guidance in approval cards now supports multiple lines: Enter sends, Shift+Enter inserts a line break, and Esc returns to the approval buttons.

### Fixed

- Editing a sent message now preserves the conversation's active tools, avoiding prompt cache invalidation caused by re-enabling default tools.
- Selecting candidates with Chinese or other input methods no longer triggers approval shortcuts or sends guidance prematurely.

## [0.15.1] - 2026-11-04

### Added

- Session cost limit: set a limit before or during a session; reaching it stops the running session and blocks new prompts. The context usage popover is now split into Context and Cost sections, and costs can be shown in a currency chosen in General settings (default follows your system region; USD is shown when exchange rates are unavailable).
- Preview tabs: sessions and files opened casually from the sidebar, search, the file tree or tool markers now replace the untouched preview tab instead of piling up new tabs. Also new: Cmd/Ctrl+Shift+T reopens the last closed tab, Cmd/Ctrl+1–9 jumps to a tab, and middle-click closes a tab.
- On models that cannot take added tools behind the cached prefix, enabling a new tool past 131,072 tokens of context makes the provider reprocess the whole context at full price. Pine now asks first with a card that explains the cost and lets you enable now, compress first and then continue, or stop the run.

### Changed

- Compacting a conversation now reuses the conversation's cached prefix instead of billing the whole context at the uncached rate.
- Automations now open with Cmd+U and MCP servers with Cmd+/; Cmd+L now only focuses the composer.
- In Autonomous Work, the agent must set a wait limit when it asks you a question, and the wait is capped at 20 minutes.

### Fixed

- In Autonomous Work, after five denials in one long run every later approval was denied outright; the reviewer now judges again after one denied batch. A failed review is retried once, and outages no longer count toward consecutive denials.
- A conversation whose title generation failed stayed untitled for good; it is now retried on later turns up to three times, and reasoning models no longer run out of room before producing a title.
- Untitled sessions showed the latest prompt in tabs and the sidebar instead of the first message; sending a later prompt no longer changes the preview.
- Borders of interactive cards in replies are no longer clipped on the outside.

## [0.15.0] - 2026-11-03

### Added

- Automations: Pine can run an agent on its own on a schedule, when a folder changes, or on a system event, a script result or a manual start. Each automation runs inside the permissions you approve on this computer, can use the MCP tools you grant it, and can also be created in No Project. Every run opens as a session under its project in the sidebar, marked with the automation icon and its start time; reply in it to continue as an ordinary conversation. An approval can be declined with a note so the agent revises the automation.
- Skills, automations and MCP servers can be created or managed with Pine: open "Create with Pine" or "Manage with Pine" in their managers and Pine drafts or edits the setup with you in conversation. Saving or enabling an MCP server always asks for your confirmation.
- The agent can look up the current time and time zone, and convert between time zones, instead of guessing.

### Changed

- The Neutral color theme is new and is now the default; if you were on the previous default olive theme, you are switched to Neutral once. Olive remains available as an ordinary choice, and a project can follow the app theme with "Pine Default".

### Fixed

- The error under the browser access switch now explains that the port is already in use, instead of showing a raw system error.

## [0.14.5] - 2026-11-02

### Changed

- When an MCP script calls the same tool in a loop, each call with different arguments is reviewed on its own, and calls started together are reviewed in one request; only an exact repeat reuses an automatic approval, and a call you approve yourself is asked about again each time.
- With the password turned off, "Allow LAN access" now states plainly that turning it on lets any device on the same network control Pine without signing in.
- Over Remote Control, the "Switch computer" button only appears once this device has paired more than one computer.

### Fixed

- Interface preferences such as theme, language and layout are saved again; since 0.14.3, changes were lost on restart.
- Pinch-to-zoom works again in the web interface on Android phones.
- If you had turned on the serif conversation font before 0.14.1, the Reading font option stays on after upgrading.

## [0.14.4] - 2026-11-02

### Fixed

- Fixed Pine 0.14.3, where the agent process exited on startup and no conversation could run.

## [0.14.3] - 2026-11-02

### Added

- Pine can keep running in the menu bar (macOS) or notification area (Windows) after the last window is closed. The tray menu offers Open Pine, a quick composer and Quit, and can be turned off with "Keep running in the background" in Settings. It also switches browser access and Remote Control on or off.
- Queued steering messages now have a "Send now" button: running shell commands move to the background, other in-progress output or tools are interrupted, and the message is delivered right away. The withdraw button also gets a text label.
- Settings let you pick the model used for approvals separately from the model used for titles.
- The headless server can print a pairing link and QR code with `--remote` or `--pair`, and manage paired devices with `remote list|remove`.
- Remote Control pages have a new "Switch computer" entry.
- Running sessions shimmer in tabs and in the sidebar.
- Pine follows the system "increase contrast" preference and forced-colors mode, works better with screen readers, and the code block copy button's label is translated into every interface language.
- Markdown markup is stripped from task-completion notifications, which now show plain text.
- When an MCP script calls the same tool repeatedly in a loop, the approval is granted once instead of being requested on every iteration and eventually falling back to manual confirmation.

### Changed

- The Reading font option now uses serif typefaces (Geist Serif and Noto Serif SC) and no longer applies to the message input box.
- Interface preferences such as theme, language, sidebar and panel layout, and favourite and recent models are now kept in Pine's app data folder instead of web storage, so they are no longer lost when the address Pine runs from changes. Existing preferences are migrated automatically.

### Fixed

- On Windows, the window control buttons are no longer hard to see when Pine's theme is the opposite of the system theme.
- When the Remote Control browser page reconnects after the device was in the background, the conversation output resumes without a full page reload.
- On phones, tapping a help hint now opens it, tool call details open full screen, and double-tapping or focusing an input no longer zooms the page.

## [0.14.2] - 2026-11-02

### Added

- Pine's interface, and the Remote Control pairing page, are now available in Traditional Chinese, Japanese, Spanish, French, German, Korean and Russian. Pick one in Settings.

### Fixed

- After the browser page for Remote Control reconnects, a conversation in progress is no longer shown twice, and the second copy no longer lacks step durations.

## [0.14.1] - 2026-11-01

### Added

- Remote Control: generate a pairing QR code and link in Settings, scan or open it on a phone or another device, approve it on your computer, and use that computer's Pine from the browser without port forwarding. Paired devices can be viewed, renamed and removed in Settings, and the pairing page follows Pine's interface language.
- Settings are regrouped into General, Appearance, Models and Agent, and the language is chosen from a dropdown.
- A new Reading font option (Geist and Noto Sans SC) applies to more text areas and replaces the previous serif option.
- Previews the agent presents open behind the current tab and pulse until you reach them; workbench cards the agent opens pulse too.
- On phone-width windows, shortcut hints appear only after a physical keyboard is used, and the new-session parallax effect is skipped.
- When interface generated by the agent asks you a question, it must now include a submit button, so a picker can no longer leave you with no way to answer.

### Changed

- The sidebar divider fades when native vibrancy is in use.

### Fixed

- Native dialogs such as the quit confirmation and notifications now use the language chosen in Pine instead of the system language.
- Queued steering message bubbles no longer wrap early at 64% width.

## [0.14.0] - 2026-11-01

### Added

- Generate videos through OpenRouter: choose a video model in Settings, then request videos in a conversation. Depending on the model, use first and last frames, image/audio/video references, generated audio, continuation and editing, video upscaling, and model-specific options.
- Video generation jobs retain their progress so you can resume checking and downloading after interrupting a wait or restarting Pine without submitting a new generation request. Conversations show queued, generating, saved, and failed states; generated videos can be saved and previewed in Pine.

## [0.13.1] - 2026-11-01

### Added

- Headless server: Pine can run on a server without a window and be used entirely from a browser. Build it with `bun run build:server`; see `docs/headless-server.md`. It runs on macOS and Linux; on Linux the agent's commands and file tools run in a sandbox that needs bubblewrap, socat and ripgrep, and the server tells you at startup if they are missing or the host blocks the sandbox.

### Fixed

- Pine's browser interface no longer fails to load when opened from another device over a plain `http://` address on your network.
- On macOS, the light-theme sidebar now shows the native sidebar material instead of a solid background.

## [0.13.0] - 2026-11-01

### Added

- Browser access: in Settings → Remote control, you can turn on a local web service and use Pine from a browser on this computer, or from other devices on your network. Browsers sign in with an access password you set and can stay signed in for a chosen time; you can also enter a reverse proxy's public address.
- Pine's browser interface works on phones: large dialogs fill the screen and open one section at a time, open tabs are switched from a menu, and the composer fits the screen width.
- Pine's browser interface can be added to a phone's home screen, where it opens full screen with Pine's icon.
- While Pine is in the background, it can show system notifications for tool approvals and agent questions waiting on you; approval notifications have Approve and Deny buttons on macOS and Windows. On by default, and can be turned off in General settings.
- Quitting Pine while a session or background task is running, or while Remote Control is on, now asks for confirmation first.

### Changed

- On macOS, the native sidebar material is turned on once for everyone in this version, including those who had turned it off; you can turn it off again in Settings.

### Fixed

- Sending a message no longer waits about half a second for the approximate location lookup before the message appears.
- In dark mode, the sidebar with native material no longer looks different from the regular sidebar, and its selection highlight is softer.
- The window buttons no longer shift when switching the native sidebar material on or off.
- The floating composer's glass now keeps its rounded corners as it opens into a window.

## [0.12.1] - 2026-10-31

### Added

- New conversations start with the workspace layout of the previous conversation.
- Right-clicking a file in the presented files list offers preview, open in tab, open, reveal, and copy path; for files in writable project folders, it also offers rename and move to trash.
- A new setting in Preferences lets Pine tell the agent your approximate location (city, region, and country only). It is on by default and can be turned off at any time; the lookup uses DB-IP's free city database that ships with the app and runs on this computer, with nothing extra to download.
- The agent can look up a description of Pine's own interface to answer questions like "where is this feature".
- The sidebar with native glass is now tinted with the project colour.

### Changed

- The floating composer is now on by default.
- The agent reads the system clock to tell the date and time instead of estimating them.
- Editing your profile or adding or removing skills no longer invalidates the prompt cache of an existing conversation, so later replies are faster and cheaper.

### Fixed

- Attachment images in the floating composer did not show in installed builds.
- When the floating composer expands into a new window, the input no longer jumps as attachments change its height.

## [0.12.0] - 2026-10-30

### Added

- Press ⌘; / Ctrl+; in any app to open a floating composer and start a new conversation with Pine. It is off by default; turn it on in Preferences.
- The floating composer can include the app you are working in: its window and the text you have selected there, shown as a chip you can remove. Pine asks for the permission it needs to read them.
- On macOS, the sidebar can use native Liquid Glass on systems that support it.
- Completion notifications can play a sound, in addition to the notification.

### Changed

- The completion signal setting in Preferences is now a menu with Off, Notification, and Notification and sound.

## [0.11.3] - 2026-10-30

### Changed

- The Monet communication style is replaced by a simpler Neutral style, which is now the default; if you used Monet, you are switched to Neutral automatically.

## [0.11.2] - 2026-10-30

### Added

- Press ⌘T / Ctrl+T to open a new tab, as well as ⌘N / Ctrl+N.
- Press ⌘P / Ctrl+P for Project management, ⌘S / Ctrl+S for the skill manager, and ⌘L / Ctrl+L for MCP servers.
- Hold ⌘ (Ctrl on Windows) on its own for a moment to see the shortcuts for search, new session, project management, skills, and MCP servers in the left sidebar.
- The empty tab page shows the Pine logo in a flickering dot grid, and clicking the page sends out a ripple.

### Changed

- When an update is available, the version in the workbench title bar turns into an update notice that opens the release notes; the left sidebar no longer shows the notice.
- For tables that only present data, the agent now uses Markdown tables, and tables in interactive content match the Markdown table style.
- The agent sets up the whole todo list at once and no longer adds one-item lists for work it has already finished.

### Fixed

- The Skills and MCP servers entries are back at the bottom of the left sidebar; in 0.11.0 and 0.11.1 there was no way to open either manager.
- With the Monet communication style, the agent no longer answers only in paragraphs and uses lists, headings, and interactive content where they help.
- Charts in interactive answers no longer replay their animation while the reply is being written.

## [0.11.1] - 2026-10-29

### Added

- Delete a project from Project management in Preferences, or right-click a project in the sidebar to edit or delete it.

### Changed

- With Interactive answers set to Rich, the agent uses visual and interactive content more readily, for example offering choices as buttons or pickers.

### Fixed

- Session search now keeps the match visible in each result and highlights every match in titles and snippets, including short queries such as two-character Chinese words.

## [0.11.0] - 2026-10-29

### Added

- A new workbench beside the conversation replaces the right sidebar. It stacks up to two cards: Artifacts (files the agent presented in this session), Preview, Files, and Background processes. Drag between the cards to share their height, or swap them. Opening or closing the workbench widens or narrows the window at its right edge, so the conversation keeps its width and place. Each session remembers whether its workbench is open, which cards it shows, and the file being previewed.
- Drag the workbench's left edge to trade width with the conversation, or double-click it to restore the default; the width is shared by all sessions and remembered. Press ⌘⌥B / Ctrl+Alt+B to show or hide the workbench.
- The project file tree now lives in the workbench's Files card: click a file to view it in the preview card beside it, or double-click to open it in a tab.
- Files the agent presents open in the workbench preview card by default, so you stay in the conversation; results worth a close look open in a full preview tab instead. For text files the agent can scroll to a line and highlight the relevant ranges.
- The agent can check and arrange the current session's workbench, for example opening the card a task needs and pulsing it to catch your eye. The conversation shows these steps, such as "Showed Todos in the workbench".
- When a previewed file changes on disk, the preview card pulses; in the source view, newly added lines briefly glow blue.
- Todos and background processes now appear as two cards side by side at the end of the conversation. The todo card draws the full dependency graph and keeps the task in progress centred, with a smaller line under it saying what it is doing; each background process opens its details, and a running one can be stopped right from the card.
- The agent can now answer with interactive content you use in place, such as checklists, calculators, forms, tables, and charts; buttons can update the content itself or send its current values as your next message. Under User profile in Preferences, set Interactive answers to Rich, or Simple for text and Markdown only.
- File previews cover far more formats, take Pine's colors in light and dark mode, and gather zoom, paging, search, and fit width into one top bar. New or improved formats include:
  - Tables and data: CSV, TSV, DBF, SQLite, Parquet, and Avro open in a smoothly scrolling data grid that loads large files as you scroll; SQLite lists every table and view.
  - Images and design files: HEIC and multi-page TIFF are supported, images can be rotated, and transparency shows on a checkerboard; Photoshop layers can be shown or hidden one by one; fonts show a specimen, a size ladder, and every glyph, with your own sample text; clicking a swatch in an ASE / ACO palette copies its color.
  - Audio and MIDI: audio plays in a Pine-styled player; MIDI files show as a piano roll colored by track, and any track can be hidden.
  - Archives: browse them in a filterable file tree and preview the chosen file right beside it; encrypted archives ask for their password, comic book archives read page by page, and older archives with GBK file names keep readable names.
  - Email: EML, MSG, and MBOX files show the sender, recipients, date, and body in a mail-reading layout, attachments open in a preview, and you can switch to the raw headers; scripts and remote content in messages are never loaded.
  - Diagrams and mind maps: draw.io, Excalidraw, Mermaid, and XMind files open on a zoomable canvas, with page and sheet switching for draw.io and XMind.
  - Maps and 3D: GeoJSON, KML, KMZ, GPX, and shapefiles draw offline as a map with a list of features and their properties; common 3D models, point clouds, and STEP, IGES, and BREP models open in a 3D viewer that orbits, plays animations, and toggles wireframe, grid, and axes.
  - Engineering drawings: DXF, DWG, DWF, DWFx, and XPS drawings can hide or show layers, switch to monochrome, and export a PNG; GDSII and OASIS layouts and OrCAD / Allegro libraries open too.
  - E-books and documents: EPUB, FictionBook, UMD, and CHM open in a reader with a table of contents and adjustable text size; OFD, Typst (including Chinese text), RTF, HWP, iWork, and WordPerfect documents now preview, and saved web pages, including Safari web archives, open offline.
- Presentations can be played as a slideshow, and spreadsheets switch worksheets from the top bar. In HTML previews a trackpad pinch magnifies the page the way a browser does, and ⌘ + / ⌘ − / ⌘ 0 (Ctrl on Windows) zoom any preview that zooms instead of the whole window.
- A new General setting, Invert documents in dark mode, decides whether PDFs, presentations, and other documents open with inverted pages in dark mode.
- A new General setting, Serif replies, shows assistant replies in a serif font (including a Chinese serif face), while your own messages stay sans-serif.
- The left sidebar now lists sessions from every project, grouped by project, with a New session button for each. Session groups become collapsible folders: move a session in from its context menu or by dragging it onto a folder, and drag it back onto the project to take it out.
- Session search now covers every project, labels each result with its project, and opens the chosen session in that project.
- Press Esc to stop the current session's reply at any time, unless a dialog, a pending approval or question, or message editing is using the key.
- When a new version is found, its update notes open once on their own; the sidebar notice reopens them after you close them.

### Changed

- New profiles start with the Monet communication style; saved profiles keep theirs.
- The Enthusiast technical background is gone, leaving General user and Professional user; profiles that used Enthusiast are treated as General user.
- Showing or hiding the left sidebar now widens or narrows the window, so the conversation keeps its width.
- ⌘N / Ctrl+N now opens a new tab, and ⌘⇧N / Ctrl+Shift+N opens a new window.
- Project management moved below New session in the left sidebar, and the version number moved from the sidebar footer to the workbench title bar.
- Video and audio previews stream straight from the file, so large files start playing quickly; document previews now accept files up to 1 GB.
- In long tasks the agent keeps its todo list more up to date, and always states each task's dependencies, so the todo graph shows how tasks depend on one another.
- When a background command finishes, a reply that is still running learns of it right away and carries on, instead of waiting for the turn to end.
- Switching to YOLO mode mid-session no longer throws away the model's prompt cache, so later replies are faster and use fewer tokens.
- With a lot of session history, Pine starts and refreshes the session list noticeably faster.

### Fixed

- A reply you stopped now shows as Stopped instead of as an error.
- Queued steering messages now show their attachments.
- The tab bar scrolls with the mouse wheel even when the pointer is over the gaps between tabs.
- Dragging a session from a project that is not open onto a tab now attaches it.
- The agent now finds Pine-managed skills where they actually live, instead of guessing a wrong path and failing to open them.
- When the agent needs scratch files it uses the temporary folder the sandbox allows, instead of reaching for /tmp out of habit and asking for privileged-command approval.

## [0.10.2] - 2026-10-09

### Added

- Preferences now offer a third communication style, Monet: a candid dialogue partner that avoids flattery and hype, is specific about uncertainty, and gives its own judgment to help you think more clearly.

## [0.10.1] - 2026-10-07

### Changed

- A newly opened session tab places the cursor in its message input right away.

### Fixed

- Long conversations stay smooth as they grow: the transcript no longer slows down the longer a session gets.
- Open background session tabs no longer slow down the one you are using.
- Scrolling and streaming replies drop fewer frames in long conversations.
- Collapsed thinking blocks and tool-call groups no longer cost rendering time.
- When the right sidebar is closed on launch, the window no longer keeps extra width reserved for it.

## [0.10.0] - 2026-10-05

### Added

- Pine now opens straight into the workspace instead of a project list. A new session picks its project from the project picker beside the send button. No Project keeps work that belongs to no project in Pine's data directory and cannot be renamed, edited, or deleted.
- In a new session, typing @ first in the empty input switches it to a project name with live suggestions (its icon becomes @): use ↑/↓ to move and Enter to choose, and the chosen project moves into the picker beside Send; press Esc, or Backspace in the empty input, to return to the message. No Project's icon is @. New sessions start in the project you chose last, initially No Project.
- Tabs in one window can now come from different projects. Switching tabs moves the sidebars, accent color, and window title to that tab's project, and each open project keeps its sidebar state.
- In any session, the agent can list your projects and, after you confirm, move the session into another project so it continues in that project's folders. When your request clearly belongs to another project, for example because it names that project or its files, the agent offers the move on its own. The conversation shows these steps as "Listed projects" or "Moved to project …".
- Projects can now have an icon: click the icon left of the name in project settings to pick one, and it shows in the project picker and the Projects list in Settings.
- On a session page, press ⌘L / Ctrl+L to jump to the message input at any time.
- Press ⌘⌥← / ⌘⌥→ (Ctrl+Alt+← / → on Windows and Linux) to switch to the previous or next tab, wrapping around at either end.
- Files, folders, or sessions from the sidebar can be dragged onto a session tab at the top to attach them to that session's input and switch to the tab.
- No Project's sidebar opens on Sessions and lists recent sessions from every project, each labelled with its project; clicking one opens it in that project. Session groups are not available in No Project.
- Settings now include Projects: every project in one list, where you can create and edit projects, see how much space Pine uses for each project's sessions, temporary files, attachments, and search cache, and clear temporary files or attachments.
- Preferences now include Signal when work is done (on by default): when a session stops on its own, a desktop notification shows the session title and the final reply, and the Dock icon bounces once on macOS or the taskbar button flashes on Windows. Approval and question requests notify too, and the Dock icon keeps bouncing until you return to Pine.
- Shell commands (bash / privileged_bash) that run longer than 60 seconds no longer keep you waiting: they keep running in the background, the agent immediately gets the task ID and recent output and continues when the command finishes, and you can follow the log or stop it from the right sidebar. Commands with an explicit timeout are still killed when it expires.

### Changed

- For projects with a single folder (including No Project), the Files sidebar lists its files and subfolders directly without an extra root row; projects with additional context folders look as before.
- Deleting a project now happens in the project settings dialog.
- After updating, tabs previously open in each project are not restored; the workspace starts with a new session.
- When your time zone or system language suggests mainland China, the agent notes that default package registries may be slow and asks you once before switching to domestic mirrors, preferring per-command mirror options over editing configuration files.
- The update dialog shows release notes in the interface language.
- The task graph shows the in-progress task as a small spinning loader, and nodes at the graph's edges are no longer clipped.
- After your first message in No Project, the agent now judges whether it is a genuinely global task: if the request depends on something it cannot find, such as "the report", "my notes", or a codebase, it checks your project list first and offers to move the session to a fitting project; requests that lack nothing are simply done in No Project.

### Fixed

- Dropping a folder onto itself or its own subfolder in the Files sidebar no longer shows a "Cannot move…" error; the drop is simply ignored.
- Commands run by the agent no longer hang until a timeout on credential, SSH host key, pager, or confirmation prompts.
- The focus ring on the custom answer field of a question card stays visible.

## [0.8.1] - 2026-10-02

### Added

- Preferences now include a context compaction method: by default the model writes the summary, or you can choose the Semantic algorithm (Beta), which extracts goals, file changes, commits, and brief notes from the conversation without a model call, so compaction is faster and uses no tokens.
- With the semantic algorithm selected, the agent can look up earlier history after compaction; these lookups appear in the conversation with their own icon, showing the query, touched files, or recent entries searched.

### Changed

- The agent's task list is now more selective: it is created only for multi-step, medium-to-high complexity work, split into concrete steps, and kept current as the work progresses, instead of appearing for simple requests or going stale.
- The Decisions-based automatic approval path is now labeled Beta; the model catalog description is shorter, and the execution environment settings are reordered.

### Fixed

- Messages containing only attachments now appear as “[Attachment]” in the conversation outline instead of a blank entry.
- Scrolling with the mouse wheel over a message bubble that has no overflowing content now scrolls the conversation instead of stopping.
- The skill manager dialog no longer stretches when the skill list is long.

## [0.8.0] - 2026-10-02

### Added

- Project workspaces now include a right sidebar for the agent's task list and background commands. Task dependencies appear as a graph; background commands provide live logs, can be stopped, and notify you in the conversation when they finish.
- The agent can maintain a task list that persists across conversations, showing progress and dependencies for multi-step work; click the list to view all tasks grouped by status.
- You can edit a sent message and rewrite the conversation from that point, then continue chatting.
- Project empty states now show previews tailored to the sidebar content, helping you discover workspace features.
- The Pine app version is now shown at the bottom of the sidebar.

### Changed

- The project workspace now uses a layout designed for its sidebars, with a refined tab bar, new-tab button, and right-sidebar spacing.
- Work Skills and MCP Servers moved from the bottom of the left sidebar to the bottom of the right sidebar.

### Fixed

- In dark mode, Markdown table headers, inline code, code blocks, and diagrams now follow the current project color instead of appearing olive green.
- Fixed layout issues with the right sidebar, window resizing, and full-screen changes; the new-project background now matches the active theme.
- Improved message rendering and visibility tracking in long conversations, reducing unnecessary updates while scrolling or switching sessions.
- Fixed several display issues in the task-list empty state, tabs, and background-command details.

## [0.7.2] - 2026-10-01

### Fixed

- Markdown file previews now display local images referenced relative to the document directory; local absolute-path and `file://` images in chat also display correctly.

## [0.7.1] - 2026-10-01

### Fixed

- Markdown code blocks, tables, callouts, diagrams, and tooltips now use consistent colors from Pine’s active theme, including nested content.
- Approval cards and status for MCP tool requests now appear on the parent MCP call and update correctly after a decision.
- Older conversations with context edits can now be opened, searched, and exported while preserving original messages and context edits; they remain resumable after renaming.
- An unreadable conversation file no longer prevents other conversations in the same project from appearing or updating.
- File previews now refresh automatically for project and temporary files, while Markdown and source views keep their scroll position and display mode.

## [0.7.0] - 2026-10-01

### Added

- Automatic approval continues to use model review by default, with an optional Decisions screening path: allow proceeds directly, and needs_user opens a confirmation card. Denied calls or unavailable screening go to the review model, which can approve, deny, or request user confirmation and provide a rationale. Global preferences offer a path switch and an automatically updated catalog of screening models including Jev, Solar Decide, and Span-01.
- Global preferences now let you choose Pine’s default accent from eight themes; new projects and projects without their own accent use that color.

### Changed

- Clicking a read, write, or present-file tool marker now opens the file preview in Pine; historical calls can also reopen presented files that still exist.
- Tool details now match each tool: edits show code diffs and web search results use a table. Status and approval information use a more compact layout, and the dialog width adjusts to its content.
- Decision model screening now more clearly distinguishes authorized development, validation, and diagnosis from actions requiring additional consent, aiming to reduce redundant confirmations caused by sandbox boundaries or exact command wording. Ambiguous screening is directed to model review.
- When automatic approval fails, the manual review card now identifies the fallback and a notification shows the specific error. Long approval content scrolls within the card while decision buttons stay visible.
- The Decisions screening model selector now appears below the image generation model and remains visible but disabled when using model review. Its approval path option is now named “Decision model”.
- The diagnostic logging description in General settings now appears in a help tooltip.
- Session background icons and Markdown links now follow the active accent color. Dollar signs and `(c)` in Markdown prose are preserved instead of being mistaken for math delimiters or automatically replaced.

## [0.6.5] - 2026-09-29

### Added

- Preferences now include optional diagnostic logging to help troubleshoot project communication and sleep or wake issues.

### Changed

- Multiple sessions can now run concurrently; switching or creating a tab no longer interrupts other sessions, and each tab keeps its own conversation, run status, and pending requests.
- Markdown now safely renders structural HTML such as `details` and `summary`, and long inline code in tables wraps at natural break points.

### Fixed

- Fixed the Recommended compaction strategy becoming inactive after session startup or settings updates; models with large context windows now compact automatically above 400K tokens.
- Fixed excess blank space at the end of a conversation while scrolling back through older messages.
- Fixed an issue that could stall the assistant when its process produced a large amount of output.
- Fixed later cards in a sequence of approval requests becoming unresponsive; approval shortcuts now apply only to the active tab.

## [0.6.4] - 2026-09-27

### Fixed

- Fixed an intermittent failure that kept steer messages sent during manual compaction out of the queue; queued messages now continue after compaction completes.

## [0.6.3] - 2026-09-25

### Added

- Projects can now have their own accent color, with eight themes to choose from.
- The Skills manager now discovers global and project Pi skills; local skills can be edited, while package-provided skills are shown as read-only.

### Changed

- Profiles continue to save automatically, without unsaved or automatically saved status messages while editing.

### Fixed

- Messages sent while context is being compacted are now queued and processed after compaction completes.
- Restored the MCP server editor title and corrected the delete button alignment.

## [0.6.1] - 2026-09-25

### Fixed

- Fixed MCP servers failing to run in the packaged app.

## [0.6.0] - 2026-09-25

### Added

- Added MCP server management for project-level or global servers, making external tools available to the AI during sessions.

### Changed

- Model-specific context compaction settings are now preserved when switching models.

### Fixed

- Restored window dragging from the top of the sidebar.

## [0.5.4] - 2026-09-23

### Fixed

- Fixed an issue that prevented sessions from opening in the packaged desktop app.

## [0.5.3] - 2026-09-23

### Added

- Added Autonomous Work mode: AI reviews operations outside the workspace and identifies gaps in the agent's rationale so work can continue without per-call user approval.

### Changed

- After switching permission modes, the assistant receives the current mode's instructions in subsequent conversation, and tools activated on demand are restored with the conversation.
- In Autonomous Work mode, the assistant receives a timeout notice and can continue after the specified wait for a question reply; the mode selector now has a distinct icon and clearer descriptions.

## [0.5.2] - 2026-09-20

### Added

- Image generation now supports text with multiple reference images: use session attachments, local paths, HTTP(S) image URLs, or base64 data URLs, with each request routed according to the selected model's input capabilities.

## [0.5.1] - 2026-09-19

### Fixed

- The installed app no longer misses the newest image models: the model picker now offers the GPT Image 2.5 family and the models released alongside it.

### Changed

- The model picker is smoother: long lists render only the models on screen, scrolling and opening feel more responsive, and an unchanged model list is no longer reloaded.

## [0.5.0] - 2026-09-19

### Added

- Added AI image generation: the always-visible `activate_media_generation` tool enables `generate_image` on demand, so the model can write prompts, set parameters, and save generated images as project files.
- Rebuilt global preferences as a sectioned dialog with a category rail on the left and options on the right, covering the user profile, models and the image model, and the execution environment.

### Changed

- Generated images are no longer opened in a preview automatically; to show one, the model first copies the file into a folder shared with Pine and then calls the presentation tool.
- Image generation always runs on the model the user picked in settings; the model itself cannot name a different image model.
- The new-session parallax now damps vertical travel harder and spreads icon opacity more clearly; the Harness section is localized as 执行环境.
- Pi's model catalogs can now be refreshed ahead of a Pi release while builds stay on the published npm packages, so new models no longer wait for the next Pi version.

### Fixed

- Fixed pure image models on OpenRouter (for example `openai/gpt-image-2.5-flare`) failing with "cannot be used with the chat/completions endpoint"; they now use OpenRouter's dedicated image API.
- Fixed the project start page background animation pegging the CPU near 100% by repainting only the cells that change.
- Fixed the `project-files:preview-presented` error thrown when presenting a file.

## [0.4.8] - 2026-09-18

### Added

- Added the ability to categorize conversations into groups via drag-and-drop.

### Fixed

- Fixed an issue where custom providers and custom models could not be edited or deleted by the user.

### Changed

- Replaced some icons and optimized the visual design.

## [0.4.7] - 2026-09-17

### Fixed

- Preserved follow mode on downward scroll intent.

## [0.4.6] - 2026-09-17

### Changed

- Added session group management.

### Fixed

- Decode percent-encoded Markdown image paths.
- Require explicit intent before stopping thinking follow.

## [0.4.5] - 2026-09-17

### Fixed

- Fixed transcript outline navigation so the first click reaches earlier messages, and keep the popup list aligned with the current user message.

## [0.4.4] - 2026-09-16

### Added

- Visual previews such as images and HTML now support trackpad zoom, with panning for enlarged images.
- The new-session background gains a more balanced icon layout, office-task icon candidates, and a refined entrance with subtle blur.

### Fixed

- Returning to a streaming session now refreshes it to the latest content automatically.
- Closing tabs now preserves horizontal scroll easing and tab movement; empty title-bar areas remain draggable.
- Fixed scroll following and animation during streamed messages, window resizing, and thinking expansion.
- The new-session background icons now disappear immediately when a message is sent.

## [0.4.3] - 2026-09-16

### Added

- Added an expandable file tree accordion with parallax and flickering-grid visuals.

### Changed

- Refined project session presentation and thinking markers.

## [0.4.2] - 2026-09-16

### Fixed

- Render markdown inline images: remote URLs load directly and local absolute or `file://` paths are served through the validated `pine-attachment://` protocol.

### Changed

- Contain offscreen transcript layout and batch streamed updates at 120ms, ending sustained high CPU during long streaming sessions; new stream deltas fade in so the sparser cadence still reads as continuous typing.
- Render thinking blocks through the markdown pipeline with a compact, muted panel variant.

## [0.4.1] - 2026-09-16

### Changed

- Improved streamed update handling across agent messages and runtime state.
- Refined the skill manager dialog layout.

## [0.4.0] - 2026-09-15

### Added

- Global and project skills, with localized skill activity in the transcript.
- Persistent approval state and execution cache-hit reporting.
- Native dragging of project files into Pine.

### Changed

- Optimized streaming transcript rendering and preserved project library order.

### Fixed

- Improved file presentation summaries and handling of missing Computer Use parameters.

## [0.3.1] - 2026-09-14

### Fixed

- macOS packages now receive a complete ad-hoc signature whose identity is
  bound to Pine's bundle metadata, so the computer-use helper resolves the
  same Accessibility permission entity that System Settings grants.

## [0.3.0] - 2026-09-14

### Added

- Native computer-use controls with visible review flow and bundled platform
  runtimes for macOS and Windows.
- Background file presentation, reusable attention flashes, and clearer agent
  execution-resource and user-question guidance.
- A discrete reasoning-effort slider with animated thumb/range movement and
  thumb-anchored warning tooltips.

### Changed

- Project opening now disables the project library until loading and navigation
  finish, preventing competing interactions during the transition.
- Opening a project that is already owned by another Pine window focuses that
  window instead of creating a duplicate project runtime.
- Computer Use activation now persists for the full session, including when a
  saved session is reopened.

### Fixed

- CI desktop packaging now builds the native computer-use runtime before
  Electron Forge packages the application.

## [0.2.2] - 2026-09-14

### Added

- Bundled Sarasa Gothic SC CJK subsets as the global UI fallback after Inter,
  with Regular, SemiBold, and Bold weights.
- Documented platform support levels for macOS, Windows, and Linux.

### Changed

- Coalesced redundant sandbox file operations so Windows read/write calls launch one file worker
  and edit calls launch two, without weakening path authorization or final-file checks.
- Windows startup now completes required sandbox provisioning before opening the main window.

### Fixed

- Prevented repeated Windows sandbox setup prompts and access-denied process launches by granting
  the sandbox broker read and execute access while keeping its runtime directory protected.
- Kept Windows title-bar controls aligned with Pine's custom layout.
- Kept macOS sandbox control sockets on a short system path so deeply nested project temporary
  directories no longer break shell commands and file tools.

### Known issues

- Windows sandboxed file workers still have roughly 1.7 seconds of measured startup latency per
  process; persistent file workers require a follow-up design before sub-second file tools are possible.

## [0.2.1] - 2026-09-13

### Added

- Windows x64 desktop distribution with Squirrel installation and update support.

## [0.2.0] - 2026-09-13

### Added

- Structured user questions: the agent can present multiple-choice questions with options,
  descriptions, and previews, answered directly from the conversation.
- Each conversation now remembers its own model and provider selection.

### Fixed

- Refined the presentation of question cards and tool-call markers in the transcript.

## [0.1.2] - 2026-09-12

### Added

- A titlebar button that closes the active project and returns to the project list.

### Changed

- Sidebar conversations are grouped into past three days, past week, past month, and older sections.
- Conversation rows no longer show a date, leaving the full row width to titles.

## [0.1.1] - 2026-09-12

### Fixed

- Preserved Electron's built-in SQLite module in production bundles so projects can open correctly.
- Removed a blocked remote font request and kept the bundled Inter variable font as the UI font source.

## [0.1.0] - 2026-09-10

### Added

- A local-first Electron workspace for project-scoped AI agent sessions.
- Project file browsing and previews for text, image, PDF, Word, Excel, and PowerPoint files.
- Review, auto-approve, and unrestricted execution modes with visible tool activity.
- Configurable model providers, custom models, themes, localization, and persistent sessions.
- Reproducible main-branch artifacts and a manually gated production release workflow.
- R2-backed update discovery, verified downloads, and in-app macOS replacement updates.

[Unreleased]: https://github.com/phosphoros-works/pine/compare/v0.7.0...HEAD
[0.6.4]: https://github.com/phosphoros-works/pine/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/phosphoros-works/pine/compare/v0.6.1...v0.6.3
[0.6.1]: https://github.com/phosphoros-works/pine/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/phosphoros-works/pine/compare/v0.5.4...v0.6.0
[0.5.4]: https://github.com/phosphoros-works/pine/compare/v0.5.3...v0.5.4
[0.5.3]: https://github.com/phosphoros-works/pine/compare/v0.5.2...v0.5.3
[0.5.2]: https://github.com/phosphoros-works/pine/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/phosphoros-works/pine/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/phosphoros-works/pine/compare/v0.4.8...v0.5.0
[0.4.8]: https://github.com/phosphoros-works/pine/compare/v0.4.7...v0.4.8
[0.4.7]: https://github.com/phosphoros-works/pine/compare/v0.4.6...v0.4.7
[0.4.6]: https://github.com/phosphoros-works/pine/compare/v0.4.5...v0.4.6
[0.4.5]: https://github.com/phosphoros-works/pine/compare/v0.4.4...v0.4.5
[0.4.4]: https://github.com/phosphoros-works/pine/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/phosphoros-works/pine/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/phosphoros-works/pine/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/phosphoros-works/pine/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/phosphoros-works/pine/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/phosphoros-works/pine/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/phosphoros-works/pine/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/phosphoros-works/pine/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/phosphoros-works/pine/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/phosphoros-works/pine/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/phosphoros-works/pine/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/phosphoros-works/pine/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/phosphoros-works/pine/releases/tag/v0.1.0
