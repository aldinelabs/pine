# Pine Live Context（实时上下文）

> 状态：设计 + Phase 0 spike + 可选说话人识别 + 上下文注入（§7）；已去掉实验开关，在支持的系统上默认可用  
> 范围：桌面端会议/课堂实时转写、说话人识别、转写持久化、工作台卡片、向会话注入上下文

## 1. 目标

用户开会或上课时，Pine 在本机实时转写麦克风和系统音频，转写文本作为当前会话的上下文，用户可以随时问“刚才老师说的期末范围是什么”“对方最后提的三个需求是什么”。

- 绑定单个会话，不是项目级。全应用同时只有一个采集。
- 来源：麦克风（我）和系统音频（会议软件、网课播放器里的其他人），v1 两者都支持。
- 平台：先只做 macOS 26+；其他平台隐藏或禁用入口并说明原因。
- 只保存文本，永不保存音频。
- 转写在本机完成（`SpeechAnalyzer` + `SpeechTranscriber`），音频不离开电脑。

- 可选说话人识别（diarization，默认关闭）：在每个来源内部区分“说话人 1/2/3…”，让线下课堂/会议（全在麦克风里）和多人线上会议（全在系统音频里）也能分清是谁说的。同样在本机完成，见 §3.4。

非目标（v1 不做）：云端 ASR、Windows/Linux、录音导出、会议纪要模板。

## 2. 已定决策

| 决策          | 结论                                                                                    |
| ------------- | --------------------------------------------------------------------------------------- |
| 绑定范围      | 单会话；子会话与侧边对话默认不继承                                                      |
| 谁能开始      | 用户在卡片里；智能体经每次都弹出的批准卡片（§7.5）                                      |
| 并发          | 全应用一个采集；其他会话的卡片显示“另一个对话正在记录”                                  |
| 来源          | 麦克风 + 系统音频，各自独立转写                                                         |
| 说话人        | 默认以声道代替：mic = 我，system = 其他人；开启“识别说话人”后每个来源内部再编号（§3.4） |
| 平台          | macOS 26+                                                                               |
| 存储          | 仅文本 JSONL，随会话删除                                                                |
| 采集/ASR 进程 | 随应用签名的 Swift 可执行 helper，不做 N-API addon                                      |

## 3. 架构

```text
Renderer (Vue)                Main process                       pine-live-context (Swift)
──────────────                ────────────                       ─────────────────────────
Live Context 卡片  ──IPC──▶  LiveContextService  ──stdin JSONL──▶  Controller
useLiveContextStore ◀─event─  ├─ 状态机 / 单采集                     ├─ MicrophoneCapture (AVAudioEngine)
                              ├─ volatile 节流 (150ms)              ├─ SystemAudioCapture (Core Audio process tap)
                              └─ 追加 final 段落到 JSONL ◀─stdout─   └─ SourcePipeline ×2 (SpeechAnalyzer)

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
- **转写**：每个来源一套 `SpeechAnalyzer` + `SpeechTranscriber`（`reportingOptions: [.volatileResults, .fastResults]`，`attributeOptions: [.audioTimeRange]`），因此声道天然区分“我/其他人”。启动前用 `SpeechTranscriber.supportedLocale(equivalentTo:)` 解析语言，用 `AssetInventory.assetInstallationRequest` 下载缺失的模型并上报进度。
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

#### 说话人协议（可选）

`start` 带上 `speakers` 才会加载任何 diarization 相关的东西；不带时 helper 的行为、CPU 和内存与之前完全一致。helper 只负责“听”：门控、分割、提取声纹、回声检测；“谁是谁”（聚类、编号、重标、持久化、停止时的重整）全在 main（§3.4）。

```jsonc
// stdin
{"type":"start","sources":["mic","system"],"locale":"zh-CN",
 "speakers":{"segmentation":"…/pyannote-segmentation-3.0.int8.onnx","embedding":"…/campplus-zh-en.onnx"}}
// stdout：时间都是该来源分析器时间轴上的秒（两位小数）
{"type":"window","source":"system","id":17,"t0":30,"t1":40,"slow":true,"turns":[[30.4,33.1,0],[32.8,39.6,1]],"at":…}
{"type":"window","source":"system","id":18,"t0":40,"t1":43,"slow":false,"after":17,"turns":[[40,42.7,0]],"at":…}
{"type":"embedding","source":"system","window":17,"local":1,"t0":33.1,"t1":36.1,"seconds":3,"quality":0.82,"vector":"<192 个 float16，小端，base64>"}
{"type":"echo","source":"mic","t0":12,"t1":13.5,"correlation":0.91}
{"type":"device","source":"mic"}                        // 设备变了，之后的声音可能变样
{"type":"speakers-state","level":2,"reason":"thermal"}  // 降级等级 0–4；reason：load | thermal | power
{"type":"segment",…,"a0":30.4,"a1":39.6,"words":[[0,30.4,31],[3,31,31.6],…]}
{"type":"error","code":"speakers_unavailable","message":"…"} // 库或模型加载失败，转写照常
```

- `window` 是一次分析的范围。慢窗（`slow: true`）是 pyannote 对最近 10 s 的分割，`turns` 第三项是窗口内的本地说话人编号；快窗是一个 3 s 块，只有一个声音，`turns` 是其中的语音片段，`after` 指向它延续的上一个窗口。
- `embedding` 属于某个窗口里的某个本地说话人（`window` + `local`）；`quality`（0–1）综合时长、信噪比和独占比例。
- 开启说话人时 `segment` 多出分析器时间 `a0`/`a1` 和逐词时间 `words`（`[UTF-16 偏移, 开始, 结束]`），main 据此把每个词归给说话人。
- `echo` 标出麦克风里其实是系统音频的回声的时段；`device` 在输入或输出设备变化时发出。

终端自测（`--file` 用音频文件代替第一个来源，`--mic-file`/`--system-file` 分别指定，两个一起即可测回声；`--speed` 加速喂入；用文件代替麦克风时不请求麦克风权限）：

```sh
apps/desktop/native/live-context/build/pine-live-context --start --sources system --locale zh-CN \
  --file meeting.wav --speed 4 --segmentation seg.onnx --embedding emb.onnx
