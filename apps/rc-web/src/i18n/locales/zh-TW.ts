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
  emptyAccountList:
    "還沒有可以連線的電腦。在電腦上的 Pine 中登入同一個 Aldine 帳戶，並在設定 → 遠端控制中開啟「經 Aldine 遠端控制」。也可以掃描配對 QR Code。",
  lastConnected: "上次連線 {date}",
  expired: "QR Code已過期。請在電腦上重新產生。",
  invalid: "這不是有效的 Pine 配對連結。",
  network: "無法連線到訊號服務，請檢查網路後重試。",
  offline:
    "{name} 沒有回應。請確認電腦上的 Pine 正在執行，並已開啟「經 Aldine 遠端控制」。",
  declined: "電腦上拒絕了這次配對。",
  unavailable: "電腦暫時無法接受連線。請確認電腦上的 Pine 已開啟瀏覽器存取。",
  busy: "{name} 正在處理另一個連線請求，或短時間內收到的請求太多。請稍後重試。",
  outdated:
    "{name} 上的 Pine 版本過舊，遠端控制已暫停。在電腦上更新 Pine 後即可重新連線。",
  "signed-out":
    "{name} 上的 Pine 沒有登入 Aldine 帳戶，遠端控制已暫停。在電腦上登入後即可重新連線。",
  failed: "無法與電腦建立連線。請稍後重試。",

  signInLead: "使用 Aldine 帳戶登入，連線你的電腦。",
  signInToPair:
    "登入後會繼續與電腦配對。請使用電腦上 Pine 登入的同一個 Aldine 帳戶。",
  signInExpired: "登入已過期，請重新登入。",
  signInCancelled: "登入已取消。",
  signingIn: "正在前往 Aldine 帳戶…",
  accountUnreachable: "無法連線到 Aldine 帳戶，請檢查網路後重試。",
  signingOut: "正在登出…",
  signOutTitle: "要登出嗎？",
  signOutDescription:
    "這個瀏覽器會中斷連線，並忘記已儲存的電腦。下次登入後，需要在每台電腦上重新允許。",
  compareCode: "請在 {name} 上核對這個數字，一致時點選「允許」。",
  online: "線上",
  notOnline: "離線",
  notConnectedYet: "尚未連線過",
  remoteControlOff: "未開啟遠端控制",
  refreshDevices: "重新整理裝置",
  devicesFailed: "無法載入帳戶中的裝置，請稍後重試。",
  deviceRemoved:
    "這個瀏覽器已從帳戶的裝置中移除，因此已登出。重新登入即可再次使用。",
  tooManyDevices:
    "帳戶的裝置已達上限。請在其他裝置上移除不用的裝置，然後重試。",
  clockWrong: "這台裝置的時間不正確。請校正系統時間後重試。",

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
