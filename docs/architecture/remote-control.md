# 经 Aldine 远程控制

在 Pine 设置的「远程控制」中开启「经 Aldine 远程控制」，点击「配对新设备」，用设备的相机扫描二维码，或在设备的浏览器中打开配对链接，在电脑上点「允许」后，这台设备即可使用电脑上的 Pine，无需端口转发、账号或公网地址。任何支持 WebRTC 的现代浏览器都可以，手机、平板或另一台电脑均可。设备经[本地网页控制](local-web-control.md)使用 Pine，因此「浏览器访问」也必须开启。

## 组成

```text
设备 rc.aldine.cn ──信令 api.aldine.cn/rc/v1──┐
   │  (Service Worker)                        │
   └──── WebRTC DataChannel（DTLS） ───── 桌面 RemoteHost ── HTTP ──> 本地 web server（127.0.0.1）
```

- `packages/rc-protocol`：配对链接格式、设备密钥、签名握手、房间 id、帧格式、信令客户端和 ICE 收集策略，桌面与设备共用。
- `apps/rc-signal`：信令服务，只转发握手消息，并在双方都在线时签发短期 Cloudflare TURN 凭证。它不读取、不保存、也不验证转发的内容。
- `apps/rc-web`：设备打开的静态页面，部署在 EdgeOne Pages。
- `apps/desktop/src/main/remote/`：`RemoteHost` 管理配对、设备房间和连接；`Tunnel` 把每个 DataChannel 流变成一次对本地 web server 的请求。

Aldine 的服务始终参与握手；数据能直连时直连，否则经 Cloudflare TURN 中转。两种情况下中转方都只能看到密文。

## 信任

- 配对链接（二维码就是它）包含电脑公钥、一次性配对密钥和信令地址，放在 URL 的 `#` 之后，服务器看不到。页面读取后立即从地址栏移除。链接与二维码同样有效期、同样敏感，只应在自己的设备上打开。
- 双方用长期 ECDSA P-256 密钥签名整个 SDP；首次配对额外用配对密钥做 HMAC 证明。设备只接受链接里那把电脑公钥签的回答，电脑只接受已配对设备或持有当前配对密钥的请求，并且每次新配对都要在电脑上弹窗确认。重放的握手会被拒绝。
- 房间 id 由双方共享的密钥派生，信令服务无法把同一设备的不同房间关联起来。
- 内容经 DTLS 加密；TURN 只转发密文。
- 设备私钥在 IndexedDB 中不可导出。电脑密钥在 Pine agent 目录的 `remote-control.json`（权限 `0600`）。
- 隧道替设备设置 Host、Origin 和登录 Cookie，删除设备发来的同名请求头，并去掉响应里的 `Set-Cookie`。设备能做的事与已登录的浏览器相同，不多不少。远程控制的设置通道只存在于桌面 IPC，不在网页白名单里，所以已配对的设备不能再配对其他设备。
- 在设置中移除设备会立即断开它，之后它无法再连接。

已知限制：设备上内嵌的 Pine 与配对页同源。若一台设备配对了多台电脑，其中一台电脑上被篡改的 Pine 在页面打开期间可以借用这台设备的密钥连接另一台。

## 连接

每一方都把全部候选地址放进一次 SDP。浏览器宣布收集完成可能要几十秒，而有用的候选在几十毫秒内就到了，所以有 TURN 时等到中继候选、否则等到 STUN 候选后再等 250 ms，最多 4 秒（`GatherWatch`）。设备每 15 秒发一次 ping，45 秒听不到回应即视为断开；回到前台时自动重连。

设备端 Service Worker 拦截内嵌页面 `/pine/<token>/` 发出的所有请求（包括它启动的 worker），交给持有 DataChannel 的外层页面发送。Pine 的页面可能用相对路径（资源落在 `/pine/<token>/` 下）或根路径（如 `/api/rpc`），转发时去掉前缀。由 Service Worker 合成的响应会继承站点的 CSP，因此 `rc.aldine.cn` 的 CSP 只限制 `frame-ancestors`、`object-src` 和 `base-uri`。

### 账户

远程控制目前不需要账户。用环境变量 `PINE_REMOTE_NEEDS_ACCOUNT=1` 启动 Pine 后，桌面端要登录 Aldine Account 才能使用，与 Octavo 套餐无关；默认值在 `pineCore.ts` 的 `remoteNeedsAccount`。默认开启时，要同时更新 `PINE_UI.md` 和用户文档。打开后：

- `RemoteHost` 的 `signedIn` 读取 `AldineAccount.isSignedIn`，也就是本机保存的登录，不为此发出网络请求。断网、服务端报错都不会改变它；只有用户退出、服务端明确拒绝刷新令牌，或本机的登录文件无法读取时才算未登录。登录在服务端失效后，要到下一次刷新令牌时才会发现。
- 未登录时不能开启，也不能配对。原本已开启的（升级前就开着、退出账户、登录失效）会暂停：断开现有连接、取消配对码，但保留开关、已配对设备和它们的房间；设备的请求得到 `{ type: "unavailable", reason: "signed-out" }`。重新登录后自动恢复。同时版本过旧时，先提示登录。
- 这只是桌面端自己的检查，信令服务不验证账户。
- 无头服务端没有打开浏览器登录的途径，因此没有账户（`PineHost.openExternal`），`signedIn` 不提供，也就不要求登录。

### 版本

设备页面随 main 部署，可能比电脑上的 Pine 新。两者差出一个大版本时，远程控制暂停，更新 Pine 后自动恢复：

- 页面构建时把 `apps/desktop/package.json` 的版本写进 `/version.json`。`RemoteHost` 在启动、开启远程控制、应用检查到更新时以及之后每 30 分钟读取它。
- 判断只在 `shared/remoteCompatibility.ts`：Pine 还在 0.x，次版本号不同就算一个大版本。只有电脑落后于页面时才暂停；电脑比页面新时更新解决不了问题，因此不拦。
- 发版时页面先部署，安装包约 15–20 分钟后才可下载。所以还要求更新源里的版本同样比本机新一个大版本，在那之前远程控制照常可用，不会出现“请更新”却无可更新的情况。
- 暂停时断开现有连接、取消配对码，但保留开关、已配对设备和它们的房间；设备发来的请求得到 `{ type: "unavailable", reason: "outdated" }`，页面据此提示去电脑上更新。不认识 `reason` 的旧页面仍显示“暂时无法接受连接”。
- 任一版本读不到时沿用上一次的结果，首次读不到则不暂停。开发构建、Linux 和无头服务端没有应用内更新，不参与比较。
- 0.29.0 及更早的桌面端不会检查版本，也不会告诉页面自己的版本，照旧可以连接。

无头服务端没有确认配对的界面：配对只能由终端发起（`--pair` 或 `SIGUSR2`），持有终端里链接的设备被直接允许。见[无头服务端](https://docs.aldine.cn/zh/pine/advanced/server/#经-aldine-远程控制)。

## 开发与验证

`PINE_RC_PAGE_ORIGIN` 和 `PINE_RC_SIGNALING` 可以把桌面端指向本地或自建的页面与信令服务。`remote/__tests__/rcHost.test.ts` 用第二个 WebRTC 栈扮演设备，真实走完配对、重连、撤销、大响应和改名；`apps/rc-web` 的说明介绍本地预览和部署。
