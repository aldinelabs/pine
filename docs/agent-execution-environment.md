# Agent 执行环境

## 执行与审批

普通 shell 以及 read/edit/write 的实际文件操作使用
`@anthropic-ai/sandbox-runtime@0.0.75`。macOS 使用 zsh/Seatbelt；Windows 使用
PowerShell，以及库提供的专用低权限账户、NTFS ACL 和 WFP 网络隔离后端。Linux 仍失败关闭。
`privileged_bash` / `privileged_powershell` 审批通过后走原生执行器，不添加 Pine 沙箱。
它仍受宿主 OS/TCC/上游沙箱约束，不是 sudo，也不会移除命令自行创建的沙箱。

macOS 每次受限执行启动独立监督进程。Windows 在同一权限快照内复用单个串行监督进程，
权限或项目变化时先释放旧快照再初始化新快照，避免专用沙箱账户同时持有多个项目授权。
审批参数先复制，审批期间修改输入对象不会改变执行的命令。审批拒绝、后端启动失败和
命令退出分开处理；任何失败都不会自动重放到原生环境。监督进程通过独立 FD 返回状态，
命令输出无法伪造它。

### Windows 上用哪个 PowerShell

依次为：电脑上已安装的 PowerShell 7、Pine 自己下载的 PowerShell 7、系统自带的 5.1（`findPowerShell`，见
[`bash-env.ts`](../apps/desktop/src/agent/bash-env.ts)）。

- MSIX 版的 7（来自 Microsoft Store；winget 从 7.6 起默认也装它）按没有安装处理：它只为当前用户注册，沙箱账户无法启动，
  实测别名报 0x80070780，`Program Files\WindowsApps` 里的程序报“拒绝访问”。
  装在用户自己目录里的 7（例如 scoop 默认的位置）也一样，沙箱账户报“拒绝访问”（`isPersonalPowerShell`）。
- 桌面应用每次启动后检查；没有可用的 7 时，在后台从微软的分发地址下载免安装版，核对 SHA-256，解压并实际运行一次，
  再改成正式的文件夹名 `<userData>/powershell/<版本>/`。不加入 PATH。连接中断会续传并稍后重试，
  其他失败等下次启动；期间照常使用已有的版本或 5.1。
- 跟随最新的正式版 7.x，不跟到 8（见 [`pinePowerShellRelease.ts`](../apps/desktop/src/main/pinePowerShellRelease.ts)）。
  版本号来自微软的 `aka.ms/pwsh-buildinfo-stable`；只有出现新版时才向 GitHub API 查它的 SHA-256 和大小，不从下载地址或镜像取。
  查不到时用 [`pinePowerShell.ts`](../apps/desktop/src/agent/pinePowerShell.ts) 里固定的版本，已经装好的照常使用。
  新版装好后旧版先留着，下次启动时删除。
- 时区或系统语言显示可能在中国大陆时（`mayBeInMainlandChina`），先从清华镜像下载；取不到或校验不对就改用微软的地址。
  镜像只保留最新一版。
- 每个会话在打开时选定一个 PowerShell，沙箱执行、原生执行、审批说明和工作区通知共用它。会话中途下载完成或
  另外安装的 7 只影响之后打开的会话，所以通知里的版本与实际程序一致，提示词前缀也不变。只有选定的程序被删除
  时才重新查找，并在下一条消息前更新通知。
- Pine 的数据目录对沙箱账户不可读，因此使用自带的 7 时把它所在的文件夹加进只读授权；文件工具带同样的授权，
  以便继续共用同一个监督进程。

## 给模型的调用约定

模型实际收到的工具选择规则定义在
`apps/desktop/src/agent/system-prompt.ts`；本节记录必须与之保持一致的执行语义。

每次调用前，模型应同时盘点显式资源和隐式资源：cwd、输入输出路径、Git/包管理器
配置、缓存、临时目录、网络、监听器以及 GUI 控制。命令本身位于项目目录内，不代表
它的子进程不会读取用户私有配置或写入宿主缓存。

- 普通 shell 的项目 scratch 与原生执行的宿主临时目录不是同一目录。不要在一个后端的
  `TMPDIR` / `os.tmpdir()` 下创建文件，再交给另一个后端读取。
- 必须跨后端传递的产物使用项目共享文件夹中的明确绝对路径；否则让创建、检查和清理
  留在同一个后端。网络 clone/download 从一开始就走原生执行，避免先用受限 shell 探测
  再切换后端。
- Git、包管理器和其他工具读取的全局配置、缓存也属于命令的访问需求。已知它们在
  共享范围外时直接选择原生执行，或显式指定隔离配置，不要对同一命令盲目重试。
- 权限文字只是诊断线索；明确的 Pine 沙箱拒绝、原生审批拒绝、进程启动失败和命令
  非零退出必须分别处理。命令可能已经产生部分结果时，不得跨后端原样重放。
