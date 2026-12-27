# Pine Live Context（实时上下文）

> 状态：默认由 Octavo 实时转写并区分说话人，本机转写作为免费、离线的备选；上下文注入见 §7  
> 范围：桌面端会议/课堂实时转写、说话人识别、转写持久化、工作台卡片、向会话注入上下文

## 1. 目标

用户开会或上课时，Pine 实时转写麦克风和系统音频，转写文本作为当前会话的上下文，用户可以随时问“刚才老师说的期末范围是什么”“对方最后提的三个需求是什么”。

- 绑定单个会话，不是项目级。全应用同时只有一个采集。
- 来源：麦克风（我）和系统音频（会议软件、网课播放器里的其他人），v1 两者都支持。
- 平台：先只做 macOS 26+；其他平台隐藏或禁用入口并说明原因。
- 只保存文本，永不保存音频。
- 两种转写方式，用户可选（§3.3）：
  - **Octavo**（登录 Aldine Account 后的默认）：音频经 Octavo 中转去转写，区分说话人、自动识别语言。Octavo 只转手，不保存音频和文字；应用里没有上游密钥。计入 Octavo 用量。
  - **在这台 Mac 上**：`SpeechAnalyzer` + `SpeechTranscriber`，音频不离开电脑，免费、离线可用，不区分说话人。Octavo 用不了时也由它接手。

非目标（v1 不做）：Windows/Linux、录音导出、会议纪要模板。

## 2. 已定决策

| 决策          | 结论                                                                     |
| ------------- | ------------------------------------------------------------------------ |
| 绑定范围      | 单会话；子会话与侧边对话默认不继承                                       |
| 谁能开始      | 用户在卡片里；智能体经每次都弹出的批准卡片（§7.5）                       |
| 并发          | 全应用一个采集；其他会话的卡片显示“另一个对话正在记录”                   |
| 来源          | 麦克风 + 系统音频，各自独立转写；用 Octavo 时各开一条连接，不合成一个流  |
| 说话人        | Octavo 在每个来源内部编号；本机转写以声道代替：mic = 我，system = 其他人 |
| 转写方式      | 登录后默认 Octavo，可改为本机；不再做本机的说话人区分                    |
| 平台          | macOS 26+                                                                |
| 存储          | 仅文本 JSONL，随会话删除                                                 |
| 采集/ASR 进程 | 随应用签名的 Swift 可执行 helper，不做 N-API addon                       |

## 3. 架构

```text
Renderer (Vue)                Main process                       pine-live-context (Swift)
──────────────                ────────────                       ─────────────────────────
Live Context 卡片  ──IPC──▶  LiveContextService  ──stdin JSONL──▶  Controller
useLiveContextStore ◀─event─  ├─ 状态机 / 单采集                     ├─ MicrophoneCapture (AVAudioEngine)
                              ├─ LiveContextStream ×2 ◀─PCM─stdout─ ├─ SystemAudioCapture (Core Audio process tap)
                              │    └─ WebSocket ──▶ Octavo          ├─ SourceTap / EchoGuard
                              └─ 追加 final 段落到 JSONL ◀─stdout─   └─ SourcePipeline (SpeechAnalyzer，仅本机转写)

Agent process       ◀── before_agent_start 经 host 请求拉取 live_context 增量
```

### 3.1 Swift helper：`apps/desktop/native/live-context`

SwiftPM 可执行包 `pine-live-context`，由 `scripts/build-native.mjs` 以 universal（arm64 + x86_64）构建到 `native/live-context/build/pine-live-context`。

- **麦克风**：`AVAudioEngine.inputNode` tap，原生格式经 `AVAudioConverter` 转成 `SpeechAnalyzer.bestAvailableAudioFormat`。
- **系统音频**：选 **Core Audio process tap**（`CATapDescription` + 私有 aggregate device，macOS 14.2+），不选 ScreenCaptureKit。理由：
  - 只需要“仅系统录音”（System Audio Recording Only）权限，不需要“屏幕录制”；用户看到的是录音提示而不是“录制你的屏幕”，心理负担小得多。
  - 不需要 SCShareableContent / 选窗口，没有屏幕录制的周期性再授权提醒。
  - 直接拿 PCM，延迟低。
  - 代价：macOS 没有公开 API 查询该权限；未授权时 tap 照常创建但只给静音。helper 用“系统源连续 10 秒峰值为 0”发出 `silent` 提示，由 UI 引导用户去设置检查。
- **本机转写**：每个来源一套 `SpeechAnalyzer` + `SpeechTranscriber`（`reportingOptions: [.volatileResults, .fastResults]`，`attributeOptions: [.audioTimeRange]`），因此声道天然区分“我/其他人”。启动前用 `SpeechTranscriber.supportedLocale(equivalentTo:)` 解析语言，用 `AssetInventory.assetInstallationRequest` 下载缺失的模型并上报进度。
- **时间轴**：分析器看到的是无间隙的音频时间（按整帧计数生成 `bufferStartTime`）；暂停造成的墙钟间隙记成偏移表，输出时映射回“距采集开始的毫秒”。两个来源共用同一时间轴。
- **生命周期**：一次采集一个 helper 进程；stdin 关闭即停止并退出，Pine 崩溃时 helper 不会继续收音。

#### 协议（JSON Lines）

stdin 命令：

```jsonc
{"type":"start","sources":["mic","system"],"locale":"zh-CN"}
{"type":"start","sources":["mic"],"locale":"zh-CN","micDevice":"BuiltInMicrophoneDevice"}
{"type":"pause"}   {"type":"resume"}   {"type":"stop"}   {"type":"check"}
```

stdout 事件：

