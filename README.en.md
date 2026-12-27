# Pine

[简体中文](./README.md) | **English**

An AI agent workspace built to give everyone more possibilities.

[Download](https://github.com/aldinelabs/pine/releases/latest) · [Documentation](https://docs.aldine.cn/en/pine/) · [Changelog](./CHANGELOG.md) · [Website](https://aldine.cn/en/pine/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/screenshot-dark.en.webp" />
  <img alt="The main window of Pine: projects and sessions on the left; the agent's answer, task list and background tasks in the middle; artifacts and a PDF report preview on the right" src="./docs/images/screenshot.en.webp" />
</picture>

> [!CAUTION]
> Pine is currently an early developer preview. The interface, data formats, and agent behavior may change in incompatible ways. Don't use it for important data.

## Why Pine

Most agent tools are made for programming. Pine is a desktop app for people who handle documents, spreadsheets, reports, and reference material every day.

- **The agent works on the files you see**: Files open right in the workspace, and those are the files the agent reads and writes. To change something, select text, cells, or an area in the preview, leave comments, and send them all at once.
- **Every step is there to read**: Reading, thinking, tool calls, and file changes stay in the session. When a decision is yours, the approval card can first say in a sentence what the action does and what the risks are.
- **Changes can be taken back**: Each time the agent submits an artifact, Pine keeps that version, ready to compare or restore.
- **Your data stays local, and you choose the models**: Projects, sessions, and memory are stored on your computer. Use Octavo, which is ready out of the box, or connect other services directly with your own keys.

## What it does

### Work with files

- Preview text and code, PDF, Office / iWork documents, data tables, images, audio and video, archives, email, e-books, charts, CAD drawings, 3D models, and more.
- A project can link several folders, each read-only or read-write. The agent's local tools reach only those folders.
- Answers can be more than text: cards, charts, and tables you can interact with.

### Hand work over

- [Orchestrator](https://docs.aldine.cn/en/pine/configuration/orchestrator/): say what you need, and it opens a session in the right project, then comes back when the work is done or needs you.
- [Automations](https://docs.aldine.cn/en/pine/configuration/automations/): Pine starts by itself at a set time, when a folder changes, or when a website updates.
- Several sessions can run at once, and the agent can split a task among child sessions.
- [Approval modes](https://docs.aldine.cn/en/pine/configuration/approvals/) come in four levels, from reviewing every risky action yourself to no restrictions at all. Auto Approve is recommended for everyday work: an approval model checks risky actions and asks you only when it is unsure.

### Use it anywhere

- [Remote control](https://docs.aldine.cn/en/pine/configuration/remote/): pair a phone or another device with a QR code and keep using the Pine on your computer, end-to-end encrypted and without port forwarding. You can also [send tasks from WeChat](https://docs.aldine.cn/en/pine/configuration/wechat/).
- Quick composer: send a question or a task without opening the main window.
- The interface comes in nine languages, with light and dark themes.

### Extend it your way

- Teach it how a kind of work is done with Skills, and connect outside tools through MCP servers. Pine can set these up with you in a session.
- Web search and page reading, image generation, voice input, and Computer Use for desktop apps and the browser.
- Memory across sessions: it remembers your preferences and decisions, and you can review, edit, or turn it off at any time.

## Get started

1. Download the installer from [Releases](https://github.com/aldinelabs/pine/releases/latest) and install it with the [getting-started guide](https://docs.aldine.cn/en/pine/getting-started/).
2. Connect a model. You can use both ways side by side:
   - **[Octavo](https://docs.aldine.cn/en/pine/octavo/) (recommended)**: the official service for Pine. Sign in to an Aldine Account, and chat models, web search, image generation, and automatic approvals are ready. There is a free plan. Signing up takes an invitation code for now. See its models and plans on the [Octavo website](https://aldinelabs.com/en/octavo/).
   - **[Your own key or subscription](https://docs.aldine.cn/en/pine/connect-models/)**: Anthropic, OpenAI, Google, DeepSeek, OpenRouter, and others, or a custom endpoint. Requests go straight from your computer to the provider.
3. Continue with [Using Pine](https://docs.aldine.cn/en/pine/using-pine/) to create your first project.

| Platform                        | Status                                                   |
| ------------------------------- | -------------------------------------------------------- |
| macOS (Apple Silicon and Intel) | Supported                                                |
| Windows x64                     | Partially supported                                      |
| Linux                           | No desktop app; [run it on a server](#server-deployment) |

## Run from source

Requires [Bun](https://bun.sh/); see `packageManager` in `package.json` for the exact version.

```bash
git clone https://github.com/aldinelabs/pine.git
cd pine
bun install --frozen-lockfile
bun run dev
```

On first launch, Windows prompts you to set up the Windows sandbox; allow it in the UAC prompt.

## Server deployment

Pine can also run without a window on a macOS or Linux server and be used only through a browser. It needs Node.js 22.13 or later; Linux also needs bubblewrap, socat, and ripgrep.

```bash
bun install --frozen-lockfile
bun run build:server
PINE_PASSWORD='at least 8 characters' node apps/desktop/.vite/server/server.mjs
```

It listens only on `127.0.0.1:9415` by default, and putting it behind a reverse proxy is recommended. The server version can't sign in to an Aldine Account, so connect your own models. All options, a systemd example, and the differences from the desktop app are in [Run on a server](https://docs.aldine.cn/en/pine/advanced/server/).

## Development

```bash
bun run dev     # start the dev environment
bun run check   # format, lint, type check, and unit tests
bun run build   # package
```

Architecture and design docs are in [`docs/`](./docs/) (Chinese), the release process is in [`docs/release.md`](./docs/release.md), and development conventions are in [`AGENTS.md`](./AGENTS.md). Issues and PRs are welcome; please run `bun run check` before submitting.

## License

Pine is released under the [AGPL-3.0](./LICENSE), with one exception: the components in [`apps/desktop/src/components/vue-bits/`](./apps/desktop/src/components/vue-bits/), and those whose first lines say they are adapted from Vue Bits, come from [Vue Bits](https://vue-bits.dev) (© 2025 David Haz). They are under its [MIT + Commons Clause license](./apps/desktop/src/components/vue-bits/LICENSE.md), not the AGPL-3.0. Pine's copyright holders permit combining Pine with these components and distributing the result.
