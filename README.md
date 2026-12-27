# Pine

**简体中文** | [English](./README.en.md)

致力于为所有人提供更多可能性的 AI 工作伙伴。

[下载](https://github.com/aldinelabs/pine/releases/latest) · [文档](https://docs.aldine.cn/zh/pine/) · [更新日志](./CHANGELOG.zh-CN.md) · [官网](https://aldine.cn/zh/pine/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/screenshot-dark.zh-CN.webp" />
  <img alt="Pine 主界面：左侧是项目和会话，中间是智能体的回答、任务清单和后台任务，右侧是产出文件和 PDF 报告预览" src="./docs/images/screenshot.zh-CN.webp" />
</picture>

> [!CAUTION]
> Pine 目前是早期开发者预览版，界面、数据格式和智能体行为都可能发生不兼容变更，请勿用于重要数据。

## 为什么是 Pine

多数智能体工具为编程而生。Pine 是一个桌面应用，面向每天处理文档、表格、报表和资料的人。

- **你看到的就是智能体操作的**：文件直接在工作区里打开，智能体读写的正是这些文件。对结果不满意，可以在预览里选中一段文字、几个单元格或一块画面写下批注，一次发给它修改。
- **每一步都能看懂**：读取、思考、工具调用和文件改动都留在会话里。需要你决定时，审批卡片可以先用一句话说明这个操作做什么、有什么风险。
- **改动可以回头**：智能体每次提交产出文件，Pine 会保留当时的版本，可以对比，也可以恢复。
- **数据留在本机，模型由你选择**：项目、会话和记忆保存在你的电脑上。模型可以用开箱即用的 Octavo，也可以用自己的密钥直接连接其他服务。

## 能做什么

### 处理文件

- 预览文本与代码、PDF、Office / iWork 文档、数据表格、图片、音视频、压缩包、邮件、电子书、图表、CAD 图纸和 3D 模型等。
- 一个项目可以关联多个文件夹，分别设为只读或可读写；智能体的本地工具只能访问这些文件夹。
- 回答不只有文字，还可以是能操作的卡片、图表和表格。

### 把工作交出去

- [指挥中心](https://docs.aldine.cn/zh/pine/configuration/orchestrator/)：说出要做的事，它在合适的项目里开会话去做，做完或需要你时再回来告诉你。
- [自动化](https://docs.aldine.cn/zh/pine/configuration/automations/)：到了时间、文件夹有变化或网站有更新时，Pine 自己开始工作。
- 多个会话可以同时运行，智能体也能把任务拆给子会话。
- [审批模式](https://docs.aldine.cn/zh/pine/configuration/approvals/)共四档，从有风险的操作都由你过目，到不做权限限制。日常推荐“自动审批”：由审批模型把关，拿不准时才来问你。

### 随处可用

- [远程控制](https://docs.aldine.cn/zh/pine/configuration/remote/)：扫码配对手机或其他设备，继续使用电脑上的 Pine，端到端加密，无需端口转发。也可以[在微信里派任务](https://docs.aldine.cn/zh/pine/configuration/wechat/)。
- 快速提问：不打开主窗口，也能随时发出一个问题或任务。
- 界面支持九种语言，提供浅色和深色主题。

### 按你的方式扩展

- 用工作技能（Skills）教它一类工作的做法，用 MCP 服务器接入外部工具；这些都可以在对话里让 Pine 帮你建立。
- 网页搜索与抓取、图像生成、语音输入，以及操作桌面应用和浏览器的 Computer Use。
- 跨会话记忆：记住你的偏好和做过的决定，可以随时查看、修改或关闭。

## 开始使用

1. 从 [Releases](https://github.com/aldinelabs/pine/releases/latest) 下载安装包，按[快速开始](https://docs.aldine.cn/zh/pine/getting-started/)安装。
2. 连接模型，两种方式可以同时使用：
   - **[Octavo](https://docs.aldine.cn/zh/pine/octavo/)（推荐）**：Pine 的官方增强服务。登录 Aldine 账户后，对话模型、网页搜索、图像生成和自动审批都已准备好，有免费套餐。注册目前需要邀请码。模型和套餐见 [Octavo 官网](https://aldinelabs.com/zh/octavo/)。
   - **[自己的密钥或订阅](https://docs.aldine.cn/zh/pine/connect-models/)**：Anthropic、OpenAI、Google、DeepSeek、OpenRouter 等，也可以添加自定义接口。请求由你的电脑直接发给对应的服务商。
3. 接着看[使用 Pine](https://docs.aldine.cn/zh/pine/using-pine/)，创建第一个项目。

| 平台                            | 状态                                          |
| ------------------------------- | --------------------------------------------- |
| macOS（Apple Silicon 与 Intel） | 支持                                          |
| Windows x64                     | 部分支持                                      |
| Linux                           | 没有桌面版，可以[在服务器上运行](#服务器部署) |

## 从源码运行

需要 [Bun](https://bun.sh/)，具体版本见 `package.json` 的 `packageManager`。

```bash
git clone https://github.com/aldinelabs/pine.git
cd pine
bun install --frozen-lockfile
bun run dev
```

Windows 首次启动时会提示配置 Windows 沙箱，按提示在 UAC 中允许即可。

## 服务器部署

Pine 也可以不开窗口运行在 macOS 或 Linux 服务器上，只通过浏览器使用。需要 Node.js 22.13 或更高版本；Linux 还需要 bubblewrap、socat 和 ripgrep。

```bash
bun install --frozen-lockfile
bun run build:server
PINE_PASSWORD='至少 8 个字符' node apps/desktop/.vite/server/server.mjs
```

默认只监听 `127.0.0.1:9415`，建议放在反向代理后面。服务器版不能登录 Aldine 账户，需要连接自己的模型。全部选项、systemd 示例和与桌面端的差异见[在服务器上运行](https://docs.aldine.cn/zh/pine/advanced/server/)。

## 参与开发

```bash
bun run dev     # 启动开发环境
bun run check   # 格式、Lint、类型检查与单元测试
bun run build   # 打包
```

架构与设计文档在 [`docs/`](./docs/)，发布流程见 [`docs/release.md`](./docs/release.md)，开发约定见 [`AGENTS.md`](./AGENTS.md)。欢迎 Issue 和 PR，提交前请运行 `bun run check`。

## License

Pine 以 [AGPL-3.0](./LICENSE) 发布，以下部分除外：[`apps/desktop/src/components/vue-bits/`](./apps/desktop/src/components/vue-bits/) 中的组件，以及文件开头注明改自 Vue Bits 的组件，来自 [Vue Bits](https://vue-bits.dev)（© 2025 David Haz），按其 [MIT + Commons Clause 许可](./apps/desktop/src/components/vue-bits/LICENSE.md) 发布，不适用 AGPL-3.0。Pine 的版权持有人允许将 Pine 与这些组件组合并一同分发。