```jsonc
{"type":"ready","protocol":1,"pid":123}
{"type":"status","state":"preparing"}
{"type":"status","state":"downloading","progress":0.42}
{"type":"status","state":"listening","startedAt":1795037277822,"sources":["system"],"locale":"zh-CN"}
{"type":"status","state":"paused"} / {"type":"status","state":"stopped"}
{"type":"status","state":"silent","source":"system","seconds":10}
{"type":"level","levels":{"mic":{"rms":0.021,"peak":0.134},"system":{"rms":0,"peak":0}}}
{"type":"permission","kind":"microphone","status":"prompting|granted|denied|restricted"}
{"type":"segment","id":"system-3","source":"system","t0":16014,"t1":26874,"text":"…","final":true,"at":1795037372391}
{"type":"error","code":"permission_denied|unsupported_locale|assets_failed|system_audio_failed|transcription_failed|…","message":"…","source":"mic"}
{"type":"capabilities","available":true,"supportedLocales":[…],"installedLocales":[…],"microphone":"undetermined","systemAudio":"unknown"}
{"type":"input-devices","devices":[{"id":"BuiltInMicrophoneDevice","name":"MacBook Pro Microphone","default":true}]}
```

`id` 在同一段 volatile 更新与其 final 版本间保持不变；`t0/t1` 是距采集开始的毫秒；`at` 是发出时的 Unix 毫秒，用于测延迟。

终端自测：

```sh
apps/desktop/native/live-context/build/pine-live-context --check
apps/desktop/native/live-context/build/pine-live-context --input-devices
apps/desktop/native/live-context/build/pine-live-context --start --sources system --locale zh-CN --seconds 30
```

#### 签名、TCC 与 Info.plist

- 打包时复制到 `Pine.app/Contents/Resources/pine-live-context`，在 `signMacPackage` 中先单独签名（identifier `com.electron.pine.live-context`），再签整个 app。
- helper 是 Pine 的子进程，TCC 按“responsible process”把权限记在 **Pine** 名下，弹窗文案取 Pine 的 Info.plist。因此 `forge.config.ts` 的 `extendInfo` 写入 Pine 自己的 `NSMicrophoneUsageDescription` 与 `NSAudioCaptureUsageDescription`（Electron 默认文案是通用英文句子）。
- helper 自己也通过 `-sectcreate __TEXT __info_plist` 嵌入同样的用法说明，供独立运行时使用。
- 实测 `SpeechTranscriber` 不需要“语音识别”权限（不需要 `NSSpeechRecognitionUsageDescription`）。
- 目前 Pine 用 ad-hoc 签名、未开 hardened runtime，所以无需额外 entitlement。将来开启 hardened runtime 时需要 `com.apple.security.device.audio-input`（helper 与 app 都要）。
- **开发模式**：`bun run dev` 时 responsible process 是启动它的终端（或 Claude 桌面端），权限弹窗和系统设置里显示的是那个应用而不是 Pine。真实的 Pine 权限体验只能在打包后的 `Pine.app` 里验证。

#### 把音频交给 main（用 Octavo 时）

`start` 带 `"audio": true` 时 helper 不启动 `SpeechAnalyzer`，也不需要语言模型，只把每个来源的声音发给 main；带 `"echo": true` 时另外报告麦克风里的回声。

```jsonc
// stdin
{"type":"start","sources":["mic","system"],"locale":"zh-CN","audio":true,"echo":true}
{"type":"transcribe","source":"mic","locale":"zh-CN","from":12000}   // 这个来源改由本机转写，从 12 秒处开始
{"type":"transcribe","source":"mic","locale":"zh-CN","stop":true}    // 不用了
// stdout：时间都是距采集开始的毫秒
{"type":"audio","source":"mic","t":1200,"pcm":"<base64，s16le 单声道 16 kHz，约 100 ms>"}
{"type":"echo","source":"mic","t0":12000,"t1":13500}
```

- helper 留着最近的音频，所以本机接手时能从 Octavo 断掉的地方接上，而不是从此刻开始。
- `echo`（`EchoGuard`）：麦克风与系统音频的 10 ms 能量包络做归一化互相关，延迟 0–300 ms，相关 ≥ 0.8 记为回声。

终端自测（`--file` 代替第一个来源，`--mic-file` / `--system-file` 分别指定；用文件代替麦克风时不请求权限；`--speed` 加速喂入）：

```sh
apps/desktop/native/live-context/build/pine-live-context --start --sources system --locale zh-CN \
  --file meeting.wav --speed 4
apps/desktop/native/live-context/build/pine-live-context --start --audio --echo --sources mic,system \
  --locale zh-CN --mic-file room.wav --system-file call.wav
```

### 3.2 Main process：`LiveContextService`

文件：`src/main/liveContext.ts`（与 Electron 无关、可单测），`src/main/desktop/liveContext.ts`（helper 路径、可用性、`ipcMain` 注册）。

- 状态机：`idle → preparing → (downloading) → listening ⇄ paused → stopping → idle`。helper 意外退出回到 `idle` 并带 `lastError: helper_exited`。
- 单采集：已有采集时 `start` 另一个会话会被拒绝；同一会话处于 `paused` 时 `start` 等同 `resume`。
- volatile 段落按来源节流（150 ms，只保留最新一条）后广播；final 段落立即广播并追加写入转写文件。
- `stop` 发送 `stop` 并关闭 stdin，最多等 5 秒让 helper 冲刷最后的 final，超时 kill。退出 Pine 时 `dispose` 直接结束 helper。
- 可用性：macOS ≥ 26（`process.getSystemVersion()`）且 helper 存在，缺一则 `available: false` 并给出 `unavailableReason`（`platform | helper-missing`），卡片菜单里不出现该卡片。
- 转写方式：`start` 的 `engine` 是 `octavo`（默认）或 `device`。用 Octavo 时每个来源一个 `LiveContextStream`（§3.3）；`status` 多出 `engine`、`connecting` 和 `fallback { reason, resetsAt? }`。
- `level`：helper 在 `listening` 时每 40 ms（25 Hz）发一次各来源的输入电平（自上次以来的 RMS 与峰值，0–1，隔 16 个采样取一个，保留三位小数；两次之间没有新缓冲时重复上一次的值，暂停时不发）。main 只在 `listening` 时把它夹到 0–1 后以 `{ kind: "levels" }` 广播，不写入转写文件，也不进入 `status`。