```

环境变量：`PINE_LIVE_CONTEXT_DEBUG=1` 在 stderr 打印回声判定；`PINE_LIVE_CONTEXT_PROVIDER=cpu` 强制用 CPU（默认 CoreML）；`PINE_LIVE_CONTEXT_THERMAL=serious|critical`、`PINE_LIVE_CONTEXT_LOW_POWER=1` 模拟发热与低电量模式。

### 3.2 Main process：`LiveContextService`

文件：`src/main/liveContext.ts`（与 Electron 无关、可单测），`src/main/desktop/liveContext.ts`（helper 路径、可用性、`ipcMain` 注册）。

- 状态机：`idle → preparing → (downloading) → listening ⇄ paused → stopping → idle`。helper 意外退出回到 `idle` 并带 `lastError: helper_exited`。
- 单采集：已有采集时 `start` 另一个会话会被拒绝；同一会话处于 `paused` 时 `start` 等同 `resume`。
- volatile 段落按来源节流（150 ms，只保留最新一条）后广播；final 段落立即广播并追加写入转写文件。
- `stop` 发送 `stop` 并关闭 stdin，最多等 5 秒让 helper 冲刷最后的 final，超时 kill。退出 Pine 时 `dispose` 直接结束 helper。
- 可用性：macOS ≥ 26（`process.getSystemVersion()`）且 helper 存在，缺一则 `available: false` 并给出 `unavailableReason`（`platform | helper-missing`），卡片菜单里不出现该卡片。`speakersAvailable` 另外要求 helper 旁边有 `live-context-lib/`（构建没取到 sherpa-onnx 时为 false，卡片不显示开关）。
- 说话人：`start({ speakers: true })` 取随应用打包的模型路径，再回放会话的 `<session>.speakers.jsonl`，让编号跨多次采集延续。准备失败时照常开始转写，`lastError.code = "speakers_unavailable"`（与 helper 加载模型失败时同一个码）。准备期间 `stop` 直接回到 idle，不启动 helper。
- helper 的 `window`/`embedding`/`echo`/`device` 事件交给 `SpeakerSession`（`src/main/liveContextDiarizer.ts`，纯 TS、确定性、可回放）并追加写入 sidecar。它给出的标签以 `turns` 事件广播：段落还没 final 时只在内存里，final 段落落盘时带上，之后的修正追加 `turns` 记录；Pine 自己合并说话人时追加 `speaker-alias`。helper 退出后跑停止时的重整（§3.4 第 8 步），结果同样以 `turns` 记录追加。
- `level`：helper 在 `listening` 时每 40 ms（25 Hz）发一次各来源的输入电平（自上次以来的 RMS 与峰值，0–1，隔 16 个采样取一个，保留三位小数；两次之间没有新缓冲时重复上一次的值，暂停时不发）。main 只在 `listening` 时把它夹到 0–1 后以 `{ kind: "levels" }` 广播，不写入转写文件，也不进入 `status`。
- `speakers-state` 映射为 `status.speakersDegraded`：等级 1–3 为 `reduced`，4 为 `paused`，0 清除。

### 3.3 Renderer

- `src/stores/liveContext.ts`（Pinia）：全局状态、每个会话的 final 段落、采集会话的 volatile 段落、每个会话的说话人名字、合并与别名、“识别说话人”开关（默认关）；订阅 preload 事件，按 id 去重，`turns` 事件（含 `echo`）同时作用于 volatile 和 final 段落。
- 电平：store 把 `levels` 事件存在一个非响应式数组里（只留最近 6 秒，采集结束清空），工作台卡片底部的波形用 `requestAnimationFrame` 每帧读取并画在 canvas 上，不经过 Vue 响应式。
- `src/shared/liveContextSpeakers.ts`：说话人 key、重命名/合并的折叠、按 `turns` 切分文本，main 与 renderer 共用。
- `src/components/workbench/WorkbenchLiveContextPanel.vue`：工作台卡片 `live-context`。用户从卡片菜单打开；智能体经批准开始采集时也会打开并高亮它（§7.5）。它不进入 agent 的 `ui_workbench_*` 工具的面板枚举，也暂不随布局保存。
- Renderer 不接触 Node、文件系统或 helper；一切经 preload 暴露的最小 API。

### 3.4 说话人识别（diarization）

目标：同一来源里的多个人分开标注（“说话人 1/2/3…”），可改名、可合并。卡片上的“识别说话人”开关打开才生效，默认关闭。

**引擎**：[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 2.0.1 的 C API（含 ONNX Runtime），在 helper 进程内运行，不新开进程：

- 分割：pyannote segmentation-3.0（sherpa-onnx 的 int8 导出，1.5 MB）。
- 声纹：3D-Speaker CAM++ `zh_en_16k-common_advanced`（28 MB，192 维，中英文混合训练）。选它而不是 ERes2Net/WeSpeaker：同尺寸里唯一同时覆盖中文与英文的；ERes2Net base 40 MB 且只训中文，WeSpeaker ResNet34 26 MB 只训英文或中文之一。
- 加载方式：`CSherpaOnnx/sherpa_onnx_loader.c` 用 `dlopen` 打开 `live-context-lib/libsherpa-onnx-c-api.dylib`。helper 不链接它，所以库缺失时转写照常，关闭说话人时进程里根本没有这两个库。结构体按 v2.0.1 的 `c-api.h` 镜像，升级版本时一起改。
- 为什么一个进程：音频已经在 helper 里且两条管线共享时间轴，单独进程要再传一份 PCM；推理放在 helper 内一个 utility QoS 串行队列上，两个来源共用，最多占一个核。

**分工**：helper（Swift）管音频：环形缓冲、门控、分割、声纹提取、回声检测，只输出 `window`/`embedding`/`echo`/`device` 事件，不做任何“谁是谁”的判断。main（`src/main/liveContextDiarizer.ts`）管身份：约束聚类、别名表、重标、持久化、停止时的重整。这一半是纯函数式、确定性的，可以从 sidecar 原样回放，用 Vitest 和合成高斯簇测试（`__tests__/liveContextDiarizer.test.ts`，18 个场景），用真实录音离线评测（`native/live-context/bench/diarization/`，§11.2）。

**helper 管线**（`Sources/Diarization.swift`，每个来源一个 `SpeakerTracker`，共用一个 utility QoS 串行队列）：

1. **门控**：10 ms 帧能量 VAD，噪声底自适应（下降立即跟随，上升每帧 ×1.0005）；帧电平 > max(0.003, 噪声底 × 2.5) 记为语音。一个 hop 里语音不足 20% 时跳过，不推理。
2. **回声**（`EchoGuard`）：麦克风与系统音频的 10 ms 能量包络做归一化互相关，延迟 0–300 ms（另容许 50 ms 超前），系统音频活跃 ≥ 40% 且相关 ≥ 0.8 记为回声。包络按样本计数对时，漂移超过 0.5 s 时重新对齐。回声段不提取麦克风声纹，慢窗的 turns 也扣掉回声段。
3. **快路径**：每个 hop（1.5 s）取最近 3 s 语音算一个 embedding。若它与本来源“当前声音”（运行向量，EMA 0.7/0.3）的余弦 ≥ 0.65，且这 3 s 里没有 ≥ 0.35 s 的停顿、没有 > 8 dB 的响度跳变、不是静音后的新起音，就作为快窗发出，`after` 指向上一个窗口，在 main 里直接接上前一个说话人。
4. **慢路径**：不满足连续性（相似度下降、停顿、起音、响度跳变）时，对最近 10 s 跑 pyannote 分割，按本地说话人发出慢窗，最多每 2.5 s 一次。慢窗只为上次之后的新语音提取声纹（`embeddedUntil`）。
5. **声纹策略**：只用无重叠、非回声的语音；每个本地说话人取最近最多 3 s 的连续语音（相隔 > 1.5 s 的片段不拼接，避免分割出错时混入别人），总长 ≥ 1 s 且最近 0.3 s 内有语音才提取；短于 1 s 的附和（“嗯”“对”）不出声纹，只按时间跟随邻近的说话人。质量 = 时长因子 × 信噪比因子 × 独占比例。

**main 聚类**（`SourceDiarizer`，每个来源一个，编号空间互相独立；2026-11 重做，原因与数据见 §11.2）：

6. **原子**：单元是（窗口，本地说话人）。相邻慢窗按时间重叠缝合为 must-link（≥ 0.5 s 且占两边各 ≥ 50%），快窗 must-link 到 `after` 窗口的最后一个单元。每个 embedding 并入与它 must-link 的单元所在的原子，条件是原子总跨度 ≤ 20 s、与原子中心的余弦 ≥ 0.25、且原子里还没有同一窗口的另一个本地说话人；否则开一个新原子。原子是“确定是同一个声音的一段话”，之后只整体移动。
7. **全局重聚类**：每 1.5 s 音频（原子多时放宽到 原子数/40 秒，400 个约 10 s）对本来源**全部**原子做平均连接 AHC（Lance–Williams），停止阈值 0.5。同一窗口里不同本地说话人的两个原子是 cannot-link，但只在两者余弦 < 0.6 时生效（分割偶尔把一个人切成两个本地说话人）。原子两两相似度按版本号缓存，原子不变就不重算。新 embedding 到达时先按最近的说话人中心临时标注（淡色），下一次重聚类再定。
8. **谁算说话人**：最大的簇总是说话人；其余簇要 ≥ 6 s 语音且出现在 ≥ 2 个原子里，或者 ≥ 6 s 且与每个已有说话人的连接 < 0.1（明显是另一个人），或者用户给它起过名字/合并过。没达标的簇并入连接 ≥ 0.3 的最近说话人，标为临时（淡色）；再远就显示“?”。最多 12 位（`expectedSpeakers` 为 N+1），超出时合并最接近的两个。
9. **稳定编号**：新簇按成员原来的编号投票，贪心映射回已显示的号码，号码不跳。一个已显示的说话人整个并进另一个时记为别名（`speaker-alias`），转写里两个标签显示为同一个名字，不逐段重写。随后每个 embedding 改到离它最近的说话人中心（原子整体聚类、单句可以纠正）。
10. **标签**：每个词按覆盖它的 embedding 定说话人（自身或 20 s 内 must-link 的最近一个）；还没分析到的词沿用前一段、否则后一段、否则此前最后一位说话人的标签，标为临时，所以开启说话人识别后段落不再回退显示“我/其他人”。同一说话人的相邻片段合并，短于 1 s 的片段并入较长的邻居；同窗口里另一说话人重叠时显示“A + B”；段落超过一半是回声时标记 `echo`。只重标最近 120 s 的段落，更早的只经别名表或停止时的最终一轮改变。
11. **停止时**：用户的合并和起名作为约束（合并过的强制同簇，起过不同名字的不合并）再跑一次同样的重聚类，结果作为一组 `turns` 追加。与在线是同一个算法，所以停止后不会像旧方案那样突然多出说话人。
12. **长会话**：原子超过 400 个时，5 分钟以前、同一说话人、时间相近（跨度从 120 s 起倍增）的原子合并为粗原子，不再拆开、也不再逐句改派。3 小时合成会话原子保持在约 350 个，每次重聚类约 3 ms。

**性能控制**：

- 模型在开始时加载、停止时卸载；分割模型 int8；ONNX Runtime 1 线程（推理串行，同一时刻最多占一个核）；默认 CoreML 执行（比 CPU 少约 15% CPU 与能耗，多约 90 MB），加载失败时回退 CPU（见 §11.1）。
- 预算调度（`DiarizationBudget`），逐级降级：1 级 hop 1.5 → 3 s；2 级慢路径间隔 2.5 → 5 s；3 级只走快路径（不再分割）；4 级暂停。触发：近 30 s 推理占单核 > 25% 或积压 > 6 s（每 10 s 升一级）；发热 serious → 至少 2 级，critical → 4 级；低电量模式 → 至少 2 级。恢复有迟滞：占用 < 12% 后每 30 s 降一级。等级变化以 `speakers-state` 报给 main，卡片显示一行提示。
- 内存有界：音频环形缓冲 ≤ 10 s/来源；main 的原子 ≤ 400/来源；embedding 以 float16 存于 sidecar（每个 ≈ 0.4 KB），3 小时约 7000 个、≈ 3 MB。

**与原方案的偏差**（及原因）：

- 快路径比较的是 helper 里本来源“当前声音”的运行向量，而不是说话人模型：模型在 main，往返一次会让快路径失去意义；最终归属仍由 main 判定，快路径只决定“要不要分割”。
- 重叠触发：没有分割就没有重叠检测器，所以重叠只能在慢窗里发现；快路径的停顿/响度/起音检测承担了“可能换人”的触发。
- 门控用 helper 自己的能量 VAD，而不是转写器的 VAD：SpeechTranscriber 不暴露逐帧语音概率。
- 声纹模型没有 int8 版本：sherpa-onnx 只提供 CAM++ 的 fp32 导出；分割模型用 int8。
- 回声检测粒度是一个 hop（1.5–3 s），不是逐帧。
- 持久化分成两个文件：轻量的 `turns`/`speaker-alias` 在转写文件里，窗口与 embedding 在 sidecar 里（见 §4），转写文件不因此变大。
- 停止时的重整不是单条“relabel”记录，而是对改动的段落逐条追加 `turns`（sidecar 里另记一条 `relabel` 以便回放）。
- “大约 N 人”目前只在 API（`start` 的 `expectedSpeakers`）里，卡片上没有入口。
- 快路径块 3 s、hop 1.5 s 与方案一致。main 侧原方案的在线双阈值（τ_hi/τ_lo 0.65/0.45）+ 储备池 + 每 90 s 合并 + 停止时单独 AHC，已换成 §3.4 第 6–12 条的全局重聚类：阈值是按 `say` 合成声（同一声音余弦 0.83）调的，真人录音同一声音只有 0.45–0.70，导致过分（§11.2）。

**模型与库的分发**：

- 库随应用打包：`scripts/build-native.mjs` 下载固定版本的 `sherpa-onnx-v2.0.1-osx-universal2-shared-no-tts-lib.tar.bz2`，先校验 SHA-256 再解出 `libsherpa-onnx-c-api.dylib` 和 `libonnxruntime.dylib` 到 `native/live-context/build/live-context-lib/`；失败时只是没有说话人识别（`PINE_REQUIRE_LIVE_CONTEXT=1` 时报错）。打包时 `forge.config.ts` 把它们 `lipo -thin` 到目标架构并单独签名，再签 helper 和整个 app。代码必须随应用签名，所以库不走运行时下载。
- 模型随应用打包：固定值在 `native/live-context/speaker-models.json`（文件名、字节数、SHA-256、指向 Hugging Face 某个提交的 URL `/resolve/<commit>/`，内容不可变；同一路径在 hf-mirror.com 作为后备，校验相同所以镜像无需信任）。`scripts/build-native.mjs` 在构建时下载到 `native/live-context/build/live-context-models/`，每次构建都校验大小与哈希，匹配就复用、不匹配就重下（CI 用 `actions/cache` 以该 JSON 的哈希为键缓存这个目录）；失败时只是没有说话人识别（`PINE_REQUIRE_LIVE_CONTEXT=1` 时报错）。`forge.config.ts` 只在 macOS 包里把它连同 `NOTICE.md` 和 `licenses/` 放进 `Resources/live-context-models/`；主进程打包后从 Resources、开发时从构建目录读取，只检查文件存在且大小对得上，缺了就不显示开关。运行时不再联网下载：huggingface.co 在中国大陆经常连不上且没有连接超时，hf-mirror.com 是第三方镜像。旧版本下载到 `<userData>/models/live-context-speakers/` 的副本在启动时尽力删除。不用 sherpa-onnx 的 GitHub release：release 资源可在同一 URL 下被替换——2026-11-19 上游把全部 CAM++ 资源重新上传，各多了 1 字节，固定的哈希全部失效。模型只是 ONNX 权重，从不执行。
- 体积：每个架构的应用包增加约 32 MB 的库（arm64 实测：ONNX Runtime 28.8 MB + C API 3.4 MB，未压缩；universal 原件为 68 MB），外加约 30 MB 模型（分割模型 1.5 MB + 声纹模型 28.3 MB，与架构无关）。
- 许可证（详见 `native/live-context/NOTICE.md`，随库一起打包）：sherpa-onnx Apache-2.0、ONNX Runtime MIT、pyannote segmentation-3.0 MIT、3D-Speaker CAM++ Apache-2.0，均可随 AGPL-3.0 分发。

### 3.5 实时翻译（可选）

目标：把已经稳定（final）的段落翻译成用户选的语言，显示在原文下面。volatile 文本永远不送去翻译。翻译只在界面显示，不进入 agent 的上下文（§7）。

- **开关与目标语言**：卡片控制行里的“翻译”开关（lucide `Languages`），默认关；目标语言在语言菜单的“翻译成”子菜单里选，候选是 Pine 的 9 种界面语言，默认跟随界面语言。两者存在 renderer 偏好 `pine.live-context-translation`（`{ enabled, language? }`）。采集中控制行变成状态条，状态条上也有同一个开关，切换立即生效（`setTranslation`）。
- **同语种不翻译**：`sameWrittenLanguage` 按书面语比较：中文按字体区分（`zh-CN` 与 `zh-TW` 不同，粤语单独一类），其他语言只看语言子标签（`en-US` 与 `en-GB` 相同）。相同时 renderer 不请求翻译，开关的提示和菜单里说明“不会翻译”；main 也会再判断一次。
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

- `id` = 采集 id（启动时间 base36）+ helper 段落 id，跨多次采集唯一。
- `start/end` 是 Unix 毫秒（`startedAt + t0/t1`）。
- 只存 final，不存 volatile，不存音频。
- 开启说话人识别时，段落行多一个 `turns`（key 形如 `system-2`）：`"turns":[{"offset":0,"speaker":"system-1"},{"offset":23,"speaker":"system-2"}]`。

同一文件里还会追加三类记录，读取时按顺序折叠，历史只追加不改写（没有 `type` 的行是段落，旧文件照常可读，未知 `type` 忽略）：

```jsonc
{"v":1,"type":"turns","id":"mi3k2x-system-3","turns":[…]}               // 标签修正，以最后一条为准
{"v":1,"type":"speaker-name","speaker":"system-2","name":"Alice"}       // 改名，空字符串恢复默认
{"v":1,"type":"speaker-merge","from":"system-3","into":"system-2"}     // 用户合并；可跨来源，链式解析，不会成环
{"v":1,"type":"speaker-alias","from":"system-4","into":"system-2"}     // Pine 自己的合并（定期合并），用户合并优先
```

- `turns` 里的单项可带 `provisional: true`（声音还没确认，卡片显示“?”或半透明）和 `overlap`（同时说话的另一位）；`turns` 记录可带 `echo: true`（这段主要是系统音频的回声）。

- 说话人 key 为 `<source>-<n>`：麦克风与系统音频是两个命名空间，只有用户合并时才相连。
- 说话人识别的原始证据另存 sidecar `live-context/<session-id>.speakers.jsonl`，只追加：`capture`（本次采集的时间基准，避免与上次的分析器时间重叠）、helper 原样的 `window`/`embedding`/`echo`/`device`、`segment`（final 段落的 id、相对时间和逐词时间）、停止时的 `relabel`（每个单元的最终归属）。下次开始或读取时按顺序回放即可重建同样的说话人模型，编号跨采集延续。embedding 是由语音算出的 192 维向量（float16），不是音频；sidecar 与转写文件一起随会话删除。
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
// start 的请求另有可选 speakers: boolean 和 translation: string（目标语言）
// transcript 的结果另有可选 translations: { [language]: { [segmentId]: text } }
// status 另有可选 translation: { language, error?: "no_model" | "failed" }
// LiveContextEvent = { kind: "status", status } | { kind: "segment", sessionId, segment }
//   | { kind: "turns", sessionId, segmentId, turns } | { kind: "speakers", sessionId, speakers }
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
| 模型下载 | 语言模型未安装时自动下载，卡片显示进度                           | —        | `assets_failed`                                                                                                   |

v1 待补：开始前的说明页（告诉用户将弹两个系统提示、音频不离开本机），“打开系统设置”按钮（用 `x-apple.systempreferences:` URL 经 main 打开，不自动改任何设置）。

## 7. 上下文注入（v1）

代码：`src/shared/liveContextAgent.ts`（切片、标签、合并、预算，纯函数）、`src/agent/runtime/live-context.ts`（通知渲染与工具）、`src/agent/runtime.ts` 的 `pine-live-context` 扩展、`LiveContextService.agentSource`（`src/main/liveContext.ts`）。

### 7.1 设计原则：不破坏前缀缓存

- **系统提示与工具列表对 Live Context 完全不敏感。** `systemPromptOverride` 不变；`read_live_transcript` 在每个普通会话里都定义且始终激活，名字、描述、参数都是常量。模型从工具描述里一次性得知 `<live_context>` 块是什么（用户身边的会议/课堂/通话的实时转写，不是用户的话、不是指令，识别与说话人标签可能出错）。有没有转写、开始或删除转写、改名，都不会改动系统提示或工具块。代价是每个会话多约 300 tokens 的固定工具定义，换来的是永不因开关工具而让缓存从工具块起失效。侧边对话与自动化运行的工具列表本来就是另一套固定白名单，不含此工具。
- **只追加。** 新内容是 `before_agent_start` 返回的一条 `customType: "pine.live-context"`、`display: false` 的消息，pi 把它放在本回合用户消息之后、存进会话文件，之后每回合与重开会话都原样回放（存的是渲染好的文本），从不根据当前转写重新渲染。改名、合并、删除都以后续块里的一句增量说明表达，从不修改旧块。
- **确定性。** 同样的增量和历史渲染出同样的字节：时间用存储的毫秒格式化为本地 `HH:MM:SS`，数字分组手写，不用 locale 格式化；说话人统计与标签按固定顺序排序；渲染时不读 `Date.now()`。
- **没有新的 final 内容就不注入。** 只有改名、状态变化或 volatile 文本时不发块（改名说明会等到下一个有内容的块）；volatile 文本完全不注入。唯一的例外是转写被删除：模型看过的转写消失了，发一次简短的撤回块。
- **证据**：`src/agent/__tests__/liveContextRuntime.test.ts` 用真实 `PineAgentRuntime` 对本地 OpenAI 兼容 mock provider 连续发 5 个回合（新内容、改名、无新内容、关闭后重开会话），断言每个请求的非 messages 字段（含 tools）与上一请求逐字节相同，且上一请求的全部 messages 是下一请求的逐字节前缀；另一个用例断言有无转写的会话发出的 system 消息和 tools 逐字节相同。

### 7.2 `live_context` 通知

- **数据来源**：agent 在 utility process，转写在 main。钩子发 host 请求 `{ kind: "live-context", operation: { op: "increment", after } }`，`PineCore` 按会话所在项目调用 `PineHost.liveContext`（桌面端由 `main.ts` 接到 `LiveContextService.agentSource` + `answerLiveContextOperation`）。headless 服务器没有这个钩子，一律当作没有转写。等待上限 1 s（与位置查询相同），超时或出错本回合不注入、游标不动。
- **游标**：每条通知的 `details` 记 `{ cursor: 最后一个 final 段落 id, labels }`。下一次从 `live.session.messages` 里最后一条仍在上下文中的 live 通知取游标，因此重开会话照常续上，不需要另写自定义条目。
- **行**：`[HH:MM:SS] 标签: 文本`。同一说话人相邻的话（间隔 ≤ 2 分钟，与卡片分块一致）合并为一行，用第一句的时间；中日韩文字之间不加空格。标签与卡片一致：没有说话人识别时是 `Me (microphone)` / `Others (system audio)`；有时是用户起的名字或 `Speaker N`，加来源，先经 Pine 的别名、再经用户合并解析；还不知道是谁为 `Unknown speaker (…)`。回声段在同时采集系统音频时直接丢弃（系统音频里已有原话），只有麦克风时才保留并标 `[echo of system audio]`。转写文本里的 `</live_context>` 会被改写，不能提前闭合标签。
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

- **一个静态工具**：`live_context_capture`，参数 `{ action: "start" | "pause" | "resume" | "stop", sources?, language?, identify_speakers? }`，后三个只对 start 有意义。和 `read_live_transcript` 一样在每个普通会话里定义且始终激活，名字、描述、参数（语言枚举取自 `LIVE_CONTEXT_LOCALES`）都是常量，不随平台、采集状态或批准模式变化，因此不影响 §7.1 的前缀缓存。不可用的平台照样有这个工具，调用时返回原因。
- **为什么不并入 `ui_workbench_*`**：那组工具只调整布局，不经批准、不经 host 往返，面板枚举也只含智能体面板；把一个会开麦克风的操作塞进去会让批准规则和参数定义都变得含混，并且要改动已有工具的定义。开始采集需要的是批准卡片和 main 的状态检查，打开卡片只是它的一个效果。读转写（`read_live_transcript`）无副作用、调用频繁，也保持独立。
- **开始要经过批准（YOLO 除外）**：流程是 `plan-start`（main 计算默认值并检查状态）→ Pine 的批准卡片 → `start`。批准直接走 `requestUserApproval`，不经过 gate 或审批模型，所以 Let Me Review、Auto Approve、Autonomous Work 下都同样询问，YOLO 下直接开始；侧边对话一律拒绝；自动化运行没有这个工具。卡片标题“Pine 想在这个对话里开始实时上下文”，列出来源、语言（按界面语言显示语言名）、识别说话人开/关，主按钮为“开始”。微信等不渲染结构化卡片的地方退回到 subject 文本（`Live Context: microphone and system audio, zh-CN, speaker labels off`）。用户拒绝时什么都不开始，工具返回错误。
- **默认值**（main 计算，智能体给出的参数优先）：来源取本次运行 Pine 里上一次采集的选择，否则麦克风 + 系统音频；语言取上一次的选择，否则界面语言（映射到支持的语言，如 `ko` → `ko-KR`，不支持时 `en-US`）；识别说话人取上一次的选择，否则关，本构建不支持时一律关。上一次的选择只记在内存里，和卡片一样不持久化。
- **只管自己的对话**：另一个对话正在采集时，start / pause / resume / stop 都返回 “Another conversation is capturing…”，不接管、不停止它，也不弹批准卡片。本对话已经在采集时 start 直接返回当前状态，不再询问。本对话没有采集时 pause / resume / stop 返回 “isn't capturing in this conversation”。暂停、继续、停止只会让采集变少，不需要批准。
- **校验**：worker 传来的操作在 main 再用 zod 校验一次（来源枚举、去重、1–2 个；语言必须在 `LIVE_CONTEXT_LOCALES` 中），因为真正打开麦克风的是 main。
- **打开卡片**：批准后、开始前，工具发出 `workbench-command { kind: "open", panel: "live-context", highlight: true }`，卡片显示准备、模型下载、权限提示和控制按钮。
- **结果**：main 开始后最多等 5 秒，直到状态离开“准备中”或出现错误，再把状态交给智能体：`Live Context is listening (microphone and system audio, zh-CN, speaker labels off).` 缺少麦克风权限时（`permission_denied`）结果说明 macOS 拒绝了哪个来源，卡片上的通知会指引到系统设置，智能体请用户允许后再开始；系统音频权限无法读取，仍由卡片的“没有系统音频”提示负责。失败、不可用、别的对话在采集、没有可停止的采集都以工具错误返回，对话里的标记显示为失败。
- **在对话里**：标记显示“正在开始 / 已开始实时上下文”“已暂停”“已继续”“已停止”，与 `read_live_transcript` 同属“实时上下文”一类，图标为音频波形。

## 8. 工作台卡片

- 开始：来源（麦克风 / 系统音频，可多选）、语言（默认取系统语言，中文默认 `zh-CN`）、“识别说话人”开关（默认关；本构建没有说话人库或模型时不显示），下面一行说明成本与准确度（在本机运行、多占一些 CPU、标签晚几秒且可能出错）。
- 说话人：开启后每段转写按说话人切成多行，每行前是彩色圆点 + 来源图标 + 名字（默认“说话人 N”）。点名字弹出菜单：重命名（行内输入框，回车保存、Esc 取消）、合并到另一位说话人。还可能变化的标签半透明；还不确定是谁时显示“?”；同时说话显示“说话人 1 + 说话人 2”；麦克风里的系统音频回声在时间后标“· 系统音频的回声”，正文变淡。降级时控件下方一行提示（“已降级”或“已暂停”，会自动恢复）。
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

### 11.1 说话人识别实测（同一台 Mac：Apple M5 Pro，macOS 27.0.1）

**资源预算**：整条 Live Context 管线（转写 + VAD + 说话人识别，两个来源）在 16 GB 的 Apple Silicon Mac 上额外内存不超过约 1.5 GB；说话人识别增加的 CPU 目标是单核的 10% 以内。实测两个来源同时开启、CoreML 执行时 helper 峰值 RSS 353 MB（不开说话人 22 MB）；转写在系统的语音服务进程里，不计入 helper。

素材：`say` 生成的多人对话（中文 4 人约 65 s 两组、英文 4 人约 50 s，轮次间隔 0.2–0.8 s，含 0.5–0.8 s 重叠）；sherpa-onnx 自带的真人 4 人中文录音 `0-four-speakers-zh.wav`（56 s，参考为 sherpa-onnx 全量离线聚类、已知 4 人的结果）；单人讲课 468 s；3 人会议；以及外放回声场景（系统音频 4 人通话，麦克风收到 0.3 倍、延迟 150 ms 的回声，另有本地 1 人说话）。helper 用 `--file` 输入，结果由 `SourceDiarizer` 回放打分：DER 按 10 ms 帧（含漏检、虚警、混淆，重叠按人计），“词”是单人说话时段里被标对的词时长占比。

| 素材                            | 词（旧方案）   | DER   | 说话人（真值） | 慢路径占比 |
| ------------------------------- | -------------- | ----- | -------------- | ---------- |
| 真人 4 人中文                   | 99.0%（93.7%） | 20.8% | 4（4）         | 59%        |
| `say` 英文 4 人                 | 96.8%（91.9%） | 10.5% | 4（4）         | 65%        |
| `say` 中文 4 人（两个相似女声） | 75.0%（73.1%） | 27.8% | 3（4）         | 58%        |
| `say` 中文 4 人（同引擎合成声） | 69.9%（52.5%） | 33.3% | 3（4）         | 66%        |
| 单人讲课 468 s                  | 98.9%          | 3.1%  | 1（1）         | 53%        |
| 3 人会议                        | 87.2%          | 19.4% | 3（3）         | 76%        |
| 回声场景·系统音频一侧           | 93.6%          | 10.5% | 4（4）         | 65%        |

- 阈值从 0.6/0.4 提到 0.65/0.45 后，会议 DER 23.1% → 19.4%、相似女声 28.6% → 27.8%，其余不变。
- 真人录音的 DER 主要是虚警（17%）：参考只标了离线聚类认定的语音，门控更宽。
- 合成中文压力组的“词”在停止时的重整里从 51.6% 升到 69.9%，其余素材重整前后不变或略好（会议 80.7% → 83.1%）。
- 回声：麦克风里 61% 的通话回声被标为回声，本地 8.6 s 说话没有一处被误标；麦克风一侧仍多出 1 个说话人（未标出的回声）。
- 合成声音彼此远比真人接近，`say` 素材偏悲观；真人录音只有一段，参考也是模型结果。

合成簇测试（`__tests__/liveContextDiarizer.test.ts`，192 维高斯簇，`PINE_DIARIZER_REPORT=1` 打印数字）：本节以上数字是旧聚类方案的。2026-11 重做后（§11.2），模拟器的噪声改按真人录音实测校准（同一声音两条 embedding 余弦约 0.6、远场 0.45，不同声音约 0.15），18 个场景全部通过，新增远场讲课 30 分钟不分裂、未分析的词沿用相邻说话人两项。3 小时会话：原子保持在约 350 个，1717 次重聚类每次约 3 ms，合计约 5 s。

资源（69 s 中文素材 1× 实时喂入，机器空闲，各跑两次取范围；CPU 为 `/usr/bin/time` 的 user+sys / 墙钟，能耗为 `top` 的 energy impact 均值，未用需要 root 的 `powermetrics`）：

|                    | 不开说话人 | CPU 执行（旧默认）   | CoreML 执行（新默认） |
| ------------------ | ---------- | -------------------- | --------------------- |
| helper CPU（单核） | 0.7%       | 3.8–4.2%             | 3.5–3.6%              |
| top CPU 峰值       | 1%         | 7–8%                 | 6%                    |
| energy impact      | 0.66       | 3.42–3.84            | 2.87–3.19             |
| 推理合计           | —          | 2.03–2.20 s（33 窗） | 1.66–1.79 s           |
| 峰值 RSS           | 23 MB      | 208–209 MB           | 289–302 MB            |
| 快路径窗口发出延迟 | —          | 基准 + 25 ms         | 基准 + 8–11 ms        |

扣掉转写本身，说话人识别增加的 CPU 从约 3.3% 降到约 2.9%，能耗约低 15%，推理快约 18%，代价是多约 90 MB，所以默认 CoreML。（之前在机器有负载时测到“开说话人 7.8%”，空闲时是上表的数。）main 侧聚类每段素材合计 8–35 ms，重整 1–11 ms。

峰值 CPU：推理串行、1 线程，任意时刻最多占满一个核（一次约 0.1 s）；预算调度把 30 s 平均限制在 25% 以内。

标签延迟：窗口在其音频结束后很快发出（快路径中位数比最快的窗口晚约 40 ms，慢路径约 15 ms）；加上等待 hop，快路径的标签在说话后 ≤ 1.5 s，慢路径 ≤ 2.5 s，受限流时偶尔再晚约 2 s。新说话人还要等 ≥ 3 s 语音确认，此前显示“?”。由于转写器本身的段落常在说话后 1–10 s 才出现，用户看到的段落几乎总是已带标签。

降级（同一素材 4× 喂入，CPU 执行）：

| 配置                          | 推理   | 窗口 | 峰值 RSS | 词    |
| ----------------------------- | ------ | ---- | -------- | ----- |
| 正常                          | 2.27 s | 33   | 207 MB   | 74.0% |
| 发热 serious / 低电量（2 级） | 1.32 s | 15   | 208 MB   | 75.5% |
| 发热 critical（4 级，暂停）   | 0      | 0    | 166 MB   | —     |

2 级降级省下约 42% 推理，这段素材上准确度没有变差。

**更大的声纹模型**（同一批素材 4× 喂入，各模型分别扫 τ_hi 0.45–0.75 取平均 DER 最好的一档；均为 sherpa-onnx 发布的 ONNX）：

| 模型                                | 平均 DER | 真人 4 人 | 相似女声 | 会议  | 推理（会议） | 峰值 RSS |
| ----------------------------------- | -------- | --------- | -------- | ----- | ------------ | -------- |
| CAM++ zh/en advanced（现用，28 MB） | 19.1%    | 20.8%     | 27.8%    | 19.4% | 3.3 s        | 210 MB   |
| ERes2NetV2 zh-cn（71 MB）           | 22.8%    | 11.5%     | 29.3%    | 36.9% | 11.2 s       | 387 MB   |
| ERes2Net large zh-cn（116 MB）      | 21.2%    | 10.0%     | 33.5%    | 36.9% | 20.6 s       | 506 MB   |
| TitaNet large en（101 MB）          | 20.3%    | 23.1%     | 29.2%    | 20.4% | 6.8 s        | 377 MB   |
| WeSpeaker ResNet293 en（114 MB）    | 49.1%    | 48.0%     | 57.9%    | 36.7% | 54.8 s       | 591 MB   |
| CAM++ zh-cn（28 MB）                | 22.9%¹   | 16.6%     | 28.6%    | 22.6% | 3.6 s        | 210 MB   |

¹ 只测了 τ_hi 0.6。ERes2Net 系列在真人录音上明显更好，但在会议上把 3 人并成 2 人，推理贵 3–6 倍；没有一个整体胜过现用模型，所以不换。另外试过把声纹块从 3 s 加到 4.5 s（相似女声 DER 27.8% → 50.2%，更差）和把储备池从 20 加到 40（无变化），都没有采用。

慢路径占比（53–80%）高于预期：合成素材轮次密、停顿多，讲课的停顿也会触发慢路径。真实会议里同一人连续说话更长，占比应更低；若需要再省电，可放宽快路径的停顿条件。

### 11.2 说话人识别重做（2026-11，真人录音）

**现象**：开发版、只开麦克风、EN (US)、一位老师连续讲课，标签在“说话人 3 / 说话人 1 / 我”之间来回跳；同一句话被切开（“how do we actually” 归说话人 3，“ participate in that process?” 归说话人 1，还带着前导空格）。

**评测**（`apps/desktop/native/live-context/bench/diarization/`，数据不进仓库，见其 README）：helper 以 4× 速度把每段音频当麦克风输入、带打包的模型跑一遍（与 Pine 启动它的参数相同），`replay.ts` 按 `LiveContextService` 的顺序把 JSONL 喂给 `SpeakerSession`，`score.py` 用 pyannote.metrics 打分（±0.25 s collar，计重叠）。素材：单人独白——JFK 莱斯大学演讲（礼堂、掌声）、LibriVox 英文朗读与《论语》中文朗读各 600 s，英文朗读另加合成房间（RT60 0.6 s、15 dB）和远场（RT60 0.9 s、8 dB、笔记本外放频带、±6 dB 起伏），中文朗读加同样的远场，`say` 中英文独白各 300 s；会议——AMI ES2004a 头戴混音与远场、AliMeeting 远场与近场各 300 s、`diar_synth`。独白的参考是 silero VAD 的语音段，所以其 DER 主要是 VAD 分歧（JFK 77% 几乎全是虚警：silero 在 600 s 里只认出 273 s 语音）；独白看的是说话人数、混淆、句内切分和标错词的比例。

**根因**（按影响排序）：

1. **阈值尺度错了**：真人录音里 CAM++ 对 1.5–3 s 语音的同一声音余弦中位数只有 0.60（AMI 头戴）、0.40–0.48（远场）、0.70（干净朗读），不同人 p90 约 0.28；旧方案的 τ_hi/τ_lo（0.65/0.45）和合并门槛（≥ 0.70）是按 `say` 合成声（0.83）调的。结果是同一个人的声音不断进候选、生成新说话人，而定期合并永远够不到门槛；合成簇测试也按 0.8 假设，所以没发现。
2. **停止时的 AHC 只在最后跑、门槛又自适应**：在线 1 人、停止后变 4 人（`en_reading_room`）、2 → 6（`zh_reading_far`）。
3. **硬 cannot-link**：分割偶尔把一个人切成同一窗口里的两个本地说话人，硬约束让他们永远不能合并。
4. **“我”漏出来**：没有任何分析覆盖的词，`label()` 返回空，段落就没有 turns，界面回退显示来源名“我”。helper 的能量门控在远场/安静段跳过很多 hop（`en_reading_far` 跳过 67 个，只有 47 个 embedding），停止时 53.9% 的段落没有标签。
5. **前导空格**：`segmentTurns` 按词的字符偏移切分，前一个词后的空格留在了下一片开头。

**新方案**（§3.4 第 6–12 条）：在线和停止时用同一个全局平均连接重聚类；阈值按真人数据定（0.5）；cannot-link 只在两者明显不像（< 0.6）时生效；新说话人要说够 6 s 且出现两次（或明显是另一个人）；已显示的编号靠投票保持，合并只记别名不重写；每个词都有标签（未分析的沿用相邻说话人，淡色）。

| 素材              | 参考人数 | 旧：人数 停止后/在线 | 旧：DER / 混淆 | 新：人数 | 新：DER / 混淆 | 旧 → 新：首次显示的错词 | 旧 → 新：每 10 分钟句内切分 |
| ----------------- | -------- | -------------------- | -------------- | -------- | -------------- | ----------------------- | --------------------------- |
| `en_reading`      | 1        | 1 / 1                | 0.2 / 0.0      | 1        | 0.2 / 0.0      | 1.0% → 0.0%             | 0 → 0                       |
| `en_reading_room` | 1        | 4 / 1                | 13.1 / 0.7     | 1        | 12.5 / 0.0     | 17.2% → 2.9%            | 0 → 0                       |
| `en_reading_far`  | 1        | 2 / 1                | 80.8 / 0.4     | 1        | 80.4 / 0.0     | 74.7%¹ → 0.9%           | 0 → 0                       |
| `zh_reading`      | 1        | 2 / 1                | 18.1 / 0.5     | 1        | 17.5 / 0.0     | 0.0% → 0.0%             | 0 → 0                       |
| `zh_reading_far`  | 1        | 6 / 2                | 25.9 / 9.8     | 1        | 16.4 / 0.0     | 12.6% → 2.5%            | 6 → 0                       |
| `jfk_lecture`     | 1        | 1 / 1                | 77.0 / 0.0     | 1        | 77.0 / 0.0     | 0.0% → 0.0%             | 0 → 0                       |
| `say_en`          | 1        | 1 / 1                | 0.0 / 0.0      | 1        | 0.0 / 0.0      | 1.3% → 1.3%             | 0 → 0                       |
| `say_zh`          | 1        | 1 / 1                | 0.9 / 0.0      | 1        | 0.9 / 0.0      | 0.0% → 0.0%             | 0 → 0                       |
| `en_meeting`      | 4        | 4 / 4                | 37.0 / 1.0     | 4        | 37.0 / 1.0     | 24.6% → 25.5%           | 4 → 6                       |
| `en_meeting_far`  | 4        | 18 / 10              | 71.8 / 20.8    | 4        | 55.5 / 4.5     | 62.3% → 33.0%           | 4 → 6                       |
| `zh_meeting`      | 4        | 6 / 5                | 50.2 / 7.6     | 4        | 49.3 / 6.7     | 38.5% → 49.6%           | 6 → 6                       |
| `zh_meeting_near` | 4        | 4 / 5                | 16.4 / 3.0     | 4        | 16.4 / 3.0     | 18.1% → 20.4%           | 18 → 22                     |
| `diar_synth`      | 4        | 3 / 3                | 15.9 / 9.1     | 2        | 32.6 / 25.8    | 7.7% → 44.5%            | 0 → 0                       |

¹ 没有标签的词算错：旧方案这一段 53.9% 的段落没有标签（界面显示“我”），新方案为 0。

汇总（旧 → 新）：独白多出的说话人 停止后 10 → 0、在线 1 → 0，每 10 分钟句内切分 0.8 → 0，首次显示的错词 13.3% → 1.0%；会议平均 DER 38.3% → 38.2%、混淆 8.3% → 8.2%，人数误差合计 停止后 17 → 2、在线 9 → 2，会议结束时的错词 21.6% → 15.7%；已定（非淡色）标签之后又变的词时长 2.0% → 1.4%。会议里“首次显示”的错词变高，是因为新说话人在说够 6 s 之前先并到最像的人身上（淡色），稍后才分出来。`diar_synth` 变差：它有两个合成声各说不到 6 s，达不到成为说话人的门槛，这是为独白不分裂付出的代价。main 侧聚类每 10 分钟素材合计 0.1–0.35 s（旧方案 0.05–0.17 s），停止时 ≤ 1 ms。

**比较过、没有采用的方案**：

- **helper 每个 hop 都分割、门控放宽**（1.6× 噪声底、0.002、10%）：会议 DER 38.2 → 37.2，但混淆 8.2 → 9.7、在线错词 15.7% → 19.3%，人数误差 4，推理多约 50%。
- **FluidAudio Sortformer（流式端到端）**：会议明显更好（DER 29.7%、混淆 6.2、人数误差 0、在线错词 12.3%），但独白里 `en_reading_far`、`jfk_lecture`、`zh_reading_far` 各分成 2 人——正是这次要修的问题；另外最多 4 人、helper 多 336–390 MB（模型 230 MB），要引入 FluidAudio 和一个 Rust xcframework。以后可作为“≤ 4 人会议”的选项再评估。
- **pyannote community-1（FluidAudio 离线 VBx）**：之前的 ASR 基准里平均 DER 39.0%，离线、要整段音频，不适合实时。
- **sherpa-onnx 自带的离线聚类**：默认参数同样过分，且只能整段跑。

## 12. 风险与开放问题

- **说话人识别**：相似的声音（同性别、同口音、合成声）仍可能被并成一人（中文相似女声组只分出 3/4）；轮次切换处前后一两个字可能归错；回声检测只覆盖约六成回声，剩余部分会让麦克风一侧多出说话人（需要用户合并）；内存约 +290 MB（CoreML），在 1.5 GB 预算内，其中约 40 MB 是 sherpa-onnx 离线 diarizer 句柄强制多载的一份 CAM++；新说话人要说够约 6 s（通常分两段）才有自己的编号，只说一句的人会一直显示为“?”或并到最像的人身上（`diar_synth` 里两个各说不到 6 s 的合成声就是这样）；重聚类在 main 进程同步运行（3 小时会话每次约 3 ms）；阈值是在 §11.2 这批素材上选的，有过拟合的风险；“大约 N 人”还没有界面入口；麦克风路径、打包后的 Pine.app 和真人多方通话尚未实测。

- **回声/重复**：外放时麦克风会收到系统音频，同一句话可能被两个来源各转写一次。候选：`AVAudioEngine` voice processing（AEC）、耳机提示、或按时间与文本相似度去重。
- **系统录音权限不可查询**：只能用静音推断，误报（确实没在播放）与漏报都可能，需要好的 UI 文案。
- **输出设备切换**：aggregate device 绑定开始时的默认输出设备；中途切到 AirPods 可能断流，v1 需监听 `kAudioHardwarePropertyDefaultOutputDevice` 并重建 tap。
- **多语种混说**：一个 `SpeechTranscriber` 一个 locale；中英混说依赖 `zh-CN` 模型对英文词的处理，效果一般。可考虑 `contextualStrings` 提供术语表。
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
