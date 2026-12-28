# 账号互联与同步

> 状态：实施基准。类型见 `packages/account-sync/src/types.ts`、`packages/workspace-sync/src/types.ts`、
> `apps/desktop/src/shared/accountSync.ts`。改动接口时先改类型和本文，再通知其他部分。

登录同一个 Aldine Account 的设备能互相看到并连接，设置跟着账号走，工作区可以放到云端、在多台设备间同步。

## 组成

| 部分         | 位置                                                     | 职责                                         |
| ------------ | -------------------------------------------------------- | -------------------------------------------- |
| 设备目录     | tessera `apps/account`                                   | 登录和本账号的设备列表                       |
| 同步服务     | tessera `apps/sync`                                      | 加密后的设置、工作区、账号密钥的锁，变更通知 |
| 连接         | `packages/rc-protocol`、`src/main/remote`、`apps/rc-web` | 设备之间直连，网页端和桌面端都能发起         |
| 客户端与加密 | `packages/account-sync`                                  | `SyncService`、`AccountCipher`、账号密钥     |
| 文件同步     | `packages/workspace-sync`                                | 筛选、扫描、差异、合并、冲突                 |
| 桌面端       | `src/main/sync`、设置页、侧栏                            | 把以上接进 Pine                              |

服务地址都来自配置。没有配置同步服务地址时，Pine 不显示任何同步入口。

## 令牌

访问令牌是 ES256 的 `at+jwt`，按 `aud` 区分服务：设备目录用签发者地址，同步服务用它自己的地址。
Pine 用已有的刷新令牌、带上 `resource` 换取，不要求用户重新登录。服务校验签发者、`aud`、`client_id` 和有效期；
`sub` 是用户。Pine 的客户端是 `pine`，远程控制网页是 `pine-rc`，只有 `openid`，授权码加 PKCE。

## 设备目录

请求带 `Authorization: Bearer`，错误为 `{ "error": { "code", "message" } }`。允许 `pine-rc` 的网页来源跨域访问。

| 请求                      | 结果                                                                |
| ------------------------- | ------------------------------------------------------------------- |
| `GET /api/devices`        | `{ devices: AccountDevice[] }`                                      |
| `PUT /api/devices/:id`    | 登记或更新自己，请求体是 `DeviceRegistration`，回复 `AccountDevice` |
| `DELETE /api/devices/:id` | 从账号移除，204                                                     |

- `:id` 是设备公钥。登记要证明持有私钥：`X-Device-Time` 是毫秒时间，`X-Device-Signature` 是对
  `pine-device/1\n<sub>\n<id>\n<时间>\n<请求体的 SHA-256，base64url>` 的 ECDSA P-256 签名，时间偏差不超过两分钟。
- 每个账号最多 50 台。`lastSeenAt` 由登记刷新；Pine 启动时、远程控制开关变化时以及每 6 小时登记一次。
- 只有开着远程控制的设备带 `host`。`host.room` 是设备自己生成的随机值，关掉再开时更换。
- 设备在线与否由信令判断，不写进目录。

## 同账号连接

1. 发起方从目录读到对方的 `id`（即公钥）和 `host`，加入 `host.room`，发送普通的 offer，不带配对码的 `proof`，
   `kind` 为 `account`。
2. 对方核对签名，再向目录确认发起方的公钥属于同一个账号。不属于就不作回应。
3. 没配对过时，对方显示确认，两边同时显示由双方公钥算出的 6 位数字。正连着这台设备的其他设备也能替它确认。
4. 同意后按扫码配对的方式保存设备和它的房间密钥，以后直接连接，不再确认。

目录或信令被人控制时，数字对不上，也签不出对方的回答。从目录移除设备、退出登录或在对方那里删除配对，都会断开并需要重新确认。
扫码配对保留，配对的网页也必须登录同一个账号。界面始终由被连接的那台 Pine 提供，两边版本可以不同。

## 账号密钥

设置和文件都在设备上加密，服务看不到名称和内容。账号密钥是 32 字节随机数，`AccountCipher` 用 HKDF-SHA-256
从它派生各用途的密钥，加密用 AES-256-GCM，用途写进附加数据，内容不能挪到别处冒充。

- `managed`（默认）：服务用自己的密钥保管账号密钥，交给已登录的设备。忘了也能找回。
- `private`：服务只有“锁”，每把锁都能单独打开同一把账号密钥：
  - 设备：密钥存在系统的安全存储里。
  - passkey：由 PRF 扩展派生。
  - 恢复码：由 Pine 生成，用户自己保存。
- 开启 `private` 前至少要有两把锁，其中一把是恢复码，并让用户输入一次来确认已经存好。
- 开启时换一把新的账号密钥（新的 `keyId`），设置和工作区重新加密上传，旧的随后删除，因为服务见过旧密钥。
- 新设备用 passkey、恢复码，或由已解锁的设备同意（`UnlockRequest`）来打开。
- 工作区在云端运行时，云端机器必须拿到密钥才能工作，界面要说清楚这一点。

## 同步服务

请求带访问令牌，除上传下载外都是 JSON。