### 3.3 用 Octavo 转写

接口：`GET /v1/transcription`（WebSocket），一个来源一条连接。`src/main/liveContextSocket.ts` 负责打开连接：令牌来自 `AldineAccount`，被拒时换新令牌再试一次，走与其他 Octavo 请求相同的代理和地址选择，并读出拒绝原因。`src/main/liveContextStream.ts` 负责一个来源的全部连接，把它们合成一份转写：

- **每条连接都重新编号**：段落、时间和说话人（`s1`、`s2`）只在一条连接内有效。时间按已发送的音频映射回采集时间轴。
- **草稿与定稿**：草稿到了就显示，并且已经带说话人；定稿才写进转写文件。定稿通常要十几秒，所以智能体也能看到草稿（§7.2）。
- **断线**：留着最近 25 秒音频。重连后先补发，再按“已经进了转写”的位置裁掉重复的部分；此前的草稿一直显示到新连接说出同一段为止，新连接接连失败也不丢。重试间隔 1 秒起倍增，最多 30 秒。
- **换连接**：收到 `expiring` 后先开新连接，两条同时听；等新的赶上（8 秒）并遇到停顿（最晚 15 秒）再切换，旧连接 `finish` 后仍收完最后的定稿。
- **说话人跨连接**：两条连接重叠的那一段里，新编号说的话至少 1 秒、且 60% 以上属于某位已知说话人时，沿用原编号；否则给新编号。`speakers_merged` 记为 `speaker-alias`，不重写历史。
- **静音**：来源没有数据时补零，免得连接因没有音频而结束；连续 3 分钟完全没有声音时放开连接，有声音再连（连接期间计用量）。暂停时结束连接，继续时重连。
- **改由本机转写**：额度用完、方案或账户不可用、未登录时立即切换；连续 12 秒连不上也切换，并继续尝试。恢复后切回，两边都不重复。各来源独立切换。
- **回声**：麦克风一侧的词落在 `echo` 时段里的标为回声；`src/main/liveContextEcho.ts` 再按文字兜底：与同一时间的系统音频至少四个词、七成相同，也算回声。

#### 给模型什么样的音频

交给 Octavo 的是**原始音频**：16 kHz、16 位、单声道、每 100 ms 一块，所有声道混合，不做增益、不降噪。`InputGain`（远场自动增益）是按 `SpeechTranscriber` 调的，只用于本机转写和语音输入。依据：

- 转写模型的官方文档建议 16 kHz、每块 0.1–1 秒、背景噪声小、麦克风增益合适以免削波，没有要求客户端放大或降噪。它的浏览器麦克风示例打开了回声消除、降噪和自动增益，但没有说明理由，也没有给出有无增益的对比。
- 同一模型在公开录音上的实测（未加增益，远场片段中位电平约 −37 与 −42 dBFS）：远场会议平均错误率 35.5%，本机 45.1%；中文 22.9% 对 32.8%，英文 21.2% 对 25.4%，中英混说 14.1% 对 29.1%；说话人标错 11.1% 对 21.0%；静音和音乐没有编出文字。
- 增益会把安静段的底噪一起抬高，也可能削波，而说话人区分要靠声音原本的样子。
- 只有几乎全零的音频（峰值 < 8/32768）才算静音，约 −48 dBFS 的远处说话照样发送。

**没有验证的**：同一段远场录音“原样”与“加增益”在真实模型上的直接对比。`bench/levels/` 可以生成这两种版本，见其 README。

### 3.4 Renderer

- `src/stores/liveContext.ts`（Pinia）：全局状态、每个会话的 final 段落、采集会话的 volatile 段落、每个会话的说话人名字、合并与别名、转写方式（偏好 `pine.live-context-engine`，默认 `octavo`，未登录时按 `device`）；`text` 事件一次给出新的 final 段落和某个来源现在的全部草稿，final 按时间插入（两个来源的定稿先后不一）。
- 电平：store 把 `levels` 事件存在一个非响应式数组里（只留最近 6 秒，采集结束清空），工作台卡片底部的波形用 `requestAnimationFrame` 每帧读取并画在 canvas 上，不经过 Vue 响应式。
- `src/shared/liveContextSpeakers.ts`：说话人 key、重命名/合并的折叠、按 `turns` 切分文本，main 与 renderer 共用。
- `src/components/workbench/WorkbenchLiveContextPanel.vue`：工作台卡片 `live-context`。用户从卡片菜单打开；智能体经批准开始采集时也会打开并高亮它（§7.5）。它不进入 agent 的 `ui_workbench_*` 工具的面板枚举，也暂不随布局保存。
- Renderer 不接触 Node、文件系统或 helper；一切经 preload 暴露的最小 API。

### 3.5 实时翻译（可选）

目标：把已经稳定（final）的段落翻译成用户选的语言，显示在原文下面。volatile 文本永远不送去翻译。翻译只在界面显示，不进入 agent 的上下文（§7）。

