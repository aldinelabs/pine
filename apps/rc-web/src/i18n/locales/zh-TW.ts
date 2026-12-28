import type zhCN from "./zh-CN";

export default {
  scanCode: "掃描配對 QR 碼",
  scanDescription:
    "將相機對準 Pine 設定 → 遠端控制中的配對 QR 碼。如果已將 Pine 遠端控制加入主畫面，請在此掃碼，將電腦儲存在此應用程式中。",
  cameraFailed: "無法存取相機。請在瀏覽器或系統設定中允許相機權限，然後重試。",

  pasteLink: "貼上配對連結",
  pairWithLink: "配對",

  title: "Pine 遠端控制",
  unsupported: "這個瀏覽器不支援遠端控制。請使用最新版的 Safari 或 Chrome。",
  starting: "正在啟動…",
  pairing: "正在連線電腦…",
  confirmOnComputer: "請在電腦上點選「允許」。",
  connecting: "正在連線 {name}…",
  handshaking: "正在建立加密連線…",
  computer: "電腦",
  device: "裝置",
  otherComputers: "選擇其他電腦",
  retry: "重試",
  back: "返回",
  reconnect: "重新連線",
  disconnected: "與 {name} 的連線已斷開。",
  forget: "移除",
  forgetTitle: "移除“{name}”？",
  forgetDescription: "這臺裝置將不再能連線它，之後需要重新配對。",
  cancel: "取消",
  emptyList:
    "還沒有配對的電腦。在電腦上開啟 Pine 設定 → 遠端控制，點選「配對新裝置」，然後掃描QR Code或開啟配對連結。",
  lastConnected: "上次連線 {date}",
  expired: "QR Code已過期。請在電腦上重新產生。",
  invalid: "這不是有效的 Pine 配對連結。",
  network: "無法連線到訊號服務，請檢查網路後重試。",
  offline:
    "{name} 沒有回應。請確認電腦上的 Pine 正在執行，並已開啟「經 Aldine 遠端控制」。",
  declined: "電腦上拒絕了這次配對。",
  unavailable: "電腦暫時無法接受連線。請確認電腦上的 Pine 已開啟瀏覽器存取。",
  outdated:
    "{name} 上的 Pine 版本過舊，遠端控制已暫停。在電腦上更新 Pine 後即可重新連線。",
  "signed-out":
    "{name} 上的 Pine 沒有登入 Aldine 帳戶，遠端控制已暫停。在電腦上登入後即可重新連線。",
  failed: "無法與電腦建立連線。請稍後重試。",

  cloudTitle: "Pine 雲端",
  cloudEntry: "不需要開著電腦",
  cloudSignedOut: "使用 Aldine 帳戶登入，開啟雲端的 Pine。",
  cloudSignIn: "使用 Aldine 帳戶登入",
  cloudSignInFailed: "登入沒有完成，請重試。",
  cloudRefused: "這個帳戶還不能使用 Pine 雲端。",
  cloudOtherAccount: "換一個帳戶",
  yourComputers: "我的電腦",
  signOut: "登出",
  cloudStarting: "正在啟動 Pine…",
  cloudOffline: "連線已斷開，正在重新連線…",
  cloudFailed: "Pine 沒能啟動。請稍後重試。",
  cloudEmpty:
    "Octavo 用量已用完，暫時無法在雲端執行 Pine。對話和檔案都會保留。",
  cloudNotReady: "Pine 雲端還沒有準備好。",
  cloudUnreachable: "無法連線到 Pine 雲端，請檢查網路後重試。",
  cloudChecking: "正在查看狀態…",
  cloudAsleep: "休眠中，開啟後自動啟動",
  cloudStopping: "正在儲存並進入休眠…",
  cloudAwake: "執行中",
} satisfies typeof zhCN;
