# 模型 backport

pi-ai 发版之前，Pine 用这一层先接入新模型和 pi-ai 还不认识的能力。它不改 `node_modules`，也不从上游回填文件（见 AGENTS.md「Pi 依赖同步」），只用 pi 的公开 API。

## 组成

| 位置                                                           | 作用                                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `apps/desktop/src/agent/backports/catalog.ts`                  | `MODEL_BACKPORTS`：每个 backport 的 provider、id、前身模型（`basedOn`）、要覆盖的字段、原生媒体能力和资料来源 |
| `apps/desktop/src/agent/backports/sync.ts`                     | `ModelBackportSync`：把缺失的 backport 加进运行时目录                                                         |
| `apps/desktop/src/agent/media/native-media.ts`                 | `read_media` 工具和请求改写：把音频和视频按 provider 的原生格式发出                                           |
| `apps/desktop/src/agent/media/whole-video.ts`、`chat-video.ts` | 给 Octavo 的视频模型发送整个视频文件：检查限制、保存副本、改写请求                                            |
| `apps/desktop/src/agent/media/native-video.ts`                 | 解码后的视频帧和音轨在 `<agentDir>/native-media/videos/` 的存储、清单和 30 天清理                             |
| `apps/desktop/src/main/desktop/videoDecoder.ts`                | 桌面端用 Chromium 解码视频：隐藏的 `WebContentsView` 抽帧、解码音轨                                           |

## 模型目录

- 每个 backport 都由 pi-ai 已有的前身模型派生，自动继承它的 compat、输入限制、计价结构和推理档位，`overrides` 只写不同的字段。前身模型不存在时跳过这个 backport，不会凭空构造。
- 通过 `ModelRuntime.registerProvider(providerId, { models })` 注册。扩展的 `models` 会整体替换 provider 的目录，所以每次同步都先注销 Pine 自己的扩展，读出 provider 当前的完整目录（内置、pi.dev 远程目录、models.json），再连同缺失的 backport 一起注册。
- 运行时创建后、`PineModelService` 每次刷新目录、登录和登出之后都会重新同步，避免旧列表挡住刷新带来的新模型。
- 只要 pi-ai 或 pi.dev 目录里已经有同一个 provider/id，这个 backport 就会自动退出，官方条目生效；没有缺失项的 provider 不注册任何扩展。
- 已经被另一个扩展占用的 provider id（Pi 的 provider、自定义 provider）不会被处理。

## 原生音频和视频

pi-ai 的消息只有文本和图片，`Model.input` 也只能写 `text`、`image`，所以媒体能力记在 backport 的 `media` 字段里，并且只对 `openai-responses` 和 `openai-codex-responses`（ChatGPT 登录）生效。Octavo 的视频模型是例外，见下文。

1. 当前模型支持原生音频或视频时才启用 `read_media`；切换模型（`model_select`）时同步工具集。
2. `read_media` 校验文件夹权限和格式，返回一行带文件路径和 SHA-256 的标记，不返回文件内容，所以会话记录不会因此变大。
3. `before_provider_request` 钩子找到 `read_media` 输出里的标记，重新读文件并校验哈希。之后按 Files API 上传（`purpose: user_data`，30 天过期，按端点和哈希缓存在 `<agentDir>/native-media-uploads.json`），并在工具输出后面插入一条 user 消息：
   `{"type": "input_audio", "file_id": …}`。上传失败且文件不超过 36 MiB 时，改用内联的 `audio_url` data URL。
4. 文件已删除、内容已变化或无法上传时，改为在工具输出里告诉模型原因，不发送旧数据。

ChatGPT 登录（`openai-codex`）走 `chatgpt.com/backend-api/codex/responses`，它的上传接口（`<base>/files` 创建、上传到 blob、再确认）和 OpenAI Files API 不同，Pine 目前不上传文件：

- 音频直接用内联的 `audio_url` data URL 发送，超过 36 MiB 时在工具输出里告诉模型原因。

Codex 文档写明 GPT-6.3 Astra 可以在 Codex 里用，也写了音频按秒计入额度，但没有写请求格式。内联音频沿用 Responses API 的格式，还没有用真实订阅验证。

### 视频

视频走 Codex 的做法：在本机把视频拆成抽样的帧和音轨，帧作为 `input_image`，音轨作为 `input_audio` 发出，不用 Responses API 的 `video_read` 工具。原因是托管模式（`"execution": "server"`）不能和 function 工具同时出现，API 会返回 400：`Hosted video preview cannot be combined with tools that require a client handoff.`，而 Pine 的每个请求都带 function 工具。客户端模式（`"execution": "client"`）要 Pine 响应 `video_metadata_call` / `video_read_call`，pi-ai 不解析这两类输出项。