- **开关与目标语言**：卡片控制行里的“翻译”开关（lucide `Languages`），默认关；目标语言在语言菜单的“翻译成”子菜单里选，候选是 Pine 的 9 种界面语言，默认跟随界面语言。两者存在 renderer 偏好 `pine.live-context-translation`（`{ enabled, language? }`）。采集中控制行变成状态条，状态条上也有同一个开关，切换立即生效（`setTranslation`）。
- **同语种不翻译**：用 Octavo 时不知道原文语言，不预先判断；译文与原文相同就不显示。本机转写时，`sameWrittenLanguage` 按书面语比较：中文按字体区分（`zh-CN` 与 `zh-TW` 不同，粤语单独一类），其他语言只看语言子标签（`en-US` 与 `en-GB` 相同）。相同时 renderer 不请求翻译，开关的提示和菜单里说明“不会翻译”；main 也会再判断一次。
- **模型**：设置 › 模型 › “实时翻译模型”（`pine-settings.json` 的 `liveTranslationModel`），没选时用标题生成模型，与指令优化模型同一套回退。远程推荐 gist 只分 chat / image / video，没有为翻译加类别：翻译只要快且便宜，用户自己挑或沿用标题模型已经够用。
- **调用路径**：和标题、指令优化、回复建议一样，模型调用在 agent 进程：`LiveContextService` → `ProjectRuntimeRegistry.translateLiveContext` → `AgentProcessHost` → `PineAgentRuntime.translateLiveContext`（`src/agent/runtime/live-translation.ts`）。关闭推理（`judgeStreamOptions`），30 秒超时。没有可用模型时返回 `{ error: "no_model" }` 而不是抛错。
- **批处理与节流**（`src/main/liveContextTranslation.ts`，`LiveTranslator`，每次采集一个）：final 段落写盘后入队；讲话停顿 1.2 秒、最早一段等满 4 秒或攒满一批（6 段 / 1200 字符）时发出；同一时间只有一个请求，两次请求至少间隔 1 秒。积压超过一批时改发追赶批（最多 24 段 / 4800 字符），超过 200 段时丢弃最旧的（不翻译）。
- **上下文**：每个请求带上最近 4 段原文和译文，只用来统一人名和术语，不重新翻译。
- **提示词**：逐段忠实翻译，不加评论、说明或说话人标签，不回答原文里的问题，专有名词、代码、命令、URL、数字保持原样；输入用 `<s n="1">…</s>`，输出要求 `<t n="1">…</t>`，按编号对回段落，缺的那段跳过。
- **只翻一次**：同一段只按文本翻一次；说话人重新标注（`turns`、改名、合并）不触发重翻，只有文本变化才会再翻。
- **失败**：请求失败时状态里 `translation.error = "failed"`，卡片显示一条灰色提示（琥珀色图标），按 2 / 8 / 30 秒退避重试同一批，三次后放弃这一批，后面的批次继续尝试，成功一次后提示消失。没有模型时 `error = "no_model"`，提示去 设置 › 模型 选择，停止本次翻译（重新打开开关再试）。转写始终继续。
- **取消**：Stop、关闭开关、删除转写都会取消：队列清空，正在进行的请求返回后丢弃。
- **中途打开**：采集中打开翻译时，先补翻最近 20 段还没有该语言译文的 final 段落。
- **成本**：Pine 目前不统计辅助模型（标题、审批、指令优化、回复建议）的用量和费用，上下文用量指示只算会话本身。翻译同样没有计入，这是已知缺口；长会议大约每分钟一到几次小请求。

## 4. 数据模型

转写文件：

```text
<userData>/projects/<project-id>/live-context/<session-id>.jsonl
```

和 `side-chats/<session-id>/` 一样放在 Project 数据目录下按会话分文件，`ProjectRuntime.deleteSession` 删除会话时一并删除。用户也可以只删除某个会话的实时上下文：卡片标题栏的删除按钮（有转写时才出现）确认后调用 `deleteTranscript`，main 先停止这个会话正在进行的采集、等写入落盘，再删掉转写和 sidecar，并广播 `{ kind: "deleted", sessionId }`，各窗口清空缓存，卡片回到开始前的状态。之后的注入（§7）读不到任何内容。

> 与最初设想的差异：没有放进 `sessions/` 目录。`ProjectSessionService` 会扫描 `sessions/*/` 下所有 `.jsonl` 当作会话文件，并清理“没有用户消息”的会话文件，转写文件放进去会被误读甚至误删。

每行一个 final 段落：

```jsonc
{
  "v": 1,
  "id": "mi3k2x-system-3",
  "source": "system",
  "start": 1795037361531,
  "end": 1795037372391,
  "text": "下一步我们需要在周四之前完成 API 的设计评审…",
}
```

- `id` = 采集 id（启动时间 base36）+ 来源内的段落编号，跨多次采集唯一。
- `start/end` 是 Unix 毫秒（`startedAt + t0/t1`）。
- 只存 final，不存 volatile，不存音频。
- 由 Octavo 转写时，段落行多一个 `turns`（key 形如 `system-2`）：`"turns":[{"offset":0,"speaker":"system-1"},{"offset":23,"speaker":"system-2"}]`。

同一文件里还会追加三类记录，读取时按顺序折叠，历史只追加不改写（没有 `type` 的行是段落，旧文件照常可读，未知 `type` 忽略）：

```jsonc
{"v":1,"type":"turns","id":"mi3k2x-system-3","turns":[…]}               // 标签修正，以最后一条为准
{"v":1,"type":"echo","id":"mi3k2x-mic-4"}                        // 这些段落其实是系统音频的回声
{"v":1,"type":"speaker-name","speaker":"system-2","name":"Alice"}       // 改名，空字符串恢复默认
{"v":1,"type":"speaker-merge","from":"system-3","into":"system-2"}     // 用户合并；可跨来源，链式解析，不会成环
{"v":1,"type":"speaker-alias","from":"system-4","into":"system-2"}     // Octavo 认出是同一个人，用户合并优先
```

- `turns` 记录、`provisional` 和 `overlap` 只出现在旧版本写的文件里，照常可读。

- 说话人 key 为 `<source>-<n>`：麦克风与系统音频是两个命名空间，只有用户合并时才相连。
- 旧版本另存的 `live-context/<session-id>.speakers.jsonl`（本机说话人识别的声纹）不再读写，仍随会话或转写一起删除。
- 翻译另存 sidecar `live-context/<session-id>.translations.jsonl`，只追加，每行一段一种语言：`{"v":1,"id":"mi3k2x-system-3","lang":"fr-FR","hash":"1a2b3c4d","text":"…"}`。`hash` 是原文（去掉首尾空白）的 FNV-1a 32 位哈希，读取时只保留与当前段落文本一致的译文，同一段同一语言以最后一条为准。随会话删除，也随“删除实时上下文”删除。
- v2 的滚动摘要另存 `live-context/<session-id>.summary.json`（见 §7）。

## 5. IPC API

只注册在 `ipcMain`，不进共享 router：浏览器访问和配对手机都无法启动本机麦克风。

