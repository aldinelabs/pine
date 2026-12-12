# 模型 backport

pi-ai 发版之前，Pine 用这一层先接入新模型和 pi-ai 还不认识的能力。它不改 `node_modules`，也不从上游回填文件（见 AGENTS.md「Pi 依赖同步」），只用 pi 的公开 API。

## 组成

| 位置 | 作用 |
| --- | --- |
| `apps/desktop/src/agent/backports/catalog.ts` | `MODEL_BACKPORTS`：每个 backport 的 provider、id、前身模型（`basedOn`）、要覆盖的字段、原生媒体能力和资料来源 |
| `apps/desktop/src/agent/backports/sync.ts` | `ModelBackportSync`：把缺失的 backport 加进运行时目录 |
| `apps/desktop/src/agent/media/native-media.ts` | `read_media` 工具和请求改写：把音频、视频按 provider 的原生格式发出 |

## 模型目录

- 每个 backport 都由 pi-ai 已有的前身模型派生，自动继承它的 compat、输入限制、计价结构和推理档位，`overrides` 只写不同的字段。前身模型不存在时跳过这个 backport，不会凭空构造。
- 通过 `ModelRuntime.registerProvider(providerId, { models })` 注册。扩展的 `models` 会整体替换 provider 的目录，所以每次同步都先注销 Pine 自己的扩展，读出 provider 当前的完整目录（内置、pi.dev 远程目录、models.json），再连同缺失的 backport 一起注册。
- 运行时创建后、`PineModelService` 每次刷新目录、登录和登出之后都会重新同步，避免旧列表挡住刷新带来的新模型。
- 只要 pi-ai 或 pi.dev 目录里已经有同一个 provider/id，这个 backport 就会自动退出，官方条目生效；没有缺失项的 provider 不注册任何扩展。
- 已经被另一个扩展占用的 provider id（Pi 的 provider、自定义 provider）不会被处理。

## 原生音频和视频

pi-ai 的消息只有文本和图片，`Model.input` 也只能写 `text`、`image`，所以媒体能力记在 backport 的 `media` 字段里，并且只对 `openai-responses` 和 `openai-codex-responses`（ChatGPT 登录）生效。

1. 当前模型支持原生媒体时才启用 `read_media`；切换模型（`model_select`）时同步工具集。
2. `read_media` 校验文件夹权限和格式，返回一行带文件路径和 SHA-256 的标记，不返回文件内容，所以会话记录不会因此变大。
3. `before_provider_request` 钩子找到 `read_media` 输出里的标记，重新读文件并校验哈希。之后按 Files API 上传（`purpose: user_data`，30 天过期，按端点和哈希缓存在 `<agentDir>/native-media-uploads.json`），并在工具输出后面插入一条 user 消息：
   - 音频：`{"type": "input_audio", "file_id": …}`。上传失败且文件不超过 36 MiB 时，改用内联的 `audio_url` data URL。
   - 视频：`{"type": "input_video_reference", "execution": "server", "file_id": …}`。
4. 支持视频的模型，每个请求都会在顶层 `tools` 里带上 `{"type": "video_read", "execution": "server"}`，这样第一次出现视频时缓存前缀不变。
5. 文件已删除、内容已变化或无法上传时，改为在工具输出里告诉模型原因，不发送旧数据。

ChatGPT 登录（`openai-codex`）走 `chatgpt.com/backend-api/codex/responses`，Codex 没有公开的 Files API，所以不上传文件：

- 音频直接用内联的 `audio_url` data URL 发送，超过 36 MiB 时在工具输出里告诉模型原因。
- 视频必须先上传拿到 `file_id`，这条通道的 backport 因此把 `video` 设为 `false`，也不声明 `video_read`。

Codex 文档写明 GPT-6.3 Astra 可以在 Codex 里用，也写了音频按秒计入额度，但没有写请求格式。内联音频沿用 Responses API 的格式，还没有用真实订阅验证。

接口依据：Codex 的 [模型页](https://learn.chatgpt.com/docs/models)、[计价页](https://learn.chatgpt.com/codex/pricing)；OpenAI 的 [GPT-6.3 Astra 模型页](https://developers.openai.com/api/docs/models/gpt-6.3-astra)、[音频理解](https://developers.openai.com/api/docs/guides/audio-understanding)、[视频理解](https://developers.openai.com/api/docs/guides/tools-video-understanding)。

## 新增一个 backport

1. 在 `MODEL_BACKPORTS` 里加一条，写明 `basedOn`、只填有差异的 `overrides`，并在 `source` 里写上官方文档链接和日期。
2. 新模型支持原生音频或视频时填 `media`；接其他 API 的媒体格式时，先扩展 `transformNativeMediaPayload`。
3. 运行 `bun run --filter @pine/desktop test -- src/agent/backports src/agent/media` 和 `bun run verify:pi`。

## 移除

升级 pi-ai 后，backport 会自动退出，目录不再需要它；但 `media` 仍然是 Pine 唯一的媒体能力来源。等 pi-ai 在 `Model.input` 里也表示了音频和视频，并能在 Responses 请求里发出相应格式，再删掉这一条和对应的改写逻辑。
