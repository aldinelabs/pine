# 发布

版本号以 `apps/desktop/package.json` 为准。发布前在 [`CHANGELOG.zh-CN.md`](../CHANGELOG.zh-CN.md) 和 [`CHANGELOG.md`](../CHANGELOG.md) 中添加同版本、同日期、条目一一对应的章节，然后手动运行 GitHub Actions 的 `release` workflow。预检会拒绝已被使用的版本。

CI 只在手动运行 `release` workflow 时构建并发布 macOS（Apple Silicon / Intel）DMG 与 Windows x64 安装包。

两个 macOS 安装包和它们的补丁默认都在 Intel 机器上生成，因为 GitHub 经常没有空闲的 Apple 芯片机器，任务会一直排队直到被取消。运行 workflow 时取消勾选 `arm64_on_intel` 可以换回 Apple 芯片机器。Intel 机器无法启动 arm64 应用，会跳过“在打包好的应用里加载依赖”这项检查，所以每次发布后在 Apple 芯片 Mac 上补一次：

```sh
node apps/desktop/scripts/verify-package.mjs 解包后的/Pine.app arm64
```

原生组件（`native/*/build`）按源码缓存，源码和 `build-native.mjs` 没变就不重新编译。GitHub 的缓存按分支隔离，只有 `main` 上的缓存能给所有分支用。

Release 正文先中文后英文；应用内更新提示按界面语言显示其中一种。可选的 Cloudflare R2 `latest` 镜像在 [`.pine/release.json`](../.pine/release.json) 中配置，自动更新检查和安装包下载走 `publicBaseUrl`。`update.json` 里的文件地址写 `manifestBaseUrl`（旧域名），因为 0.44.0 及更早的版本只接受它们自带的域名；之后的版本只取路径，从自己的域名下载。旧域名要保留到不再支持这些版本为止。所需的 Secrets 与缓存规则见 [`.github/workflows/release.yml`](../.github/workflows/release.yml)。

## 增量更新

发布时 `deltas` 任务会为最近 10 个支持增量的版本各生成一个补丁（`.pdelta`），和安装包一起放在 R2 的 `releases/v<版本>/` 下，并写进 `update.json` 的 `deltas` 字段。旧客户端不认识这个字段，仍下载完整安装包。

- 客户端按“已安装版本 → 新版本”找补丁：下载、校验 SHA-256，在单独的进程里用已安装的文件还原新版本，再逐个文件校验 SHA-256；macOS 还会检查代码签名。补丁本身不可用或任何一步校验不通过，就改为完整下载。
- 补丁格式见 [`updateDelta.ts`](../apps/desktop/src/main/updateDelta.ts)。改动格式时提高 `DELTA_FORMAT` 和 [`.pine/release.json`](../.pine/release.json) 的 `updates.deltaFormat`：这个文件会随应用打包，发布脚本据此判断某个旧版本能不能用补丁。
- 同时生成 3 个补丁。下载旧安装包失败时会隔一会儿再试，最多试 5 次；某个补丁最终没有生成只会留下警告，不影响发布。
- 最新版本缺补丁时，手动运行 `add-patches` workflow 补上：选平台，先用默认的 dry run 看结果，再关掉它发布。已经发布的补丁不会改动。
- 本地生成并自检一个补丁（需要 Node 24 和 `zstd`；`.dmg` 需要 macOS）：

  ```sh
  node apps/desktop/scripts/create-delta.mjs 旧版.dmg 新版.dmg 输出.pdelta
  ```

- `test-updates` workflow 在 Windows 和 macOS 上用真实打包的两个版本测试完整的更新过程，改动更新器或升级 Electron 后手动运行。