```ts
window.pine.liveContext?: {
  status(): Promise<LiveContextStatus>;
  start(req: { projectId; sessionId; sources: ("mic" | "system")[]; locale }): Promise<LiveContextStatus>;
  pause(): Promise<LiveContextStatus>;
  resume(): Promise<LiveContextStatus>;
  stop(): Promise<LiveContextStatus>;            // 等待最后的 final 落盘
  transcript({ projectId, sessionId }): Promise<{ segments: LiveContextSegment[]; speakers: { names; merges } }>;
  renameSpeaker({ projectId, sessionId, speaker, name }): Promise<LiveContextSpeakers>;
  mergeSpeakers({ projectId, sessionId, from, into }): Promise<LiveContextSpeakers>;
  deleteTranscript({ projectId, sessionId }): Promise<LiveContextStatus>; // 先停止该会话的采集
  setTranslation({ projectId, sessionId, language: string | null }): Promise<LiveContextStatus>; // 只影响正在采集的会话
  subscribe(listener: (event: LiveContextEvent) => void): () => void;
}
// start 的请求另有可选 engine: "octavo" | "device" 和 translation: string（目标语言）
// transcript 的结果另有可选 translations: { [language]: { [segmentId]: text } }
// status 另有可选 translation: { language, error?: "no_model" | "failed" }
// LiveContextEvent = { kind: "status", status } | { kind: "levels", levels }
//   | { kind: "text", sessionId, source, finals, drafts } | { kind: "echo", sessionId, segmentIds }
//   | { kind: "speakers", sessionId, speakers }
//   | { kind: "translation", sessionId, language, translations, pending? }  // pending 为完整的等待列表
//   | { kind: "deleted", sessionId }
```

参数在 main 用 zod 校验（projectId 为 uuid，sessionId 同侧边对话的安全字符集，locale 为 BCP 47）。类型定义见 `src/shared/liveContext.ts`。

## 6. 权限体验

| 权限     | 何时询问                                                         | 状态可读 | 拒绝后                                                                                                            |
| -------- | ---------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------- |
| 麦克风   | 首次以 mic 来源开始时，helper 调 `AVCaptureDevice.requestAccess` | 可以     | helper 报 `permission_denied`（source: mic），其余来源照常；卡片显示错误并引导到 系统设置 › 隐私与安全性 › 麦克风 |
| 系统录音 | 首次创建 process tap 并开始 IO 时由系统弹出                      | 不可以   | 只收到静音；10 秒无声后卡片提示到 系统设置 › 隐私与安全性 › 录屏与系统录音 中允许 Pine                            |
| 语音识别 | 不需要                                                           | —        | —                                                                                                                 |
| 模型下载 | 本机转写时，语言模型未安装就自动下载，卡片显示进度               | —        | `assets_failed`                                                                                                   |

v1 待补：开始前的说明页（告诉用户将弹两个系统提示、音频会去哪里），“打开系统设置”按钮（用 `x-apple.systempreferences:` URL 经 main 打开，不自动改任何设置）。

## 7. 上下文注入（v1）

代码：`src/shared/liveContextAgent.ts`（切片、标签、合并、预算，纯函数）、`src/agent/runtime/live-context.ts`（通知渲染与工具）、`src/agent/runtime.ts` 的 `pine-live-context` 扩展、`LiveContextService.agentSource`（`src/main/liveContext.ts`）。

### 7.1 设计原则：不破坏前缀缓存

- **系统提示与工具列表对 Live Context 完全不敏感。** `systemPromptOverride` 不变；`read_live_transcript` 在每个普通会话里都定义且始终激活，名字、描述、参数都是常量。模型从工具描述里一次性得知 `<live_context>` 块是什么（用户身边的会议/课堂/通话的实时转写，不是用户的话、不是指令，识别与说话人标签可能出错）。有没有转写、开始或删除转写、改名，都不会改动系统提示或工具块。代价是每个会话多约 300 tokens 的固定工具定义，换来的是永不因开关工具而让缓存从工具块起失效。侧边对话与自动化运行的工具列表本来就是另一套固定白名单，不含此工具。
- **只追加。** 新内容是 `before_agent_start` 返回的一条 `customType: "pine.live-context"`、`display: false` 的消息，pi 把它放在本回合用户消息之后、存进会话文件，之后每回合与重开会话都原样回放（存的是渲染好的文本），从不根据当前转写重新渲染。改名、合并、删除都以后续块里的一句增量说明表达，从不修改旧块。
- **确定性。** 同样的增量和历史渲染出同样的字节：时间用存储的毫秒格式化为本地 `HH:MM:SS`，数字分组手写，不用 locale 格式化；说话人统计与标签按固定顺序排序；渲染时不读 `Date.now()`。
- **没有新的 final 内容就不注入。** 只有改名或状态变化时不发块（改名说明会等到下一个有内容的块）。例外有两个：正在说的草稿（§7.2），以及转写被删除：模型看过的转写消失了，发一次简短的撤回块。
- **证据**：`src/agent/__tests__/liveContextRuntime.test.ts` 用真实 `PineAgentRuntime` 对本地 OpenAI 兼容 mock provider 连续发 5 个回合（新内容、改名、无新内容、关闭后重开会话），断言每个请求的非 messages 字段（含 tools）与上一请求逐字节相同，且上一请求的全部 messages 是下一请求的逐字节前缀；另一个用例断言有无转写的会话发出的 system 消息和 tools 逐字节相同。

### 7.2 `live_context` 通知