1. `read_media` 收到视频（.mp4、.m4v、.mov、.webm，最大 512 MiB）时，通过 host request（`kind: "video"`）请主进程解码。可选的 `start_seconds` / `end_seconds` 指定区间。
2. 主进程（`videoDecoder.ts`）为每个任务新建一个不挂在窗口上的 `WebContentsView`：沙箱、无 preload、无 Node，使用内存里的独立 session（`pine-video-decode` 分区和同名私有 scheme），只提供这一个文件。页面里用 `<video>` 定位后画到 canvas，导出 JPEG；用 `OfflineAudioContext.decodeAudioData` 解出音轨，重采样成 16 kHz 单声道。任务逐个执行，从加载页面算起超过 3 分钟放弃；运行中的视图必须一直被引用，否则垃圾回收会销毁它的页面，脚本永远不返回。用户按停止时，智能体立即结束工具并发出 `host-request-cancelled`，主进程随即关闭这次解码，开始下一个任务。解码用的是 Chromium 自带的媒体栈，和预览器能播放的格式一致（H.264、HEVC、VP9、AAC、Opus 等），Pine 不额外带解码器。无界面服务器没有这个能力，工具会告诉模型只能在桌面端读视频。
3. 每次调用在区间内均匀抽帧，每秒最多 1 帧、最多 32 帧，长边不超过 768 像素；音轨最多 20 分钟（Responses API 对单段录音的上限）。帧和 WAV 音轨写进 `<agentDir>/native-media/videos/<id>/`，并附一个记录每个文件 SHA-256 的 `manifest.json`；目录超过 30 天会被清理。
4. 会话记录里只留标记，标记里有 `manifest` 的路径和它的哈希。`before_provider_request` 每次都从这些文件重建同样的内容，前缀缓存因此保持稳定：工具输出后面插入一条 user 消息，依次是每帧的时间戳文本和 `input_image`（内联 JPEG），最后是音轨的说明和 `input_audio`。音轨和普通音频走同一条路：API key 上传到 Files API，ChatGPT 登录内联发送。
5. 清单或帧文件丢失、被改动时，在工具输出里请模型重新调用 `read_media`。0.25.4 / 0.25.5 留下的视频标记没有清单，同样只给提示。

### Octavo：整个视频文件

Octavo 的模型不需要 backport。`GET /v1/models` 里某个模型的 `input_modalities` 含 `"video"` 时，`octavoAccount.ts` 给它记上 `watchesVideo`，`nativeMediaSupport` 据此返回 `videoFile`；没有任何模型名单。

1. `read_media`（`media/whole-video.ts`）在本机检查视频：单个文件不超过 14 MB（base64 后约 18.7 MB，给请求里的其他内容留出余量）、不超过 500 秒，并且能从文件头读到视频轨和时长；不符合时直接报错，告诉模型怎样做出合适的副本。读不到时长的文件（例如浏览器录制的部分 WebM、分片 MP4）也在此拒绝，因为服务端读不了的视频会让之后的每次请求都失败。
2. 通过检查的文件复制到 `<agentDir>/native-media/videos/<sha256>/`，和抽帧一样保留 30 天。之后只发这份副本，原文件被修改或删除不影响前缀缓存。
3. `media/chat-video.ts` 改写 Chat Completions 请求：同一条 assistant 消息的全部 tool 结果之后，插入一条 user 消息，内容是文件名和 `{"type": "video_url", "video_url": {"url": "data:video/mp4;base64,…"}}`。这是 [OpenRouter 的统一格式](https://openrouter.ai/docs/guides/overview/multimodal/videos)。
4. 整个请求不超过 20,000,000 字节，全部视频合计不超过 500 秒（[Moonshot 的限制](https://platform.kimi.ai/docs/guide/use-kimi-vision-model)，对所有模型统一使用）。放不下时从最早的视频开始换成说明；取舍只取决于对话内容，所以同一段对话每次发送的内容相同。

### Octavo：只看帧的模型

有些模型能看图，但它的线路不接受视频文件。Octavo 对这类模型返回 `"video_frames": true`（同时 `input_modalities` 含 `"image"`），`octavoAccount.ts` 记上 `watchesFrames`。`read_media` 照 Codex 的做法在本机抽帧，`media/chat-video.ts` 把同样的帧改写成 Chat Completions 的 `image_url`，每帧前面是它的时间。默认不发送声音：工具结果会说明听不到音轨，音频文件直接报错。Octavo 另外返回 `"audio_input": true` 时（记为 `hears`），音频文件和视频音轨作为 `input_audio` 发送，单个音频文件不超过 14 MB。整个请求同样不超过 20,000,000 字节：放不下时先去掉视频的音轨、保留画面，再从最早的附件开始换成说明。

切换到没有原生媒体能力的模型时，`context` 钩子把标记换成一句说明，对所有 API 都有效。帧和整个文件是两种不同的附件，在这两类模型之间切换时，会请模型重新调用 `read_media`。

接口依据：Codex 的 [模型页](https://learn.chatgpt.com/docs/models)、[计价页](https://learn.chatgpt.com/codex/pricing)；OpenAI 的 [GPT-6.3 Astra 模型页](https://developers.openai.com/api/docs/models/gpt-6.3-astra)、[音频理解](https://developers.openai.com/api/docs/guides/audio-understanding)、[视频理解](https://developers.openai.com/api/docs/guides/tools-video-understanding)。

## 新增一个 backport

1. 在 `MODEL_BACKPORTS` 里加一条，写明 `basedOn`、只填有差异的 `overrides`，并在 `source` 里写上官方文档链接和日期。
2. 新模型支持原生音频时填 `media.audio`；同时支持图片输入时，可以填 `media.video`，视频会以帧加音轨的形式发送；接其他 API 的媒体格式时，先扩展 `transformNativeMediaPayload`。
3. 运行 `bun run --filter @pine/desktop test -- src/agent/backports src/agent/media` 和 `bun run verify:pi`。

## 移除

升级 pi-ai 后，backport 会自动退出，目录不再需要它；但 `media` 仍然是 Pine 唯一的媒体能力来源。等 pi-ai 在 `Model.input` 里也表示了音频和视频，并能在 Responses 请求里发出相应格式，再删掉这一条和对应的改写逻辑。
