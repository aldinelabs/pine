# 发送前的图片压缩

每次请求都会把对话里的全部图片重新发一遍，而截图多是几 MB 的 PNG。Pine 只压缩发出去的那一份，会话文件和界面保留原图。

## 组成

| 位置 | 作用 |
| --- | --- |
| `apps/desktop/src/agent/media/outgoing-images.ts` | 包住 `ModelRuntime` 的 `stream` 和 `streamSimple`，所有模型请求都从这里经过；选择格式，按图片哈希缓存结果 |
| `apps/desktop/src/agent/media/image-codec.ts` | 最多 4 个工作线程，空闲 30 秒后退出 |
| `apps/desktop/src/agent/media/image-codec-worker.mts` | 解码、编码；是 `vite.agent.config.ts` 的独立入口 |

## 规则

- 只处理静态 PNG。JPEG 和 WebP 多半已经有损，GIF 和 APNG 可能会动，都原样发送。
- WebP：先无损；仍超过 300 KB 再用质量 90，取两者中较小的。
- JPEG：不超过 300 KB 的 PNG 原样发送，超过的用质量 90，透明处垫白。
- 不改尺寸，免得点错截图里的位置。2000 px 的上限由 pi 在工具结果进入对话时处理。
- 结果不比原图小、图片无法解码或线程无法启动时，发送原图。
- 同一张图每次必须得到相同的字节，否则提示词缓存失效。升级编码器或修改参数会让每个旧对话有一次缓存未命中。

## 编码器

- `@jsquash/webp`：编译成 WebAssembly 的 libwebp，所有平台和架构用同一个文件，不需要原生模块，也不用从 asar 解包。直接加载 SIMD 版本，不随机器切换，输出因此一致。
- PNG 解码和 JPEG 编码用 Photon（`@silvia-odwyer/photon-node`），pi 本来就带着它。它自己只能编码无损 WebP。
- `scripts/verify-package.mjs` 会在打包好的应用里真的压缩一张图。

## 什么时候用 JPEG

只有确知图片由能读 WebP 的服务解码时才用 WebP，否则用 JPEG：

- 提供商自己的文档列出 WebP：[Anthropic](https://platform.claude.com/docs/en/build-with-claude/vision)、[OpenAI](https://developers.openai.com/api/docs/guides/images-vision)、[Gemini](https://ai.google.dev/gemini-api/docs/image-understanding)、[xAI](https://docs.x.ai/docs/guides/image-understanding)、[DeepSeek](https://api-docs.deepseek.com/guides/vision/)、[Kimi](https://platform.kimi.ai/docs/guide/use-kimi-vision-model)、[MiniMax](https://platform.minimax.io/docs/api-reference/text-anthropic-api)、[通义千问](https://www.alibabacloud.com/help/en/model-studio/vision)、[Mistral](https://docs.mistral.ai/resources/known-limitations)、[Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ImageBlock.html)。
- Claude、GPT、Gemini、Grok 只由各自的厂商提供，经 OpenRouter 等中转时也用 WebP。
- 其余用 JPEG：[Z.ai](https://docs.z.ai/api-reference/llm/chat-completion) 只列出 JPEG 和 PNG；开放权重的模型可能运行在任何服务器上，包括没有 WebP 解码器的本地服务器；文档没有写明的提供商也算在内。

提供商的文档补上 WebP 后，把它加进 `WEBP_PROVIDERS`。