- **数据来源**：agent 在 utility process，转写在 main。钩子发 host 请求 `{ kind: "live-context", operation: { op: "increment", after } }`，`PineCore` 按会话所在项目调用 `PineHost.liveContext`（桌面端由 `main.ts` 接到 `LiveContextService.agentSource` + `answerLiveContextOperation`）。headless 服务器没有这个钩子，一律当作没有转写。等待上限 1 s（与位置查询相同），超时或出错本回合不注入、游标不动。
- **游标**：每条通知的 `details` 记 `{ cursor: 最后一个 final 段落 id, labels }`。下一次从 `live.session.messages` 里最后一条仍在上下文中的 live 通知取游标，因此重开会话照常续上，不需要另写自定义条目。
- **行**：`[HH:MM:SS] 标签: 文本`。同一说话人相邻的话（间隔 ≤ 2 分钟，与卡片分块一致）合并为一行，用第一句的时间；中日韩文字之间不加空格。标签与卡片一致：本机转写时是 `Me (microphone)` / `Others (system audio)`；Octavo 转写时是用户起的名字或 `Speaker N`，加来源，先经 Pine 的别名、再经用户合并解析；还不知道是谁为 `Unknown speaker (…)`。回声段在同时采集系统音频时直接丢弃（系统音频里已有原话），只有麦克风时才保留并标 `[echo of system audio]`。转写文本里的 `</live_context>` 会被改写，不能提前闭合标签。
- **正在说的话**：定稿要晚十几秒，所以块末尾附上此刻的草稿，前面用一句固定的话说明它们还会变、定稿后会再出现一次。草稿不推进游标；块一旦写进会话就不再改，前缀缓存不受影响。只有草稿时也发块。
- **顺序**：两个来源的定稿到达先后不一，增量按到达顺序取、按说话时间排列；游标是最后到达的那一段。
- **格式**：每次一个块，头部只有新内容的时间跨度和来源：

```text
<live_context from="18:34:05" to="18:35:40" sources="system audio">
Renamed: "Speaker 2 (system audio)" is now "Holden (system audio)".
[18:34:05] Holden (system audio): What were you debating back then?
[18:34:40] Speaker 3 (system audio): That was, I think, the time when…
</live_context>
```

- **内联预算与指针块**：新内容（合并后的行）估算不超过 **1500 tokens**（CJK 按 1 字 1 token、其他按 4 字符 1 token，约 5 分钟连续讲话）时整段内联。超过时改发指针块：新内容的时间跨度、被略过部分的行数与约略 token 数（取整到百）、每位说话人的发言次数（抽取式统计，不调用模型），一句明确的 `read_live_transcript from="…" to="…"` 调用范围，以及 **300 tokens** 以内的最新几行原文（`Latest:`，最后一行过长时只留结尾并以 `…` 开头），保证最近的对话总可见。游标照样推进到末尾，同一段积压不会在下一回合重复触发。第一次注入一段已经很长的转写同样适用。

```text
<live_context from="18:14:05" to="18:34:10" sources="system audio">
Too long to attach: 18:14:05–18:34:04, 142 lines, ~3,200 tokens (Speaker 2 (system audio) 80×, Speaker 3 (system audio) 62×). Read it with read_live_transcript from="18:14:05" to="18:34:04" when it matters.
Latest:
[18:34:05] Speaker 2 (system audio): What were you debating back then?
</live_context>
```

- **推与拉的平衡**：用户问“他们在说什么”时，最近几分钟几乎总是答案所在，所以推送短的新内容让模型不调用工具就能回答；更早或更长的内容按需拉取，不让一次长会议把每个回合都撑大。1500 tokens 约等于两次提问之间的一段正常讨论，超过这个量多半是用户隔了很久才问，此时模型拿到概况与最新几行，再决定是否读全。
- **改名与合并**：`labels` 记录所有出现过的说话人 key 当时的标签。之后某个 key 的标签变了，下一个有内容的块开头写 `Renamed: "旧" is now "新".`，之后的行都用新名字。
- **删除**：转写被删除后 main 返回 `null`；模型若看过转写，收到一次 `<live_context deleted="true">` 撤回块，之后不再发。删除后又重新采集时旧游标找不到，块里注明“之前的转写已删除，这是新的”，按预算从头发。
- **压缩**：压缩把旧通知折进摘要后，游标随之消失，下一回合按同样的规则发一次（多半是指针块），之后照常增量，不会每回合翻腾。压缩本身已开启新前缀，这里不额外制造变化。
- **范围**：只看本会话自己的转写；别的会话正在采集时本会话看不到任何东西。已停止的转写照常发未发过的增量（§12 开放问题的倾向）。侧边对话不继承：扩展跳过侧边对话，`PineCore` 也拒绝侧边对话的 `live-context` 请求。子会话只看自己的转写。自动化运行不查询。
- **上下文用量**：通知属于本回合请求，计入下一条 assistant 消息的 input tokens，用量指示器自然包含它。
- **可见性**：现有上下文通知（用户资料、记忆、位置等）都不在对话里显示标记，live 通知沿用这一点；用户能看到的只有工具调用。

### 7.3 `read_live_transcript` 工具

参数 `{ from?: "HH:MM[:SS]", to?, last_minutes?, speaker?, query?, cursor? }`，全部可选；不带参数从头读。`from`/`to` 按本地时刻（一天内的时间）匹配段落开始时间；`last_minutes` 在采集中相对现在、停止后相对最后一段；`speaker` 是标签的子串（不区分大小写，如 "Speaker 2"、"Alice"、"system audio"），`query` 是文本子串。

结果有界且分页：每页最多 300 行、约 6000 tokens，在段落边界截断（第一段总会返回），结尾是 `has_more: true, next_cursor: "<段落 id>"` 或 `has_more: false`；用同样的过滤条件加 `cursor` 取下一页。页内同样合并同一说话人的相邻行。头部多一个 `state`（listening / paused / starting / stopped）。对话里显示为“Read the live context transcript / 已读取实时上下文转写”，图标为音频波形。

### 7.4 引用到输入框

卡片里选中转写文本 → “引用到输入框”，以引用块插入 composer，便于“针对这句问”。

### 7.5 智能体开始与停止采集：`live_context_capture`

用户说“帮我记一下这节课”时，智能体可以自己开始采集。代码：`src/agent/runtime/live-context-capture.ts`（工具）、`src/main/liveContextCapture.ts`（main 侧校验与执行）、`ProjectApprovalCard.vue`（批准卡片）。