| 请求                                                               | 对应的 `SyncService` 方法                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `GET /v1/keys`（没有时 404）、`PUT /v1/keys` `{ state, previous }` | `keys`、`setKeys`；`previous` 不是当前值时 409                   |
| `PUT`、`DELETE /v1/keys/:keyId/locks/:lockId`                      | `addLock`、`removeLock`；最后两把锁不能删                        |
| `GET`、`POST /v1/keys/requests`                                    | `unlockRequests`（`{ requests }`）、`requestUnlock`，15 分钟过期 |
| `GET`、`PUT /v1/keys/requests/:id/answer`                          | `unlockAnswer`（未答 204）、`answerUnlock`，内容 `{ sealedKey }` |
| `GET`、`PATCH /v1/settings` `{ items }`                            | `settings`、`putSettings`                                        |
| `GET`、`POST /v1/workspaces`                                       | `workspaces`（`{ workspaces }`）、`createWorkspace`              |
| `PATCH`、`DELETE /v1/workspaces/:id`                               | `updateWorkspace` `{ info }`、`deleteWorkspace`                  |
| `GET /v1/workspaces/:id/changes?since=N`                           | `changes`                                                        |
| `POST /v1/workspaces/:id/commits` `{ base, changes }`              | `commit`，回复 `CommitResult`，状态码 200                        |
| `POST /v1/workspaces/:id/chunks/missing` `{ chunks }`              | `missingChunks`，回复 `{ chunks }`                               |
| `POST /v1/workspaces/:id/chunks`                                   | `uploadChunks`，204                                              |
| `POST /v1/workspaces/:id/chunks/read` `{ chunks }`                 | `downloadChunks`                                                 |
| `GET /v1/usage`                                                    | `usage`                                                          |
| `GET /v1/events`（WebSocket，令牌在 `Authorization` 里）           | `listen`，每条消息是一个 `SyncEvent`                             |

- 上传和下载的格式：逐块为 1 字节 id 长度、id 的 ASCII、4 字节大端长度、内容。类型 `application/octet-stream`，
  一次最多 `MOST_TRANSFER_BYTES`。下载回复可以少于请求的数量，客户端再取剩下的。
- 设置合并：同一项 `changedAt` 晚的为准，相同时比 `deviceId`。晚于服务器时间的按服务器时间算。
- 提交是原子的，`base` 不等于当前 `head` 时回复 `behind`。`keyId` 不是当前值的写入一律拒绝。
- 被替换和删除的文件保留 30 天，之后清理不再引用的块。上传后没被引用的块一天后清理。
- 状态码：401 令牌无效，403 `not_allowed`（账号未开放同步），413 太大，429 太频繁。
- 日志和错误里不出现名称、内容、密钥或锁。

## 设置同步

每一项单独同步。跟着账号走的：外观、语言、个人资料、模型选择和推理强度、与电脑无关的开关。
留在本机的：API 密钥、代理、麦克风、任何路径、后台运行和保持唤醒、远程控制、通知、窗口布局、只提示一次的标记，
以及会减少询问的开关（例如 YOLO 的确认）。能同步的项目写成一份明确的清单，不在清单里的不上传。
本机没有的模型或提供商，照样保存，但不改变当前可用的选择。

## 工作区同步

**界面里不出现 `.gitignore` 这个词。** 每个工作区单独开启。判断一个文件是否上传，顺序如下：

1. 用户的选择（`SyncChoice`），所有设备共用一份。
2. 一定不上传：`.git`、依赖和缓存目录、系统文件、Office 临时文件、未完成的下载。
3. 要有依据才跳过：`build`、`dist`、`target`、`out` 等，旁边有对应的项目文件时才算生成物。
4. 可能含密码的文件：不上传，并告诉用户。
5. 项目自己的 `.gitignore`。
6. 大于 200 MB 的文件：列出来由用户决定。

拿不准就上传。规则更新只影响还没上传的文件，不会因此删除云端已有的。Pine 不往用户文件夹写任何额外的文件，冲突副本除外。
没有上传的文件只同步名称，在其他设备上显示为“仅在某台设备上”。

三方比较：上次同步的样子、本机、云端。

| 情况                       | 结果                                     |
| -------------------------- | ---------------------------------------- |
| 只有一边改了               | 用改过的                                 |
| 两边改成一样               | 不处理                                   |
| 两边都改了文本，位置不重叠 | 自动合并                                 |
| 其他两边都改了             | 保留两份，副本名带设备名和日期，记为冲突 |
| 一边删除、一边修改         | 保留修改过的                             |

- 写入本机时先写临时文件再改名，写之前再核对一次文件没有被改动；替换和删除的旧版本先移到 Pine 数据目录，保留 30 天。
- 一轮里要删除的文件超过一半且多于 20 个时先停下问用户；文件夹不存在、为空或读不了时，不当作用户删光了文件。
- 只读文件夹只上传。路径按 NFC 比较；在另一个系统上不合法或只差大小写的名称不写入，并告诉用户。
- 不跟随符号链接，不写出文件夹之外的任何位置，云端给的路径一律当作不可信。
- 智能体正在写文件时等它安静下来再扫描。

## 界面

头像上方原来显示更新的那一行同时显示同步状态，一次只显示一件事，顺序为：冲突、错误、空间已满、需要解锁、正在同步、更新。
一切正常时不显示。点开是详情。