- shell 解析错误、缺少命令和辅助命令失败不是沙箱拒绝。组合命令时使用明确引用的
  `printf` 分隔标记，不要把 `====`、`==LABEL==` 之类裸 token 当作 shell 命令。

## 默认能力

- 读：共享目录、附件、项目 scratch、系统/应用/工具链运行时树；其他文件默认拒绝。
- 写：read-write 目录及项目 scratch。授权按并集合并；read-only 不覆盖另一个写 grant。
- 网络：默认无域名许可；代理拒绝所有目的地，内核阻止绕过代理的直连。loopback、
  本地监听和 Unix sockets 不开放。网络操作使用显式审批的原生执行。
- 系统服务：macOS 采用 SRT 的受限 Mach 服务集合；Windows 使用专用账户和 WFP；
  不开放 weaker network/nested sandbox 开关。
- 临时存储：`sessionsRoot` 相邻 tmp 下，按 canonical cwd 的 SHA-256 前 24 位划分。
  不再共享整个用户临时目录。SRT 的隐式 `/tmp/claude`、用户日志目录写权限显式拒绝。
- 运行时保护：监督进程依赖树和可执行文件拒绝写入；SRT 的配置/钩子保护继续生效。
  这些文件的修改可能需要原生审批，即使位于项目目录内。

macOS 监督进程自己需要短路径控制 socket，使用系统临时目录下 `pine-srt-*` 的随机私有目录；
Windows 也使用系统临时目录存放一次性控制状态。Windows 文件 worker 对该私有目录仅有
读取权限，监督进程为每次调用生成随机请求文件并在完成后删除；监督进程退出时清理目录。

## 文件工具

Agent 先检查目录授权；具体 access/read/header/mkdir/write 通过受限文件子进程执行。
同一次高层工具调用会合并重复工作：read 的 access、header 和正文复用一次完整读取，
write 的递归建目录与写入在一次 worker 内完成，edit 的 access 与读取复用同一结果。
父目录在检查后被替换为外部 symlink 时，实际系统调用仍受内核约束。
最终文件使用 O_NOFOLLOW，读写要求普通文件且 link count 为 1；写入先检查再 truncate。
读取限制为 64 MiB，并对增长中的文件按流限制，不直接无限 readFile。

文件工具的单次操作有 30 秒限制，支持取消。单次 shell 结束时清理同一进程组的后台
子进程；要启动常驻服务需显式原生执行。超时/取消先 TERM 后 KILL，保留实际退出状态。
输出中的 EPERM 等只作诊断提示，不能证明是哪一层权限拒绝；退出 0 不因打印错误文字
而变为失败，141 不被隐式归零。

## 环境与路径

普通 shell 传入最小环境，保留用户目录和 PATH，并将临时目录、缓存变量指向项目 scratch。
Windows 通过 PowerShell 环境变量设置同样的隔离路径。用户目录/PATH 不隐式授予私有配置权限；原生执行保留宿主环境。

SRT 的字面路径是递归匹配，Pine 通过单字符 glob 编译精确祖先目录规则，允许运行时
发现目录但不开放兄弟文件内容；真实测试覆盖 Bun heredoc、空格/中文路径和兄弟文件拒绝。
当前 SRT API 对带 glob 元字符/控制字符的字面路径不能无歧义表示，因此保守拒绝该策略，
提示使用原生审批；不会把用户路径中的 `*` 或 `[]` 当作宽泛授权。

## 已知边界

Windows 文件 worker 存在已知启动开销。2026-09 在 Windows 11 ARM64 / Parallels 的
本地 NTFS 项目实测，热 supervisor 初始化与命令包装均低于 2 ms，但每次 Electron
文件 worker 约需 1.70–1.78 秒；直接 NTFS I/O 与直接 `srt-win exec` 对照明显更快，
因此该延迟不能归因于共享目录，也没有证据表明 PVM 是主要瓶颈。当前合并可把常规
read/write 降为一个 worker、edit 降为两个 worker；要达到亚秒级仍需持久文件 worker。

这是本机路径/网络隔离，不是独立虚拟机或文件系统快照。预先存在的硬链接、并发创建
硬链接、独立进程组、资源耗尽与允许的系统服务仍需要更强隔离方案。文件工具的 link
检查不能等价为整个 shell 的 inode 隔离。其他应用/原生操作主动更改授权目录也不受 Pine
控制。桌面应用使用 ASAR 打包，必须作为独立进程启动的 `srt-win.exe` 会解包到
`app.asar.unpacked`，运行时统一解析该物理路径。Windows 安装包由 `windows-latest` 构建，
CI 同时启动未安装产物并静默安装 Squirrel 包后再次启动验证；沙箱首次使用仍需用户在
设置中批准一次 UAC 安装。Linux 尚未接入。

实现与验证记录见 [沙箱审计](architecture/sandbox-audit.md)。