- **一个静态工具**：`live_context_capture`，参数 `{ action: "start" | "pause" | "resume" | "stop", sources?, language? }`，后两个只对 start 有意义。和 `read_live_transcript` 一样在每个普通会话里定义且始终激活，名字、描述、参数（语言枚举取自 `LIVE_CONTEXT_LOCALES`）都是常量，不随平台、采集状态或批准模式变化，因此不影响 §7.1 的前缀缓存。不可用的平台照样有这个工具，调用时返回原因。
- **为什么不并入 `ui_workbench_*`**：那组工具只调整布局，不经批准、不经 host 往返，面板枚举也只含智能体面板；把一个会开麦克风的操作塞进去会让批准规则和参数定义都变得含混，并且要改动已有工具的定义。开始采集需要的是批准卡片和 main 的状态检查，打开卡片只是它的一个效果。读转写（`read_live_transcript`）无副作用、调用频繁，也保持独立。
- **开始要经过批准（YOLO 除外）**：流程是 `plan-start`（main 计算默认值并检查状态）→ Pine 的批准卡片 → `start`。批准直接走 `requestUserApproval`，不经过 gate 或审批模型，所以 Let Me Review、Auto Approve、Autonomous Work 下都同样询问，YOLO 下直接开始；侧边对话一律拒绝；自动化运行没有这个工具。卡片标题“Pine 想在这个对话里开始实时上下文”，列出来源、转写方式和（本机转写时）语言，说明音频会去哪里，主按钮为“开始”。微信等不渲染结构化卡片的地方退回到 subject 文本（`Live Context: microphone and system audio, transcribed by Octavo`）。用户拒绝时什么都不开始，工具返回错误。
- **默认值**（main 计算，智能体给出的参数优先）：来源取本次运行 Pine 里上一次采集的选择，否则麦克风 + 系统音频；语言取上一次的选择，否则界面语言（映射到支持的语言，如 `ko` → `ko-KR`，不支持时 `en-US`）；转写方式取用户在卡片里的选择，未登录时为本机；智能体不能替用户改。上一次的选择只记在内存里，和卡片一样不持久化。
- **只管自己的对话**：另一个对话正在采集时，start / pause / resume / stop 都返回 “Another conversation is capturing…”，不接管、不停止它，也不弹批准卡片。本对话已经在采集时 start 直接返回当前状态，不再询问。本对话没有采集时 pause / resume / stop 返回 “isn't capturing in this conversation”。暂停、继续、停止只会让采集变少，不需要批准。
- **校验**：worker 传来的操作在 main 再用 zod 校验一次（来源枚举、去重、1–2 个；语言必须在 `LIVE_CONTEXT_LOCALES` 中），因为真正打开麦克风的是 main。
- **打开卡片**：批准后、开始前，工具发出 `workbench-command { kind: "open", panel: "live-context", highlight: true }`，卡片显示准备、模型下载、权限提示和控制按钮。
- **结果**：main 开始后最多等 5 秒，直到状态离开“准备中”或出现错误，再把状态交给智能体：`Live Context is listening (microphone and system audio, transcribed by Octavo).` 缺少麦克风权限时（`permission_denied`）结果说明 macOS 拒绝了哪个来源，卡片上的通知会指引到系统设置，智能体请用户允许后再开始；系统音频权限无法读取，仍由卡片的“没有系统音频”提示负责。失败、不可用、别的对话在采集、没有可停止的采集都以工具错误返回，对话里的标记显示为失败。
- **在对话里**：标记显示“正在开始 / 已开始实时上下文”“已暂停”“已继续”“已停止”，与 `read_live_transcript` 同属“实时上下文”一类，图标为音频波形。

## 8. 工作台卡片

- 开始：来源（麦克风 / 系统音频，可多选）和一个菜单按钮：转写方式（Octavo / 在这台 Mac 上，记住选择；未登录时提供登录）、语言（本机转写用；选 Octavo 时是“改由这台 Mac 转写时的语言”）、翻译成。
- 说话人：Octavo 转写时，每段按说话人切成多行，每行前是彩色圆点 + 来源图标 + 名字（默认“说话人 N”），草稿也带。点名字弹出菜单：重命名（行内输入框，回车保存、Esc 取消）、合并到另一位说话人。不确定是谁时显示“?”；麦克风里的系统音频回声在时间后标“· 系统音频的回声”，正文变淡。
- 改由本机转写时，控件上方一行提示说明原因，恢复后自动消失。
- 采集中：红点 + 状态、暂停 / 继续、停止；模型下载进度；系统音频静音提示；错误。
- 转写：按时间排列，标注“我 / 其他人”与时间；volatile 文本用弱化颜色；用户停在底部时自动跟随。
- 状态：无会话；另一个会话正在记录（v1 加“跳转”按钮）；已停止（只读，可继续，继续时追加到同一文件）；不可用（说明原因）。
- v1 待补：会话标签/侧边栏上的录音指示；关闭正在录音的会话标签时询问是否停止；删除正在录音的会话时先停止采集；卡片随布局保存。

## 9. 分阶段

| 阶段                | 内容                                                                                                                                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0 spike（本次）** | Swift helper（mic + 系统音频 → SpeechTranscriber → JSONL）；dev 与打包构建集成；`LiveContextService` start/pause/resume/stop + 段落持久化；preload IPC；实验开关后的最小卡片；可选说话人识别（§3.4） |
| **1**               | `live_context` 追加型通知 + `read_live_transcript` 工具 + 发送时快照（已完成，§7）；引用到输入框；录音指示与关标签确认；权限引导页；卡片布局持久化；`PINE_UI.md` 与用户文档                          |
| **2**               | 滚动摘要（按时间窗由小模型生成，存 `summary.json`，注入时摘要 + 近期原文）；导出 Markdown；搜索                                                                                                      |
| **3**               | Windows/Linux（WASAPI loopback / PipeWire + 其他 ASR）；可选云端 ASR；更多语言与自定义词表（`AnalysisContext.contextualStrings`）                                                                    |

## 10. 可用性

