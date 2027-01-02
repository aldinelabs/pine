export default {
  common: {
    manageWithPine: "Pine と一緒に管理",
    back: "戻る",
    downloadFile: "ファイルをダウンロード",
    cancel: "キャンセル",
    close: "閉じる",
    delete: "削除",
    edit: "編集",
    done: "完了",
    help: "ヘルプ",
    save: "保存",
    saving: "保存中",
  },
  intelligentUi: {
    sendUnavailable: "この回答からはメッセージを送信できません。",
    carousel: {
      previous: "前へ",
      next: "次へ",
    },
    image: {
      unsupported:
        "この画像パスには対応していません。絶対パス、~/…、プロジェクトフォルダ内のパス、またはウェブアドレスを使ってください",
      denied: "このファイルはプロジェクトのフォルダ外にあります",
      missing: "画像ファイルが見つかりません",
      failed: "画像を読み込めませんでした",
    },
    datePicker: {
      placeholder: "日付を選択",
    },
    timer: {
      start: "開始",
      pause: "一時停止",
      reset: "リセット",
    },
    flashcard: {
      flip: "クリックで裏返す",
      showFront: "表を表示",
      showBack: "裏を表示",
    },
    rules: {
      required: "必須です",
      email: "有効なメールアドレスを入力してください",
      url: "有効な URL を入力してください",
      numeric: "数値を入力してください",
      min: "{arg} 以上にしてください",
      max: "{arg} 以下にしてください",
      minLength: "{arg} 文字以上で入力してください",
      maxLength: "{arg} 文字以内で入力してください",
      pattern: "形式が正しくありません",
    },
  },
  markdown: {
    copyCode: "コードをコピー",
    copyCodeFailed: "コードをコピーできませんでした",
    imageLoadFailed: "画像を読み込めませんでした",
    externalLinkTitle: "外部リンクを開きますか？",
    externalLinkDescription:
      "確認すると、次の URL が既定のブラウザで開きます：",
    openExternalLink: "リンクを開く",
    externalLinkOpenFailed: "ブラウザでリンクを開けませんでした。",
    fileLinkOpenFailed:
      "このファイルを開けませんでした。プロジェクトのフォルダ外にある可能性があります。",
    imageViewer: {
      open: "{name} を拡大表示",
      untitled: "画像",
      description:
        "拡大した画像です。ツールバーまたは ⌘ または Ctrl + スクロールで拡大縮小、矢印キーで画像を切り替え、Esc または画像の外側をクリックすると閉じます。",
      close: "画像を閉じる",
      controls: "画像のコントロール",
      previous: "前の画像",
      next: "次の画像",
      position: "{index} / {count}",
      fit: "ウインドウに合わせる",
    },
    table: {
      rows: "{total} 行",
      export: "エクスポート",
      exportCsv: "CSV（.csv）",
      exportExcel: "Excel（.xlsx）",
      exportJpg: "画像（.jpg）",
      exportSuccess: "表をエクスポートしました",
      exportFailedTitle: "表をエクスポートできませんでした",
      exportFailedDescription: "もう一度試すか、別の場所に保存してください。",
      exportTooLarge:
        "表が大きすぎて 1 枚の画像にできません。CSV または Excel でエクスポートしてください。",
      search: "行を検索",
      matches: "{total} 行中 {count} 行",
      sortBy: "{column}で並べ替え",
      noMatches: "検索に一致する行はありません。",
    },
  },
  sync: {
    indicator: {
      conflict: "競合しているファイル：{count}",
      full: "クラウドの容量がいっぱいです",
      locked: "ロック解除が必要です",
      settings: "使う設定を選んでください",
      syncing: "同期中",
    },
    problem: {
      "key-untrusted": "同期の確認が必要です",
      "cloud-deleted": "クラウドのコピーが削除されました",
      "many-deletions": "ファイル削除の確認",
      "folder-missing": "プロジェクトのフォルダが見つかりません",
      failed: "同期で問題が発生しました",
      "needs-plan": "現在のプランはプロジェクトを同期できません",
    },
    problemDetail: {
      "key-untrusted":
        "アカウントの鍵が、このデバイスが知っているものと異なります。確認するまで、Pine は何もアップロードしません。",
      "cloud-deleted":
        "別のデバイスで削除されました。このデバイスのファイルはすべて残っています。同期を停止してから、もう一度オンにできます。",
      "many-deletions":
        "一度に多くのファイルが削除されるため、Pine は同期を止めました。意図した削除なら続行し、そうでなければファイルを元に戻してください。",
      "folder-missing":
        "フォルダが移動または名前変更されたか、ディスクが接続されていない可能性があります。元に戻ると自動で再開します。クラウドのファイルには影響ありません。",
      failed: "Pine が自動で再試行します。ファイルに影響はありません。",
      "needs-plan":
        "新しい変更はアップロードされません。クラウドにある内容は引き続きダウンロードと削除ができます。",
    },
    cloud: {
      projects:
        "同期しているプロジェクトはすべてここで開けます。ファイルは最初に開いたときにダウンロードされます。",
      here: "ダウンロード済み",
      download: "ダウンロード",
      notHere: "まだダウンロードしていません",
      openTitle: "「{name}」を開いてファイルをダウンロード",
      unlockNotice:
        "ロックを解除すると、Pine クラウド を動かしているサービスがプロジェクトと設定を読めるようになります。",
      privateOn:
        "プライベートモードはオンで、このマシンはロック解除済みです。そのため Pine クラウド を動かしているサービスはプロジェクトと設定を読めます。プライベートモードはご自分のデバイスで管理してください。",
      privateOff: "プライベートモードはご自分のデバイスでオンにできます。",
      downloading: "プロジェクトのファイルをダウンロードしています。",
      downloadingAmount:
        "プロジェクトのファイルをダウンロードしています：{done} / {total}。",
      checking: "プロジェクトの最新ファイルを取得しています。",
      startsAfter: "ファイルが揃うと、メッセージの処理が始まります。",
      messageProblem: {
        asleep:
          "メッセージの処理が始まる前に Pine クラウド がスリープしました。もう一度送信してください。",
        locked:
          "Pine クラウド はロックされています。「設定 › 同期」で解除してから、もう一度送信してください。",
        files:
          "プロジェクトのファイルをダウンロードできませんでした。もう一度送信すると再試行します。",
      },
    },
    requestProblem: {
      "no-key":
        "アカウントにはまだ暗号化キーがありません。先にご自分のデバイスで同期をオンにしてください。",
      "key-untrusted":
        "先に「設定 › 同期」でアカウントの鍵を確認してください。",
      unfinished:
        "クラウドの内容をまだ暗号化し直しています。完了してからもう一度お試しください。",
      "signed-out": "先に Aldine Account にサインインしてください。",
      offline:
        "同期サービスに接続できません。接続を確認してもう一度お試しください。",
      locked: "先に「設定 › 同期」でこのデバイスのロックを解除してください。",
      full: "クラウドの容量が足りません。クラウドのプロジェクトをいくつか削除してからお試しください。",
      "not-allowed": "このアカウントではまだ同期を利用できません。",
      "wrong-code":
        "コードが正しくありません。確認してもう一度お試しください。",
      failed:
        "うまくいきませんでした。しばらくしてからもう一度お試しください。",
      "needs-plan":
        "ご利用の Octavo プランには、プロジェクトと会話の同期は含まれていません。",
      "plan-to-move":
        "現在のプランはプロジェクトを保存しないため、クラウドのプロジェクトを新しいキーに移せません。先にクラウドから削除するか、プランをアップグレードしてください。",
    },
    details: {
      settingsDescription:
        "アカウントの設定がこのデバイスと異なります。どちらを使うか選ぶと同期が始まります。",
      settingsDecline: "同期しない",
      settingsChoose: "選ぶ",
      review: "確認する",
      title: "同期",
      description: "対応が必要なことと、進行中の同期です。",
      quiet: "すべて同期済みです",
      openSettings: "同期の設定",
      settingsProblem: "設定を同期できませんでした",
      moreRoom: "{plan} プランはより多くの容量があります。",
      fullDescription:
        "新しい変更は今のところアップロードされません。このデバイスのファイルに影響はありません。クラウドのプロジェクトを削除するか、大きなファイルの同期をやめると再開できます。",
      manage: "管理",
      progress: "{done} / {total}",
    },
    phase: {
      idle: "同期済み",
      scanning: "ファイルを確認中",
      syncing: "同期中",
      waiting: "エージェントが一段落したら同期します",
      newKeyHere: "新しい鍵に切り替えています。完了後に同期します",
      newKeyElsewhere:
        "別のデバイスが新しい鍵に切り替えています。完了後に同期します",
      paused: "一時停止中",
      offline: "オフライン（接続後に再開）",
      locked: "ロック中",
      full: "クラウドの容量がいっぱいです",
      error: "同期で問題が発生しました",
    },
    project: {
      makeCloud: "クラウドプロジェクトにする",
      manageCloud: "クラウド同期を管理",
      label: "クラウド同期",
      off: "このプロジェクトのファイルを他のデバイスでも使えます。",
      setUp: "同期を設定",
      setUpTitle: "「{name}」を同期",
      setUpDescription:
        "始める前に、アップロードされる内容を確認しましょう。ファイルはこのデバイスで暗号化されてから、アカウントにアップロードされます。",
      setUpSyncedDescription:
        "始める前に、アップロードされる内容を確認しましょう。他のデバイスでも見られるように、プロジェクトの会話もアップロードされ、クラウドの容量を使います。すべてこのデバイスで暗号化されてから送られます。",
      upload: "アップロード対象",
      stays: "このデバイスに残す",
      amount: "ファイル {count} 件 · {size}",
      allSynced: "すべてのファイルが同期されます",
      skippedTitle: "同期しないファイル",
      skippedDescription: "スイッチをオンにすると、その項目も同期します。",
      syncItem: "「{name}」を同期",
      more: "ほか {count} 件",
      notEnough: "クラウドの残りは {size} で、すべてのファイルは入りません。",
      start: "同期を開始",
      tryAgain: "再試行",
      manageTitle: "「{name}」の同期",
      manageDescription:
        "同じアカウントでサインインしたデバイスは、「設定 › 同期」でこのプロジェクトを追加できます。",
      elsewhere: "他のデバイスにのみあるファイル",
      elsewhereOn: "「{device}」にのみあります",
      stop: "同期を停止",
      stopTitle: "「{name}」の同期を停止しますか？",
      stopDescription:
        "このデバイスのファイルは残ります。クラウドのコピーを残せば他のデバイスは同期を続け、一緒に削除するとすべてのデバイスで停止します。",
      stopOnly: "停止してクラウドのコピーを残す",
      stopAndDelete: "停止してクラウドのコピーを削除",
      allowDeletions: "削除を続ける",
      restoreFiles: "ファイルを元に戻す",
      planTitle: "プロジェクトと会話の同期",
    },
    reason: {
      rebuildable: "作り直せるもの：依存関係、キャッシュ、ビルド結果",
      temporary: "システムファイルと一時ファイル",
      secret: "パスワードや鍵を含む可能性があるもの",
      large: "とても大きなファイル",
      project: "プロジェクト側で保存不要とされているもの",
      chosen: "同期しないように選んだもの",
      unsupported: "リンクや特殊なファイル（同期できません）",
      unreadable: "今は読み取れません（Pine が再試行します）",
      always: "同期するように選んだもの",
    },
    conflict: {
      title: "競合しているファイル",
      both: "このデバイスと「{device}」の両方で変更されました。両方の版がフォルダにあります。",
      deletedHere:
        "このデバイスで削除しましたが、「{device}」で変更されました。",
      deletedThere:
        "「{device}」で削除されましたが、このデバイスで変更しました。",
      otherDevice: "別のデバイス",
      merge: "エージェントに統合させる",
      merging: "エージェントが新しい会話でこのファイルを統合しています",
      keepThis: "このデバイスの版を残す",
      keepOther: "もう一方の版を残す",
      keepBoth: "両方残す",
      keepFile: "ファイルを残す",
      deleteFile: "ファイルを削除",
    },
    files: {
      synced: "同期済み",
      notSynced: "同期しない",
      conflict: "競合あり",
      always: "常に同期",
      never: "同期しない",
    },
  },
  updater: {
    available: "Pine の新しいバージョンがあります",
    title: "Pine を更新しますか？",
    description:
      "Pine {version} が利用できます。更新前に変更内容をご確認ください。",
    download: "アップデートをダウンロード",
    downloading: "アップデートをダウンロード中",
    background: "バックグラウンドでダウンロード",
    preparing: "アップデートを準備しています",
    ready:
      "アップデートの準備ができました。Pine を再起動してインストールを完了します。",
    readyShort: "アップデートの準備完了",
    restart: "再起動してインストール",
    installing: "インストーラを起動中",
    later: "後で",
    failed: "アップデートをインストールできませんでした。",
    keptDownload:
      "ダウンロード済みの部分は保持され、再試行すると続きから再開します。",
    downloadFailed: "アップデートをダウンロードできませんでした。",
    updatedTitle: "Pine を {version} に更新しました",
    updatedDescription: "今回のアップデートの変更点です。",
  },
  preferences: {
    remoteControl: {
      browserAccess: "ブラウザアクセス",
      browserAccessDescription:
        "ブラウザから Pine を使えます。Pine は起動したままにしてください。",
      browserAccessNeedsPassword:
        "オンにするにはアクセスパスワードを設定してください。",
      browserAccessRunning: "{address} で実行中です。",
      password: "アクセスパスワード",
      passwordSet: "ブラウザはこのパスワードでサインインします。",
      passwordNotSet: "パスワードはまだ設定されていません。",
      setPassword: "パスワードを設定",
      changePassword: "パスワードを変更",
      passwordDialogDescription:
        "このパスワードを知っている人は誰でもブラウザから Pine を操作できます。他で使っていないパスワードを設定してください。",
      newPassword: "新しいパスワード",
      confirmPassword: "パスワードを確認",
      passwordTooShort: "{min} 文字以上で入力してください。",
      passwordMismatch: "パスワードが一致しません。",
      changePasswordSignsOut:
        "変更すると、すべてのブラウザがサインアウトされます。",
      passwordSaved: "アクセスパスワードを保存しました",
      requirePassword: "パスワードを必須にする",
      requirePasswordDescription:
        "ブラウザで Pine を使う前にアクセスパスワードの入力が必要になります。",
      requirePasswordOff:
        "オフ。このアドレスに到達できる人は誰でも、サインインなしで Pine を操作できます。",
      disablePasswordTitle: "パスワードをオフにしますか？",
      disablePasswordDescription:
        "Cloudflare Access など、Pine の前段ですでにサインイン認証が行われている場合にのみオフにしてください。",
      disablePasswordRiskControl:
        "Pine のアドレスに到達できる人は誰でも、プロジェクトの閲覧、エージェントの実行、このコンピュータ上でのコマンド実行ができます。",
      disablePasswordRiskLocal:
        "このコンピュータ上のあらゆるプログラムやユーザーが 127.0.0.1 を開き、同じ操作を行えます。",
      disablePasswordRiskLan:
        "LAN アクセスがオンの場合、同じネットワーク上のすべてのデバイスが同じ操作を行えます。",
      disablePasswordAction: "パスワードをオフにする",
      rememberFor: "サインイン状態を保持",
      rememberForDescription:
        "パスワード入力後、ブラウザがサインインしたままになる期間です。",
      remember: {
        session: "ブラウザを閉じるまで",
        "1d": "1 日",
        "7d": "7 日",
        "30d": "30 日",
      },
      lan: "LAN アクセスを許可",
      lanDescription:
        "ネットワーク上の他のデバイスから Pine を開けます。通信は暗号化されない HTTP のため、信頼できるネットワークでのみ使用してください。",
      lanWithoutPassword:
        "パスワードはオフです。オンにすると、同じネットワーク上のどのデバイスもサインインせずに Pine を操作し、このコンピュータでコマンドを実行できます。",
      publicOrigin: "公開アドレス",
      publicOriginDescription:
        "Cloudflare Tunnel などのリバースプロキシやトンネル経由で Pine を公開している場合は、そのアドレスを入力してください。",
      invalidPublicOrigin:
        "https://pine.example.com のように、パスを含まないアドレスを入力してください。",
      port: "ポート",
      portDescription: "変更後は、アクセスリンクを開き直してください。",
      invalidPort: "{min} から {max} までのポートを指定してください。",
      accessLink: "アクセスリンク",
      accessLinkDescription:
        "このコンピュータの 127.0.0.1 で Pine を開きます。",
      copyLink: "リンクをコピー",
      linkCopied: "アクセスリンクをコピーしました",
      open: "ブラウザで開く",
      signOut: "サインイン中のブラウザ",
      signOutDescription: "各ブラウザで再度パスワードの入力が必要になります。",
      signOutAction: "すべてサインアウト",
      signedOut: "すべてのブラウザをサインアウトしました",
    },
    relayRemote: {
      title: "{brand} 経由のリモート操作",
      description:
        "QR コードまたはリンクで任意のデバイスをペアリングできます。ポート転送は不要で、エンドツーエンドで暗号化されます。",
      needsWebAccess:
        "他のデバイスはブラウザアクセス経由で接続します。先に下の「ブラウザアクセス」をオンにしてください。",
      accountTitle: "Aldine Account にサインインすると使えます",
      accountDescription:
        "Aldine 経由のリモート操作には Aldine Account へのサインインが必要です。プランの契約は不要です。",
      accountPausedDescription:
        "Aldine 経由のリモート操作には Aldine Account へのサインインが必要です。プランの契約は不要です。サインインすると自動的に再開し、ペアリング済みのデバイスはそのまま残ります。",
      takenOutTitle: "このコンピュータはデバイス一覧から削除されました",
      takenOutDescription:
        "リモート操作はオフになりました。これまで接続できたデバイスも、もう一度許可が必要です。オンにすると、このコンピュータが再び追加されます。",
      outdatedTitle: "リモート操作は一時停止中です",
      outdatedDescription:
        "このコンピュータの Pine {version} はリモート操作ページ（{page}）より古いため、現在、他のデバイスは Aldine 経由で接続できません。Pine を更新すると自動的に再開します。",
      updatePine: "Pine を更新",
      pair: "デバイスをペアリング",
      pairTitle: "デバイスをペアリング",
      pairDescription:
        "デバイスのカメラでコードを読み取るか、ブラウザでペアリングリンクを開いてください。このコンピュータで確認が求められます。",
      pairBrowserHint:
        "リモート操作にはシステム標準の QR スキャナー（通常はカメラ）と標準ブラウザーを推奨します。ホーム画面に追加した Pine Remote では、アプリ内でコードをスキャンしてコンピューターを保存してください。",
      pairExpires: "コードとリンクは {time} で期限切れになります。",
      pairExpired: "コードの有効期限が切れました。",
      pairAgain: "新しいコード",
      fingerprint: "このコンピュータのフィンガープリント：{fingerprint}",
      pairLink: "ペアリングリンク",
      copyPairLink: "ペアリングリンクをコピー",
      pairLinkCopied: "ペアリングリンクをコピーしました",
      devices: "ペアリング済みデバイス",
      noDevices: "ペアリング済みのデバイスはまだありません。",
      online: "オンライン",
      pairedAt: "{date} にペアリング",
      lastSeenAt: "最終接続 {date}",
      rename: "名前を変更",
      renameTitle: "デバイス名を変更",
      deviceName: "名前",
      remove: "削除",
      removeTitle: "「{name}」を削除しますか？",
      removeDescription:
        "このデバイスは今すぐ切断され、再接続するには再度ペアリングが必要です。",
    },
    octavo: {
      keyGroup: "キー",
      keyUnnamed: "Octavo キー",
      keyUnused:
        "Pine はこのキーを使用しなくなりました。キーはこのコンピュータに保存されたままです。",
      removeKey: "キーを削除",
      removeKeyTitle: "保存済みの Octavo キーを削除しますか？",
      removeKeyDescription:
        "キーはこのコンピュータから削除され、元に戻せません。",
      moveToAccount: {
        title: "Octavo は Aldine Account で使うようになりました",
        description:
          "Pine はキーによる Octavo への接続に対応しなくなり、保存済みのキーは使われません。Aldine Account にサインインすると、Octavo のモデルを引き続き使えます。",
        details:
          "これまでの会話はそのまま残っています。キーで Octavo を使っていた会話は別のモデルに切り替わるため、続ける前にモデルメニューで確認してください。古いキーはこのコンピュータに残っており、「設定 › Octavo」で削除できます。",
      },
      usedOfProjected: "{used} 使用済み、現時点の想定は {projected}",
      resetsOn: "{date}リセット",
      every: "{period}ごと",
      window: "上限の期間：{period}",
      modelsGroup: "利用可能なモデル",
      noModels:
        "モデルはまだありません。「設定 › モデル」でモデルカタログを更新してください。",
      refresh: "更新",
      updatedAt: "{time} に更新",
    },
    aldineAccount: {
      provider: "Octavo (Aldine Account)",
      notSignedIn: "未サインイン",
      signingInShort: "サインイン中…",
      signInQuestion: "Aldine Account にサインインしますか？",
      signInQuestionDescription:
        "ブラウザが開き、そこでサインインします。サインイン後は、キーなしで Octavo のモデルとウェブ検索を使えます。",
      usedShort: "{percent} 使用",
      creditsShort: "クレジット使用中",
      usageCard: {
        projected: "現時点の想定",
        reset: "次回リセット",
      },
      name: "Aldine Account",
      description:
        "サインインすると、Octavo のモデルとウェブ検索をプランで利用できます。キーは不要です。",
      signIn: "サインイン",
      signingIn: "ブラウザでサインインを完了してください。",
      signInOnComputer:
        "Pine を実行しているコンピュータでサインインしてください。",
      signOut: "サインアウト",
      signedOutOffline: "このコンピュータからサインアウトしました",
      signedOutOfflineDescription:
        "Aldine Account に接続できず、サーバー側のサインインを終了できませんでした。アカウントページで終了できます。",
      manageAccount: "アカウントを管理",
      plan: "プラン",
      choose: "{plan} を選ぶ",
      upgrade: "{plan} にアップグレード",
      switchTo: "{plan} に変更",
      stayOn: "{plan} を継続",
      resume: "サブスクリプションを再開",
      currentPlan: "現在のプラン",
      startsOn: "{date} から",
      perMonth: "{price} / 月",
      fullPrice: "通常価格 {price}",
      firstMonthOnly: "割引は初月のみ、以降は {price}",
      firstMonthsOnly: "割引は最初の {count} か月のみ、以降は {price}",
      basicUsage: "毎週の基本利用枠",
      timesFree: "Free の {count} 倍の利用枠",
      valueNote:
        "チャットモデルの公式価格で換算すると、有料プランの利用枠をすべて会話に使った場合の推論の価値はプラン料金を大きく上回ります。画像などの用途は含みません。",
      priceNote:
        "有料プランは毎月自動更新され、いつでも解約できます。請求時の通貨と税金はお住まいの国によって異なり、支払い時に表示されます。",
      changesOn: "{date} に {plan} へ変わります。",
      updating: "プランを更新しています。1 分ほどかかることがあります。",
      pay: "{amount} を支払う",
      chargedNow:
        "保存済みの支払い方法に {amount}（税込）が今すぐ請求されます。",
      notCharged: "今は請求されません。",
      effect: {
        upgrade:
          "これは今月の残り期間の差額です。今週の利用枠は残りの日数分だけ増え、リセット日は変わりません。来週からは {plan} の利用枠をすべて使えます。",
        switchTo:
          "次回の更新までは {current} を利用でき、その後は {plan} になります。",
        stayOn: "{next} への変更は取り消され、引き続き {plan} で更新されます。",
        resume:
          "サブスクリプションが再開され、{date} から {plan} として再び自動更新されます。",
      },
      manageSubscription: "サブスクリプションを管理",
      renewsOn: "{date} に更新されます。",
      endsOn: "{date} に終了し、その後は Free プランになります。",
      pastDue:
        "前回の支払いに失敗しました。プランを継続するには支払い方法を更新してください。",
      restorePaid:
        "有料プランは現在有効ではありません。「サブスクリプションを管理」から再開できます。",
      paused: "サブスクリプションは一時停止中です。",
      month: "月間の利用枠",
      week: "週間の利用枠",
      used: "{percent} 使用済み",
      limitReached: "この利用枠を使い切りました。",
      credits: "利用クレジット",
      creditsLeft: "残りのクレジット",
      creditsLeftCount: "残り {count} クレジット",
      creditsExpiring: "次に失効：{count} クレジット（{date}）",
      creditsNote:
        "サブスクリプション不要の買い切りです。毎週の利用枠を使い切ると自動的に使われ、購入から 1 年が過ぎると失効します。請求時の通貨と税金はお住まいの国や地域によって異なり、支払い時に表示されます。",
      creditPack: "{count} クレジット",
      buy: "購入",
      buyPack: "{count} クレジットを購入",
      creditsInUse: "クレジットを使用中です。",
      testModels: "テストモデル",
      oneTimeLimit: "1 回限りの上限（リセットなし）",
      testModelsDescription:
        "お使いのアカウントに公開されている試用中のモデルです。モデルごとに上限があり、プランの利用枠もクレジットも使いません。",
      breakdown: "使用済み分の内訳",
      usageKind: {
        chat: "会話",
        image: "画像",
        video: "動画",
        decisions: "Decisions",
        search: "ウェブ検索",
        extract: "ウェブページの読み取り",
        transcription: "ライブ文字起こし",
        other: "その他",
      },
      pageDone: "サインインしました",
      pageDoneDescription: "このページを閉じて Pine に戻ってください。",
      pageFailed: "サインインできませんでした",
      pageFailedDescription: "Pine に戻って、もう一度サインインしてください。",
      trial: {
        badge: "お試し中",
        active:
          "{date} までお試し中です。その後は Free プランになり、料金はかかりません。",
        available:
          "{plan} を {days} 日間お試しいただけます。Octavo に最初のメッセージを送ると始まります。開始期限は {date} です。",
        review:
          "お試しには、まずこちらでの確認が必要です。お客様の操作は必要ありません。",
        allowanceEnds: "{date} にお試しとともに終了",
        endsNow:
          "登録するとお試しはすぐに終了し、残りの日数は加算されません。料金はすぐに請求されます。",
        isLost:
          "お試しはまだ始まっていません。登録すると、お試しは利用できなくなります。料金はすぐに請求されます。",
        continue: "支払いに進む",
      },
      referrals: {
        title: "友だちを招待",
        limited: "期間限定",
        fullRules: "すべてのルールを見る",
        link: "招待リンク",
        create: "招待リンクを作成",
        copy: "リンクをコピー",
        copied: "招待リンクをコピーしました",
        linkOff: "このリンクは現在使えないため、共有しないでください。",
        stopped:
          "現在、新しい招待は受け付けていません。友だちが始めたお試しと、獲得済みの特典は引き続き有効です。",
        given: "受け取ったクレジット",
        pending: "受け取り予定のクレジット",
        places: "利用特典の残り回数",
        placesReset: "{date} にすべて元に戻ります。",
        noPlaces: "リンクは引き続き使え、友だちもお試しを利用できます。",
        friend: "友だち {number}",
        showAll: "すべて表示（{count}）",
        privacy:
          "友だちは番号だけで表示されます。名前、メールアドレス、アカウントは表示されません。",
        state: {
          joined: "登録済み、お試しは未開始",
          expired: "期限内にお試しを開始しませんでした",
          trial: "Octavo をお試し中",
          missed: "利用日数が条件に届きませんでした",
          used: "Octavo を利用しました",
          paid: "プランに登録しました",
          done: "完了",
          refunded: "支払いが返金されました",
          review: "確認中",
        },
        step: { used: "利用", paid: "登録" },
        reward: {
          granted: "{credits}を受け取り済み、{date} まで有効",
          grantedNoDate: "{credits}を受け取り済み",
          pending: "{date} に{credits}を受け取り予定",
          pendingNoDate: "{credits}を受け取り予定",
          review: "{credits}を確認中",
          none: {
            no_place: "上限に達したため、クレジットはありません",
            paused: "特典の一時停止中のため、クレジットはありません",
            declined: "クレジットはありません",
            refunded: "返金されたため、クレジットはありません",
          },
        },
      },
      problem: {
        timeout:
          "時間内にサインインが完了しませんでした。もう一度お試しください。",
        denied: "ブラウザでサインインが拒否されました。",
        unreachable:
          "Aldine Account または Octavo に接続できません。インターネット接続を確認して、もう一度お試しください。",
        "invalid-response":
          "応答を確認できなかったため、Pine は使用しませんでした。しばらくしてからもう一度お試しください。",
        "signed-out":
          "サインインの有効期限が切れました。もう一度サインインしてください。",
        "no-secure-storage":
          "このシステムにはサインイン情報を安全に保存する場所がないため、サインインできません。",
        blocked: "Octavo はこのアカウントのアクセスを停止しています。",
        "plan-closed":
          "Free は現在、新しいアカウントの受け付けを停止しています。有料プランまたは利用クレジットならすぐに始められます。",
        "no-access":
          "このサインインには Octavo が含まれていません。サインアウトしてから、もう一度サインインしてください。",
        "already-subscribed":
          "このアカウントにはすでにサブスクリプションがあります。「サブスクリプションを管理」でプランを変更してください。",
        "payment-failed":
          "支払いが拒否されたため、プランは変わっていません。「サブスクリプションを管理」で支払い方法を変更してから、もう一度お試しください。",
        "plan-change-unavailable":
          "現在はプランを変更できません。後でもう一度試すか、「サブスクリプションを管理」を確認してください。",
        "plan-change-unknown":
          "応答がなかったため、変更が完了したかどうか Pine には分かりません。もう一度試す前に、ここで現在のプランを確認してください。",
        "referrals-closed":
          "現在、このアカウントから友だちを招待することはできません。",
        failed: "問題が発生しました。もう一度お試しください。",
      },
      requestProblem: {
        signed_out:
          "Aldine Account のサインインの有効期限が切れました。「設定 › Octavo」でもう一度サインインしてください。",
        account_unreachable:
          "Aldine Account に接続できません。インターネット接続を確認して、もう一度お試しください。",
        invalid_token:
          "Octavo がこのサインインを受け付けませんでした。「設定 › Octavo」で Aldine Account にもう一度サインインしてください。",
        insufficient_scope:
          "このサインインには Octavo が含まれていません。「設定 › Octavo」で Aldine Account からサインアウトし、もう一度サインインしてください。",
        account_blocked:
          "Octavo はこの Aldine Account のアクセスを停止しています。",
        plan_closed:
          "Octavo Free は現在、新しいアカウントの受け付けを停止しています。「設定 › Octavo」から 有料プランまたは利用クレジットですぐに始められます。",
        invalid_request: "Octavo はこのリクエストを受け付けられませんでした。",
        context_length_exceeded:
          "この会話はモデルには長すぎます。コンテキストを圧縮するか、コンテキストウィンドウがより大きいモデルを選んでください。",
        model_not_found:
          "このモデルはお使いの Aldine Account では利用できません。別のモデルを選んでください。",
        already_subscribed:
          "この Aldine Account にはすでに Octavo の有料プランがあります。",
        usage_limit_reached: "Octavo の利用枠を使い切りました。",
        model_limit_reached:
          "このテストモデルの上限に達しました。ほかのモデルは引き続き使えます。",
        rate_limited:
          "Octavo は現在混み合っています。しばらくしてからもう一度お試しください。",
        upstream_error:
          "モデルプロバイダが Octavo にエラーを返しました。もう一度お試しください。",
        unavailable:
          "Octavo は現在利用できません。しばらくしてからもう一度お試しください。",
        model_needs_plan:
          "このモデルには Octavo {plan} 以上のプランが必要です。「設定 › Octavo」でプランを変更するか、別のモデルを選んでください。",
      },
      viewPlans: "プランを見る",
    },
    piProviders: {
      group: "Pi のプロバイダー（CC Switch）",
      groupInMenu: "Pi のプロバイダー",
      title: "Pi のプロバイダーを使う",
      description:
        "Pi または CC Switch で設定した、Pi の models.json にあるプロバイダーを追加します。Pine はファイルを読み取って変更に追従するだけです。これらのプロバイダーは Pi または CC Switch で編集してください。",
      file: "Pi のモデルファイル",
      count: "{count} 個のプロバイダーを追加済み",
      off: "オフです。オンにするとこれらのプロバイダーを追加します。",
      notFound:
        "ここにはまだ models.json がありません。ファイルが作成されると Pine がプロバイダーを追加します。",
      skipped: "{key} をスキップ：{reason}",
      reveal: "フォルダーで表示",
      choose: "フォルダーを選択…",
      useDefault: "既定のフォルダーを使う",
      reason: {
        commandValue:
          "キーまたはヘッダーがコマンドを実行するため（Pine は実行しません）",
        noModels: "モデルが記載されていません",
        missingBaseUrl: "ベース URL がありません",
        missingApi: "API の種類がないか、サポートされていません",
        conflict: "同じ ID のプロバイダーが Pine にすでにあります",
        invalid: "設定が無効です",
      },
      error: {
        tooLarge:
          "models.json が 1 MB を超えているため、Pine は読み取りませんでした。",
        invalidJson: "models.json が有効な JSON ではありません。",
        unreadable: "Pine は models.json を読み取れませんでした。",
      },
    },
    remoteKeepAwake: {
      title: "リモート操作がオンの間はスリープしない",
      description:
        "ブラウザアクセスがオン、または WeChat がタスクを受け付けている間に有効です。蓋を閉じるとスリープします。",
      idle: "現在オンのリモート操作はないため、通常どおりスリープします。",
    },
    wechatRemote: {
      title: "WeChat",
      description: "WeChat から ClawBot 経由で Pine にタスクを送信。",
      notConnected: "WeChat アカウントは接続されていません。",
      connect: "WeChat を接続",
      connectTitle: "WeChat を接続",
      phaseStarting: "コードを取得しています…",
      phaseQr: "スマートフォンの WeChat でコードをスキャンしてください。",
      phaseScanned: "スキャンしました。スマートフォンで確認してください。",
      phaseVerifyCode:
        "スマートフォンの WeChat に表示された確認コードを入力してください。",
      phaseConfirming: "確認しています…",
      verifyCode: "確認コード",
      verifyRetry: "コードが受け付けられませんでした。もう一度お試しください。",
      submit: "送信",
      pairingInstructions:
        "WeChat でボットに任意のメッセージ（ドット 1 つで十分です）を送ってください。6 桁のコードが返信されるので、ここに入力してください。",
      pairingCode: "6 桁のコード",
      pairingWaiting: "WeChat からのメッセージを待っています…",
      pairingSent: "コードを WeChat に送りました。",
      attemptsLeft: "残り回数：{count}",
      expires: "{time} で期限切れになります。",
      expired: "コードの期限が切れました。",
      tryAgain: "再試行",
      account: "WeChat アカウント {digest}",
      connectedAt: "{date} に接続",
      statusOnline: "オンライン",
      statusConnecting: "接続中",
      statusRetrying: "再試行中",
      statusReauth: "再スキャンが必要",
      statusPaused: "一時停止中",
      receive: "WeChat からタスクを受け取る",
      receiveDescription:
        "オフの間、Pine は WeChat からのメッセージを無視します。再びオンにできるのはこのコンピュータだけです。",
      scanAgain: "再スキャン",
      disconnect: "切断",
      disconnectTitle: "WeChat を切断しますか？",
      disconnectDescription:
        "WeChat だけが保持しているセッションは停止し、WeChat の権限設定は既定値に戻ります。",
      defaultProject: "既定のプロジェクト",
      defaultProjectDescription:
        "WeChat から作成したセッションを開始する場所です。",
      plainTarget: "通常のメッセージの送り先",
      plainTargetDescription:
        "ドットコマンド以外の WeChat メッセージの送り先です。指揮者はどのプロジェクトでもセッションを始めて結果を報告できます。WeChat から .u と .home でも切り替えられます。",
      plainTargetAssistant: "指揮者",
      plainTargetSession: "現在のセッション",
      ceiling: "最も緩い承認モード",
      ceilingDescription:
        "WeChat から操作するセッションは、これより監督の少ないモードでは動きません。",
      yoloWarning:
        "YOLO では、WeChat アカウントに入り込んだ人がこのコンピュータを操作できます。",
      defaultMode: "既定の承認モード",
      defaultModeDescription: "WeChat から作成したセッションのモードです。",
      allowHighRisk: "高リスクの操作を WeChat から承認できるようにする",
      allowHighRiskDescription:
        "サンドボックス外のネイティブ実行と破壊的なコマンド。オフの場合、このコンピュータでのみ承認できます。",
      allowFiles: "WeChat へのファイル送信を許可",
      allowFilesDescription:
        "セッションの成果物（エージェントが提出したファイル）のみ、1 つ 100 MB まで。ファイルは Tencent のサーバーを経由します。",
      notes: "注意事項",
      noteRunning:
        "Pine が実行中で、コンピュータがスリープしていないときだけ使えます。",
      noteTencent: "メッセージは Tencent のサーバーを経由します。",
      noteReadScope:
        "接続したアカウントは、すべてのプロジェクトのセッション名、検索結果、返信を読めます。",
      noteNetwork:
        "プロキシや海外のネットワーク出口はブロックされる場合があります。",
      noteOneComputer:
        "1 つの WeChat アカウントは 1 台のコンピュータにだけ接続できます。",
      noteHelp:
        "WeChat で .help（または .?）を送るとコマンド一覧が表示されます。そのまま送ったテキストは「通常のメッセージの送り先」に届きます。カード 12 を承認するには 批准 12 または .y 12 と返信します。",
      noteStale:
        "送信から 10 分以上たって Pine に届いたタスクは、WeChat で確認するまで実行されません。",
      serverGuide: "サーバーで Pine を実行",
      serverGuideDescription:
        "常時稼働のマシンで動かし、WeChat リモートをいつでも使えるようにします。",
      serverGuideAction: "ドキュメントを見る",
      error: {
        encryptionUnavailable:
          "このコンピュータは WeChat の資格情報を安全に保存できないため、WeChat を接続できません。",
        bindingExpired:
          "確認される前にコードの期限が切れました。もう一度お試しください。",
        bindingBlocked:
          "Tencent が接続を拒否しました。しばらくしてからお試しください。",
        pairingFailed:
          "ペアリングコードが確認されませんでした。もう一度接続してください。",
        bindingFailed:
          "WeChat を接続できませんでした。もう一度お試しください。",
        accountMismatch:
          "別の WeChat アカウントがコードをスキャンしました。別のアカウントを接続するには、先に切断してください。",
        network:
          "Tencent のサーバーに接続できません。ネットワークまたはプロキシを確認してください。",
        settingsReset:
          "WeChat の設定を読み込めなかったため、リセットしました。WeChat リモートは一時停止中です。",
      },
    },
    memory: {
      title: "セッションをまたいで記憶する",
      description:
        "Pine はあなたの好み、決定事項、学んだことをメモとして保存し、以降のセッションに引き継ぎます。メモはこのデバイスにのみ保存されます。サイドバーの{link}で管理できます。",
      descriptionLink: "その他 › メモリ",
      empty: "Pine に何かを覚えるよう頼むと、ここに表示されます。",
      managerTitle: "メモリ",
      managerDescription:
        "Pine がセッションをまたいで保持するメモです。設定 › エージェントでメモリをオフにしていても、ここで確認・修正・削除できます。Pine が読み書きするのはオンのときだけです。",
      editNamed: "{name} を編集",
      scopeProject: "このプロジェクト",
      emptyTitle: "メモリはまだありません",
      refresh: "メモリを再読み込み",
      scopeGlobal: "すべてのプロジェクト",
      unverified: "未確認",
      actions: "{name} の操作",
      editTitle: "メモリを編集",
      summaryLabel: "要約",
      detailsLabel: "詳細",
      verifiedLabel: "確認済み",
      verifiedDescription:
        "未確認のメモリは、事実ではなく確認すべき手がかりとして扱われます。",
      deleteTitle: "メモリ「{name}」を削除しますか？",
      deleteDescription:
        "以降のセッションでは参照されなくなります。この操作は取り消せません。",
      loadFailed: "メモリを読み込めませんでした",
      saveFailed: "メモリを保存できませんでした",
      deleteFailed: "メモリを削除できませんでした",
    },
    toolGroups: {
      description:
        "Pine にできることを選びます。既定ではすべてオンで、変更は次のメッセージから適用されます。",
      loadFailed: "ツールの設定を読み込めませんでした",
      saveFailed: "ツールの設定を保存できませんでした",
      shell: {
        title: "シェルコマンド",
        description:
          "ターミナルコマンドを実行します。承認を得たプロジェクトのサンドボックス外のコマンドや、長時間実行するバックグラウンドタスクも含みます。",
      },
      web: {
        title: "ウェブ検索",
        description: "ウェブを検索し、ページを読み取ります。",
        using: "{service} を使用中です。",
        keyMissing: "使うには API キーを追加してください。",
      },
      computerUse: {
        title: "コンピュータ操作",
        description:
          "タスクに必要なとき、画面を見てアプリやブラウザのタブを操作します。",
      },
      media: {
        title: "画像と動画の生成",
        description: "{link}で選んだモデルで画像や動画を生成します。",
      },
      workbench: {
        title: "成果物とワークベンチ",
        description:
          "結果を成果物として保存し、ファイルをプレビューし、会話の横のワークベンチを整えます。",
      },
      liveContext: {
        title: "ライブコンテキスト",
        description:
          "話されている内容のライブ文字起こしを見て、頼まれたときに聞き取りを始めます。",
      },
      sessions: {
        title: "セッション",
        description:
          "セッションを検索・閲覧・整理し、サブセッションを開始・停止し、メッセージを送ります。",
      },
      projects: {
        title: "プロジェクト",
        description: "プロジェクトを一覧し、承認を得て作成・編集・削除します。",
      },
      skills: {
        title: "スキル",
        description: "スキルを使い、会話の中で作成・編集します。",
      },
      automations: {
        title: "オートメーション",
        description:
          "会話の中で定期実行のオートメーションを作成・編集・実行します。",
      },
      mcp: {
        title: "MCP サーバー",
        description:
          "接続した MCP サーバーのツールを使い、会話の中でサーバーを設定します。",
      },
    },
    projectManagement: {
      title: "プロジェクト",
      description:
        "すべてのプロジェクトと、Pine がデータディレクトリに保持しているそのデータを管理します。プロジェクトのフォルダ自体は変更されません。",
      create: "新規プロジェクト",
      edit: "編集",
      actions: "{name} の操作",
      loading: "使用量を計測中…",
      sessions: "セッション {size}",
      attachments: "添付ファイル {size}",
      temporary: "一時ファイル {size}",
      cache: "検索キャッシュ {size}",
      clearTemporary: "一時ファイルを消去",
      clearAttachments: "添付ファイルを消去…",
      cleared: "{size} を消去しました",
      clearFailed: "データを消去できませんでした",
      loadFailed: "データ使用量を計測できませんでした",
      clearAttachmentsTitle: "「{name}」の添付ファイルを消去しますか？",
      clearAttachmentsDescription:
        "貼り付けた画像や長いテキスト（{size}）が削除されます。これらを参照している過去のメッセージでは、添付ファイルをプレビューできなくなります。",
      clearAttachmentsAction: "添付ファイルを消去",
    },
    title: "Pine 設定",
    description:
      "Pine の外観、使用するモデル、あなたとの連携方法を管理します。",
    open: "Pine 設定を開く",
    sections: {
      general: "一般",
      appearance: "外観",
      models: "モデル",
      octavo: "Octavo",
      sync: "同期",
      agent: "エージェント",
      personalization: "ユーザープロフィール",
      projects: "プロジェクト",
      remote: "リモート操作",
      users: "複数ユーザー",
      about: "情報",
    },
    sync: {
      favoriteModels: "お気に入りのモデル",
      thinkingLevels: "モデルごとの推論の強さ",
      signInTitle: "サインインすると同期できます",
      signInDescription:
        "設定とプロジェクトが Aldine Account に紐づき、どのデバイスでも同じ状態に保たれます。",
      settings: "設定を同期",
      settingsDescription:
        "外観、言語、ユーザープロフィール、モデルの選択、エージェントのスイッチがアカウントに紐づきます。API キー、マイク、プロキシ、フォルダの場所はこのデバイスにだけ残ります。",
      lastSynced: "前回の同期：{time}",
      syncNow: "今すぐ同期",
      choiceTitle: "どちらの設定を使いますか？",
      choiceDescription:
        "アカウントにはすでに設定があり、このデバイスと {count} 件が異なります。選ばなかった方は置き換えられます。",
      choiceChanged: "アカウントの設定の最終変更：{time}",
      useAccount: "アカウントの設定を使う",
      useDevice: "このデバイスの設定を使う",
      cloud: "クラウドのプロジェクト",
      cloudDescription:
        "同期済みのプロジェクトをこのデバイスに追加したり、クラウドのコピーを削除したりできます。このデバイスのプロジェクトを同期するには、そのプロジェクトを編集してください。",
      cloudEmpty: "クラウドにはまだプロジェクトがありません。",
      cloudDetail: "{size} · 更新：{time}",
      onThisDevice: "このデバイスにあります",
      addToDevice: "このデバイスに追加",
      added: "「{name}」を追加しました。ファイルをダウンロードしています。",
      deleteCloud: "クラウドのコピーを削除",
      deleteCloudTitle: "「{name}」のクラウドのコピーを削除しますか？",
      deleteCloudDescription:
        "すべてのデバイスでこのプロジェクトの同期が停止します。各デバイスのファイルは残ります。",
      usage: "クラウドの容量",
      usageAmount: "{limit} 中 {used} を使用",
      private: "プライベートモード",
      privateOff:
        "すべてのデータは暗号化してからアップロードされます。現在は Aldine が鍵を預かっているため、新しいデバイスでもサインインするだけで使えます。プライベートモードでは、あなただけがデータを開けます。",
      privateOn:
        "オンです。下の方法でのみデータを開けます。Aldine には開けません。",
      privateTurnOn: "オンにする",
      privateNeedsSync:
        "プライベートモードを使うには、先に設定の同期をオンにするか、プロジェクトを同期してください。",
      privateNeedsSettings:
        "プライベートモードを使うには、先に設定の同期をオンにしてください。",
      privateOnComputer:
        "プライベートモードとロック解除は、Pine を実行しているコンピュータでのみ操作できます。",
      wizardTitle: "プライベートモードをオンにする",
      wizardIntro:
        "Pine はあなただけが持つ新しい鍵を作り、クラウドの内容を暗号化し直してアップロードします。データが多いと時間がかかります。",
      wizardLoss:
        "復旧コードとロック解除済みのデバイスをすべて失うと、クラウドの内容は誰にも開けなくなります。Aldine にも開けません。",
      wizardCloudRun:
        "プロジェクトをクラウドで実行するときは、そのクラウドのマシンに鍵が渡されます。鍵がなければ動作できないためです。",
      wizardContinue: "続ける",
      codeTitle: "復旧コードを保存",
      codeDescription:
        "パスワードマネージャーに保存するか、紙に書き留めてください。表示されるのは今回だけです。",
      copyCode: "復旧コードをコピー",
      copied: "コピーしました",
      codeSaved: "保存しました",
      confirmTitle: "復旧コードを入力",
      confirmDescription:
        "保存した場所から取り出して一度入力し、あとで見つけられることを確認してください。",
      recoveryCode: "復旧コード",
      reencrypting: "暗号化し直してアップロードしています…",
      privateDone: "プライベートモードをオンにしました",
      locks: "ロック解除の方法",
      lockAdded: "追加：{time}",
      thisDevice: "このデバイス",
      keyTitle: "同期を停止しました。確認が必要です",
      keyMissing:
        "このデバイスではプライベートモードを使っていましたが、同期サービスはアカウントに鍵がないと答えています。",
      keyMissingMeaning:
        "アカウントの同期データを自分で消去した場合は続けられます。心当たりがなければ、まだ続けないでください。クラウドの内容が削除されたか、同期サービスに問題がある可能性があります。",
      keyExposed:
        "アカウントはプライベートモードでしたが、今は Aldine も開ける鍵に変わっています。",
      keyExposedMeaning:
        "別のデバイスで自分が同期を最初からやり直した場合は続けられます。心当たりがなければ、まだ続けないでください。誰かがアカウントにサインインしたか、同期サービスに問題がある可能性があります。",
      keySafe:
        "確認するまで、Pine は何もアップロードしません。このデバイスのファイルと設定はそのまま残っています。",
      keyMine: "自分で行いました…",
      keyCheckAgain: "もう一度確認",
      keyConfirmTitle: "本当に自分で行いましたか？",
      keyMissingConfirm:
        "このデバイスは設定とすべてのプロジェクトの同期を停止します。ファイルは残ります。同期はあとで再びオンにでき、そのときの鍵は Aldine が保管します。自分だけが開けるようにするには、その後プライベートモードをオンにしてください。",
      keyMissingConfirmSettings:
        "このデバイスは設定の同期を停止します。今の設定は残ります。同期はあとで再びオンにでき、そのときの鍵は Aldine が保管します。自分だけが開けるようにするには、その後プライベートモードをオンにしてください。",
      keyExposedConfirm:
        "このデバイスは同期を続け、これからアップロードする内容は Aldine も開けます。自分だけが開けるようにするには、もう一度プライベートモードをオンにしてください。",
      keyMissingAction: "同期を停止",
      keyExposedAction: "同期を続ける",
      keyMissingDone: "同期を停止しました。再びオンにできます。",
      keyExposedDone: "確認しました",
      removeDevice: "デバイスを削除",
      removeDeviceIntro:
        "Pine はそのデバイスに渡さない新しい鍵を作り、クラウドの内容を暗号化し直してアップロードします。データが多いと時間がかかります。ほかのデバイスはロック解除されたままです。",
      removeDeviceCode:
        "現在の復旧コードは使えなくなります。次の手順で新しいコードを表示します。",
      removeDevicePasskeys: "追加済みのパスキーも使えなくなります。",
      removeDeviceKeeps:
        "すでにダウンロードしたファイルはそのデバイスに残り、アカウントにもサインインしたままです。",
      removeDeviceKeepsSettings:
        "すでに同期した設定はそのデバイスに残り、アカウントにもサインインしたままです。",
      removeDeviceDone: "「{name}」を削除しました",
      removeLockTitle: "「{name}」を削除しますか？",
      removeLockDescription:
        "今後この方法ではロックを解除できません。すでに解除済みのデバイスがすぐにロックされるわけではありません。",
      remove: "削除",
      lockedTitle: "このデバイスはロックされています",
      lockedDescription:
        "アカウントはプライベートモードです。復旧コードを入力するか、ロック解除済みのデバイスで許可すると、同期を続けられます。",
      unlock: "ロック解除",
      unlocked: "ロックを解除しました",
      wrongCode:
        "復旧コードが正しくありません。確認してもう一度お試しください。",
      askDevice: "別のデバイスに許可を求める",
      waitingTitle: "別のデバイスでこのコードを入力",
      waitingDescription:
        "ロック解除済みのデバイスで「設定 › 同期」を開くと、このデバイスのリクエストが表示されます。有効期限は 15 分です。",
      passkeyAdd: "パスキーを追加",
      passkeyAddDescription:
        "パスキーでも新しいデバイスのロックを解除できます。ブラウザでページが開くので、表示されたコードをここに現れるリクエストに入力してください。",
      passkeyUnlock: "パスキーでロック解除",
      passkeyWaitingTitle: "ブラウザでこのコードを入力",
      passkeyWaitingDescription:
        "開いたページで、このコードとパスキーが必要です。ロック解除済みのデバイスの「設定 › 同期」でも入力できます。有効期限は 15 分です。",
      refused: "別のデバイスがリクエストを拒否しました。",
      requestTitle: "「{name}」がロック解除を求めています",
      requestDescription:
        "そのデバイスに表示されているコードを入力してください。自分のデバイスでない場合は拒否してください。",
      requestCode: "そのデバイスのコード",
      requestWrongCode:
        "コードが一致しません。もう一方のデバイスの表示を確認してください。",
      approve: "許可",
      refuse: "拒否",
    },
    about: {
      version: "バージョン {version}",
      by: "{brand} 提供",
      tagline:
        "すべての人にもっと多くの可能性をもたらす AI エージェントワークスペース。",
      automaticUpdates: "アップデートを自動でダウンロード",
      automaticUpdatesDescription:
        "新しいバージョンをバックグラウンドでダウンロードします。再起動のタイミングは自分で選べます。",
      downloadFailed: "Pine {version} をダウンロードできませんでした。",
      downloadFailedRetrying:
        "Pine {version} をダウンロードできませんでした。後で自動的に再試行します。",
      checkForUpdates: "アップデートを確認",
      checking: "確認中…",
      upToDate: "Pine は最新です。",
      checkFailed:
        "アップデートを確認できませんでした。しばらくしてからもう一度お試しください。",
      links: "リンク",
      docs: "ドキュメント",
      source: "ソースコード",
      releaseNotes: "リリースノート",
      feedback: "問題を報告",
      license: "ライセンス",
      pineLicense: "GNU Affero 一般公衆利用許諾書 v3.0 以降",
      openSource: "オープンソースソフトウェア",
      openSourceDescription:
        "Pine は以下のオープンソースソフトウェアを使用しています。項目を選ぶとブラウザでプロジェクトページを開きます。",
      search: "名前またはライセンスで検索",
      noResults: "一致する項目はありません。",
      referenced: "移植・同梱しているプロジェクト",
      referencedDescription:
        "Pine が移植したコードと、パッケージとしてはインストールせずに同梱しているコンポーネント、フォント、モデル。",
      packages: "パッケージ（{count}）",
      kinds: {
        code: "移植したコード",
        components: "UI コンポーネント",
        font: "フォント",
        native: "ネイティブライブラリ",
        model: "音声モデル",
      },
      loadFailed: "オープンソースソフトウェアの一覧を読み込めませんでした。",
    },
    groups: {
      language: "インターフェース",
      notifications: "通知",
      system: "システム",
      theme: "テーマ",
      reading: "読みやすさ",
      defaultModel: "デフォルトモデル",
      modelCatalog: "モデルカタログ",
      modelRoles: "専用モデル",
      harness: "動作",
      tools: "ツール",
    },
    sectionsLabel: "設定のセクション",
    search: {
      label: "設定を検索",
      clear: "検索をクリア",
      empty: "一致する設定はありません",
    },
    language: "言語",
    currency: "通貨",
    currencyAuto: "システムに従う（{currency}）",
    currencyDescription:
      "会話のコストとコスト上限の表示に使います。欧州中央銀行の日次レートで換算し、取得できないときは米ドルで表示します。",
    transcriptMode: "会話の表示方法",
    transcriptModeDescription:
      "標準：回答までのエージェントの作業を1つのライブ要約にまとめます。詳細：すべてのステップを順に表示します",
    transcriptModeStandard: "標準",
    transcriptModeVerbose: "詳細",
    showCost: "コストを表示",
    showCostDescription:
      "入力欄左下のコンテキスト使用量の横に会話のコストを表示します",
    swipeGestures: "スワイプ操作",
    swipeGesturesDescription:
      "会話を左右にスワイプするか、モデルや承認モードのボタンの上でスクロールして、モデルと承認モードを切り替えます。オフのときはメニューからのみ切り替えられます。",
    appearance: "カラーモード",
    themeSystem: "システム",
    themeLight: "ライト",
    themeDark: "ダーク",
    defaultColorTheme: "Pine の既定のカラーテーマ",
    defaultColorThemeDescription:
      "既定のテーマとして使用されます。プロジェクトのアクセントカラーが優先されます。",
    networkProxy: {
      title: "プロキシ",
      open: "設定",
      dialogTitle: "プロキシ設定",
      description:
        "モデル、ウェブ検索、リモート MCP サーバー、アップデートなど、Pine 自身の通信の接続方法です。エージェントが実行するコマンドとローカル MCP サーバーには影響しません。",
      modeSystem: "システムに従う",
      modeSystemDescription: "システム設定のプロキシを使い、変更にも追従します",
      modeManual: "手動で設定",
      modeManualDescription: "入力したアドレスを常に使います",
      modeNone: "使用しない",
      modeNoneDescription: "常に直接接続します",
      address: "プロキシのアドレス",
      addressDescription: "HTTP または HTTPS プロキシ（例：127.0.0.1:7890）",
      addressInvalid:
        "http://127.0.0.1:7890 のようなアドレスを入力してください",
      addressProtocol:
        "対応しているのは HTTP と HTTPS のプロキシのみです。多くのプロキシアプリは HTTP ポートも提供しています。",
      addressCredentials:
        "ユーザー名とパスワードが必要なプロキシには対応していません",
      bypass: "直接接続するホスト",
      bypassDescription:
        "カンマで区切ります。サブドメインも含まれます。このコンピューター（localhost）には常に直接接続します。",
      bypassInvalid: "無効なホスト：{hosts}",
      loadFailed: "プロキシ設定を読み込めません",
      saveFailed: "プロキシ設定を保存できません",
    },
    octavoInModelMenu: {
      title: "モデルメニューに Octavo を常に表示",
      description:
        "モデルメニューのお気に入りの後に、Octavo のモデルを常に表示します。オフにすると、お気に入りが 1 つもないときだけ表示します。",
    },
    connectionReports: {
      group: "環境設定",
      title: "匿名の分析データを共有",
      description:
        "1 日 1 回まで、このコンピューターから Octavo のどのアドレスに接続できたかと速さを Octavo に伝え、つながりやすいアドレス選びに役立てます。アカウントや会話のデータは送りません。Octavo は接続から地域（省・州など）と通信事業者を読み取りますが、IP アドレスは保存しません。プロキシ経由の接続は数えません。",
      loadFailed: "分析データの設定を読み込めません",
      saveFailed: "分析データの設定を保存できません",
    },
    quickComposer: "クイックコンポーザー",
    quickComposerDescription:
      "どのアプリでも {shortcut} を押すと、フローティングのコンポーザーから新しい会話を始められます。",
    quickComposerCapture: {
      title: "クイックコンポーザーで使用中のアプリを取り込む",
      description:
        "クイックコンポーザーを開くと、使用中のウィンドウをキャプチャし、選択中のテキストを読み取って、メッセージと一緒に送信します。",
    },
    dictationDevice: {
      title: "音声入力のマイク",
      description:
        "選んだマイクが接続されていないときは、システムのマイクを使います。",
      system: "システムに従う",
      systemNamed: "システムに従う（{name}）",
      notConnected: "{name}（未接続）",
      loadFailed: "マイクの一覧を読み込めませんでした",
    },
    runInBackground: "バックグラウンドで実行を続ける",
    runInBackgroundDescriptionMac:
      "最後のウインドウを閉じても Pine はメニューバーに残り、リモートコントロールとクイックコンポーザーを使えます。終了はメニューバーのアイコンから行います。",
    runInBackgroundDescriptionWindows:
      "最後のウインドウを閉じても Pine は通知領域に残り、リモートコントロールとクイックコンポーザーを使えます。終了はトレイのアイコンから行います。",
    keepAwakeWhileWorking: {
      title: "エージェントの作業中はスリープしない",
      description:
        "席を離れても、自動スリープで作業が中断されません。画面は通常どおりオフになり、蓋を閉じるとスリープします。",
    },
    approximateLocation: "おおよその位置情報を AI と共有",
    approximateLocationDescription:
      "Cloudflare からこのコンピュータのパブリック IP アドレスを取得し、Pine に内蔵された GeoIP データベース（IP Geolocation by DB-IP）でこのデバイス上で市区町村を推定します。AI に渡されるのは市区町村、地域、国のみです。VPN やプロキシを使用していると、位置が不正確になることがあります。",
    completionSignal: "作業完了時の通知",
    completionSignalOff: "オフ",
    completionSignalNotification: "通知",
    completionSignalNotificationSound: "通知とサウンド",
    attentionNotifications: "承認と質問を通知",
    attentionNotificationsDescription:
      "Pine がバックグラウンドにあるとき、ツール呼び出しの承認が必要な場合や Pine から質問がある場合に、システム通知を表示します。承認の通知には「承認」と「拒否」ボタンが付きます。",
    diagnosticLogging: "診断ログ",
    diagnosticLoggingHelp: "診断ログについて",
    diagnosticLoggingDescription:
      "問題の調査に役立てるため、ローカルのエラーとスリープ復帰イベントを記録します。直近 2 つのログを、合計で約 2 MB まで保持します。会話の内容は含まれず、ログが自動的にアップロードされることはありません。オフにすると記録は停止し、既存のログは残ります。",
    contextCompactionStrategy: "コンテキスト圧縮の方針",
    contextCompactionStrategyHelp: "コンテキスト圧縮の方針について",
    contextCompactionStrategyDescription:
      "推奨設定では、コンテキスト使用率が 80% に達した時点で圧縮し、上限は 400K トークンです。",
    contextCompactionPassive: "受動的な圧縮",
    contextCompactionRecommended: "推奨設定を使用",
    contextCompactionRoute: "コンテキスト圧縮の方式",
    contextCompactionRouteHelp: "コンテキスト圧縮の方式について",
    contextCompactionRouteDescription:
      "「モデル」は、現在のモデルに要約を書かせます。「セマンティックアルゴリズム」はモデルを呼び出さず、会話から目標、ファイルの変更、コミット、簡単な経緯を抽出するため、圧縮が速く、トークンも消費しません。",
    contextCompactionRouteModel: "モデル",
    contextCompactionRouteSemantic: "セマンティックアルゴリズム（ベータ）",
    fontSize: "文字サイズ",
    fontSizeDescription:
      "Pine 全体の文字、コントロール、余白を拡大・縮小します。開いているすべてのウインドウに適用されます",
    fontSizeDefault: "{size}%（デフォルト）",
    fontSizeOption: "{size}%",
    monetFont: "Monet フォントファミリー",
    monetFontDescription:
      "返信、セッションタイトル、見出しをセリフ体の読書用フォントで表示します。",
    invertDocuments: "ダークモードでドキュメントを反転",
    invertDocumentsDescription:
      "ダークモードで、PDF やプレゼンテーションなどのドキュメントのページを反転して開きます",
    composerGlow: "作業中の光彩",
    composerGlowDescription:
      "エージェントの作業中、入力欄の枠に沿って流れる光を表示します",
    helpGuides: "図解ガイドのボタン",
    helpGuidesDescription:
      "承認モードのメニューやコンテキスト使用量などに、図解ガイドを開くボタンを表示します",
    setupAssistant: "セットアップアシスタント",
    setupAssistantDescription:
      "モデルの接続、会話のしかた、働き方の設定をもう一度行います",
    setupAssistantRun: "もう一度実行",
    replySuggestions: "返信の提案",
    replySuggestionsDescription:
      "エージェントが回答した後、次のメッセージの候補を入力欄に表示します。Tab キーで採用します。指示最適化モデルを使用します。",
    replySuggestionStyle: "自分のプロンプトの書き方に合わせる",
    replySuggestionStyleDescription:
      "返信の提案を自分の書き方に近づけます。すべてのプロジェクトで最近送信した短いメッセージの一部を参考として指示最適化モデルに送信し、定期的に入れ替えます。",
    startupAnimation: "起動アニメーション",
    startupAnimationDescription:
      "Pine を開くときにロゴのアニメーションを再生します。オフにすると、ウィンドウはフェードインだけで表示されます",
    sidebarVibrancy: "ネイティブのサイドバー素材",
    sidebarVibrancyDescription:
      "macOS ネイティブのサイドバー素材でサイドバーを描画します",
    modelCatalogRefresh: "モデルカタログ",
    modelCatalogRefreshDescription:
      "設定済みプロバイダの最新のモデル一覧を取得します。",
    modelCatalogRefreshAction: "今すぐ更新",
    modelCatalogRefreshing: "更新中…",
    modelCatalogRefreshed: "モデルカタログを更新しました",
    autoApprovalStrategy: "自動承認の経路",
    autoApprovalModel: "モデルによるレビュー",
    autoApprovalDecisions: "判定モデル（ベータ）",
    autoApprovalModelDescription:
      "「自動承認」と「自律作業」は、すべてのレビューでタイトル生成・レビュー用モデルを使用します。",
    autoApprovalDecisionsDescription:
      "Decisions が最初に振り分けます。allow はそのまま実行され、needs_user は確認カードを開きます。拒否された呼び出しや、振り分けが利用できない場合は、タイトル生成・レビュー用モデルが最終判断と理由を示します。「自律作業」ではユーザーに確認しません。",
    decisionsModel: "Decisions 振り分けモデル",
    selectDecisionsModel: "モデルを選択",
    autoApprovalHelp: "自動承認の経路について",
    decisionsSignedOut:
      "この Octavo モデルを使うには Aldine Account にサインインしてください。それまではモデルによるレビューが使用されます。",
    decisionsCredentialMissing:
      "OpenRouter が設定されていません。{link}で認証情報を追加してください。それまではモデルによるレビューが使用されます。",
    utilityModel: "タイトル生成用モデル",
    approvalModel: "承認レビュー用モデル",
    promptRewriteModel: "指示最適化モデル",
    liveTranslationModel: "ライブ翻訳モデル",
    defaultModelUnset: "指定なし",
    defaultModelUnsetDescription:
      "新しいセッションは、前回新しいセッションで選んだモデルで始まります",
    defaultModelSetDescription: "新しいセッションは常にこのモデルで始まります",
    clearDefaultModel: "指定を解除",
    selectUtilityModel: "モデルを選択",
    noUtilityModelSelected: "モデルが選択されていません",
    automaticModel: {
      title: "タイトル生成に従う",
      session: "新しいセッションに従う",
      octavo: "Octavo のおすすめ",
      default: "既定",
    },
    imageModel: "画像生成モデル",
    selectImageModel: "モデルを選択",
    noImageModelSelected: "既定のモデル",
    imageModelUnconfigured:
      "{link}で OpenRouter の API キーを追加するか、OpenAI Codex にサインインすると画像を生成できます。",
    imageModelChatGpt:
      "ChatGPT プランの GPT Image を使います。画像はプランの Codex 使用量から消費されます。公開 API ではなく ChatGPT 独自の経路を使うため、今後のアップデートで調整されることがあります。",
    videoModel: "動画生成モデル",
    selectVideoModel: "モデルを選択",
    noVideoModelSelected: "モデルが選択されていません",
    videoModelUnconfigured:
      "OpenRouter はまだ設定されていません。{link}から API キーを追加してください。",
    webService: {
      addKey: "キーを追加",
      change: "変更",
      dialogTitle: "ウェブ検索を設定",
      service: "サービス",
      apiKey: "API キー",
      enterKey: "{service} API キーを入力",
      keepKey: "キーは追加済みです。空欄のままなら維持されます",
      keySource: "キーは {site} で取得できます。",
      signInForOctavo:
        "Octavo by Aldine を使うには、「設定 › Octavo」で Aldine Account にサインインしてください。",
      octavoAllowance:
        "検索は会話と同じく、プランの利用枠から使われます。キーは不要です。",
    },
    userProfileAddressLabel: "呼び名と代名詞",
    userProfileNicknamePlaceholder: "Pine にどう呼ばれたいですか？",
    userProfileAddressDescription:
      "Pine は適切な場面でこの名前を使い、あなたを三人称で表すとき（代わりに作成する文書やメッセージなど）は選んだ代名詞を使います。",
    userProfilePronounsLabel: "代名詞",
    userProfilePronounsUnspecified: "指定しない",
    userProfilePronounsHe: "彼",
    userProfilePronounsShe: "彼女",
    userProfilePronounsThey: "性別を限定しない（they）",
    userProfilePronounsCustom: "カスタム",
    userProfilePronounsCustomLabel: "カスタム代名詞",
    userProfilePronounsCustomPlaceholder: "使ってほしい代名詞を入力",
    userProfileStyleLabel: "コミュニケーションスタイル",
    userProfileStyleCalm: "落ち着いた専門的な口調",
    userProfileStyleNeutral: "ニュートラル",
    userProfileStyleWarm: "温かく親しみやすい口調",
    userProfileStyleCalmDescription:
      "効率と正確さを重視した簡潔で率直な言葉遣いで、真面目で学術的、協力的なトーンにします。",
    userProfileStyleNeutralDescription:
      "フォーマルすぎず大げさでもない、バランスの取れた自然なトーン。お世辞や誇張のない、率直で誠実な話し方です。",
    userProfileStyleWarmDescription:
      "頼れる親友のように話します。温かく前向きに、必要に応じて気持ちの面でも支えます。",
    userProfileTechLabel: "技術的なバックグラウンド",
    userProfileTechGeneral: "一般ユーザー",
    userProfileTechProfessional: "専門ユーザー",
    userProfileTechGeneralDescription:
      "不要な専門用語を避け、目的に沿った分かりやすい言葉で作業内容を説明し、最も賢明な選択肢を選べるよう手助けし、問題が起きたときは簡単な代替案を提示します。",
    userProfileTechProfessionalDescription:
      "過剰な説明を省き、複雑な技術的詳細を率直に伝え、自分で試行錯誤するユーザーに高度な解決策を示しつつ、最も建設的な道筋を選びます。",
    userProfileWorkStyleLabel: "作業スタイル",
    userProfileWorkStyleCollaborate: "協働",
    userProfileWorkStyleTakeover: "フル委任",
    userProfileWorkStyleCollaborateDescription:
      "作業ファイルを横に開いている前提で、Pine は内容を繰り返さずにセクション・段落・行番号で場所を示し、進捗を共有しながら、重要な判断の前に確認します。",
    userProfileWorkStyleTakeoverDescription:
      "Pine が自らタスクを進め、ファイルの内容に触れるときは該当箇所を引用または要約します。結論や変更はそれだけで理解できるので、ファイルを横に開いて照らし合わせる必要はありません。",
    interactiveAnswers: "インタラクティブな回答",
    interactiveAnswersDescription:
      "必要に応じて、回答に操作可能なチェックリスト、計算機、表、グラフを含めます。",
    interimAnswers: "途中回答",
    interimAnswersDescription:
      "調べものや作業を終える前に、すでに分かっている範囲の暫定的な回答や、解けた部分から先に表示します。",
    userProfileDetailsLabel: "その他の個人情報",
    userProfileDetailsPlaceholder: "例：仕事、興味、好み、現在の目標など",
    userProfileDetailsDescription:
      "これらの情報は、Pine があなたをより深く理解する助けになります。",
    userProfileInstructionsLabel: "カスタム指示",
    userProfileInstructionsPlaceholder:
      "Pine に望む作業のしかたを追加で入力してください…",
    userProfileInstructionsDescription:
      "システムレベルのパーソナライズです。安全ルールと承認ルールは引き続き適用されます。",
  },
  models: {
    current: "現在のモデル",
    favorites: "お気に入り",
    loading: "モデルを読み込み中",
    recent: "最近使用",
    reasoning: "推論の強度",
    reasoningFaster: "速い",
    reasoningSmarter: "賢い",
    picker: {
      title: "モデルを選択",
      description: "設定済みのモデルを検索するか、プロバイダを追加します",
      searchPlaceholder: "プロバイダとモデルを検索…",
      empty: "一致するモデルがありません",
      manageServiceOrModel: "プロバイダとモデルを管理",
      addCustomModel: "カスタムモデルを追加",
      addFavorite: "{model} をお気に入りに追加",
      backToModels: "モデル一覧に戻る",
      browse: "すべてのモデルを参照…",
      contextWindow: "コンテキストウィンドウ：{tokens}",
      decisionsTitle: "Decisions モデルを選択",
      decisionsDescription:
        "承認モデルの前にツール呼び出しを振り分けるモデルを選択します。",
      decisionsSearchPlaceholder: "Decisions モデルを検索",
      decisionsEmpty: "一致する Decisions モデルがありません",
      imageTitle: "画像モデルを選択",
      imageDescription:
        "画像生成の既定モデルを選びます。GPT Image は ChatGPT プランを使用します。",
      imageSearchPlaceholder: "画像モデルを検索…",
      imageEmpty: "一致する画像モデルがありません",
      chatGptImageHint: "ChatGPT プランの最新モデル · Codex 使用量を消費",
      chatGptImageSignIn: "OpenAI Codex にサインインすると使えます",
      videoTitle: "動画モデルを選択",
      videoDescription: "動画モデルを検索し、動画生成の既定モデルを選びます。",
      videoSearchPlaceholder: "動画モデルを検索…",
      retainsData: "提供元がプロンプトと生成結果を一定期間保持します",
      videoEmpty: "一致する動画モデルがありません",
      removeFavorite: "{model} をお気に入りから削除",
      vision: "画像入力",
      editCustomModel: "カスタムモデルを編集",
      deleteCustomModel: "カスタムモデルを削除",
      deleteCustomModelTitle: "{model} を削除しますか？",
      deleteCustomModelDescription:
        "ローカルの models.json ファイルからこのカスタムモデルが削除されます。",
    },
    custom: {
      title: "モデルを追加",
      description:
        "プロバイダを作成するか、すでに使っているプロバイダにモデルを追加します。",
      providerMode: "プロバイダ",
      newProvider: "カスタムプロバイダ",
      existingProvider: "既存のプロバイダ",
      provider: "既存のプロバイダ",
      selectProvider: "プロバイダを選択",
      existingProviderDescription:
        "このプロバイダの既存のエンドポイントと認証情報を使用します。",
      providerName: "プロバイダ名",
      providerNamePlaceholder: "マイローカルプロバイダ",
      providerId: "プロバイダ ID",
      providerIdInvalid:
        "小文字の英字、数字、ドット、ハイフン、アンダースコアを使った有効なプロバイダ ID を入力してください。",
      baseUrl: "ベース URL",
      api: "API 形式",
      apiKey: "API キーまたは値の参照",
      apiKeyPlaceholder: "API キー、$ENV_VAR、またはローカル用のプレースホルダ",
      apiKeyDescription:
        "models.json にローカル保存されます。秘密情報を保存する代わりに $ENV_VAR を使えます。キー不要のローカルサーバーでは任意のプレースホルダを受け付けます。",
      modelName: "モデル名（任意）",
      modelNamePlaceholder: "Pine での表示名",
      modelId: "モデル ID",
      contextWindow: "コンテキストウィンドウ",
      maxTokens: "最大出力トークン数",
      thinkingLevels: "対応する推論レベル",
      thinkingLevelsDescription:
        "このモデルが受け付けるレベルをすべて選択してください。推論に対応しないモデルでは「オフ」のみを選択したままにします。",
      vision: "画像入力",
      visionDescription: "このモデルはテキストと画像を受け付けます。",
      tryAutoFill: "自動入力を試す",
      autoFillDescription:
        "入力したモデル ID を models.dev で検索し、表示名、コンテキストと出力の上限、画像対応、判明している推論機能を入力します。保存前に値を確認してください。",
      save: "モデルを追加",
      editTitle: "カスタムモデルを編集",
      editDescription: "プロバイダを変更せずに、このモデルの設定を更新します。",
      editProviderDescription:
        "モデルの作成後にプロバイダを変更することはできません。",
      editSave: "モデルを保存",
    },
    octavoSetup: {
      name: "Octavo の最適化設定",
      summary:
        "会話、タイトル、承認、画像などを Octavo の推奨モデルに切り替えます。",
      title: "Octavo の最適化設定を適用しますか？",
      description:
        "現在お使いのモデルに代えて、次の Octavo モデルを使用します。あとで「設定 › モデル」から個別に変更できます。",
      later: "今はしない",
      apply: "適用",
      applied: "Octavo の最適化設定を適用しました",
      failed: "一部の設定を適用できませんでした",
      failedDescription:
        "すでに変更されたモデルがある可能性があります。もう一度試すか、「設定 › モデル」で確認してください。",
    },
    tiers: {
      default: "デフォルト",
      light: "軽量",
      flagship: "フラッグシップ",
      test: "テスト",
    },
    thinkingLevels: {
      off: "オフ",
      minimal: "最小",
      low: "低",
      medium: "中",
      high: "高",
      xhigh: "非常に高い",
      max: "最大",
    },
    thinkingLevelWarnings: {
      max: "追加の効果が得られる可能性がありますが、タスクのコストと時間が大幅に増えます。",
      off: "最新のモデルは、推論を有効にした状態で Pine 上で最高の性能を発揮します。どのモデルでも推論を無効にすることはおすすめしません。",
    },
  },
  providers: {
    pi: {
      label: "Pi",
      title: "Pi の models.json から（Pi または CC Switch）",
    },
    connected: "接続済み",
    custom: {
      label: "カスタム",
      edit: "カスタムプロバイダを編集",
      delete: "カスタムプロバイダを削除",
      editTitle: "カスタムプロバイダを編集",
      editDescription:
        "このプロバイダが使用するエンドポイントと認証情報を更新します。",
      idDescription:
        "プロバイダ ID は保存済みのモデル選択で使われるため、変更できません。",
      apiKeyPlaceholder: "現在の値を維持するには空欄のままにします",
      apiKeyDescription:
        "現在のキーまたは値の参照を維持するには、空欄のままにしてください。",
      save: "プロバイダを保存",
      deleteTitle: "{provider} を削除しますか？",
      deleteDescription:
        "ローカルの models.json ファイルから、このプロバイダとそのすべてのカスタムモデルが削除されます。",
      invalidDescription:
        "プロバイダ名と、有効な HTTP または HTTPS の URL を入力してください。",
    },
    disconnect: "{provider} との接続を解除",
    disconnectConfirm: "認証情報を削除して接続を解除",
    disconnectDescription:
      "Pine が保存している {provider} の認証情報を削除し、そのモデルが一時的に使えなくなります。いつでも再接続できます。",
    disconnectTitle: "{provider} との接続を解除しますか？",
    modelCount: "{count} 個のモデル",
    picker: {
      title: "プロバイダを選択",
      description: "Pi 組み込みのプロバイダカタログを検索します",
      searchPlaceholder: "プロバイダを検索…",
      empty: "一致するプロバイダがありません",
      all: "プロバイダ",
    },
    commandCode: {
      sign_in: "ブラウザでサインイン",
      api_key: "API キー",
      finish_in_browser:
        "ブラウザで Command Code へのサインインを完了してください。Pine は自動的に接続します。",
      paste_instead: "または Command Code の API キーを貼り付け",
      enter_key: "Command Code の API キーを入力",
      sign_in_timed_out:
        "Command Code へのサインインがタイムアウトしました。もう一度お試しください。",
      invalid_key:
        "この API キーは Command Code で受け付けられませんでした。キーを確認し、Command Code に接続し直してください。",
      plan_without_api:
        "ご利用の Command Code プランには、Pine に必要な API アクセスが含まれていません。Go プランにはこの権限がないため、Command Code で Provider API を含むプランに変更してから、もう一度お試しください。",
      model_not_in_plan:
        "ご利用の Command Code プランには、このモデルが含まれていません。別のモデルを選ぶか、Command Code でプランを変更してください。",
      access_denied:
        "Command Code がこのリクエストを拒否しました。プランと API キーで許可されている内容を Command Code で確認してください。",
    },
    auth: {
      title: "{provider} に接続",
      method: "認証方法",
      openBrowser: "ブラウザを開く",
      deviceCode: "ブラウザでこのコードを入力してください：",
      chooseOption: "オプションを選択",
      manualCodeDescription:
        "ブラウザに表示された認可コードを貼り付けてください。",
      connected: "プロバイダに接続しました。",
      waiting: "プロバイダを待機中…",
      continue: "続行",
    },
  },
  environments: {
    title: "作業環境",
    approvalMode: "承認モード",
    thisDevice: "このデバイス",
    short: { thisDevice: "ローカル", cloud: "クラウド" },
    cloud: "Pine クラウド",
    anotherDevice: "別のデバイス",
    available: "利用できます",
    checking: "確認中…",
    moveTo: "移動先…",
    moveDescription: "この会話を別のデバイスで続けます。",
    moveFailed: "会話を移動できませんでした",
    opening: "{device} で開いています…",
    openFailed: "{device} で開けませんでした",
    attachmentsLeft: "一部の添付ファイルはこのデバイスに残りました",
    draftHeld:
      "入力する前に別のデバイスを選ぶか、先に文章と添付ファイルを消してください。",
    syncFailed:
      "プロジェクトを同期できませんでした。接続を確認して、もう一度お試しください。",
    cancelFailed: "移動を取り消せませんでした",
    tooLate: "{device} がすでに会話を引き継いでいます。",
    wakesWhenUsed: "スリープ中。使うと起動します",
    cloudState: {
      asleep: "スリープ中",
      waking: "起動中…",
      "used-up": "利用枠を使い切りました",
      "not-started": "起動できませんでした",
      locked: "許可が必要",
    },
    unlock: {
      title: "Pine クラウドに開くことを許可",
      description:
        "アカウントはプライベートモードです。許可すると、Pine クラウドを動かすサービスが、同期したプロジェクトと設定を読めるようになります。",
      allow: "許可",
      failed: "Pine クラウドを許可できませんでした",
    },
    unavailable: {
      locked: "先に許可が必要です",
      "used-up": "利用枠を使い切りました",
      "not-paired": "先に一度接続してください",
      offline: "オフライン",
      "no-workspace": "そのデバイスにこのプロジェクトがありません",
      browser: "パソコンの Pine アプリで選んでください",
    },
    blockers: {
      "key-untrusted":
        "アカウントの鍵が変わりました。確認するまで同期は再開しません。",
      "no-sync": "先にこのプロジェクトのクラウド同期をオンにしてください。",
      "no-project": "「プロジェクトなし」の会話は移動できません。",
      "not-synced": "プロジェクトのファイルがまだすべて同期されていません。",
      running: "現在の応答が終わるまでお待ちください。",
      "sub-session": "サブセッションは元の会話と一緒に移動します。",
      assistant: "指揮者はこのデバイスに残ります。",
    },
    fixes: {
      "confirm-key": "確認する",
      "set-up": "設定する",
      sync: "今すぐ同期",
      stop: "停止",
      plans: "プランを見る",
    },
    problems: {
      locked:
        "先に、このメニューまたは「設定 › 同期」で、Pine クラウドがアカウントを開くことを許可してください。",
      "used-up":
        "Octavo の利用枠を使い切ったため、Pine クラウドは動作できません。利用枠が回復してからお試しください。",
      "not-started":
        "Pine クラウドを起動できませんでした。しばらくしてからお試しください。",
      "cloud-offline":
        "Pine クラウドに接続できません。接続を確認してからお試しください。",
      "cloud-no-workspace":
        "Pine クラウドにこのプロジェクトがまだありません。同期が終わってからお試しください。",
      "not-paired":
        "先に {device} で新しい会話を一度始め、このデバイスの接続を許可してください。",
      "key-untrusted":
        "アカウントの鍵が変わりました。各デバイスの「設定 › 同期」で確認してからお試しください。",
      "no-sync": "先にこのプロジェクトのクラウド同期をオンにしてください。",
      "not-synced":
        "プロジェクトのファイルをすべて同期できませんでした。同期が終わってからお試しください。",
      running: "現在の応答が終わるまでお待ちください。",
      "sub-session": "サブセッションは元の会話と一緒に移動します。",
      assistant: "指揮者はこのデバイスに残ります。",
      offline:
        "{device} に接続できません。オンラインで Pine が開いているか確認してください。",
      "no-workspace": "先にこのプロジェクトを {device} に追加してください。",
      browser: "パソコンの Pine アプリで操作してください。",
      full: "クラウドの空き容量がありません。容量を空けてからお試しください。",
      failed:
        "問題が発生しました。会話はここに残っています。しばらくしてからお試しください。",
      cancelled: "移動を取り消しました。",
      "needs-plan":
        "ご利用の Octavo プランには、デバイス間の会話の移動は含まれていません。",
    },
    kept: {
      title: "1 つの会話が 2 か所で続けられていました",
      description: "{device} だけにあった内容は、別の会話として保存しました。",
    },
    tasks: {
      title: "バックグラウンドプロセスを終了しますか？",
      description:
        "この会話ではバックグラウンドプロセスがまだ実行中です。一緒に移動できないため、終了します。",
      confirm: "終了して移動",
    },
    deviceTab: {
      usedUp:
        "Octavo の利用枠を使い切ったため、Pine クラウドは停止しました。内容は保存されています。",
      notStarted: "Pine クラウドを起動できませんでした。",
      waking: "Pine クラウドを起動しています…",
      locked: "Pine クラウドは、同期したプロジェクトをまだ開けません。",
      syncSettings: "同期の設定",
      reconnecting: "{device} に再接続しています…",
      lost: "{device} に接続できません。このページの内容は保持されます。",
      silent:
        "相手の Pine が応答しませんでした。接続を確認して、もう一度お試しください。",
      draftFailed:
        "下書きを送れませんでした。内容はここに残っています。しばらくしてからお試しください。",
      tooOldTitle: "{device} の Pine が古いバージョンです",
      tooOldDescription:
        "そのデバイスで Pine を更新すると、会話をこのウインドウで使えます。別のウインドウで開くこともできます。",
      openWindow: "別のウインドウで開く",
      continueHere: "このデバイスで続ける",
      back: "会話に戻る",
    },
    card: {
      moving: "{device} に移動しています",
      preparing: "会話を準備しています…",
      uploading: "アップロード中… {percent}%",
      waiting: "{device} が引き継ぐのを待っています",
      waitingDescription:
        "会話はアップロード済みです。デバイスが引き継ぐと、そちらで続きます。",
      away: "この会話は {device} で続いています",
      awayDescription:
        "ここでは閲覧できます。このデバイスで続けるには、戻してください。",
      returning: "このデバイスに戻しています",
      returningDescription: "{device} が会話をアップロードしています。",
      cancel: "移動を取り消す",
      moveBack: "ここに戻す",
      open: "開く",
    },
    /** While conversations sync between the devices by themselves. */
    synced: {
      away: "この会話は {device} にあります",
      awayDescription:
        "新しい内容は自動で反映されます。「ここで続ける」を選ぶと、このデバイスで続けられます。",
      running: "{device} がこの会話を処理しています",
      runningDescription: "止まったら、ここで続けられます。",
      interrupted: "{device} が処理の途中で切断されました",
      interruptedDescription:
        "最後の部分がここにない可能性があります。このまま続けるか、そのデバイスが戻るのを待ってください。",
      returning: "このデバイスに移しています",
      returningDescription: "最新の内容を取得しています…",
      continueHere: "ここで続ける",
      open: "{device} で開く",
      tasks:
        "この会話ではバックグラウンドプロセスがまだ実行中です。一緒に移せないため、終了します。",
      endTasks: "終了して続ける",
      failed: "ここで続けられませんでした",
      problems: {
        cancelled: "この会話は移動または削除されたところです。",
        offline:
          "クラウドに接続できません。接続を確認して、もう一度お試しください。",
        running: "{device} が処理中です。止まってからもう一度お試しください。",
        "not-synced":
          "最新のファイルや会話がまだクラウドにありません。少し待ってからお試しください。",
      },
    },
  },
  projects: {
    title: "プロジェクト",
    temporaryWorkspace: "プロジェクトなし",
    temporaryWorkspaceDescription: "どのプロジェクトにも属さないクイック作業",
    deleteAction: "プロジェクトを削除",
    sortByRecent: "最近使った順に並べ替え",
    welcomeTitle: "さあ、始めましょう",
    description:
      "セッションを整理し、AI がアクセスできるフォルダを細かく指定できます。",
    createAction: "新規プロジェクト",
    createDescription: "AI がアクセスできるフォルダを選択します",
    createTitle: "新規プロジェクト",
    editTitle: "プロジェクトを編集",
    index: {
      title: "「{name}」をインデックス化しますか？",
      description:
        "Pine が新しいセッションでプロジェクトのフォルダを調べて内容を把握し、以降のセッションがこのプロジェクトをよりよく理解できるようにします。プロンプトは入力欄に入るので、追記してから送信してください。",
      confirm: "インデックスを作成",
      later: "今はしない",
      prompt:
        "このプロジェクトをインデックス化してください。中身を把握して、以降のセッションが最初から私の取り組んでいることを理解していて、改めて説明しなくて済むようにしてほしいです。\n\n- プロジェクトフォルダ内の文書、表、その他の資料に目を通し、私が何をしているのか、何を仕上げる必要があるのか、どこまで進んでいるのかを把握してください。ファイルが多い場合は、フォルダ構成と状況がよく分かるいくつかから見てください。\n- 作業の前提となる情報も確認してください。各資料の用途、どれが現行版でどれが下書きや旧版か、よく出てくる人物・組織・用語、そして普段使っている形式、文体、決まりごとです。\n- メモリが使える場合は、これらを少数のプロジェクトメモにまとめて保存してください。パスワード、身分証番号、口座番号などの機微な情報は書かないでください。\n- 今回は読んで記録するだけです。ファイルは一切変更しないでください。\n- 最後に、このプロジェクトをどう理解したかを数文で伝え、ファイルから分からないことは私に質問してください。フォルダにまだほとんど何もなければ、ここで何をするつもりかを聞いてください。",
      extraLine: "追加の指示：[[任意。そのままなら無視されます]]",
    },
    openAction: "開く",
    emptyTitle: "プロジェクトはまだありません",
    emptyDescription:
      "プロジェクトを作成し、タスクで AI がアクセスしてよいフォルダを選択してください。",
    folderCount: "{count} 個のフォルダ",
    unavailable: "利用不可",
    lastOpened: "最終オープン：{date}",
    projectActions: "{name} の操作",
    deleteTitle: "プロジェクトを削除しますか？",
    deleteDescription:
      "「{name}」の Pine メタデータとセッションが削除されます。追加したファイルが削除されることはありません。",
    searchLabel: "プロジェクトを検索",
    searchPlaceholder: "プロジェクトを検索…",
    access: {
      metadata: "ファイルのメタデータ",
      file: "ファイル",
      text: "テキスト",
      lines: "{count} 行",
      sendToTab: "タブに送信…",
      noSessionTabs: "開いているセッションタブがありません",
      sendFailed: "ファイルをセッションに添付できませんでした",
      readOnly: "読み取り専用",
      readWrite: "読み書き",
    },
    editor: {
      dialogDescription:
        "プロジェクト名と、そのセッションがアクセスできるフォルダを設定します。",
      nameLabel: "プロジェクト名",
      namePlaceholder: "新しいプロジェクト",
      iconLabel: "プロジェクトのアイコン",
      colorThemeLabel: "プロジェクトのアクセントカラー",
      colorThemes: {
        default: "Pine 標準",
        neutral: "ニュートラル",
        olive: "オリーブ",
        red: "レッド",
        rose: "ローズ",
        orange: "オレンジ",
        green: "グリーン",
        blue: "ブルー",
        yellow: "イエロー",
        violet: "バイオレット",
      },
      defaultFolderLabel: "既定のフォルダ",
      chooseDefaultFolder: "既定のフォルダを選択",
      changeDefaultFolder: "変更",
      contextFoldersLabel: "追加のコンテキストフォルダ（任意）",
      addContextFolders: "フォルダを追加",
      overlappingFoldersSkipped:
        "プロジェクトに既にあるフォルダ、またはプロジェクトのフォルダを含む／その中にあるフォルダはスキップしました",
      foldersOverlap:
        "プロジェクトのフォルダは重複したり、互いに入れ子にしたりできません。重なっているフォルダを削除してからやり直してください",
      removeFolder: "フォルダを削除",
      folderName: "表示名",
      folderPath: "パス",
      accessLabel: "アクセス権",
      actionsLabel: "操作",
      folderAccess: "{name} のアクセス権",
      hostFolder: {
        title: "Pine を実行しているコンピュータ上のフォルダ",
        description:
          "ブラウザからは Pine を実行しているコンピュータを参照できません。フォルダのフルパスを入力してください。",
        placeholder: "/Users/you/Projects/app",
        hint: "/Users/you/Projects/app のような絶対パスを使用してください。",
        absoluteRequired: "絶対パスを入力してください。",
        confirm: "追加",
      },
    },
  },
  skills: {
    title: "スキル",
    description:
      "グローバルとプロジェクトの指示を管理します。グローバルのスイッチはこのプロジェクトにのみ適用されます。",
    scope: { global: "グローバル", project: "プロジェクト" },
    piPackageReadOnly:
      "インストール済みの Pi パッケージが提供しています。このスキルを変更するにはパッケージのソースを編集してください。",
    globalEnabledLabel: "このプロジェクトで {name} を使用",
    new: "新規スキル",
    create: "作成",
    empty: "この領域にはスキルがありません",
    untitled: "無題のスキル",
    draftBadge: "下書き",
    emptyDescription:
      "スキルは再利用できる指示です。説明に合うタスクでエージェントが自動的に呼び出します。",
    nameLabel: "名前",
    namePlaceholder: "release-notes",
    nameHint:
      "作成後は変更できません。入力は小文字の英字・数字・ハイフンに自動変換されます。",
    nameErrors: {
      required: "名前を入力してください",
      invalid:
        "小文字の英字・数字・ハイフンのみ使用でき、ハイフンで終わることはできません",
      tooLong: "名前は {max} 文字以内です",
    },
    descriptionLabel: "使うタイミング",
    descriptionPlaceholder:
      "例：リリースノートを書くときに使用。プロジェクトの CHANGELOG 形式で利用者に見える変更をまとめる。",
    descriptionHint: "エージェントはこれを見て呼び出すかを判断します。",
    descriptionErrors: {
      required: "このスキルの用途と使うタイミングを書いてください",
      tooLong: "説明は {max} 文字以内です",
    },
    instructionsLabel: "指示",
    instructionsHint:
      "Markdown を使えます。呼び出されるとエージェントは全文を読み込みます。",
    contentPlaceholder:
      "このタスクでエージェントが従う手順、ルール、例を書いてください",
    templatesLabel: "テンプレート：",
    templates: {
      workflow: {
        label: "ワークフロー",
        content:
          "## 目的\n\n- \n\n## 手順\n\n1. \n2. \n3. \n\n## 完了条件\n\n- \n",
      },
      checklist: {
        label: "チェックリスト",
        content:
          "## 対象\n\n- \n\n## 必ず守ること\n\n- \n\n## 避けること\n\n- \n\n## 例\n\n\n",
      },
      reference: {
        label: "リファレンス",
        content:
          "## 背景\n\n\n\n## 主要な概念\n\n- \n\n## よくある質問\n\n- \n",
      },
    },
    optional: "任意",
    licenseLabel: "ライセンス",
    licenseNone: "指定しない",
    licenseCustom: "その他…",
    licenseCustomPlaceholder: "ライセンス名またはファイル（例：LICENSE.txt）",
    compatibilityLabel: "動作環境の要件",
    compatibilityPlaceholder: "例：git と Node.js 20 以上が必要",
    compatibilityHint:
      "このスキルが依存するコマンドラインツール、システム、ネットワーク条件。",
    compatibilityTooLong: "{max} 文字以内です",
    allowedToolsLabel: "事前に許可するツール",
    allowedToolsHint:
      "スキルが呼び出されたとき、選んだツールをすぐ使ってよいとエージェントに伝えます。Pine の権限と承認ルールは引き続き適用されます。",
    allowedToolsCustomPlaceholder: "その他のツール名（Enter で追加）",
    allowedToolsAdd: "追加",
    removeTool: "{name} を削除",
    toolGroups: {
      inspect: "参照",
      modify: "変更",
      run: "実行",
      web: "Web",
    },
    tools: {
      read: "ファイルを読む",
      find: "名前でファイルを探す",
      grep: "内容で検索",
      edit: "既存ファイルを編集",
      write: "ファイルを作成・上書き",
      shell: "シェルコマンドを実行",
      webSearch: "Web を検索",
      webFetch: "URL を開く",
    },
    unsaved: "未保存の変更があります",
    resourcesLabel: "同梱リソース：",
    deleteTitle: "スキルを削除しますか？",
    deleteDescription:
      "「{name}」を削除してもよろしいですか？この操作は元に戻せません。",
  },
  usage: {
    title: "使用状況",
    description: "すべてのモデルの使用量とコストを確認できます。",
    range: "期間",
    ranges: { "7": "7 日間", "30": "30 日間", "90": "90 日間", all: "全期間" },
    source: "データの出所",
    sources: { all: "すべてのモデル", octavo: "Octavo" },
    octavoUnavailable:
      "現在 Octavo の利用記録を表示できません。しばらくしてからもう一度お試しください。",
    octavoNote:
      "お使いのアカウントがすべてのコンピューターで Octavo を利用した記録です。このコンピューターからのリクエストは「すべてのモデル」にも含まれます。コストはモデルの定価によるもので、請求額ではありません。ウェブ検索とページの読み取りにはコストが示されません。",
    octavoSince:
      "Octavo の記録は {date} からで、それ以前の利用は含まれません。",
    groupBy: "分類",
    dimensions: { model: "モデル", kind: "用途", project: "プロジェクト" },
    measure: "指標",
    cost: "コスト",
    tokens: "トークン",
    requests: "リクエスト数",
    cached: "入力の {percent} がキャッシュ",
    requestCount: "{count} リクエスト",
    tokenCount: "{count} トークン",
    chartByDay: "日ごとの使用量",
    chartByMonth: "月ごとの使用量",
    rest: "その他",
    outsideProjects: "プロジェクトに属さないもの",
    showAll: "{count} 件すべてを表示",
    showLess: "折りたたむ",
    empty: "この期間の使用はありません",
    emptyDescription: "より長い期間を選ぶか、会話を始めてください。",
    loadFailed: "使用状況を読み込めませんでした",
    retry: "再試行",
    note: "Pine に保存されている会話から集計するため、削除した会話は含まれません。コストはモデルの定価またはサービスが示した金額によるもので、請求額ではありません。サブスクリプションで使うモデルはこの方法では課金されません。「–」は無料、または価格が不明なモデルです。タイトル、承認レビュー、指示最適化、ライブ翻訳、画像生成はこの画面が Pine に追加されてから集計されています。",
    kinds: {
      chat: "会話",
      sideChat: "サイドチャット",
      compaction: "コンテキストの圧縮",
      cache: "キャッシュの維持",
      title: "タイトル生成",
      approval: "承認レビュー",
      prompt: "指示最適化と返信の提案",
      translation: "ライブ翻訳",
      image: "画像生成",
      video: "動画生成",
      other: "その他",
    },
  },
  sessions: {
    moreSidebarMenu: "その他",
    searchTitle: "セッションを検索",
    searchDescription: "すべてのプロジェクトのタイトルと会話内容を検索します",
    searchPlaceholder: "セッションの内容を検索",
    searchAction: "セッションを検索",
    attachTitle: "会話を追加",
    attachDescription: "JSONL ファイルとして添付する会話を検索します",
    searching: "検索中",
    newSession: "新規セッション",
    showMore: "さらに表示",
    newProjectSession: "{project} で新規セッション",
    current: "現在",
    noSessions: "セッションはまだありません",
    fromWeChat: "WeChat から",
    fromAssistant: "指揮者から",
    dispatchedByAssistant: "指揮者が依頼したセッション",
    usedFromWeChat: "WeChat で使用",
    awaitingApproval: "承認待ち",
    awaitingAnswer: "回答待ち",
    statusRunning: "実行中",
    statusUnread: "未読",
    showSubSessions: "サブセッションを表示（{count}）",
    hideSubSessions: "サブセッションを隠す（{count}）",
    onDevice: "{device} にあります",
    deleteEverywhere: "クラウドと他のデバイスからも削除されます。",
    deleteOnlyHere: "このデバイスからのみ削除され、{device} には残ります。",
    deleteSubSessions: "{count} 件のサブセッションも削除されます。",
    noResults: "一致するセッションがありません",
    groupTitle: "セッションフォルダ",
    createGroupAction: "新規フォルダ",
    newProjectGroup: "{project} に新規フォルダ",
    createGroupTitle: "フォルダを作成",
    createGroupDescription: "プロジェクトの関連する会話をまとめて管理します。",
    renameGroupAction: "フォルダ名を変更",
    renameGroupTitle: "フォルダ名を変更",
    renameGroupDescription: "このフォルダの新しい名前を入力してください。",
    deleteGroupAction: "フォルダを削除",
    deleteGroupTitle: "フォルダを削除しますか？",
    deleteGroupDescription:
      "フォルダ「{name}」が削除されます。中の会話はプロジェクトに戻り、保持されます。",
    groupNameLabel: "フォルダ名",
    groupNamePlaceholder: "例：プロダクト企画",
    emptyGroup: "このフォルダに会話はありません",
    pinned: "ピン留め",
    pinAction: "会話をピン留め",
    unpinAction: "ピン留めを解除",
    moveToGroupAction: "フォルダに移動",
    removeFromGroupAction: "フォルダから外す",
    renameAction: "会話名を変更",
    findAction: "会話内を検索",
    forkAction: "会話を複製",
    forkName: "{name}（コピー）",
    exportAction: "会話をエクスポート",
    exportSuccess: "会話をエクスポートしました",
    exportFailedTitle: "会話をエクスポートできませんでした",
    exportFailedDescription:
      "書き込み可能な Markdown ファイルの保存先を選んで、もう一度お試しください。",
    renameTitle: "会話名を変更",
    renameDescription: "この会話の新しい名前を入力してください。",
    nameLabel: "会話名",
    deleteAction: "会話を削除",
    deleteTitle: "会話を削除しますか？",
    deleteDescription: "「{name}」とそのメッセージは完全に削除されます。",
  },
  mcp: {
    title: "MCP サーバー",
    description:
      "MCP アダプタを通じて外部ツールを接続します。変更は現在のセッションに適用されます。",
    project: "プロジェクト",
    global: "すべてのプロジェクト",
    name: "サーバー名",
    definition: "サーバー設定（JSON）",
    definitionHelp:
      "ローカルサーバーには command と args、リモートサーバーには url を使用します。その他のアダプタオプションもここに追加できます。",
    configured: "設定済み",
    status: {
      connected: "接続済み",
      disabled: "無効",
      needsAuth: "認可が必要",
      failed: "接続に失敗しました",
      cached: "キャッシュ済み",
      notConnected: "未接続",
    },
    enabled: "サーバーを有効にする",
    empty: "設定されたサーバーはありません",
    emptyDescription:
      "サーバーを追加すると、そのツールをエージェントが使えるようになります。",
    add: "サーバーを追加",
    edit: "編集",
    editTitle: "MCP サーバーを編集",
    remove: "削除",
    cancel: "キャンセル",
    save: "保存",
    refresh: "状態を更新",
    saved: "MCP サーバーを保存しました",
    removed: "MCP サーバーを削除しました",
    invalidName:
      "サーバー名には英字、数字、ドット、アンダースコア、ハイフンを使用してください。",
    invalidDefinition:
      "command または URL を含む JSON オブジェクトを入力してください。",
    duplicateName: "この範囲には同じ名前のサーバーがすでにあります。",
    removeTitle: "MCP サーバーを削除しますか？",
    removeDescription: "この設定から {name} を削除しますか？",
  },
  project: {
    cacheLoss: {
      switched: "{model} に切り替えました。",
      cost: "長い会話の途中でモデルを切り替えると、次のメッセージの待ち時間と費用が大幅に増え、モデルの性能が不安定になることがあります。",
      allowance:
        "長い会話の途中でモデルを切り替えると、次のメッセージの待ち時間と使用量が大幅に増え、モデルの性能が不安定になることがあります。",
      switchBack: "元のモデルに戻す",
      confirmTitle: "{model} に切り替えますか？",
      confirmAction: "切り替える",
    },
    octavoTrial: {
      available:
        "Octavo {plan} を {days} 日間お試しいただけます。最初のメッセージを送ると始まります。その後は Free プランになり、料金はかかりません。",
      started:
        "{plan} のお試しが始まりました。{date} に終了します。その後は Free プランになり、料金はかかりません。",
      ending:
        "{plan} のお試しは {date} に終了します。お試しの利用枠は {used} を使用済みです。Free では、週間の利用枠と同時に実行できる数が減り、使えるのは Free に含まれるモデルだけになります。料金はかかりません。",
    },
    octavoUsage: {
      fast: "Octavo の利用枠が通常より速いペースで減っています。すでに {used} を使用しました。",
      low: "Octavo の利用枠は残り {left} です。",
      "used-up": "Octavo の利用枠を使い切りました。",
      subscribe: "Octavo に登録",
      buyCredits: "クレジットを購入",
      testModel: {
        fast: "{model} の週間の上限が通常より速いペースで減っています。すでに {used} を使用しました。",
        low: "{model} の上限は残り {left} です。",
        "used-up":
          "{model} の上限に達しました。ほかのモデルは引き続き使えます。",
      },
    },
    sideChat: {
      title: "サイドチャット",
      followUpTitle: "追加の質問",
      notSaved: "保存されません",
      delete: "追加の質問を削除",
      close: "サイドチャットを閉じる",
      readOnlyHint:
        "この会話について質問できます。サイドチャットはファイルの読み取りとウェブ検索はできますが、何も変更できません。",
      placeholder: "質問を入力",
      stop: "停止",
      send: "送信",
      sendFailed: "質問を送信できませんでした",
      deleteFailed: "追加の質問を削除できませんでした",
      deleteTitle: "この追加の質問を削除しますか？",
      deleteDescription:
        "追加の質問とその回答は完全に削除され、該当箇所のハイライトも消えます。",
      deleteConfirm: "削除",
      openFailed: "サイドチャットを開けませんでした",
      needsConversation: "追加で質問するには先にメッセージを送信してください",
      waitForMessage: "返信が終わるまでお待ちください",
      overlaps: "このテキストはすでに追加の質問に含まれています",
      discardTitle: "サイドチャットを閉じますか？",
      discardDescription:
        "このサイドチャットは保存されません。閉じると質問と回答は破棄されます。",
      discard: "閉じて破棄",
      discardTabTitle: "このタブを閉じますか？",
      discardTabDescription:
        "この会話には保存されていないサイドチャットがあります。タブを閉じると、その質問と回答は完全に削除されます。",
      discardTab: "タブを閉じる",
    },
    choices: { listLabel: "選んだ内容" },
    quote: {
      label: "引用",
      listLabel: "引用した箇所",
      remove: "引用を削除",
      comment: "コメント",
    },
    selection: {
      label: "選択したテキスト",
      quote: "引用",
      followUp: "追加で質問",
    },
    closeProject: "プロジェクトを閉じる",
    workbench: {
      toggle: "ワークベンチを切り替え",
      switchPanel: "パネルを切り替え",
      resize: "ワークベンチのサイズを変更",
      resizeCards: "カードのサイズを変更",
      addCard: "カードを追加",
      closeCard: "カードを閉じる",
      beta: "ベータ",
      panels: {
        artifacts: "成果物",
        tasks: "バックグラウンドプロセス",
        preview: "プレビュー",
        files: "ファイル",
        "side-chat": "サイドチャット",
        "live-context": "ライブコンテキスト",
      },
      liveContext: {
        start: "開始",
        resume: "再開",
        continue: "続けて記録",
        pause: "一時停止",
        stop: "停止",
        sources: "ソース",
        language: "言語",
        options: "記録オプション",
        source: {
          mic: "マイク",
          system: "システムオーディオ",
        },
        speaker: {
          mic: "自分",
          system: "相手",
        },
        state: {
          preparing: "準備中…",
          downloading: "音声モデルをダウンロード中…",
          listening: "聞き取り中",
          connecting: "接続中…",
          paused: "一時停止中",
          stopping: "停止中…",
        },
        engine: {
          label: "文字起こしの方法",
          octavo: "Octavo",
          octavoNote: "話者を区別し、言語を自動で認識",
          device: "この Mac",
          deviceNote: "無料で、オフラインでも使えます",
          signIn: "サインインして Octavo を使う",
          fallbackLanguage: "この Mac に切り替わったときの言語",
        },
        fallback: {
          title: "いまはこの Mac が文字起こししています",
          usage_limit:
            "Octavo の利用枠を使い切りました。しばらく話者は区別されません。",
          usage_limit_until:
            "Octavo の利用枠を使い切りました。{time} に回復します。それまで話者は区別されません。",
          plan_closed:
            "現在のプランでは Octavo を使えません。しばらく話者は区別されません。",
          account:
            "このアカウントでは Octavo を使えません。しばらく話者は区別されません。",
          signed_out:
            "Aldine Account からサインアウトしています。しばらく話者は区別されません。",
          unreachable:
            "Octavo に接続できません。Pine が再試行を続け、つながると自動で戻ります。",
          unavailable:
            "Octavo で文字起こしできません。しばらく話者は区別されません。",
        },
        speakers: {
          numbered: "話者 {n}",
          rename: "名前を変更",
          mergeInto: "統合先",
          chipHint: "クリックして名前を変更または統合",
          resetName: "「{name}」に戻す",
          manage: "話者",
          title: "話者",
          nameOf: "{name} の名前",
          segments: "{n} 件 | {n} 件",
          mergeLabel: "{name} を統合する先",
          unknown: "まだ誰か分かりません",
          echo: "システム音声のエコー",
        },
        elsewhere: "別の会話がライブコンテキストを記録しています。",
        empty: {
          octavo:
            "会議や授業を文字起こしし、話者を区別して、この会話で使います。音声は文字起こしのため Octavo に送信され、保存されません。",
          device:
            "この Mac で会議や授業を文字起こしし、この会話で使います。音声は保存しません。",
        },
        systemSilent: {
          title: "システムオーディオがまだありません",
          description:
            "音声を再生中なら、システム設定 › プライバシーとセキュリティ › 画面収録とシステムオーディオ録音 で Pine を許可してください。",
        },
        languageMismatch: {
          title: "{language}のようです",
          description:
            "ライブコンテキストは{current}で認識しています。切り替えても文字起こしは残り、{language}で続けます。",
          action: "{language}に切り替え",
        },
        transcript: "文字起こし",
        waiting: "最初の言葉を待っています…",
        waitingPaused: "一時停止中です。再開すると文字起こしを続けます。",
        menu: "ライブコンテキストの操作",
        delete: {
          action: "ライブコンテキストを削除",
          title: "このライブコンテキストを削除しますか？",
          description:
            "この会話の文字起こしと話者名が完全に削除されます。この操作は取り消せません。",
          stopsCapture: "先に記録を停止します。",
          confirm: "削除",
          failed: "ライブコンテキストを削除できませんでした",
        },
        level: "入力レベル",
        levelBoth: "入力レベル：マイクは文字色、システムオーディオはグレー",
        noSession: "会話を開くと、その会話にライブコンテキストを記録できます。",
        showElsewhere: "表示",
        openSettings: "システム設定を開く",
        translation: {
          toggle: "{language}に翻訳",
          into: "翻訳先",
          sameLanguage: "音声はすでに{language}のため、翻訳されません。",
          pending: "翻訳中",
          error: {
            no_model: {
              title: "翻訳に使えるモデルがありません",
              description:
                "「設定 › モデル」でライブ翻訳モデルを選んでから、翻訳をもう一度オンにしてください。文字起こしは続きます。",
            },
            failed: {
              title: "翻訳が一時的にうまくいきません",
              description: "Pine は再試行を続けます。文字起こしは続きます。",
            },
          },
        },
        dismiss: "閉じる",
        error: {
          permission: {
            mic: {
              title: "マイクへのアクセスがオフです",
              description:
                "システム設定 › プライバシーとセキュリティ › マイク で Pine を許可してから、もう一度開始してください。",
            },
            system: {
              title: "システムオーディオへのアクセスがオフです",
              description:
                "システム設定 › プライバシーとセキュリティ › 画面収録とシステムオーディオ録音 で Pine を許可してから、もう一度開始してください。",
            },
          },
          unsupported_locale: "この Mac ではこの言語を文字起こしできません",
          assets_failed: "音声モデルをダウンロードできませんでした",
          generic: "ライブコンテキストで問題が発生しました",
        },
        loadFailed: "文字起こしを読み込めませんでした",
        actionFailed: "ライブコンテキストが応答しません",
        unavailable: {
          platform: "ライブコンテキストには macOS 26 以降が必要です。",
          "helper-missing":
            "この Pine ビルドにはライブコンテキストが含まれていません。",
        },
      },
      artifacts: {
        empty:
          "この会話で Pine が成果物として提出したファイルがここに並びます。",
        openFailed: "このファイルを開けませんでした",
        preview: "ワークベンチでプレビュー",
        versions: {
          menu: "バージョン履歴",
          currentFile: "現在のファイル",
          openFailed: "このバージョンを開けません",
          viewing: "{time} のバージョン",
          backToCurrent: "現在のファイルに戻る",
          count: "保存済みのバージョン: {count}",
          loadFailed: "バージョン履歴を読み込めませんでした",
          empty:
            "このファイルの保存済みバージョンはありません。次に Pine が提出したときから保存されます。",
          current: "現在",
          backup: "復元前",
          pruned: "容量節約のため削除済み",
          tooLarge: "大きすぎるため未保存",
          failed: "未保存",
          compare: "現在のファイルと比較",
          compareFailed: "このバージョンを比較できませんでした",
          identical: "このバージョンは現在のファイルと同じです。",
          binary: "このファイルはテキストとして比較できません。",
          missing: "このパスにファイルが存在しません。",
          diffTooLarge: "ファイルが大きすぎて比較できません。",
          modified: "前回の提出後にファイルが変更されています。",
          readOnly:
            "読み書き可能なプロジェクトフォルダー内のファイルのみ復元できます。",
          restore: "復元",
          restoreTitle: "このバージョンを復元しますか？",
          restoreDescription:
            "{name} を {time} のバージョンに置き換えます。現在のファイルは履歴に残るため、元に戻せます。",
          restored: "バージョンを復元しました",
          restoreFailed: "このバージョンを復元できませんでした",
          saveAs: "名前を付けて保存…",
          saveFailed: "このバージョンを保存できませんでした",
          saved: "このバージョンのコピーを保存しました",
        },
      },
      preview: {
        empty: "成果物からファイルを選ぶと、ここにプレビューが表示されます。",
        failed: "このファイルを読み込めませんでした",
        unsupported: "このファイルはプレビューできません",
        openInTab: "タブで開く",
      },
    },
    todos: {
      heading: "ToDo",
      progress: "{completed}/{total}",
      blockedBy: "{ids} の後",
      statuses: {
        pending: "未着手",
        in_progress: "進行中",
        completed: "完了",
        deleted: "削除済み",
      },
      dialog: {
        title: "すべての ToDo",
        summaryCompleted: "{completed}/{total} 件完了",
        summaryInProgress: "{count} 件進行中",
        summaryPending: "{count} 件未着手",
        emptyTitle: "ToDo はまだありません",
        emptyDescription: "エージェントに追加を頼んでみましょう！",
      },
    },
    backgroundTasks: {
      heading: "バックグラウンドプロセス",
      running: "{count} 件実行中",
      empty: "バックグラウンドプロセスはありません",
      stop: "停止",
      native: "ネイティブ権限",
      sandboxed: "プロジェクトのサンドボックス",
      exitCode: "終了コード {code}",
      stopped: "{name} を停止しました",
      stopFailed: "プロセスを停止できませんでした",
      statuses: {
        running: "実行中",
        completed: "完了",
        failed: "失敗",
        killed: "停止済み",
      },
      dialog: {
        description: "{status} · {id}",
        duration: "所要時間",
        started: "開始",
        ended: "終了",
        permissions: "権限",
        timeout: "タイムアウト",
        timeoutValue: "{seconds} 秒",
        exitCode: "終了コード",
        command: "コマンド",
        details: "説明",
        outputFile: "出力ファイル",
        error: "エラー",
        output: "出力",
        noOutput: "出力はまだありません",
        outputTail: "全 {total} 件のうち最後の {shown} 件を表示しています",
        outputFailed: "出力を読み取れませんでした",
        copyPath: "パスをコピー",
        pathCopied: "出力パスをコピーしました",
        copyFailed: "パスをコピーできませんでした",
        gone: "このプロセスは利用できなくなりました。",
      },
    },
    preferences: "プロジェクト設定",
    manageProjects: "プロジェクトを管理",
    version: "バージョン {version}",
    skills: "スキル",
    preview: {
      file: "ファイル",
      text: "テキスト",
      lines: "{count} 行",
      pages: "{count} ページ",
      sendToTab: "タブに送信…",
      sendSelectionToTab: "選択範囲をタブに送信…",
      rendered: "レンダリング表示",
      invertColors: "色を反転",
      zoom: "ズーム",
      zoomValue: "ズーム：{value}%",
      openDefault: "既定のアプリケーションで開く",
      openDefaultFailed: "既定のアプリケーションでファイルを開けませんでした",
      selectedContent: "選択した内容",
      newSession: "セッションを作成",
      noSessionTabs: "開いているセッションタブがありません",
      sendFailed: "ファイルをセッションに添付できませんでした",
      failedTitle: "ファイルをプレビューできません",
      failedDescription:
        "ファイルが移動・削除されたか、非対応の文字コードやメディア形式の可能性があります。",
      retry: "再試行",
      unsupportedTitle: "プレビューできません",
      unsupportedDescription:
        "テキストとコード、画像、音声と動画、PDF、Office ドキュメント、アーカイブ、メール、電子書籍、CAD 図面、3D モデルなどに対応しています。",
      tooLarge: "2 MB を超えるテキストファイルはまだプレビューできません。",
      documentTooLarge: "1 GB を超えるファイルはまだプレビューできません。",
      documentControls: "ドキュメント操作",
      search: "ドキュメント内を検索",
      searchPrevious: "前の一致",
      searchNext: "次の一致",
      searchCount: "{current}/{total}",
      previousPage: "前のページ",
      nextPage: "次のページ",
      page: "ページ",
      fitWidth: "幅に合わせる",
      play: "再生",
      pause: "一時停止",
      seek: "再生位置",
      mute: "ミュート",
      unmute: "ミュート解除",
      media: {
        controls: "プレーヤーのコントロール",
        loop: "ループ再生",
        speed: "再生速度",
        volume: "音量",
        fullscreen: "全画面表示",
        exitFullscreen: "全画面表示を終了",
        pictureInPicture: "ピクチャー・イン・ピクチャー",
        exitPictureInPicture: "ピクチャー・イン・ピクチャーを終了",
        commentMoment: "この時点にコメント",
        commentSpan: "{span} にコメント",
        commentHint:
          "Shift を押しながらタイムラインをドラッグするか、I と O で区間を指定します。",
        commentAt: "{time} のコメント: {comment}",
      },
      rotateLeft: "左に回転",
      rotateRight: "右に回転",
      tableSize: "{rows} 行 · {columns} 列",
      rowNumber: "行番号",
      truncatedRows: "最初の {count} 行を表示しています",
      table: "表",
      fontSamplePlaceholder: "サンプルテキストを入力",
      fontSampleCjk: "天地玄黄 宇宙洪荒 The quick brown fox",
      fontVersion: "バージョン {version}",
      fontGlyphs: "{count} グリフ",
      copyColor: "{color} をコピー",
      colorCopied: "{color} をコピーしました",
      colorCopyFailed: "色をコピーできませんでした",
      paletteEmpty: "パレットに色がありません",
      layers: "レイヤー",
      showAllLayers: "すべてのレイヤーを表示",
      hideAllLayers: "すべてのレイヤーを非表示",
      pianoRoll: "ピアノロール",
      midiTempo: "{bpm} BPM",
      midiTracks: "{count} トラック",
      midiNotes: "{count} ノート",
      midiTrack: "トラック",
      midiInstrument: "楽器",
      midiChannel: "チャンネル",
      midiNoteCount: "ノート",
      psdUntitledLayer: "名称未設定レイヤー",
      midiUntitled: "トラック {index}",
      midiPercussion: "パーカッション",
      toggleTrack: "{name} の表示/非表示を切り替え",
      archiveFilter: "ファイルを絞り込み",
      archiveChoose: "プレビューするファイルを選択",
      archiveLocked: "このアーカイブは暗号化されています",
      archiveWrongPassword: "パスワードが違います",
      archivePassword: "パスワード",
      archiveUnlock: "開く",
      sheet: "シート",
      sheetFallback: "シート {index}",
      geoNoProperties: "このフィーチャーにはプロパティがありません",
      modelFit: "表示に合わせる",
      modelDisplay: "表示オプション",
      modelWireframe: "ワイヤーフレーム",
      modelGrid: "グリッド",
      modelAxes: "軸",
      modelRotate: "自動回転",
      modelStats: "{meshes} メッシュ · {triangles} 三角形",
      modelUnsupported:
        "IFC と Rhino 3DM には、Pine にまだ含まれていないモデリングエンジンが必要です。",
      modelPoints: "{points} 点",
      zoomIn: "拡大",
      zoomOut: "縮小",
      cadMonochrome: "モノクロ",
      cadExport: "画像として書き出す",
      cadStats: "{entities} オブジェクト · {layers} レイヤー",
      edaView: "内容ビュー",
      edaStreams: "ストリーム {count}",
      edaStrings: "テキスト {count}",
      edaStream: "ストリーム",
      edaSize: "バイト数",
      edaText: "テキスト",
      edaLayer: "レイヤー {layer}",
      ebookContents: "目次",
      ebookChapterFailed: "この章を開けませんでした。",
      worksheet: "ワークシート",
      slideshow: "プレゼン",
      pageLabel: "{page} ページ",
      typstFailed: "この Typst ドキュメントはコンパイルできません",
      mailView: "メッセージビュー",
      mailBody: "本文",
      mailHeaders: "ヘッダー",
      mailFrom: "差出人",
      mailTo: "宛先",
      mailCc: "Cc",
      mailDate: "日付",
      mailEmpty: "このメッセージには本文がありません",
      mailNoSubject: "（件名なし）",
      mailUnknownSender: "不明な差出人",
      archiveEmpty: "ファイルが見つかりません",
      archiveEmptyDescription:
        "アーカイブが空か、Zstandard など Pine が読み取れない圧縮方式を使用しています。",
      details: {
        title: "詳細",
        hide: "サイドバーを隠す",
        type: "種類",
        size: "サイズ",
        modified: "更新日時",
        created: "作成日時",
        location: "場所",
        encoding: "エンコーディング",
        lines: "行数",
        dimensions: "寸法",
        duration: "再生時間",
        pages: "ページ数",
        rows: "行数",
        columns: "列数",
        yes: "はい",
        no: "いいえ",
        properties: {
          title: "タイトル",
          subject: "件名",
          author: "作成者",
          lastModifiedBy: "最終更新者",
          application: "アプリケーション",
          producer: "作成ツール",
          keywords: "キーワード",
          documentCreated: "文書の作成日時",
          documentModified: "文書の更新日時",
          published: "発行日",
          publisher: "出版社",
          identifier: "識別子",
          language: "言語",
          version: "形式のバージョン",
          words: "単語数",
          characters: "文字数",
          paragraphs: "段落数",
          slides: "スライド数",
          sheets: "シート数",
          chapters: "章の数",
          tables: "テーブル数",
          layers: "レイヤー数",
          colorMode: "カラーモード",
          bitDepth: "ビット深度",
          resolution: "解像度",
          frames: "フレーム数",
          camera: "カメラ",
          taken: "撮影日時",
          codec: "コーデック",
          frameRate: "フレームレート",
          sampleRate: "サンプルレート",
          channels: "チャンネル",
          bitrate: "ビットレート",
          artist: "アーティスト",
          album: "アルバム",
          from: "差出人",
          to: "宛先",
          cc: "CC",
          sent: "送信日時",
          attachments: "添付ファイル",
          delimiter: "区切り文字",
          lineEndings: "改行コード",
          syntax: "構文",
          entries: "項目数",
          topics: "トピック数",
          encrypted: "暗号化",
          fontFamily: "フォントファミリー",
          fontStyle: "スタイル",
          glyphs: "グリフ数",
          features: "フィーチャ数",
          geometry: "ジオメトリ",
          vertices: "頂点数",
          meshes: "メッシュ数",
          materials: "マテリアル数",
          tracks: "トラック数",
          tempo: "テンポ",
          timeSignature: "拍子",
          colors: "色数",
          units: "単位",
          entities: "図形要素数",
          uncompressedSize: "展開後のサイズ",
          comment: "コメント",
        },
      },
      annotations: {
        comment: "コメント",
        placeholder: "コメントを入力…",
        cancel: "キャンセル",
        title: "コメント",
        empty: "コメントはまだありません",
        emptyDescription: "プレビューで追加したコメントがここに表示されます。",
        send: "コメント {count} 件を送信 | コメント {count} 件を送信",
        clearAll: "すべてクリア",
        clearTitle: "すべてのコメントをクリアしますか？",
        clearDescription:
          "このファイルのコメント {count} 件が削除されます。 | このファイルのコメント {count} 件が削除されます。",
        clearConfirm: "クリア",
        edit: "編集",
        delete: "削除",
        save: "保存",
        orphaned: "元のテキストが変更されました",
        fileChanged: "ファイルが変更されました",
        line: "{line} 行目",
        lines: "{start}–{end} 行目",
        sourceView: "ソース表示",
        renderedView: "レンダリング表示",
        page: "{number} ページ",
        slide: "スライド {number}",
        area: "範囲",
        regionPercent:
          "範囲：左から {x}%、上から {y}%、幅 {width}%、高さ {height}%",
        regionOfSize: "{area}（全体：{width} × {height} {unit}）",
        emptyArea: "変更したい箇所を囲んで、コメントを書きます。",
        emptyAreaOrText:
          "変更したい箇所を囲むか、テキストを選択して、コメントを書きます。",
        commentOnArea: "範囲にコメント",
        drawHint: "ドラッグして範囲を囲みます",
        limit: "1 つのファイルに付けられるコメントは最大 {max} 件です。",
      },
    },
    contentTabs: {
      emptyTitle: "開いているタブはありません",
      emptyDescription:
        "サイドバーでファイルを選んでプレビューするか、新しいセッションを開始してください。",
      newSession: "新規セッション",
      addTab: "セッションタブを追加",
      moreActions: "その他の操作",
      closeTab: "{name} を閉じる",
      switchTab: "タブを切り替え",
      switchComputer: "コンピューターを切り替え",
      tabListLabel: "開いているコンテンツ",
      shortcuts: {
        newTab: "新規タブ",
        closeTab: "タブを閉じる",
        newWindow: "新規ウィンドウ",
        toggleSidebar: "左サイドバーを切り替え",
      },
    },
    composer: {
      sendTo: "{name} に送信",
      sendToLabel: "このセッションのプロジェクトを選択",
      chooseProjectLabel: "プロジェクト",
      chooseProjectPlaceholder: "プロジェクト名を入力…",
      chooseProjectHint: "選択",
      skipProjectHint: "閉じる",
      noProjectMatches: "一致するプロジェクトがありません",
      commands: {
        label: "コマンド",
        mode: "承認モード",
        run: "実行",
        complete: "補完",
        noOptions: "一致する項目がありません",
        needsConversation: "最初のメッセージの送信後に使えます",
        whileRunning: "応答が終わると使えます",
        notRunning: "実行中の応答はありません",
        noEffort: "このモデルでは調整できません",
        text: {
          compact: "要約で重視する内容",
          rename: "新しい名前",
          side: "すぐに尋ねる質問",
          new: "新しいセッションの最初のメッセージ",
          search: "検索する内容",
          orchestrator: "指揮者へのメッセージ",
        },
        groups: {
          session: "セッション",
          message: "メッセージ",
          pine: "Pine",
        },
      },
      label: "セッションのメッセージ",
      placeholder: "タスクを説明するか、必要なことを具体的に伝えてください…",
      draftPlaceholder:
        "タスクを説明するか、{'@'} を入力してプロジェクトを選択",
      steeringPlaceholder: "要件を追加するか、方向を変更してください…",
      optimizePrompt: "指示を最適化",
      optimizingPrompt: "最適化しています…",
      optimizePromptFailed: "指示を最適化できませんでした",
      optimizePromptFailedDescription:
        "設定 › モデル で指示最適化モデルを確認して、もう一度お試しください。",
      undoPromptOptimization: "最適化を元に戻す",
      acceptReplySuggestion: "Tab または → キーで提案を採用",
      useReplySuggestion: "提案を採用",
      addAttachment: "添付ファイルを追加",
      addFile: "ファイルを追加",
      addFolder: "フォルダを追加",
      addSession: "会話",
      addProject: "プロジェクト",
      projectAttachment: "プロジェクト",
      attachProjectTitle: "プロジェクトを追加",
      attachProjectDescription:
        "エージェントはそのフォルダでも、元のプロジェクトと同じ権限で作業できます。",
      noOtherProjects: "追加できるプロジェクトはほかにありません。",
      folderAttachment: "フォルダ",
      sessionAttachment: "会話",
      untitledSessionAttachment: "無題の会話",
      attachmentLines: "{startLine}～{endLine} 行目",
      openAttachment: "添付ファイル {name} を開く",
      attachmentOpenFailed:
        "システムの既定のアプリケーションで添付ファイルを開けませんでした",
      removeAttachment: "添付ファイル {name} を削除",
      contextSelection: "選択：「{text}」",
      authoring: {
        skill: "Pine と一緒にスキルを作成",
        automation: "Pine と一緒にオートメーションを作成",
        mcp: "Pine と一緒に MCP サーバーを管理",
        remove: "通常の会話にする",
      },
      folderGrants: {
        label: "この会話で使えるフォルダ",
        revoke: "{path} へのアクセスを取り消す",
        revokeFailed: "フォルダのアクセスを取り消せませんでした",
      },
      contextCapturing: "使用中のアプリを取り込んでいます…",
      contextRemove: "削除するには",
      contextRemoveButton: "コンテキストを削除",
      attachmentPickerFailed: "選択した項目を開けないか、確認できませんでした",
      attachmentDropFailed: "ドロップした添付ファイルを確認できませんでした",
      attachmentPasteFailed:
        "貼り付けたテキスト、画像、ファイルを保存できませんでした",
      sessionAttachmentFailed: "選択した会話を添付できませんでした",
      dropAttachmentsTitle: "ドロップして添付ファイルを追加",
      dropAttachmentsDescription:
        "複数のファイルやフォルダをまとめて追加できます",
      send: "メッセージを送信",
      steer: "応答の方向を調整",
      stop: "応答を停止",
      sendWithoutScrolling: "最下部に移動せずに送信",
      sendInBackground: "バックグラウンドで送信",
      dictate: "音声入力",
      stopDictation: "音声入力を停止",
      dictationPreparing: "準備しています…",
      dictationListening: "聞き取っています…",
      dictationFinishing: "最後の言葉を入力しています…",
      dictationFailed: "音声入力できませんでした",
      steerWithoutScrolling: "最下部に移動せずに方向を調整",
      withdrawSteering: "待機中のメッセージを取り消す",
      withdrawSteeringFailed: "待機中のメッセージを取り消せませんでした",
      withdrawSteeringLabel: "取り消す",
      titleSuggestion: "このセッションの名前を「{title}」に変更しますか？",
      titleSuggestionHint:
        "このセッションの名前はあなたが付けたため、Pine は変更前に確認します。",
      titleSuggestionAccept: "名前を変更",
      titleSuggestionDismiss: "今はしない",
      titleSuggestionNever: "今後提案しない",
      titleSuggestionFailed: "セッションのタイトルを更新できませんでした",
      sendSteeringNow: "待機中のメッセージを今すぐ送信",
      sendSteeringNowLabel: "今すぐ送信",
      sendSteeringNowFailed: "待機中のメッセージを送信できませんでした",
      sendAllSteeringNowFailed:
        "待機中のメッセージをまとめて送信できませんでした",
      model: "モデル",
      selectModel: "モデルを選択",
      reasoningEffort: "推論の強度",
      approval: {
        askForPermissionLabel: "自分で確認",
        askForPermission:
          "ワークスペース外の許可されていない操作は、確認を求めます。",
        agentDecidesLabel: "自動承認",
        agentDecides: "自律性と制御のバランスを取り、必要な場面で確認します。",
        autonomousLabel: "自律作業",
        autonomous:
          "自律性を最大限に高め、確認のために止まることはありません。",
        yoloLabel: "YOLO",
        yolo: "すべての権限制限を解除します。おすすめしません。",
        yoloConfirmTitle: "「YOLO」を有効にしますか？",
        yoloConfirmDescription:
          "最新の言語モデルは大きく進歩していますが、出力は依然として予測できないことがあります。このオプションを有効にすると、取り返しのつかないデータ損失などのリスクを自己責任で負うことになります。",
        yoloConfirmAction: "有効にする",
        yoloDontShowAgain: "今後表示しない",
        yoloHint:
          "YOLO を有効にしました。すべての権限制限が解除され、元に戻せないデータ損失につながる可能性があります。",
      },
      contextUsage: {
        label: "コンテキスト使用量",
        usedTokens: "使用トークン数",
        contextWindow: "コンテキストウィンドウ",
        utilization: "使用率",
        cost: "会話のコスト",
        cacheHitRate: "キャッシュヒット率",
        responseSpeed: "応答速度",
        peak: "ピーク",
        peakDescription: "この時間帯は、DeepSeek の料金が 2 倍になります。",
        cacheExpired: "キャッシュ切れ",
        cacheExpiredIdle:
          "会話がしばらく止まっていたため、モデルは全体を処理し直します。次のメッセージは時間がかかり、使用量も増えることがあります。",
        cacheExpiredSwitchedAllowance:
          "新しいモデルは、まず会話全体を処理します。次のメッセージは時間がかかり、使用量も増えることがあります。",
        cacheExpiredSwitchedCost:
          "新しいモデルは、まず会話全体を処理します。次のメッセージは時間がかかり、費用も増えることがあります。",
        cacheExpiredLevelAllowance:
          "推論の強度が変わったため、モデルが会話全体を処理し直すことがあります。次のメッセージは時間がかかり、使用量も増えることがあります。",
        cacheExpiredLevelCost:
          "推論の強度が変わったため、モデルが会話全体を処理し直すことがあります。次のメッセージは時間がかかり、費用も増えることがあります。",
        unknown: "不明",
        compactNow: "コンテキストを今すぐ圧縮",
        compacting: "圧縮中…",
        costLimit: "セッションのコスト上限",
        limitReachedTitle: "コスト上限に達しました",
        limitReachedDescription:
          "このセッションは {cost} を使用し、上限 {limit} に達したため停止しました。",
        limitReachedPrompt:
          "このセッションはコスト上限に達しました。続けるには上限を引き上げるか解除してください。",
      },
    },
    approvalReasons: {
      failures: {
        noApprovalModel: "承認モデルが設定されていません。",
        noResponse: "レビュー担当モデルから応答がありませんでした。",
        noRuling: "レビュー担当モデルが判定を提出しませんでした。",
        malformedRulings: "レビュー担当モデルの判定の形式が正しくありません。",
        rulingCountMismatch:
          "レビュー担当モデルがツール呼び出しごとに 1 件の判定を返しませんでした。",
        streamFailed: "レビュー担当モデルのストリームが失敗しました。",
        omittedCall:
          "レビュー担当モデルの判定にこのツール呼び出しが含まれていませんでした。",
      },
      autoReviewUnavailable: "自動レビューを利用できません：{detail}",
      autoReviewerDenied: "自動レビューがこの呼び出しを拒否しました。",
      escalationLimit:
        "このターンのエスカレーションが多すぎます。エージェントは操作と理由を見直してから再試行する必要があります。",
      authorizationUnclear:
        "理由からはこの呼び出しが承認済みとは判断できません。エージェントは必要性と範囲を具体的に説明してから再試行する必要があります。",
    },
    approvalRequest: {
      autoApprovalFailed: "自動承認に失敗しました",
      autoApprovalFallback: "自動承認に失敗しました。手動で確認してください。",
      title: "承認が必要です",
      triggerPreExecution: "Pine はこの操作を実行する前に確認を求めています。",
      triggerSandboxDenied:
        "この操作はサンドボックスによってブロックされました。承認すると、サンドボックス外で再実行されます。",
      triggerAuthorizeDenied:
        "この操作は、Pine と共有されているフォルダの外のパスにアクセスします。承認すると、フォルダの許可に関係なく実行されます。",
      triggerDestructivePattern:
        "この操作は破壊的なコマンドの判定条件に一致しました。実行前に内容をご確認ください。",
      triggerPrivilegedExecution:
        "この操作は、Pine のプロジェクトサンドボックス外でのネイティブ実行を求めています。",
      triggerLongContextActivation:
        "Pine が新しいツールを有効にしようとしています。続ける前に確認してください。",
      explanationLoading: "承認モデルがこの操作を説明しています…",
      risks: "リスク",
      details: "技術的な詳細",
      explainedBy: "承認モデルによる説明",
      explanationCaveat:
        "これは承認モデルによるリクエストの解釈です。実際に実行されるのは「技術的な詳細」にある元のパラメーターです。",
      detailsReason: "確認が必要な理由",
      detailsDescription: "エージェントの説明",
      detailsParameters: "元のパラメーター",
      mcp: {
        titleAdd: "Pine が MCP サーバー「{name}」を追加しようとしています。",
        titleUpdate: "Pine が MCP サーバー「{name}」を変更しようとしています。",
        titleRename:
          "Pine が MCP サーバー「{previousName}」を変更し、名前を「{name}」に変えようとしています。",
        titleEnable:
          "Pine が MCP サーバー「{name}」を再び有効にしようとしています。",
        intro:
          "承認すると、次のメッセージからエージェントがこのサーバーのツールを使えるようになります。",
        runs: "このコンピューターで実行",
        runsNote: "あなたの権限で、Pine のサンドボックスの外で動作します。",
        connects: "接続先",
        scope: "利用範囲",
        scopeGlobal: "すべてのプロジェクト",
        scopeProject: "このプロジェクトのみ",
        credentials: "渡される認証情報",
        credentialsNote: "値は表示されません。",
        definition: "サーバー定義",
      },
      liveContext: {
        title: "Pine がこの会話でライブコンテキストを開始しようとしています。",
        intro: {
          octavo:
            "聞こえた内容を Octavo に送って文字起こしし、エージェントがその文字起こしを読めるようになります。音声は保存されません。",
          device:
            "この Mac で聞こえた内容を文字起こしし、エージェントがその文字起こしを読めるようになります。音声は保存されません。",
        },
        note: "ライブコンテキストのカードからいつでも一時停止・停止できます。",
      },
      folderAccess: {
        title:
          "Pine が、この会話でプロジェクト外のフォルダを使う許可を求めています。",
        note: "この会話でのみ有効です。許可したフォルダは入力欄の上に表示され、いつでも 1 つずつ取り消せます。",
        include: "{path} へのアクセスを許可",
        access: "{path} のアクセス権",
        allow: "この会話で許可",
        addToProject: "プロジェクトに追加",
        addFailed: "フォルダをプロジェクトに追加できませんでした",
        addFailedDescription:
          "プロジェクトの別の会話が作業中か、フォルダがプロジェクトの既存のフォルダと重なっている可能性があります。この会話でのみ許可することはできます。",
      },
      detailsReviewerNotes: "レビューのメモ",
      approve: "承認",
      reject: "拒否",
      activateNow: "今すぐ有効化",
      compactFirst: "圧縮してから続行",
      abortActivation: "中止",
      activationTools: {
        activate_computer_use:
          "コンピュータ操作：Pine が画面を見て、アプリを操作できるようになります。",
        activate_skill_authoring:
          "Skill 作成：Pine が Skill を作成・編集できるようになります。",
        activate_automation_authoring:
          "オートメーション作成：Pine がオートメーションを作成・編集できるようになります。",
        activate_mcp_authoring:
          "MCP 管理：Pine が MCP サーバーを追加・変更・削除できるようになります。",
        activate_media_generation:
          "メディア生成：Pine が画像や動画を生成できるようになります。",
      },
      activationWhy:
        "このモデルは会話の途中でツールを追加できません。有効にするとリクエストの先頭が変わり、プロバイダーがキャッシュしている約 {tokens} のコンテキストは使えなくなります。",
      activationNowEffect:
        "今すぐ有効化：このターンはコンテキスト全体を通常料金で再処理するため、応答が遅くなり費用も増えます。その後はキャッシュが通常どおり働きます。",
      activationCompactEffect:
        "圧縮してから続行：先に会話を要約してからツールを有効にします。圧縮はキャッシュ済みのコンテキストを再利用するため、再処理より費用はたいてい大幅に安く、その後のやり取りも短く安くなります。初期の詳細が要約から省かれることがあります。",
      guide: "指示を添えて拒否",
    },
    questionnaireRequest: {
      progress: "質問 {current} / {total}",
      customAnswer: "自由に入力…",
      required: "続行するには回答を選択してください。",
      previous: "前へ",
      next: "次へ",
      cancel: "キャンセル",
      submit: "送信",
    },
    transcript: {
      search: {
        placeholder: "会話内を検索",
        results: "検索結果",
        noResults: "一致する内容はありません",
        loading: "以前のメッセージを検索中",
        you: "あなた",
        pine: "Pine",
      },
      deleteMessage: "メッセージを削除",
      confirmDeleteMessage: "削除を確認",
      deleteMessageFailed: "メッセージを削除できませんでした",
      copyMessage: "メッセージをコピー",
      copyMessageFailed: "メッセージをコピーできませんでした",
      editMessage: "メッセージを編集",
      retry: "再試行",
      retryFailed: "再試行できませんでした",
      editMessageFailed: "編集したメッセージを再送信できませんでした",
      editMessageLabel: "編集したメッセージ",
      sendEditedMessage: "送信",
      error: "エラー",
      stopped: "停止しました",
      busyError: {
        retrying: "モデルのサービスが混み合っています。再試行しています…",
        retryingCount:
          "モデルのサービスが混み合っています。再試行しています（{attempt}/{max} 回目）…",
      },
      networkError: {
        retrying: "ネットワークに問題があります。再試行しています…",
        retryingCount:
          "ネットワークに問題があります。再試行しています（{attempt}/{max} 回目）…",
        failed:
          "接続が切れたため、この返信を完了できませんでした。ネットワークを確認して、もう一度お試しください。",
        failedAfterRetries:
          "接続が切れ、{retries} 回再試行しても回復しませんでした。ネットワークを確認して、もう一度お試しください。",
      },
      queuedSubSession: {
        status: "このサブセッションは順番を待っています。",
        hint: "同時に実行できるサブセッションが Octavo プランの上限に達しています。ほかのサブセッションが終わると、自動的に始まります。",
      },
      queuedRequest: {
        status: "この返信は順番を待っています。",
        hint: "同時に送れるリクエストが Octavo プランの上限に達しています。ほかのリクエストが終わると、自動的に続行します。",
      },
      awaitingResponse: {
        status: "Pine はまだモデルプロバイダからの応答を待っています。",
        hint: "このメッセージが数十秒たっても消えない場合は、ネットワーク接続とモデルプロバイダの稼働状況を確認してください。",
      },
      emptyDescription: "質問でも、タスクでも、ふとしたひらめきでも",
      emptyTitle: "不可能に挑んでみましょう",
      loadHistory: "以前のメッセージを読み込む",
      loadingHistory: "読み込み中",
      scrollToBottom: "一番下までスクロール",
      outline: "会話のアウトライン",
      outlineAttachments: "[添付ファイル]",
      outlineInteractive: "[インタラクティブな内容]",
      outlineEmpty:
        "メッセージを送信すると、あなたの発言がここに表示されます。",
      thinking: "推論",
      thinkingActive: "考え中（{duration}）",
      thinkingComplete: "{duration} 考えました",
      thinkingCompleteWithoutDuration: "考えました",
      workBlock: {
        failed: "失敗",
        steps: "{count} 件の操作を実行しました",
        thinking: "考え中",
        writing: "執筆中",
        preparing: "ツール呼び出しを準備中",
        working: "作業中",
        done: "完了",
        thinkingDialogDescription: "このステップでのモデルの思考の全文",
      },
      thinkingDuration: {
        minutes: "{minutes} 分 {seconds} 秒",
        seconds: "{value} 秒",
      },
      sessionNotice: {
        finished: "サブセッション {name} が完了しました",
        failed: "サブセッション {name} が失敗しました",
        awaitingApproval: "サブセッション {name} が承認を待っています",
        stopped: "サブセッション {name} を停止しました",
        untitled: "無題",
      },
      relay: {
        startedBy: "{name} から開始",
        from: "{name} から",
      },
      backgroundTask: {
        completed: "バックグラウンドプロセス {name} が完了しました",
        failed: "バックグラウンドプロセス {name} が失敗しました",
        killed: "バックグラウンドプロセス {name} を停止しました",
        running: "バックグラウンドプロセス {name} を実行中です",
      },
      compaction: {
        running: "コンテキストを圧縮中",
        complete: "コンテキストを圧縮しました",
        error: "コンテキストの圧縮に失敗しました",
        aborted: "コンテキストの圧縮をキャンセルしました",
      },
      toolSteps: {
        bash: {
          active: "{count} 件のコマンドを実行中",
          complete: "{count} 件のコマンドを実行しました",
        },
        browser: {
          active: "ブラウザ操作を {count} 回実行中",
          complete: "ブラウザ操作を {count} 回実行しました",
        },
        computer: {
          active: "コンピュータ操作を {count} 回実行中",
          complete: "コンピュータ操作を {count} 回実行しました",
        },
        edit: {
          active: "{count} 件のファイルを編集中",
          complete: "{count} 件のファイルを編集しました",
        },
        generic: {
          active: "{count} 件のツールを使用中",
          complete: "{count} 件のツールを使用しました",
        },
        read: {
          active: "{count} 件のファイルを読み取り中",
          complete: "{count} 件のファイルを読み取りました",
        },
        readMedia: {
          active: "{count} 件のメディアファイルを読み取り中",
          complete: "{count} 件のメディアファイルを読み取りました",
        },
        fileSearch: {
          active: "ファイルを {count} 回検索中",
          complete: "ファイルを {count} 回検索しました",
        },
        search: {
          active: "{count} 回検索中",
          complete: "{count} 回検索しました",
        },
        recall: {
          active: "履歴を {count} 回検索中",
          complete: "履歴を {count} 回検索しました",
        },
        fetch: {
          active: "{count} 件のウェブページを取得中",
          complete: "{count} 件のウェブページを取得しました",
        },
        media: {
          active: "{count} 枚の画像を生成中",
          complete: "{count} 枚の画像を生成しました",
        },
        mcp: {
          active: "{count} 件の MCP 操作を実行中",
          complete: "{count} 件の MCP 操作を実行しました",
        },
        presentFile: {
          active: "{count} 件のファイルを提示中",
          complete: "{count} 件のファイルを提示しました",
        },
        submitArtifact: {
          active: "成果物を {count} 回提出中",
          complete: "成果物を {count} 回提出しました",
        },
        workbenchState: {
          active: "ワークベンチの状態を確認中",
          complete: "ワークベンチの状態を確認しました",
        },
        workbench: {
          active: "ワークベンチを整理中",
          complete: "ワークベンチを整理しました",
        },
        automation: {
          active: "{count} 件の自動化操作を実行中",
          complete: "{count} 件の自動化操作を実行しました",
        },
        model: {
          active: "モデルを {count} 回確認中",
          complete: "モデルを {count} 回確認しました",
        },
        datetime: {
          active: "時刻を {count} 回確認中",
          complete: "時刻を {count} 回確認しました",
        },
        orchestrator: {
          active: "指揮操作を {count} 回実行中",
          complete: "指揮操作を {count} 回実行しました",
        },
        liveContext: {
          active: "ライブコンテキストを {count} 回使用中",
          complete: "ライブコンテキストを {count} 回使用しました",
        },
        memory: {
          active: "メモリを {count} 回使用中",
          complete: "メモリを {count} 回使用しました",
        },
        mcpConfig: {
          active: "MCP サーバーを {count} 回設定中",
          complete: "MCP サーバーを {count} 回設定しました",
        },
        project: {
          active: "{count} 件のプロジェクト操作を実行中",
          complete: "{count} 件のプロジェクト操作を実行しました",
        },
        session: {
          active: "{count} 件のセッション操作を実行中",
          complete: "{count} 件のセッション操作を実行しました",
        },
        background: {
          active: "{count} 件のバックグラウンドプロセスを管理中",
          complete: "{count} 件のバックグラウンドプロセスを管理しました",
        },
        todo: {
          active: "ToDo を {count} 回更新中",
          complete: "ToDo を {count} 回更新しました",
        },
        write: {
          active: "{count} 件のファイルを書き込み中",
          complete: "{count} 件のファイルを書き込みました",
        },
        skill: {
          active: "{count} 件のスキルを処理中",
          complete: "{count} 件のスキルを処理しました",
        },
      },
      automationRun: {
        started: "自動化の実行",
      },
      toolKinds: {
        bash: "コマンド実行",
        browser: "ブラウザ操作",
        computer: "コンピュータ操作",
        edit: "編集",
        generic: "ツール",
        media: "画像生成",
        mcp: "MCP 操作",
        read: "読み取り",
        readMedia: "メディアの読み取り",
        search: "検索",
        fileSearch: "ファイル検索",
        recall: "履歴検索",
        fetch: "ウェブ取得",
        presentFile: "ファイルの提示",
        submitArtifact: "成果物の提出",
        workbench: "ワークベンチの変更",
        workbenchState: "ワークベンチの状態",
        automation: "自動化の操作",
        model: "モデルの確認",
        datetime: "日時",
        orchestrator: "指揮操作",
        liveContext: "ライブコンテキスト",
        mcpConfig: "MCP 設定",
        memory: "メモリ",
        project: "プロジェクト操作",
        session: "セッション操作",
        background: "バックグラウンドプロセス",
        todo: "ToDo",
        skill: "スキル",
        write: "書き込み",
      },
      toolParams: {
        invalidUrl: "無効な URL",
        searchDomainTypeSuffix: "{value}",
        searchTypes: {
          web: "ウェブ",
          news: "ニュース",
          researchPaper: "研究論文",
        },
        searchRecency: "過去 {value}",
        searchRecencyUnits: {
          days: "{count} 日",
          hours: "{count} 時間",
          minutes: "{count} 分",
        },
        searchIncludedDomain: "サイト {value}",
        searchMoreSites: "ほか {count} サイト",
        searchPage: "{value} ページ目",
        fetchMoreUrls: "ほか {count} 件のウェブページ",
        fetchHighlights: "ハイライト：{value}",
      },
      toolDetails: {
        reviewHistory: "審査履歴",
        noReviewModel: "承認モデルを取得できません",
        reviewKinds: {
          decisions: "Decisions スクリーニング",
          model: "承認モデル",
        },
        reviewOutcomes: {
          allow: "許可",
          deny: "拒否",
          needs_user: "ユーザーの確認が必要",
          fallback: "モデル審査へ移行",
          error: "審査失敗",
        },
        reviewReasons: {
          decisionsAllow:
            "Decisions の一次審査で、この操作はユーザーの許可と承認ルールに沿っていると判断されました。",
          decisionsNeedsUser:
            "Decisions の一次審査で、この操作の権限とリスクを確認するよう求められました。",
          decisionsModelReview:
            "Decisions がモデルによる詳細な審査を求めました。",
          decisionsNoAnswer:
            "Decisions はこのツール呼び出しに有効な回答を返しませんでした。",
          decisionsNoApiKey:
            "Decisions の一次審査に使える OpenRouter API キーがありません。",
        },
        title: "ツール呼び出しの詳細",
        description: "このツール呼び出しの状態、パラメータ、結果を確認します。",
        status: "実行状態",
        approval: "承認状態",
        tool: "ツール",
        callId: "呼び出し ID",
        duration: "所要時間",
        durationMilliseconds: "{value} ミリ秒",
        durationSeconds: "{value} 秒",
        submittedFiles: "提出したファイル",
        parameters: "LLM パラメータ",
        result: "ツールの結果",
        rejectionReason: "拒否の理由",
        noParameters: "パラメータなし",
        noResult: "結果はまだありません",
        editHunk: "編集 {count}",
        webPage: "ページ",
        webSnippet: "スニペット",
        question: "質問",
        answer: "回答",
        file: "ファイル",
        line: "行",
        match: "一致",
        moreResults:
          "他にも結果があります。エージェントは続きから取得できます。",
        format: "形式",
        kind: "種類",
        imageResult: "画像の結果",
        multipleChoice: "複数選択",
        embeddedImage: "埋め込み画像",
        statuses: {
          pending: "待機中",
          running: "実行中",
          complete: "完了",
          error: "失敗",
          reviewing: "自動承認を実行中",
          awaitingApproval: "ユーザーの承認待ち",
          autoApprovalDenied: "自動承認で拒否されました",
          userApprovalDenied: "ユーザーが拒否しました",
          stopped: "停止しました",
          sandboxDenied: "サンドボックスが拒否しました",
        },
        approvals: {
          awaitingApproval: "ユーザーの承認待ち",
          autoApproved: "自動で承認されました",
          autoDenied: "自動で拒否されました",
          userApproved: "ユーザーが承認しました",
          userDenied: "ユーザーが拒否しました",
          sandboxDenied: "サンドボックスが拒否しました",
        },
      },
      tools: {
        operationSeparator: "：",
        activateComputerUse: {
          complete: "コンピュータ操作を有効にしました",
          error: "コンピュータ操作を有効にできませんでした",
          running: "コンピュータ操作を有効にしています",
          awaiting: "コンピュータ操作を有効にする前に選択を待っています",
          denied: "コンピュータ操作は有効になっていません",
        },
        activatePineOps: {
          complete: "Pine の操作を有効にしました",
          error: "Pine の操作を有効にできませんでした",
          running: "Pine の操作を有効にしています",
        },
        questionnaire: {
          complete: "{count} 件の質問への回答を受け取りました",
          error: "質問を準備できませんでした",
          running: "いくつかの質問を準備中",
        },
        presentFile: {
          complete: "提示しました：",
          error: "提示できませんでした：",
          running: "提示中：",
        },
        submitArtifact: {
          complete: "{count} 件のファイルを提出しました：",
          completeOne: "ファイルを提出しました：",
          error: "提出できませんでした：",
          partial: "{total} 件中 {count} 件のファイルを提出しました：",
          partialOne: "{total} 件中 1 件のファイルを提出しました：",
          running: "{count} 件のファイルを提出中：",
          runningOne: "ファイルを提出中：",
        },
        workbench: {
          state: {
            complete: "ワークベンチの状態を確認しました",
            error: "ワークベンチの状態を確認できませんでした",
            running: "ワークベンチの状態を確認中",
          },
          open: {
            complete: "ワークベンチで {panel} を表示しました",
            error: "ワークベンチで {panel} を表示できませんでした",
            running: "ワークベンチで {panel} を表示中",
          },
          closeCard: {
            complete: "{panel} カードを閉じました",
            error: "{panel} カードを閉じられませんでした",
            running: "{panel} カードを閉じています",
          },
          close: {
            complete: "ワークベンチを閉じました",
            error: "ワークベンチを閉じられませんでした",
            running: "ワークベンチを閉じています",
          },
          arrange: {
            complete:
              "ワークベンチを整理しました：{top} を上、{bottom} を下に配置",
            completeSingle: "ワークベンチを整理し、{panel} のみを表示しました",
            error: "ワークベンチを整理できませんでした",
            running: "ワークベンチを整理中",
          },
          guide: {
            complete: "ガイド「{guide}」を開きました",
            error: "ガイド「{guide}」を開けませんでした",
            running: "ガイド「{guide}」を開いています",
          },
          guideUnknown: {
            complete: "ガイドを開きました",
            error: "ガイドを開けませんでした",
            running: "ガイドを開いています",
          },
        },
        automation: {
          activate: {
            running: "自動化ツールを読み込み中",
            complete: "自動化ツールを読み込みました",
            error: "自動化ツールを読み込めませんでした",
          },
          list: {
            running: "自動化の一覧を確認中",
            complete: "自動化の一覧を確認しました",
            error: "自動化の一覧を読み込めませんでした",
          },
          get: {
            running: "自動化を読み込み中: ",
            complete: "自動化を読み込みました: ",
            error: "自動化を読み込めませんでした: ",
          },
          check: {
            running: "自動化を検証中: ",
            complete: "自動化を検証しました: ",
            error: "自動化を検証できませんでした: ",
          },
          create: {
            running: "自動化を作成中: ",
            complete: "自動化を作成しました: ",
            error: "自動化を作成できませんでした: ",
          },
          update: {
            running: "自動化を更新中: ",
            complete: "自動化を更新しました: ",
            error: "自動化を更新できませんでした: ",
          },
          pause: {
            running: "自動化を一時停止中: ",
            complete: "自動化を一時停止しました: ",
            error: "自動化を一時停止できませんでした: ",
          },
          resume: {
            running: "自動化を再開中: ",
            complete: "自動化を再開しました: ",
            error: "自動化を再開できませんでした: ",
          },
          runNow: {
            running: "自動化を開始中: ",
            complete: "自動化を開始しました: ",
            error: "自動化を開始できませんでした: ",
          },
          delete: {
            running: "自動化を削除中: ",
            complete: "自動化を削除しました: ",
            error: "自動化を削除できませんでした: ",
          },
          report: {
            running: "実行結果を報告中",
            complete: "新しい結果を報告しました: ",
            nothing: "新しい内容はないと報告しました: ",
            error: "実行結果を報告できませんでした",
          },
        },
        model: {
          list: {
            running: "利用可能なモデルを確認中",
            complete: "利用可能なモデルを確認しました",
            error: "モデルの一覧を読み込めませんでした",
          },
        },
        datetime: {
          running: "日時を取得中",
          complete: "日時を取得しました",
          error: "日時を取得できませんでした",
        },
        orchestrator: {
          overview: {
            running: "Pine の状況を確認中",
            complete: "Pine の状況を確認しました",
            error: "Pine の状況を確認できませんでした",
          },
          dispatch: {
            running: "依頼中",
            complete: "依頼しました",
            error: "依頼できませんでした",
          },
          digest: {
            running: "セッションの進捗を確認中",
            complete: "セッションの進捗を確認しました",
            error: "セッションの進捗を確認できませんでした",
          },
          watch: {
            running: "セッションの見守りを設定中",
            complete: "セッションの見守りを設定しました",
            error: "セッションの見守りを設定できませんでした",
          },
          settings: {
            running: "設定を確認中",
            complete: "設定を確認しました",
            error: "設定を確認できませんでした",
          },
          file: {
            running: "ファイルを WeChat に送信中",
            complete: "ファイルを WeChat に送信しました",
            error: "ファイルを送信できませんでした",
          },
          quiet: {
            running: "今は知らせないことにしています",
            complete: "今は知らせないことにしました",
            error: "先に返信が必要です",
          },
        },
        liveContext: {
          read: {
            running: "ライブコンテキストの文字起こしを読み込み中",
            complete: "ライブコンテキストの文字起こしを読み込みました",
            error: "ライブコンテキストの文字起こしを読み込めませんでした",
          },
          start: {
            running: "ライブコンテキストを開始中",
            complete: "ライブコンテキストを開始しました",
            error: "ライブコンテキストを開始できませんでした",
          },
          pause: {
            running: "ライブコンテキストを一時停止中",
            complete: "ライブコンテキストを一時停止しました",
            error: "ライブコンテキストを一時停止できませんでした",
          },
          resume: {
            running: "ライブコンテキストを再開中",
            complete: "ライブコンテキストを再開しました",
            error: "ライブコンテキストを再開できませんでした",
          },
          stop: {
            running: "ライブコンテキストを停止中",
            complete: "ライブコンテキストを停止しました",
            error: "ライブコンテキストを停止できませんでした",
          },
        },
        memory: {
          list: {
            running: "メモリ一覧を確認中",
            complete: "メモリ一覧を確認しました",
            error: "メモリ一覧を読み込めませんでした",
          },
          read: {
            running: "メモリを読み込み中: ",
            complete: "メモリを読み込みました: ",
            error: "メモリを読み込めませんでした: ",
          },
          save: {
            running: "メモリを保存中: ",
            complete: "メモリを保存しました: ",
            error: "メモリを保存できませんでした: ",
          },
          remove: {
            running: "メモリを削除中: ",
            complete: "メモリを削除しました: ",
            error: "メモリを削除できませんでした: ",
          },
        },
        mcpConfig: {
          activate: {
            running: "MCP 設定ツールを読み込み中",
            complete: "MCP 設定ツールを読み込みました",
            error: "MCP 設定ツールを読み込めませんでした",
          },
          list: {
            running: "MCP サーバー一覧を確認中",
            complete: "MCP サーバー一覧を確認しました",
            error: "MCP サーバー一覧を読み込めませんでした",
          },
          create: {
            running: "MCP サーバーを追加中: ",
            complete: "MCP サーバーを追加しました: ",
            error: "MCP サーバーを追加できませんでした: ",
          },
          update: {
            running: "MCP サーバーを更新中: ",
            complete: "MCP サーバーを更新しました: ",
            error: "MCP サーバーを更新できませんでした: ",
          },
          enable: {
            running: "MCP サーバーを有効化中: ",
            complete: "MCP サーバーを有効にしました: ",
            error: "MCP サーバーを有効にできませんでした: ",
          },
          disable: {
            running: "MCP サーバーを無効化中: ",
            complete: "MCP サーバーを無効にしました: ",
            error: "MCP サーバーを無効にできませんでした: ",
          },
          remove: {
            running: "MCP サーバーを削除中: ",
            complete: "MCP サーバーを削除しました: ",
            error: "MCP サーバーを削除できませんでした: ",
          },
        },
        project: {
          folderAccess: {
            complete: "アクセスを許可されました：",
            error: "アクセスできませんでした：",
            running: "アクセスを要求中：",
            unchanged: "アクセス権を確認しました：",
          },
          list: {
            complete: "プロジェクトを一覧表示しました",
            error: "プロジェクトを一覧表示できませんでした",
            running: "プロジェクトを一覧表示中",
          },
          teleport: {
            complete: "プロジェクトに移動しました：",
            declined: "プロジェクトへ移動しませんでした：",
            error: "プロジェクトに移動できませんでした：",
            running: "プロジェクトへの移動を確認中：",
          },
          create: {
            running: "プロジェクトを作成中：",
            complete: "プロジェクトを作成しました：",
            declined: "プロジェクトを作成しませんでした：",
            error: "プロジェクトを作成できませんでした：",
          },
          update: {
            running: "プロジェクトを編集中：",
            complete: "プロジェクトを編集しました：",
            declined: "プロジェクトを編集しませんでした：",
            error: "プロジェクトを編集できませんでした：",
          },
          delete: {
            running: "プロジェクトを削除中：",
            complete: "プロジェクトを削除しました：",
            declined: "プロジェクトを削除しませんでした：",
            error: "プロジェクトを削除できませんでした：",
          },
        },
        session: {
          search: {
            running: "セッションを検索中: ",
            complete: "セッションを検索しました: ",
            error: "セッションを検索できませんでした: ",
          },
          recent: {
            running: "最近のセッションを一覧表示中",
            complete: "最近のセッションを一覧表示しました",
            error: "セッションを一覧表示できませんでした",
          },
          new: {
            running: "セッションを開始中",
            complete: "セッションを開始しました。プロジェクト: ",
            declined: "セッションを開始しませんでした",
            error: "セッションを開始できませんでした",
            model: "（{model}）",
          },
          tree: {
            running: "セッションフォルダを読み込み中：",
            complete: "セッションフォルダを読み込みました：",
            error: "セッションフォルダを読み込めませんでした：",
          },
          organize: {
            running: "セッションを整理中：",
            complete: "セッションを整理しました：",
            declined: "セッションを整理しませんでした：",
            error: "セッションを整理できませんでした：",
          },
          rename: {
            running: "セッション名を変更中：",
            complete: "セッション名を変更しました：",
            kept: "セッション名をそのままにしました",
            error: "セッション名を変更できませんでした",
          },
          relatives: {
            running: "関連セッションを一覧中",
            complete: "関連セッションを一覧しました",
            error: "関連セッションを一覧できませんでした",
          },
          read: {
            running: "セッションを読み込み中：",
            complete: "セッションを読み込みました：",
            error: "セッションを読み込めませんでした：",
          },
          send: {
            running: "セッションにメッセージを送信中：",
            complete: "セッションにメッセージを送信しました：",
            error: "セッションにメッセージを送信できませんでした：",
          },
          stop: {
            running: "セッションを停止中: ",
            complete: "セッションを停止しました: ",
            idle: "実行中ではないため停止不要: ",
            declined: "セッションを停止しませんでした: ",
            error: "セッションを停止できませんでした: ",
          },
          delete: {
            running: "セッションを削除中",
            complete: "セッションを削除しました：",
            declined: "セッションを削除しませんでした",
            error: "セッションを削除できませんでした",
          },
        },
        background: {
          run: {
            running: "バックグラウンドプロセスを開始中：",
            complete: "バックグラウンドプロセスを開始しました：",
            error: "バックグラウンドプロセスを開始できませんでした：",
          },
          status: {
            running: "バックグラウンドプロセスを確認中",
            complete: "バックグラウンドプロセスを確認しました",
            error: "バックグラウンドプロセスを確認できませんでした",
          },
          logs: {
            running: "出力を読み取り中：",
            complete: "出力を読み取りました：",
            error: "出力を読み取れませんでした：",
          },
          kill: {
            running: "停止中：",
            complete: "停止しました：",
            error: "停止できませんでした：",
          },
        },
        todo: {
          create: {
            running: "ToDo を追加中：",
            complete: "ToDo を追加しました：",
          },
          start: {
            running: "ToDo を開始中：",
            complete: "ToDo を開始しました：",
          },
          complete: {
            running: "ToDo を完了にしています：",
            complete: "ToDo を完了にしました：",
          },
          reopen: {
            running: "未着手に戻しています：",
            complete: "未着手に戻しました：",
          },
          update: {
            running: "ToDo を更新中：",
            complete: "ToDo を更新しました：",
          },
          delete: {
            running: "ToDo を削除中：",
            complete: "ToDo を削除しました：",
          },
          get: {
            running: "ToDo を読み取り中：",
            complete: "ToDo を読み取りました：",
          },
          list: {
            running: "ToDo を読み取り中",
            complete: "ToDo を読み取りました",
          },
          clear: { running: "ToDo を消去中", complete: "ToDo を消去しました" },
          error: "ToDo の変更が拒否されました：",
        },
        reviewing: "{tool} をレビュー中：",
        writeLines: "（{count} 行）",
        denied: "{tool} を拒否しました：",
        awaitingApproval: "この {tool} はあなたの承認待ちです：",
        skillScopes: {
          global: "グローバル",
          project: "プロジェクト",
        },
        skillOperations: {
          activateAuthoring: {
            label: "スキル作成を有効にする",
            complete: "スキル作成を有効にしました",
            running: "スキル作成を有効にしています",
            error: "スキル作成を有効にできませんでした",
          },
          invoke: {
            label: "スキルを呼び出す",
            complete: "スキルを呼び出しました",
            running: "スキルを呼び出しています",
            error: "スキルを呼び出せませんでした",
          },
          listResources: {
            label: "スキルのリソースを一覧表示する",
            complete: "スキルのリソースを一覧表示しました",
            running: "スキルのリソースを一覧表示中",
            error: "スキルのリソースを一覧表示できませんでした",
          },
          readResource: {
            label: "スキルのリソースを読み取る",
            complete: "スキルのリソースを読み取りました",
            running: "スキルのリソースを読み取り中",
            error: "スキルのリソースを読み取れませんでした",
          },
          create: {
            label: "スキルを作成する",
            complete: "{scope}スキルを作成しました",
            running: "{scope}スキルを作成中",
            error: "{scope}スキルを作成できませんでした",
          },
          edit: {
            label: "スキルを編集する",
            complete: "{scope}スキルを編集しました",
            running: "{scope}スキルを編集中",
            error: "{scope}スキルを編集できませんでした",
          },
          remove: {
            label: "スキルを削除する",
            complete: "{scope}スキルを削除しました",
            running: "{scope}スキルを削除中",
            error: "{scope}スキルを削除できませんでした",
          },
        },
        mediaOperations: {
          activateMediaGeneration: {
            label: "メディア生成を有効にする",
            complete: "メディア生成を有効にしました",
            running: "メディア生成を有効にしています",
            error: "メディア生成を有効にできませんでした",
          },
          generateImage: {
            label: "画像を生成する",
            complete: "画像を生成しました",
            running: "画像を生成中",
            error: "画像を生成できませんでした",
          },
          generateVideo: {
            saved: "動画を保存しました",
            pending: "動画をキューに追加しました",
            inProgress: "動画を生成中",
            label: "動画を生成する",
            complete: "動画の生成を依頼しました",
            running: "動画を生成中",
            error: "動画を生成できませんでした",
          },
          listVideoModels: {
            label: "動画モデルを確認する",
            complete: "動画モデルを確認しました",
            running: "動画モデルを確認中",
            error: "動画モデルを確認できませんでした",
          },
          getVideoGeneration: {
            saved: "動画を保存しました",
            pending: "動画をキューに追加しました",
            inProgress: "動画を生成中",
            label: "動画の生成状況を確認する",
            complete: "動画の生成状況を確認しました",
            running: "動画の生成状況を確認中",
            error: "動画の生成状況を確認できませんでした",
          },
        },
        bash: {
          complete: { before: "", after: " を実行しました" },
          error: { before: "", after: " の実行に失敗しました" },
          running: { before: "", after: " を実行中" },
        },
        browser: {
          complete: { before: "ブラウザ操作を実行しました：", after: "" },
          error: { before: "ブラウザ操作に失敗しました：", after: "" },
          running: { before: "ブラウザ操作を実行中：", after: "" },
        },
        computer: {
          complete: { before: "コンピュータ操作を実行しました：", after: "" },
          error: { before: "コンピュータ操作に失敗しました：", after: "" },
          running: { before: "コンピュータ操作を実行中：", after: "" },
        },
        computerOperations: {
          screen: "画面",
          requestPermissions: {
            label: "システム権限を要求する",
            complete: "システム権限を要求しました",
            running: "システム権限を要求中",
            error: "システム権限を要求できませんでした",
          },
          installExtension: {
            label: "ブラウザ拡張機能をインストールする",
            complete: "ブラウザ拡張機能をインストールしました",
            running: "ブラウザ拡張機能をインストール中",
            error: "ブラウザ拡張機能をインストールできませんでした",
          },
          listApps: {
            label: "開いているアプリを確認する",
            complete: "開いているアプリを確認しました",
            running: "開いているアプリを確認中",
            error: "開いているアプリを確認できませんでした",
          },
          getAppState: {
            label: "アプリの状態を確認する",
            complete: "{app} アプリの状態を確認しました",
            completeNoApp: "アプリの状態を確認しました",
            running: "{app} アプリの状態を確認中",
            runningNoApp: "アプリの状態を確認中",
            error: "{app} アプリの状態を確認できませんでした",
            errorNoApp: "アプリの状態を確認できませんでした",
          },
          click: {
            label: "インターフェース要素をクリックする",
            complete: "インターフェース上の {target} をクリックしました",
            completeNoTarget: "インターフェースをクリックしました",
            running: "インターフェース上の {target} をクリック中",
            runningNoTarget: "インターフェースをクリック中",
            error: "インターフェース上の {target} をクリックできませんでした",
            errorNoTarget: "インターフェースをクリックできませんでした",
          },
          typeText: {
            label: "テキストを入力する",
            complete: "テキストを入力しました",
            running: "テキストを入力中",
            error: "テキストを入力できませんでした",
          },
          pressKey: {
            label: "キーを押す",
            complete: "キーを押しました",
            running: "キーを押しています",
            error: "キーを押せませんでした",
          },
          scroll: {
            label: "インターフェースをスクロールする",
            complete: "インターフェースをスクロールしました",
            running: "インターフェースをスクロール中",
            error: "インターフェースをスクロールできませんでした",
          },
          activateApp: {
            label: "アプリに切り替える",
            complete: "{app} に切り替えました",
            completeNoApp: "アプリに切り替えました",
            running: "{app} に切り替え中",
            runningNoApp: "アプリに切り替え中",
            error: "{app} に切り替えられませんでした",
            errorNoApp: "アプリに切り替えられませんでした",
          },
          screenshot: {
            label: "画面をキャプチャする",
            complete: "{app} のスクリーンショットを撮って確認しました",
            completeNoApp: "スクリーンショットを撮って確認しました",
            running: "{app} のスクリーンショットを撮って確認中",
            runningNoApp: "スクリーンショットを撮って確認中",
            error: "{app} のスクリーンショットを撮れませんでした",
            errorNoApp: "スクリーンショットを撮って確認できませんでした",
          },
          listDisplays: {
            label: "ディスプレイを確認する",
            complete: "ディスプレイを確認しました",
            running: "ディスプレイを確認中",
            error: "ディスプレイを確認できませんでした",
          },
          rightClick: {
            label: "インターフェース要素を右クリックする",
            complete: "インターフェース要素を右クリックしました",
            running: "インターフェース要素を右クリック中",
            error: "インターフェース要素を右クリックできませんでした",
          },
          drag: {
            label: "インターフェース要素をドラッグする",
            complete: "インターフェース要素をドラッグしました",
            running: "インターフェース要素をドラッグ中",
            error: "インターフェース要素をドラッグできませんでした",
          },
          setValue: {
            label: "フィールドの値を設定する",
            complete: "フィールドの値を設定しました",
            running: "フィールドの値を設定中",
            error: "フィールドの値を設定できませんでした",
          },
          browserOpenTab: {
            label: "ブラウザのタブを開く",
            complete: "ブラウザのタブを開きました",
            running: "ブラウザのタブを開いています",
            error: "ブラウザのタブを開けませんでした",
          },
          browserListTabs: {
            label: "ブラウザのタブを確認する",
            complete: "ブラウザのタブを確認しました",
            running: "ブラウザのタブを確認中",
            error: "ブラウザのタブを確認できませんでした",
          },
          browserUseTab: {
            label: "ブラウザのタブを使用する",
            complete: "ブラウザのタブを使用しました",
            running: "ブラウザのタブを使用中",
            error: "ブラウザのタブを使用できませんでした",
          },
          browserReleaseTab: {
            label: "ブラウザのタブを解放する",
            complete: "ブラウザのタブを解放しました",
            running: "ブラウザのタブを解放中",
            error: "ブラウザのタブを解放できませんでした",
          },
          browserSelectTab: {
            label: "ブラウザのタブを切り替える",
            complete: "ブラウザのタブを切り替えました",
            running: "ブラウザのタブを切り替え中",
            error: "ブラウザのタブを切り替えられませんでした",
          },
          browserCloseTab: {
            label: "ブラウザのタブを閉じる",
            complete: "ブラウザのタブを閉じました",
            running: "ブラウザのタブを閉じています",
            error: "ブラウザのタブを閉じられませんでした",
          },
          browserSnapshot: {
            label: "ウェブページを確認する",
            complete: "ウェブページ {target} を確認しました",
            completeNoTarget: "ウェブページを確認しました",
            running: "ウェブページ {target} を確認中",
            runningNoTarget: "ウェブページを確認中",
            error: "ウェブページ {target} を確認できませんでした",
            errorNoTarget: "ウェブページを確認できませんでした",
          },
          browserClick: {
            label: "ウェブページの要素をクリックする",
            complete: "ウェブページの要素をクリックしました",
            running: "ウェブページの要素をクリック中",
            error: "ウェブページの要素をクリックできませんでした",
          },
          browserType: {
            label: "ウェブページに入力する",
            complete: "ウェブページに入力しました",
            running: "ウェブページに入力中",
            error: "ウェブページに入力できませんでした",
          },
          browserPressKey: {
            label: "ウェブページでキーを押す",
            complete: "ウェブページでキーを押しました",
            running: "ウェブページでキーを押しています",
            error: "ウェブページでキーを押せませんでした",
          },
          browserCloseAllTabs: {
            label: "ブラウザのタブをすべて閉じる",
            complete: "ブラウザのタブをすべて閉じました",
            running: "ブラウザのタブをすべて閉じています",
            error: "ブラウザのタブをすべて閉じられませんでした",
          },
          browserNavigate: {
            label: "ウェブページに移動する",
            complete: "ウェブページに移動しました",
            running: "ウェブページに移動中",
            error: "ウェブページに移動できませんでした",
          },
          zoom: {
            label: "インターフェースをズームする",
            complete: "インターフェースをズームしました",
            running: "インターフェースをズーム中",
            error: "インターフェースをズームできませんでした",
          },
          hover: {
            label: "要素にカーソルを合わせる",
            complete: "要素にカーソルを合わせました",
            running: "要素にカーソルを合わせています",
            error: "要素にカーソルを合わせられませんでした",
          },
          wait: {
            label: "インターフェースを待機する",
            complete: "インターフェースを待機しました",
            running: "インターフェースを待機中",
            error: "インターフェースを待機できませんでした",
          },
          selectText: {
            label: "テキストを選択する",
            complete: "テキストを選択しました",
            running: "テキストを選択中",
            error: "テキストを選択できませんでした",
          },
        },
        edit: {
          complete: { before: "", after: " を編集しました" },
          error: { before: "", after: " を編集できませんでした" },
          running: { before: "", after: " を編集中" },
        },
        generic: {
          complete: { before: "", after: " を使用しました" },
          error: { before: "", after: " に失敗しました" },
          running: { before: "", after: " を使用中" },
        },
        mcp: {
          complete: "MCP の{operation}を実行しました",
          error: "MCP の{operation}に失敗しました",
          running: "MCP の{operation}を実行中",
          operations: {
            call: "ツール呼び出し",
            search: "ツール検索",
            connect: "サーバー接続",
            describe: "ツール参照",
            instructions: "指示の参照",
            action: "アクション",
            script: "スクリプト",
            status: "状態確認",
          },
        },
        read: {
          complete: { before: "", after: " を読み取りました" },
          error: { before: "", after: " を読み取れませんでした" },
          running: { before: "", after: " を読み取り中" },
        },
        readMedia: {
          frames: "{count} フレーム",
          audio: {
            label: "音声の読み取り",
            complete: { before: "音声 ", after: " を読み取りました" },
            error: { before: "音声 ", after: " を読み取れませんでした" },
            running: { before: "音声 ", after: " を読み取り中" },
          },
          video: {
            label: "動画の読み取り",
            complete: { before: "動画 ", after: " を読み取りました" },
            error: { before: "動画 ", after: " を読み取れませんでした" },
            running: { before: "動画 ", after: " を読み取り中" },
          },
          file: {
            label: "メディアの読み取り",
            complete: { before: "メディア ", after: " を読み取りました" },
            error: { before: "メディア ", after: " を読み取れませんでした" },
            running: { before: "メディア ", after: " を読み取り中" },
          },
        },
        fileSearch: {
          find: {
            running: { before: "", after: "を含むファイルを検索中" },
            complete: { before: "", after: "を含むファイルを検索しました" },
            error: {
              before: "",
              after: "を含むファイルを検索できませんでした",
            },
          },
          grep: {
            running: { before: "", after: "を内容から検索中" },
            complete: { before: "", after: "を内容から検索しました" },
            error: { before: "", after: "を内容から検索できませんでした" },
          },
          found: " · {count} 件",
          none: " · 該当なし",
        },
        search: {
          complete: { before: "", after: " を検索しました" },
          error: { before: "", after: " を検索できませんでした" },
          running: { before: "", after: " を検索中" },
        },
        recall: {
          complete: { before: "履歴から検索しました：", after: "" },
          error: { before: "履歴から検索できませんでした：", after: "" },
          running: { before: "履歴から検索中：", after: "" },
        },
        recallTargets: {
          recent: "最近の項目",
          touched: "変更されたファイル",
        },
        fetch: {
          complete: { before: "", after: " を取得しました" },
          error: { before: "", after: " を取得できませんでした" },
          running: { before: "", after: " を取得中" },
        },
        write: {
          complete: { before: "", after: " を書き込みました" },
          error: { before: "", after: " を書き込めませんでした" },
          running: { before: "", after: " を書き込み中" },
        },
      },
    },
    files: {
      open: "開く",
      reveal: "ファイルマネージャで表示",
      copyPath: "パスをコピー",
      newFolder: "新規フォルダ",
      rename: "名前を変更",
      trash: "ゴミ箱に移動",
      refresh: "更新",
      name: "名前",
      nameDescription: "ファイル名またはフォルダ名を入力してください。",
      trashDescription: "「{name}」をシステムのゴミ箱に移動しますか？",
      operationFailed: "ファイル操作に失敗しました",
      loading: "読み込み中",
      emptyTitle: "アクセスできるフォルダがありません",
      emptyDescription: "プロジェクト設定でフォルダを追加してください。",
    },
  },
  assistant: {
    name: "指揮者",
    emptyTitle: "どんな仕事を任せますか？",
    emptyDescription:
      "指揮者が適切なプロジェクトのセッションに作業を割り振り、進み具合を見守ります。終わったときや判断が必要なときは、ここでお知らせします。",
    placeholder: "同僚に頼むように、タスクを伝えてください…",
    targetDescription: "作業を適切なプロジェクトに任せます",
    clear: {
      action: "会話をクリア",
      title: "指揮者の会話をクリアしますか？",
      description:
        "メッセージは消去され、次のメッセージから新しい会話が始まります。指揮者が任せたセッションはそのまま残りますが、ここには報告しなくなります。「メモリ」にあるメモは残ります。",
      confirm: "クリア",
    },
    source: {
      desktop: "デスクトップから",
      wechat: "WeChat から",
    },
    typing: "入力中…",
    thinking: "考え中",
  },
  quickComposer: {
    permission: {
      screen: "使用中のアプリのウィンドウを Pine がキャプチャできるようにする",
      accessibility:
        "使用中のアプリのウィンドウタイトルと選択テキストを Pine が読み取れるようにする",
      both: "使用中のアプリをキャプチャし、選択テキストを Pine が読み取れるようにする",
    },
    openSettings: "設定を開く",
  },
  agentDefaults: {
    title: "新しい既定の設定があります",
    description:
      "Aldine が Pine の既定の設定を更新しました。次の項目はご自身で変更されているため、今の設定のままです。新しい既定を適用すると、今後の更新にも追従します。",
    now: "現在：",
    new: "新規：",
    on: "オン",
    off: "オフ",
    keep: "今の設定を維持",
    use: "新しい既定を適用",
    failed: "選択を保存できませんでした",
  },
  octavoLineup: {
    title: "Octavo の変更点",
    description:
      "次のモデルや既定の設定が変わりました。Octavo に合わせている項目は、すでに切り替わっています。",
    descriptionModels: "Octavo で利用できるモデルが変わりました。",
    chat: "チャットモデル",
    models: "利用できるモデル",
    removed: "削除：",
    added: "追加：",
    gone: "提供終了",
    kept: "現在も {model} を使用しています",
    keptFor: "{work}：現在も {model} を使用しています",
  },
  deviceLinks: {
    retry: "再試行",
    menu: { usage: "プランと使用量", devices: "自分のデバイス" },
    settings: {
      description:
        "同じ Aldine Account にサインインしている他のデバイスの Pine を、コードなしで開きます。",
      show: "デバイスを表示",
    },
    dialog: {
      title: "自分のデバイス",
      description:
        "あなたの Aldine Account にサインインしているデバイスです。開くと、そのデバイスの Pine をここのウィンドウで使えます。",
      signInTitle: "サインインするとデバイスが表示されます",
      signInDescription:
        "各デバイスの Pine で同じ Aldine Account にサインインすると、ここに表示されます。",
      failed:
        "デバイスを読み込めませんでした。接続を確認して、もう一度お試しください。",
      notListed:
        "このコンピュータはデバイス一覧から削除されました。再び追加するには、サインインし直すか、ここで「Aldine 経由のリモート操作」をオンにしてください。",
      empty:
        "他のデバイスはまだありません。別のデバイスの Pine で同じ Aldine Account にサインインし、「Aldine 経由のリモート操作」をオンにしてください。",
    },
    device: {
      thisDevice: "このデバイス",
      lastSeenAt: "最終オンライン {date}",
      remoteOff: "そのデバイスではリモート操作がオフです",
      browser: "ブラウザ",
      open: "開く",
      remove: "削除",
      removeTitle: "「{name}」を削除しますか？",
      removeDescription:
        "他のデバイスとの接続が切れ、一覧から消えます。元に戻すには、そのデバイスの Pine で Aldine Account にサインインし直すか、「Aldine 経由のリモート操作」をオンにしてください。",
    },
    request: {
      title: "「{name}」にこの Pine の使用を許可しますか？",
      description:
        "このデバイスは同じ Aldine Account にサインインしています。許可すると、この Pine であなたができることをすべて行えます。自分のデバイスで、同じ番号が表示されている場合だけ許可してください：",
      allow: "許可",
      deny: "許可しない",
    },
    window: {
      waking: {
        title: "Pine クラウドを起動しています",
        description:
          "使われていない間はスリープします。起動には少し時間がかかることがあります。",
      },
      connecting: {
        title: "接続中",
        description: "このデバイスを探しています。",
      },
      confirming: {
        title: "もう一方のデバイスで許可してください",
        description:
          "そのデバイスの Pine が、このコンピュータを許可するか尋ねています。同じ番号が表示されていることを確認してください。",
      },
      problems: {
        network: {
          title: "接続がありません",
          description:
            "このコンピュータのインターネット接続を確認してください。Pine は接続を試み続けます。",
        },
        offline: {
          title: "そのデバイスで Pine が動作していません",
          description:
            "そのデバイスで Pine を開き、スリープさせないでください。接続できるようになると、このウィンドウは自動的に接続します。",
        },
        "remote-off": {
          title: "そのデバイスではリモート操作がオフです",
          description:
            "そのデバイスの Pine で、設定 › リモート操作の「Aldine 経由のリモート操作」をオンにしてください。",
        },
        busy: {
          title: "相手のデバイスは別のリクエストを処理中です",
          description:
            "別のデバイスを確認しているか、短時間にリクエストが多すぎました。そのデバイスでリクエストに応答するか、数分後にもう一度お試しください。",
        },
        declined: {
          title: "許可されませんでした",
          description:
            "もう一方のデバイスで拒否されたか、応答がありませんでした。",
        },
        unavailable: {
          title: "そのデバイスではブラウザアクセスがオフです",
          description:
            "そのデバイスの Pine で、設定 › リモート操作の「ブラウザアクセス」をオンにしてください。",
        },
        outdated: {
          title: "そのデバイスの Pine が古くなっています",
          description:
            "そのデバイスの Pine を更新してから、もう一度接続してください。",
        },
        "signed-out": {
          title: "そのデバイスはサインアウトしています",
          description:
            "そのデバイスの Pine で同じ Aldine Account にサインインしてください。",
        },
        "not-signed-in": {
          title: "サインインしていません",
          description:
            "このコンピュータの Pine で Aldine Account にサインインしてから、もう一度お試しください。",
        },
        removed: {
          title: "このデバイスは削除されました",
          description:
            "そのデバイスまたはこのコンピュータは、もうあなたのアカウントにありません。削除された方の Pine でサインインし直すか、「Aldine 経由のリモート操作」をオンにしてください。",
        },
        "not-allowed": {
          title: "Pine クラウドを利用できません",
          description: "このアカウントでは Pine クラウドを利用できません。",
        },
        "used-up": {
          title: "Octavo の利用枠を使い切りました",
          description:
            "Pine クラウドは内容を保存して停止しました。利用枠が回復すると、また使えます。",
        },
        "not-started": {
          title: "Pine クラウドを起動できませんでした",
          description:
            "内容は保存されています。しばらくしてからお試しください。",
        },
        failed: {
          title: "接続できませんでした",
          description:
            "2 台のデバイスが互いに接続できませんでした。Pine は接続を試み続けます。",
        },
      },
    },
    errors: {
      open: "このデバイスを開けません",
      remove: "このデバイスを削除できません",
      answer: "リクエストに応答できません",
    },
  },
  users: {
    title: "Pine を使っているのは誰ですか？",
    add: "ユーザーを追加",
    remember: "このコンピュータで選択を記憶する",
    fallbackName: "自分",
    name: "名前",
    avatar: "アバター",
    initial: "頭文字",
    color: "色",
    colors: {
      green: "グリーン",
      blue: "ブルー",
      violet: "バイオレット",
      rose: "ローズ",
      amber: "アンバー",
      teal: "ティール",
      orange: "オレンジ",
      slate: "スレート",
    },
    addTitle: "ユーザーを追加",
    addDescription:
      "新しいユーザーは自分だけの会話、プロジェクト、メモリで始まります。",
    editTitle: "ユーザーを編集",
    copyConnections: "自分のモデル接続をコピー",
    copyConnectionsHint:
      "API キー、サインイン、モデルの選択をコピーして渡します。それ以外はコピーされません。",
    create: "ユーザーを追加",
    save: "保存",
    errors: {
      "duplicate-name": "この名前はすでに別のユーザーが使っています。",
      damaged: "Pine はユーザー一覧を読み込めないため、変更しません。",
      "trash-failed":
        "ユーザーのフォルダをゴミ箱に移動できなかったため、何も削除されていません。",
      protected: "このユーザーは削除できません。",
      generic: "変更を保存できませんでした。",
    },
    settings: {
      description:
        "このコンピュータを共有する人はそれぞれ自分の Pine を持てます。会話、プロジェクト、メモリ、モデル接続は別々です。",
      notSecure:
        "ユーザーにパスワードはありません。このコンピュータのアカウントを使える人は誰でもどのユーザーも開けるため、分けて保つための機能であり、秘密を守るものではありません。",
      current: "使用中",
      switch: "このユーザーに切り替える",
      delete: "ユーザーを削除",
      deleteTitle: "{name} を削除しますか？",
      deleteDescription:
        "会話、プロジェクト、メモリ、モデル接続はゴミ箱に移動します。プロジェクトフォルダ内のファイルには触れません。",
      askAtLaunch: "起動時に誰が使うか確認する",
      askAtLaunchHint: "オフにすると、最後に使ったユーザーで開きます。",
      background:
        "オートメーションと WeChat リモートは、Pine を使っている人の分だけ動きます。ほかの人の分は、その人が次に Pine を開いたときに追いつきます。",
      actions: "{name} の操作",
    },
    switcher: {
      label: "ユーザーを切り替える",
      manage: "ユーザーを管理…",
      current: "{name} として使用中",
    },
  },
  webSignIn: {
    title: "Pine にサインイン",
    description: "リモート操作のパスワードを入力してください。",
    password: "パスワード",
    submit: "続行",
    signingIn: "サインイン中…",
    "wrong-password": "パスワードが正しくありません。",
    locked: "試行回数が多すぎます。{seconds} 秒後にもう一度お試しください。",
    unavailable:
      "Pine に接続できませんでした。Pine が起動しているか確認してください。",
  },
  errors: {
    assistantOpen: {
      title: "指揮者を開けません",
      description: "しばらくしてからもう一度お試しください。",
    },
    skills: {
      title: "スキルを更新できません",
      description:
        "スキル名と SKILL.md のフロントマターを確認して、もう一度お試しください",
    },
    customModel: {
      title: "カスタムモデルを追加できません",
      description:
        "エンドポイントとモデルの設定を確認して、もう一度お試しください",
    },
    customProvider: {
      title: "カスタムプロバイダを更新できません",
      description:
        "プロバイダのエンドポイントを確認して、もう一度お試しください",
    },
    customDelete: {
      title: "カスタム設定を削除できません",
      description:
        "カスタムプロバイダまたはモデルは削除されませんでした。もう一度お試しください",
    },
    modelMetadata: {
      title: "モデルのメタデータを自動入力できません",
      description:
        "モデル ID を確認するか、プロバイダ/モデルの完全な ID を入力して、もう一度お試しください",
    },
    contextCompaction: {
      title: "コンテキストを圧縮できません",
      description: "しばらくしてからもう一度お試しください",
    },
    autoApprovalSettings: {
      title: "自動承認の設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    contextCompactionStrategy: {
      title: "コンテキスト圧縮の方針を更新できません",
      description: "しばらくしてからもう一度お試しください",
    },
    contextCompactionRoute: {
      title: "コンテキスト圧縮の方式を更新できません",
      description: "しばらくしてからもう一度お試しください",
    },
    remoteControl: {
      loadTitle: "リモート操作の設定を読み込めません",
      saveTitle: "ブラウザアクセスを更新できません",
      description: "しばらくしてからもう一度お試しください。",
      portInUse:
        "ポート {port} はすでに使用されています。別のポートを選択してください。",
      passwordTitle: "アクセスパスワードを保存できません",
      signOutTitle: "ブラウザをサインアウトできません",
    },
    relayRemote: {
      loadTitle: "リモート操作の設定を読み込めません",
      saveTitle: "リモート操作を更新できません",
      pairTitle: "ペアリングコードを作成できません",
      deviceTitle: "このデバイスを更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    piProviders: {
      loadTitle: "Pi のプロバイダーを読み込めません",
      saveTitle: "Pi のプロバイダーを更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    desktopSwitches: {
      loadTitle: "この設定を読み込めません",
      saveTitle: "この設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    remoteKeepAwake: {
      loadTitle: "スリープ防止の設定を読み込めません",
      saveTitle: "スリープ防止の設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    wechatRemote: {
      loadTitle: "WeChat の設定を読み込めません",
      saveTitle: "WeChat の設定を更新できません",
      connectTitle: "WeChat を接続できません",
      codeTitle: "コードを送信できません",
      disconnectTitle: "WeChat を切断できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    quickComposer: {
      title: "クイックコンポーザーの設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    runInBackground: {
      title: "バックグラウンド実行の設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    approximateLocation: {
      title: "おおよその位置情報の設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    quickComposerShortcutTaken: {
      title: "ショートカットを使用できません",
      description:
        "別のアプリがすでに {shortcut} を使用しています。そのアプリを終了するかショートカットを変更してから、もう一度お試しください。",
    },
    completionSignal: {
      title: "完了通知の設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    attentionNotifications: {
      title: "承認と質問の通知設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    diagnosticLogging: {
      title: "診断ログの設定を更新できません",
      description: "しばらくしてからもう一度お試しください。",
    },
    defaultModel: {
      title: "デフォルトモデルを更新できません",
      description: "モデルプロバイダーを確認して、もう一度お試しください",
    },
    utilityModel: {
      title: "ユーティリティモデルを更新できません",
      description: "モデルプロバイダを確認して、もう一度お試しください",
    },
    approvalModel: {
      title: "承認レビュー用モデルを更新できません",
      description: "モデルプロバイダを確認して、もう一度お試しください",
    },
    promptRewriteModel: {
      title: "指示最適化モデルを更新できません",
      description: "モデルプロバイダーを確認して、もう一度お試しください",
    },
    liveTranslationModel: {
      title: "ライブ翻訳モデルを更新できません",
      description: "モデルプロバイダーを確認して、もう一度お試しください",
    },
    imageModel: {
      title: "画像モデルを更新できません",
      description:
        "プロバイダのサインイン状態を確認して、もう一度お試しください",
    },
    videoModel: {
      title: "動画モデルを更新できません",
      description:
        "プロバイダのサインイン状態を確認して、もう一度お試しください",
    },
    providerDisconnect: {
      title: "プロバイダの接続を解除できません",
      description:
        "認証情報は削除されませんでした。しばらくしてからもう一度お試しください",
    },
    webService: {
      title: "ウェブ検索の設定を保存できません",
      description:
        "システムの安全な認証情報ストアが利用できるか確認して、もう一度お試しください",
    },
    userProfile: {
      title: "ユーザープロフィールを保存できません",
      description: "しばらくしてからもう一度お試しください",
    },
    modelCatalogRefresh: {
      title: "モデルカタログを更新できません",
      description: "ネットワーク接続を確認して、もう一度お試しください",
    },
    projectList: {
      title: "プロジェクトを読み込めません",
      description: "しばらくしてからもう一度お試しください",
    },
    projectClose: {
      title: "プロジェクトを閉じられません",
      description: "しばらくしてからもう一度お試しください",
    },
    projectCreate: {
      title: "プロジェクトを作成できません",
      description: "名前とフォルダを確認して、もう一度お試しください",
    },
    projectUpdate: {
      title: "プロジェクトを更新できません",
      description: "選択したフォルダにアクセスできるか確認してください",
    },
    projectOpen: {
      title: "プロジェクトを開けません",
      description:
        "既定のフォルダが移動されたか、利用できなくなった可能性があります",
    },
    projectDelete: {
      title: "プロジェクトを削除できません",
      description: "しばらくしてからもう一度お試しください",
    },
    sessionSearch: {
      title: "セッションを検索できません",
      description: "しばらくしてからもう一度お試しください",
    },
    sessionResume: {
      title: "セッションを開けません",
      description: "セッションが移動または削除された可能性があります",
    },
    sessionHistory: {
      title: "以前のメッセージを読み込めません",
      description: "しばらくしてからもう一度お試しください",
    },
    sessionPrompt: {
      title: "メッセージを送信できません",
      description: "モデル設定と認証を確認して、もう一度お試しください",
    },
    sessionAbort: {
      title: "応答を停止できません",
      description: "しばらくしてからもう一度お試しください",
    },
    sessionDelete: {
      title: "会話を削除できません",
      description: "しばらくしてからもう一度お試しください",
    },
    sessionRename: {
      title: "会話名を変更できません",
      description: "しばらくしてからもう一度お試しください",
    },
    sessionFork: {
      title: "会話を複製できません",
      description: "コピーは作成されませんでした。もう一度お試しください。",
    },
    sessionPin: {
      title: "ピン留めを変更できません",
      description: "しばらくしてからもう一度お試しください",
    },
    projectFiles: {
      title: "ファイルを読み取れません",
      description: "プロジェクトのフォルダにアクセスできるか確認してください",
    },
  },
  automations: {
    editor: {
      create: "定義を手書きする",
      edit: "定義を編集",
      newTitle: "新しいオートメーション",
      editTitle: "「{name}」を編集",
      description:
        "オートメーションの定義を JSON で書きます。ここで保存すると承認したことになります。",
      definition: "定義",
      definitionHelp:
        "Pine がオートメーションを書くときと同じ形式です。保存する前に「確認」で動作を確かめられます。",
      invalidJson: "定義は JSON オブジェクトである必要があります。",
      check: "確認",
      save: "保存",
      saved: "オートメーションを保存しました",
      dryRun: "試行結果",
    },
    title: "オートメーション",
    description:
      "時刻、ファイルの変更、サイトの更新をきっかけに Pine が自動で行う作業です。会話で Pine に頼むと作成できます。",
    backgroundNotice:
      "オートメーションは Pine が開いている間だけ実行されます。ウィンドウを閉じても続けるには、環境設定でバックグラウンド実行をオンにしてください。",
    started: "実行を開始しました",
    enabled: "有効",
    runNow: "今すぐ実行",
    instructions: "指示",
    orchestrator: "指揮者に知らせる",
    orchestratorDescription:
      "実行のたびに結果を指揮者に伝え、知らせるべきときに指揮者から連絡します。",
    refresh: "更新",
    showNothingRuns: "新しい内容がない実行も表示",
    markAllRead: "すべて既読にする",
    unread: "未読",
    noRuns: "まだアクティビティはありません",
    empty: "オートメーションはまだありません",
    emptyHint:
      "会話でやりたいことを伝えてください。例:「平日の 9 時に Reports の新しいファイルを要約して」。",
    next: "次回 {time}",
    deleteTitle: "このオートメーションを削除しますか？",
    deleteDescription:
      "「{name}」と実行履歴を削除します。作成されたファイルは残ります。",
    tabs: {
      activity: "アクティビティ",
      automations: "オートメーション",
      secrets: "シークレット",
    },
    status: {
      running: "実行中",
      findings: "検出あり",
      nothing: "新着なし",
      failed: "失敗",
      interrupted: "中断",
      skipped: "スキップ",
    },
    state: {
      active: "オン",
      disabled: "オフ",
      paused: "一時停止中",
    },
    trigger: {
      schedule: "スケジュール",
      folder: "フォルダの変更",
      system: "システムイベント",
      script: "サイト・フィードの確認",
      manual: "手動",
      batch: "複数のトリガー",
    },
    pause: {
      failures: "{count} 回続けて失敗したため一時停止しました。",
      "script-failures":
        "確認が {count} 回続けて失敗したため一時停止しました。",
      permission:
        "プロジェクトの権限が足りなくなったため一時停止しました（{detail}）。",
      secret: "シークレット {secret} が削除されたため一時停止しました。",
    },
    run: {
      noSession:
        "この実行には会話がありません。エージェントの開始前に停止しました。",
    },
    secrets: {
      description:
        "API トークンなど、オートメーションが使う値です。このコンピュータで暗号化して保存され、名前を指定したオートメーションにだけ渡され、エージェントが読む内容では伏せられます。",
      noValue: "値なし",
      usedBy: "{names} が使用",
      setValue: "値を設定",
      name: "名前",
      descriptionLabel: "説明",
      value: "値",
      short: "{count} 文字未満の値は結果の中で確実に伏せられません。",
      add: "シークレットを追加",
      desktopOnly: "シークレットはこのコンピュータの Pine でのみ変更できます。",
    },
    approval: {
      title: {
        create: "新しいオートメーション",
        update: "オートメーションの変更",
        enable: "オートメーションをオン",
        delete: "オートメーションの削除",
      },
      description:
        "{project} のエージェントからの依頼です。以下の権限の範囲で無人で実行されます。",
      explanationNote: "承認モデルによる要約です。下の詳細が正式な内容です。",
      showScript: "確認スクリプトを表示",
      hideScript: "確認スクリプトを隠す",
      reject: "拒否",
      approve: {
        create: "承認",
        update: "変更を承認",
        enable: "オンにする",
        delete: "削除",
      },
      viaWeChat: "WeChat からのリクエスト",
      desktopOnly: "実行するコンピュータの Pine で承認してください。",
    },
    warnings: {
      "script-read-and-network":
        "確認スクリプトがファイルを読み取り、インターネットにもアクセスできます。",
      "secret-network": "保存したシークレットをインターネットに送信します。",
      "folder-overlaps-write": "監視しているフォルダに書き込みます。",
      "after-external-content":
        "エージェントがウェブやツールの内容を読んだ後に提案したものです。",
      "privileged-tools":
        "サンドボックス外のシェルを使う可能性があります（呼び出しごとに審査されます）。",
      networkExecution: "実行するコマンドは {hosts} にアクセスできます。",
      mcpOutsideSandbox:
        "使用する MCP サーバー（{servers}）はサンドボックスの外で動作し、独自にファイルとインターネットにアクセスできます。呼び出せるのは一覧にあるツールだけです。",
    },
    facts: {
      missing: "見つかりません",
      localTime: "ローカル時刻",
      schedule: "{rule}（{zone}）",
      folder: "{folder} の {include} に一致するファイル: {events}",
      change: {
        added: "追加",
        changed: "変更",
        removed: "削除",
      },
      system: {
        resume: "スリープ解除時",
        unlock: "画面ロック解除時",
        "app-start": "Pine の起動時",
        idle: "{minutes} 分間操作がないとき",
      },
      window: "{from}〜{to}",
      oncePer: {
        day: "1 日 1 回",
        week: "週 1 回",
      },
      script: "{every} ごとに確認、接続先 {hosts}",
      none: "なし",
      manual: "手動で開始したときのみ",
      triggers: "実行タイミング",
      read: "読み取り",
      write: "書き込み",
      network: "インターネット",
      tools: "ツール",
      secrets: "シークレット",
      skills: "スキル",
      outputs: "結果の保存先",
      limits: "上限",
      limitValues: "1 日最大 {runs} 回、1 回 {minutes} 分まで",
      changed: "変更",
      mcp: "MCP",
      model: "モデル",
      thinking: "思考レベル {level}",
      defaultModel: "既定のモデル",
    },
  },
  onboarding: {
    welcome: "ようこそ",
    steps: {
      model: "モデル",
      octavo: "Octavo",
      you: "あなたについて",
      work: "Pine の働き方",
      start: "開始",
    },
    skip: "スキップ",
    model: {
      title: "モデルを接続",
      description:
        "Pine は、あなたが選んだ AI モデルで動きます。どちらの方法でもかまいません。もう一方もいつでも追加できます。",
      accountTitle: "Aldine Account",
      accountDescription:
        "サインインすると、キーなしで Octavo のモデルとウェブ検索を使えます。",
      signedInAs:
        "{name} としてサインインしています。Octavo のモデルを使えます。",
      modelsPending:
        "サインインしましたが、Octavo のモデルはまだ読み込まれていません。",
      loadModels: "モデルを読み込む",
      ownTitle: "自分のサブスクリプションまたは API キー",
      ownDescription:
        "ChatGPT など、お持ちのサブスクリプションでサインインするか、モデルプロバイダの API キーを入力します。",
      connectedTo: "{providers} に接続しています。",
      ownAction: "接続",
      noneChosen: "まだ選択されていません",
    },
    octavo: {
      applying: "Octavo の最適化設定を適用しています",
      title: "Octavo の最適化設定を適用しました",
      description:
        "サインインしたため、これらの作業には次の Octavo モデルを使用します。あとで「設定 › モデル」から個別に変更できます。",
      useOwn: "あとで自分の設定を使う",
      retry: "もう一度試す",
      undoFailed: "以前の設定をすべては元に戻せませんでした",
    },
    you: {
      title: "Pine にどう話してほしいですか？",
      description:
        "Pine はこの内容をふまえて会話や作業を進めます。後から「設定 › ユーザープロフィール」で変更できます。",
    },
    work: {
      title: "Pine の働き方を選ぶ",
      description:
        "まずは合いそうなものを選んでください。すべて後から変更できます。",
      approvalLabel: "Pine が事前に確認するタイミング",
      recommended: "おすすめ",
      approvalNote:
        "これから始める会話に適用されます。その後の会話は「自動承認」で始まり、入力欄の下でいつでも切り替えられます。",
    },
    start: {
      title: "会話を始める",
      description: "始める場所を選んで、やりたいことを Pine に伝えてください。",
      projectTitle: "プロジェクトを作成",
      projectDescription: "選んだフォルダで Pine が作業します。",
      projectAction: "作成",
      chatTitle: "フォルダなしで始める",
      chatDescription:
        "すぐに質問したり、作業を任せたりできます。フォルダは後からでも選べます。",
      chatAction: "開始",
    },
    confirm: {
      modelTitle: "モデルを確認",
      modelDescription:
        "Pine はすでにモデルに接続しています。このまま使うことも、別の方法を追加することもできます。",
      youTitle: "Pine の話し方を確認",
      youDescription:
        "現在の設定です。ここで変更することも、後から設定で変更することもできます。",
    },
    hint: {
      text: "モデルを接続すると、Pine と会話を始められます。",
      action: "モデルを接続",
    },
    reopen: {
      title: "Pine をセットアップ",
      description: "モデルを接続し、Pine の働き方を選んで、会話を始めます。",
    },
  },
  help: {
    previous: "前へ",
    next: "次へ",
    done: "完了",
    stepOf: "ステップ {current} / {total}",
    goToStep: "ステップ {step} へ移動",
    tip: "ヒント",
    caution: "注意",
    approvalModesGuide: "承認モードの使い方",
    contextWindowGuide: "コンテキストのしくみ",
    modelsGuide: "モデルの選び方",
    reasoningEffortGuide: "推論の強度のしくみ",
    projectFoldersGuide: "フォルダーのアクセス権のしくみ",
    learnWhy: "理由を見る",
    whyBlocked: "なぜ止められた？",
    automationsGuide: "自動化の使い方",
    skillsGuide: "スキルの使い方",
    mcpGuide: "MCP サーバーの使い方",
    memoryGuide: "メモリの使い方",
    hintShowGuide: "ガイドを見る",
    hintDismiss: "了解",
    hints: {
      approvalCard:
        "初めての承認ですか？Pine がいつ確認を求めるのかを見てみましょう。",
      compaction:
        "Pine がコンテキストを圧縮しました。以前の会話は要約になり、履歴はすべて保存されています。",
      artifacts:
        "Pine が納品したファイルはここに並びます。フォルダー分け、版の確認、そのままドラッグでの持ち出しができます。",
      subSessions:
        "サブセッションは並行して作業し、終わると親セッションに知らせます。",
      automationRun:
        "これは自動化の実行です。Pine が自分でこの作業をこなしました。",
      memorySaved: "Pine がメモを保存しました。これからの会話でも役立てます。",
      stopped:
        "停止しました。ここまでの変更は残っています。次にやることを伝えてください。",
      steering:
        "Pine は今のステップが終わると読みます。もう一度 Enter で今すぐ送信できます。",
      skillUsed: "Pine がスキルを使い、その手順に沿って作業しています。",
      mcpUsed: "Pine が MCP サーバー経由で外部ツールを使いました。",
    },
    firstUseHints: "初回のヒント",
    firstUseHintsDescription:
      "機能に初めて出会ったときに短いヒントを表示します。",
    firstUseHintsReset: "もう一度表示",
    guides: "ガイド",
    guidesDescription:
      "Pine にできることと、うまく使うコツを図解で手短に紹介します。",
    groups: {
      start: "はじめに",
      work: "日々の使い方",
      extend: "Pine を拡張する",
      settings: "設定の説明",
    },
  },
} as const;