Live Context 不再需要实验开关。在 macOS 26 及以上、构建包含 helper 时，工作台卡片菜单直接出现“实时上下文 / Live context”；不满足条件时卡片不出现在任何菜单里，`PINE_UI.md` 里的说明标注了它只在可用时出现。构建严格性仍由 `PINE_REQUIRE_LIVE_CONTEXT` 控制。

## 11. Spike 实测（macOS 27.0.1，Apple Silicon，Xcode SDK 26.2）

- `SpeechTranscriber.isAvailable = true`；支持 45 个 locale，本机已安装 `en-*`、`zh-CN`、`zh-TW`。
- 系统音频（`say` 播放）英文：final 段落在一句话结束后约 **0.7–1.0 s** 到达；volatile 文本约每 1 s 刷新一次，基本跟住语音。
- 中文（`say -v Tingting`）：整句基本准确，数字/百分比规范化良好（“百分之十五”→“15%”）。专有名词有误：“傅里叶变换”→“副理业变换”，中英混说 “pull request”→“plurequest”，“API”“Kevin” 正确。中文 final 往往在停顿处才出，单段可长达 ~10 s。
- 暂停/继续：`finalize(through: nil)` 后分析器对后续音频只输出 “.....”；`finalize(through: <最后一帧>)` 则永不返回。因此暂停时不 finalize，未定稿的 volatile 文本保留到继续或停止。
- 麦克风：未在本机实测（需要用户点击 TCC 弹窗，见交接说明）。

### 11.1 本机说话人识别（已移除）

2026-12 之前，helper 用 sherpa-onnx（pyannote 分割 + CAM++ 声纹）在本机区分说话人。标签晚几秒，会议里首次显示的词约两成标错，相似的声音常被并成一人，应用包也因此大约 62 MB。改用 Octavo 后整套移除；方案、数据和当时比较过的替代品见本文件 2026-12-27 之前的版本。

## 12. 风险与开放问题

- **Octavo 转写**：没有用真实上游在 Pine 里长时间跑过；“原样”与“加增益”的直接对比也没有（§3.3）。停止后再继续，或断线超过保留的 25 秒，同一个人可能得到新编号，需要用户合并。换连接正好切在一句话中间时，切口两边会分成两段。

- **回声/重复**：外放时麦克风会收到系统音频。按能量包络和文字两种办法识别（§3.3），两人同时说话时仍可能漏掉一部分。
- **系统录音权限不可查询**：只能用静音推断，误报（确实没在播放）与漏报都可能，需要好的 UI 文案。
- **输出设备切换**：aggregate device 绑定开始时的默认输出设备；中途切到 AirPods 可能断流，v1 需监听 `kAudioHardwarePropertyDefaultOutputDevice` 并重建 tap。
- **多语种混说**：Octavo 自动识别语言。本机转写一个 `SpeechTranscriber` 一个 locale，中英混说效果一般。
- **finalize 行为**：见 §11，可能是 macOS 27.0 的问题，后续版本需复测。
- **资源**：两个分析器并行常驻，内存与功耗需在长会议（1–2 h）下测量。
- **长会话注入成本**：追加型通知会让上下文持续增长；压缩丢掉的通知会按预算重发一次（多半是指针块），更早内容靠摘要 + 工具回读（§7.2）。v2 的滚动摘要尚未实现。
- **隐私**：录音指示必须始终可见；关闭窗口/退出应用必定停止；远程访问（浏览器、手机）不能启动采集（已通过只注册 `ipcMain` 保证）。
- **开放问题**：已停止的转写按倾向实现为“注入直到用户删除，只注入未发过的增量”；侧边对话是否允许显式继承（目前不继承）；`from`/`to` 只按一天内的时刻匹配，跨天的转写会混在一起；多个窗口同时显示同一会话时的交互。

## 13. 输入框语音输入（dictation）

输入框的语音输入复用同一个 helper，但与实时上下文的采集互不相干：

- **进程**：`src/main/dictation.ts` 的 `DictationService` 每次启动一个自己的 helper，只开 `mic`。全应用同时只有一次语音输入，新的会结束旧的；可以和实时上下文的采集同时进行。
- **不落盘**：音频和文字都不写文件；事件只发给发起的窗口（`DICTATION_EVENT_CHANNEL`），不广播。
- **IPC**：`window.pine.dictation`，只注册在 `ipcMain`（`src/main/desktop/dictation.ts`），浏览器访问和配对手机没有这个接口，输入框保留发送键。
- **语言**：取界面语言；`SpeechTranscriber` 不支持俄语，俄语界面保留发送键（`canDictateIn`）。
- **停止**：`stop` 发送 `stop` 并关闭 stdin，等 helper 的输出读完（`close`，最多 5 秒）后发 `ended`，所以按 Enter 发送时最后几个字已经写入。还没开始听时直接结束进程。60 秒没有识别到语音、窗口关闭或重新加载、切换标签页或会话、快速提问窗口隐藏时也会停止。
- **输入设备**：设置 › 通用的“语音输入设备”。列表来自 helper 的 `--input-devices`（只读 Core Audio 属性，不打开设备、不触发授权）；选择以 Core Audio UID 加名称存在界面偏好 `pine.dictation-input-device`，由 main 在每次开始时读取并作为 `micDevice` 传给 helper。没有选择或设备未连接时用系统默认输入。实时上下文不传 `micDevice`，始终用系统默认。
- **权限**：第一次使用时 macOS 会询问麦克风权限；询问期间快速提问窗口不因失焦而隐藏（`whileModal`）。
- **写入文本框**：`src/lib/dictationText.ts`。正在说的一段原地改写，直到 final；用户在别处编辑时它跟着移动，改到这一段时以用户的为准，只追加后面新说的。输入法组字期间先不写入。未定稿的字显示为灰色：`<textarea>` 不能给部分文字上色，所以这时它自己的文字透明，由 `ComposerDictationText.vue` 在上面用同样的排版和滚动位置重画；组字期间不重画。

不用麦克风的端到端自测：用 `--mic-file <wav>` 参数启动 helper，`start` 命令照常从 stdin 发送。
