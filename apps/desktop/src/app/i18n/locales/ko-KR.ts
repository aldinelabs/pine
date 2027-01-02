export default {
  common: {
    manageWithPine: "Pine과 함께 관리",
    back: "뒤로",
    downloadFile: "파일 다운로드",
    cancel: "취소",
    close: "닫기",
    delete: "삭제",
    edit: "편집",
    done: "완료",
    help: "도움말",
    save: "저장",
    saving: "저장 중",
  },
  intelligentUi: {
    sendUnavailable: "이 답변에서는 메시지를 보낼 수 없습니다.",
    carousel: {
      previous: "이전",
      next: "다음",
    },
    image: {
      unsupported:
        "지원하지 않는 이미지 경로입니다. 절대 경로, ~/…, 프로젝트 폴더 안의 경로 또는 웹 주소를 사용하세요",
      denied: "이 파일은 프로젝트 폴더 밖에 있습니다",
      missing: "이미지 파일을 찾을 수 없습니다",
      failed: "이미지를 불러올 수 없습니다",
    },
    datePicker: {
      placeholder: "날짜 선택",
    },
    timer: {
      start: "시작",
      pause: "일시정지",
      reset: "재설정",
    },
    flashcard: {
      flip: "클릭하여 뒤집기",
      showFront: "앞면 보기",
      showBack: "뒷면 보기",
    },
    rules: {
      required: "필수 항목입니다",
      email: "올바른 이메일 주소를 입력하세요",
      url: "올바른 URL을 입력하세요",
      numeric: "숫자를 입력하세요",
      min: "{arg} 이상이어야 합니다",
      max: "{arg} 이하여야 합니다",
      minLength: "{arg}자 이상 입력하세요",
      maxLength: "{arg}자 이하로 입력하세요",
      pattern: "형식이 올바르지 않습니다",
    },
  },
  markdown: {
    copyCode: "코드 복사",
    copyCodeFailed: "코드를 복사하지 못했습니다",
    imageLoadFailed: "이미지를 불러오지 못했습니다",
    externalLinkTitle: "외부 링크를 열까요?",
    externalLinkDescription: "확인하면 다음 URL이 기본 브라우저에서 열립니다:",
    openExternalLink: "링크 열기",
    externalLinkOpenFailed: "브라우저에서 링크를 열 수 없습니다.",
    fileLinkOpenFailed:
      "이 파일을 열 수 없습니다. 프로젝트 폴더 밖에 있을 수 있습니다.",
    imageViewer: {
      open: "{name} 크게 보기",
      untitled: "이미지",
      description:
        "확대된 이미지입니다. 도구 막대나 ⌘ 또는 Ctrl + 스크롤로 확대·축소하고, 화살표 키로 이미지를 전환하며, Esc 키를 누르거나 이미지 바깥을 클릭하면 닫힙니다.",
      close: "이미지 닫기",
      controls: "이미지 컨트롤",
      previous: "이전 이미지",
      next: "다음 이미지",
      position: "{index} / {count}",
      fit: "창에 맞추기",
    },
    table: {
      rows: "{total}행",
      export: "내보내기",
      exportCsv: "CSV (.csv)",
      exportExcel: "Excel (.xlsx)",
      exportJpg: "이미지 (.jpg)",
      exportSuccess: "표를 내보냈습니다",
      exportFailedTitle: "표를 내보낼 수 없습니다",
      exportFailedDescription: "다시 시도하거나 다른 위치에 저장하세요.",
      exportTooLarge:
        "표가 너무 커서 한 장의 이미지로 만들 수 없습니다. CSV 또는 Excel로 내보내세요.",
      search: "행 검색",
      matches: "{total}행 중 {count}행",
      sortBy: "{column} 기준 정렬",
      noMatches: "검색과 일치하는 행이 없습니다.",
    },
  },
  sync: {
    indicator: {
      conflict: "충돌한 파일: {count}개",
      full: "클라우드 저장 공간이 가득 참",
      locked: "동기화하려면 잠금 해제",
      settings: "사용할 설정을 선택하세요",
      syncing: "동기화 중",
    },
    problem: {
      "key-untrusted": "동기화 확인 필요",
      "cloud-deleted": "클라우드 사본이 삭제됨",
      "many-deletions": "파일 삭제 전 확인 필요",
      "folder-missing": "프로젝트 폴더를 찾을 수 없음",
      failed: "동기화 중 문제가 발생함",
      "needs-plan": "현재 요금제는 프로젝트를 동기화하지 않습니다",
    },
    problemDetail: {
      "key-untrusted":
        "계정의 키가 이 기기가 알고 있는 것과 다릅니다. 확인하기 전까지 Pine은 아무것도 업로드하지 않습니다.",
      "cloud-deleted":
        "다른 기기에서 삭제되었습니다. 이 기기의 파일은 모두 그대로 있습니다. 동기화를 중지한 뒤 다시 켤 수 있습니다.",
      "many-deletions":
        "한 번에 많은 파일이 삭제될 상황이라 Pine이 멈췄습니다. 의도한 삭제라면 계속하고, 아니라면 파일을 되돌리세요.",
      "folder-missing":
        "폴더가 이동되었거나 이름이 바뀌었거나 디스크가 연결되지 않았을 수 있습니다. 다시 나타나면 자동으로 계속되며 클라우드의 파일은 안전합니다.",
      failed: "Pine이 자동으로 다시 시도합니다. 파일에는 영향이 없습니다.",
      "needs-plan":
        "새 변경 사항은 업로드되지 않습니다. 클라우드에 있는 내용은 계속 다운로드하고 삭제할 수 있습니다.",
    },
    cloud: {
      projects:
        "동기화한 프로젝트를 모두 여기에서 열 수 있습니다. 파일은 처음 열 때 다운로드됩니다.",
      here: "다운로드됨",
      download: "다운로드",
      notHere: "아직 다운로드하지 않음",
      openTitle: "“{name}”을(를) 열고 파일 다운로드",
      unlockNotice:
        "잠금을 해제하면 Pine 클라우드를 실행하는 서비스가 프로젝트와 설정을 읽을 수 있습니다.",
      privateOn:
        "비공개 모드가 켜져 있고 이 머신은 잠금 해제되어 있어, Pine 클라우드를 실행하는 서비스가 프로젝트와 설정을 읽을 수 있습니다. 비공개 모드는 내 기기에서 관리하세요.",
      privateOff: "비공개 모드는 내 기기에서 켤 수 있습니다.",
      downloading: "프로젝트 파일을 다운로드하는 중입니다.",
      downloadingAmount:
        "프로젝트 파일을 다운로드하는 중입니다: {done} / {total}.",
      checking: "프로젝트의 최신 파일을 가져오는 중입니다.",
      startsAfter: "파일이 모두 도착하면 메시지 처리가 시작됩니다.",
      messageProblem: {
        asleep:
          "메시지 처리가 시작되기 전에 Pine 클라우드가 잠들었습니다. 다시 보내세요.",
        locked:
          "Pine 클라우드가 잠겨 있습니다. 설정 › 동기화에서 잠금을 해제한 뒤 다시 보내세요.",
        files:
          "프로젝트 파일을 다운로드하지 못했습니다. 메시지를 다시 보내면 한 번 더 시도합니다.",
      },
    },
    requestProblem: {
      "no-key":
        "계정에 아직 암호화 키가 없습니다. 먼저 내 기기 중 하나에서 동기화를 켜세요.",
      "key-untrusted": "먼저 ‘설정 › 동기화’에서 계정의 키를 확인하세요.",
      unfinished:
        "클라우드의 내용을 아직 다시 암호화하고 있습니다. 완료된 후 다시 시도하세요.",
      "signed-out": "먼저 Aldine Account에 로그인하세요.",
      offline:
        "동기화 서비스에 연결할 수 없습니다. 네트워크를 확인하고 다시 시도하세요.",
      locked: "먼저 ‘설정 › 동기화’에서 이 기기의 잠금을 해제하세요.",
      full: "클라우드 저장 공간이 부족합니다. 클라우드의 프로젝트를 일부 삭제한 뒤 다시 시도하세요.",
      "not-allowed": "이 계정에서는 아직 동기화를 사용할 수 없습니다.",
      "wrong-code": "코드가 올바르지 않습니다. 확인한 뒤 다시 시도하세요.",
      failed: "완료하지 못했습니다. 잠시 후 다시 시도하세요.",
      "needs-plan":
        "사용 중인 Octavo 요금제에는 프로젝트 및 대화 동기화가 포함되지 않습니다.",
      "plan-to-move":
        "현재 요금제는 프로젝트를 보관하지 않아 클라우드의 프로젝트를 새 키로 옮길 수 없습니다. 먼저 클라우드에서 삭제하거나 요금제를 업그레이드하세요.",
    },
    details: {
      settingsDescription:
        "계정의 설정이 이 기기와 다릅니다. 어느 쪽을 쓸지 고르면 동기화가 시작됩니다.",
      settingsDecline: "동기화 안 함",
      settingsChoose: "선택",
      review: "검토",
      title: "동기화",
      description: "확인이 필요한 일과 진행 중인 동기화입니다.",
      quiet: "모두 동기화되었습니다",
      openSettings: "동기화 설정",
      settingsProblem: "설정이 동기화되지 않았습니다",
      moreRoom: "{plan} 요금제는 저장 공간이 더 큽니다.",
      fullDescription:
        "새 변경 사항은 당분간 업로드되지 않으며 이 기기의 파일에는 영향이 없습니다. 클라우드의 프로젝트를 삭제하거나 큰 파일의 동기화를 끄면 계속됩니다.",
      manage: "관리",
      progress: "{done} / {total}",
    },
    phase: {
      idle: "동기화됨",
      scanning: "파일 확인 중",
      syncing: "동기화 중",
      waiting: "에이전트가 멈추면 동기화합니다",
      newKeyHere: "새 키로 바꾸는 중이며, 끝나면 동기화합니다",
      newKeyElsewhere: "다른 기기가 새 키로 바꾸는 중이며, 끝나면 동기화합니다",
      paused: "일시 중지됨",
      offline: "오프라인, 연결되면 계속됩니다",
      locked: "잠김",
      full: "클라우드 저장 공간이 가득 참",
      error: "동기화 중 문제가 발생함",
    },
    project: {
      makeCloud: "클라우드 프로젝트로 만들기",
      manageCloud: "클라우드 동기화 관리",
      label: "클라우드 동기화",
      off: "이 프로젝트의 파일을 다른 기기에서도 사용합니다.",
      setUp: "동기화 설정",
      setUpTitle: "“{name}” 동기화",
      setUpDescription:
        "시작하기 전에 무엇이 업로드되는지 확인하세요. 파일은 이 기기에서 암호화된 다음 계정에 업로드됩니다.",
      setUpSyncedDescription:
        "시작하기 전에 무엇이 업로드되는지 확인하세요. 다른 기기에서도 볼 수 있도록 프로젝트의 대화도 업로드되며 클라우드 저장 공간을 사용합니다. 모든 내용은 먼저 이 기기에서 암호화됩니다.",
      upload: "업로드 대상",
      stays: "이 기기에만 유지",
      amount: "파일 {count}개 · {size}",
      allSynced: "모든 파일이 동기화됩니다",
      skippedTitle: "동기화하지 않는 파일",
      skippedDescription: "스위치를 켜면 해당 항목도 동기화합니다.",
      syncItem: "“{name}” 동기화",
      more: "{count}개 더",
      notEnough: "클라우드에 {size}만 남아 모든 파일을 담을 수 없습니다.",
      start: "동기화 시작",
      tryAgain: "다시 시도",
      manageTitle: "“{name}” 동기화",
      manageDescription:
        "같은 계정으로 로그인한 기기는 ‘설정 › 동기화’에서 이 프로젝트를 추가할 수 있습니다.",
      elsewhere: "다른 기기에만 있음",
      elsewhereOn: "“{device}”에만 있음",
      stop: "동기화 중지",
      stopTitle: "“{name}” 동기화를 중지할까요?",
      stopDescription:
        "이 기기의 파일은 남습니다. 클라우드 사본을 유지하면 다른 기기는 계속 동기화하고, 함께 삭제하면 모든 기기가 중지됩니다.",
      stopOnly: "중지하고 클라우드 사본 유지",
      stopAndDelete: "중지하고 클라우드 사본 삭제",
      allowDeletions: "계속 삭제",
      restoreFiles: "파일 되돌리기",
      planTitle: "프로젝트 및 대화 동기화",
    },
    reason: {
      rebuildable: "다시 만들 수 있음: 의존성, 캐시, 빌드 결과",
      temporary: "시스템 파일과 임시 파일",
      secret: "비밀번호나 키가 들어 있을 수 있음",
      large: "매우 큰 파일",
      project: "프로젝트에서 보관할 필요가 없다고 표시한 항목",
      chosen: "동기화하지 않도록 선택한 항목",
      unsupported: "링크와 특수 파일(동기화할 수 없음)",
      unreadable: "지금은 읽을 수 없으며 Pine이 다시 시도합니다",
      always: "동기화하도록 선택한 항목",
    },
    conflict: {
      title: "충돌한 파일",
      both: "이 기기와 “{device}”에서 모두 변경했습니다. 두 버전 모두 폴더에 있습니다.",
      deletedHere: "이 기기에서 삭제했지만 “{device}”에서 변경했습니다.",
      deletedThere: "“{device}”에서 삭제했지만 이 기기에서 변경했습니다.",
      otherDevice: "다른 기기",
      merge: "에이전트에게 병합 맡기기",
      merging: "에이전트가 새 대화에서 이 파일을 병합하고 있습니다",
      keepThis: "이 기기의 버전 유지",
      keepOther: "다른 버전 유지",
      keepBoth: "둘 다 유지",
      keepFile: "파일 유지",
      deleteFile: "파일 삭제",
    },
    files: {
      synced: "동기화됨",
      notSynced: "동기화 안 함",
      conflict: "충돌",
      always: "항상 동기화",
      never: "동기화하지 않음",
    },
  },
  updater: {
    available: "새로운 Pine 버전이 있습니다",
    title: "Pine을 업데이트할까요?",
    description:
      "Pine {version}을(를) 사용할 수 있습니다. 업데이트하기 전에 변경 사항을 확인하세요.",
    download: "업데이트 다운로드",
    downloading: "업데이트 다운로드 중",
    background: "백그라운드에서 다운로드",
    preparing: "업데이트 준비 중",
    ready:
      "업데이트가 준비되었습니다. 설치를 마치기 위해 Pine이 다시 시작됩니다.",
    readyShort: "업데이트 준비 완료",
    restart: "다시 시작하고 설치",
    installing: "설치 프로그램 시작 중",
    later: "나중에",
    failed: "업데이트를 설치할 수 없습니다.",
    keptDownload:
      "이미 다운로드한 부분은 유지되며 다시 시도하면 이어서 다운로드합니다.",
    downloadFailed: "업데이트를 다운로드할 수 없습니다.",
    updatedTitle: "Pine이 {version} 버전으로 업데이트되었습니다",
    updatedDescription: "이번 업데이트에서 달라진 점입니다.",
  },
  preferences: {
    remoteControl: {
      browserAccess: "브라우저 접속",
      browserAccessDescription:
        "브라우저에서 Pine을 사용합니다. Pine이 계속 실행 중이어야 합니다.",
      browserAccessNeedsPassword: "켜려면 접속 비밀번호를 설정하세요.",
      browserAccessRunning: "{address}에서 실행 중입니다.",
      password: "접속 비밀번호",
      passwordSet: "브라우저는 이 비밀번호로 로그인합니다.",
      passwordNotSet: "아직 비밀번호가 설정되지 않았습니다.",
      setPassword: "비밀번호 설정",
      changePassword: "비밀번호 변경",
      passwordDialogDescription:
        "이 비밀번호를 아는 사람은 누구나 브라우저에서 Pine을 제어할 수 있으므로 다른 곳에서 사용하지 않는 비밀번호를 쓰세요.",
      newPassword: "새 비밀번호",
      confirmPassword: "비밀번호 확인",
      passwordTooShort: "{min}자 이상으로 입력하세요.",
      passwordMismatch: "비밀번호가 일치하지 않습니다.",
      changePasswordSignsOut: "변경하면 모든 브라우저에서 로그아웃됩니다.",
      passwordSaved: "접속 비밀번호를 저장했습니다",
      requirePassword: "비밀번호 필수",
      requirePasswordDescription:
        "브라우저에서 Pine을 사용하기 전에 접속 비밀번호를 입력해야 합니다.",
      requirePasswordOff:
        "꺼짐. 이 주소에 접근할 수 있는 사람은 누구나 로그인 없이 Pine을 제어합니다.",
      disablePasswordTitle: "비밀번호를 끌까요?",
      disablePasswordDescription:
        "Cloudflare Access처럼 Pine 앞단에서 이미 로그인 인증을 처리하는 경우에만 끄세요.",
      disablePasswordRiskControl:
        "Pine 주소에 접근할 수 있는 사람은 누구나 프로젝트를 읽고, 에이전트를 실행하고, 이 컴퓨터에서 명령을 실행할 수 있습니다.",
      disablePasswordRiskLocal:
        "이 컴퓨터의 모든 프로그램이나 사용자가 127.0.0.1을 열어 같은 일을 할 수 있습니다.",
      disablePasswordRiskLan:
        "LAN 접속이 켜져 있으면 같은 네트워크의 모든 기기가 같은 일을 할 수 있습니다.",
      disablePasswordAction: "비밀번호 끄기",
      rememberFor: "로그인 유지",
      rememberForDescription:
        "비밀번호를 입력한 뒤 브라우저가 로그인 상태를 유지하는 기간입니다.",
      remember: {
        session: "브라우저를 닫을 때까지",
        "1d": "1일",
        "7d": "7일",
        "30d": "30일",
      },
      lan: "LAN 접속 허용",
      lanDescription:
        "네트워크의 다른 기기에서 Pine을 열 수 있습니다. 트래픽은 암호화되지 않은 HTTP이므로 신뢰할 수 있는 네트워크에서만 사용하세요.",
      lanWithoutPassword:
        "비밀번호가 꺼져 있습니다. 켜면 같은 네트워크의 모든 기기가 로그인 없이 Pine을 제어하고 이 컴퓨터에서 명령을 실행할 수 있습니다.",
      publicOrigin: "공개 주소",
      publicOriginDescription:
        "Cloudflare Tunnel 같은 리버스 프록시나 터널로 Pine을 제공하는 경우 그 주소를 입력하세요.",
      invalidPublicOrigin:
        "경로 없이 https://pine.example.com 형식으로 입력하세요.",
      port: "포트",
      portDescription: "변경한 후에는 접속 링크를 다시 여세요.",
      invalidPort: "{min}에서 {max} 사이의 포트를 사용하세요.",
      accessLink: "접속 링크",
      accessLinkDescription: "이 컴퓨터의 127.0.0.1에서 Pine을 엽니다.",
      copyLink: "링크 복사",
      linkCopied: "접속 링크를 복사했습니다",
      open: "브라우저에서 열기",
      signOut: "로그인된 브라우저",
      signOutDescription: "각 브라우저에서 비밀번호를 다시 입력해야 합니다.",
      signOutAction: "모두 로그아웃",
      signedOut: "모든 브라우저에서 로그아웃했습니다",
    },
    relayRemote: {
      title: "{brand}을 통한 원격 제어",
      description:
        "QR 코드나 링크로 어떤 기기든 페어링하세요. 포트 포워딩이 필요 없고 종단 간 암호화됩니다.",
      needsWebAccess:
        "다른 기기는 브라우저 접속을 통해 연결됩니다. 아래의 '브라우저 접속'을 먼저 켜세요.",
      accountTitle: "Aldine Account에 로그인하면 사용할 수 있습니다",
      accountDescription:
        "Aldine을 통한 원격 제어에는 Aldine Account 로그인이 필요합니다. 요금제는 필요 없습니다.",
      accountPausedDescription:
        "Aldine을 통한 원격 제어에는 Aldine Account 로그인이 필요합니다. 요금제는 필요 없습니다. 로그인하면 자동으로 다시 켜지며 페어링된 기기는 그대로 유지됩니다.",
      takenOutTitle: "이 컴퓨터가 내 기기에서 제거되었습니다",
      takenOutDescription:
        "원격 제어가 꺼졌으며, 연결할 수 있던 기기는 다시 허용해야 합니다. 켜면 이 컴퓨터가 다시 추가됩니다.",
      outdatedTitle: "원격 제어가 일시 중지되었습니다",
      outdatedDescription:
        "이 컴퓨터의 Pine {version}이(가) 원격 제어 페이지({page})보다 오래되어 지금은 다른 기기가 Aldine을 통해 연결할 수 없습니다. Pine을 업데이트하면 자동으로 다시 켜집니다.",
      updatePine: "Pine 업데이트",
      pair: "기기 페어링",
      pairTitle: "기기 페어링",
      pairDescription:
        "기기의 카메라로 코드를 스캔하거나 기기의 브라우저에서 페어링 링크를 여세요. 이 컴퓨터에서 확인을 요청합니다.",
      pairBrowserHint:
        "원격 제어에는 시스템 기본 QR 스캐너(보통 카메라 앱)와 기본 브라우저를 권장합니다. Pine Remote를 홈 화면에 추가했다면 해당 앱 안에서 스캔하여 컴퓨터를 저장하세요.",
      pairExpires: "코드와 링크는 {time} 후에 만료됩니다.",
      pairExpired: "코드가 만료되었습니다.",
      pairAgain: "새 코드",
      fingerprint: "이 컴퓨터의 지문: {fingerprint}",
      pairLink: "페어링 링크",
      copyPairLink: "페어링 링크 복사",
      pairLinkCopied: "페어링 링크를 복사했습니다",
      devices: "페어링된 기기",
      noDevices: "페어링된 기기가 아직 없습니다.",
      online: "온라인",
      pairedAt: "{date}에 페어링됨",
      lastSeenAt: "마지막 연결 {date}",
      rename: "이름 변경",
      renameTitle: "기기 이름 변경",
      deviceName: "이름",
      remove: "제거",
      removeTitle: "'{name}'을(를) 제거할까요?",
      removeDescription:
        "이 기기는 지금 연결이 끊기며, 다시 연결하려면 다시 페어링해야 합니다.",
    },
    octavo: {
      keyGroup: "키",
      keyUnnamed: "Octavo 키",
      keyUnused:
        "Pine은 이 키를 더 이상 사용하지 않습니다. 키는 이 컴퓨터에 저장되어 있습니다.",
      removeKey: "키 삭제",
      removeKeyTitle: "저장된 Octavo 키를 삭제할까요?",
      removeKeyDescription: "키가 이 컴퓨터에서 삭제되며 되돌릴 수 없습니다.",
      moveToAccount: {
        title: "이제 Octavo는 Aldine Account로 사용합니다",
        description:
          "Pine은 더 이상 키로 Octavo에 연결하지 않으므로 저장된 키는 사용되지 않습니다. Aldine Account에 로그인하면 Octavo의 모델을 계속 사용할 수 있습니다.",
        details:
          "기존 대화는 모두 그대로 있습니다. 키로 Octavo를 사용하던 대화는 다른 모델로 바뀌므로, 계속하기 전에 모델 메뉴에서 확인하세요. 이전 키는 이 컴퓨터에 남아 있으며 설정 › Octavo에서 삭제할 수 있습니다.",
      },
      usedOfProjected: "{used} 사용, 현재 시점 예상 {projected}",
      resetsOn: "{date} 초기화",
      every: "{period}마다",
      window: "한도 기간: {period}",
      modelsGroup: "사용 가능한 모델",
      noModels:
        "아직 모델이 없습니다. 설정 › 모델에서 모델 카탈로그를 새로 고치세요.",
      refresh: "새로 고침",
      updatedAt: "{time}에 업데이트됨",
    },
    aldineAccount: {
      provider: "Octavo (Aldine Account)",
      notSignedIn: "로그인하지 않음",
      signingInShort: "로그인 중…",
      signInQuestion: "Aldine Account에 로그인할까요?",
      signInQuestionDescription:
        "브라우저가 열리면 로그인하세요. 로그인하면 키 없이 Octavo의 모델과 웹 검색을 사용할 수 있습니다.",
      usedShort: "{percent} 사용",
      creditsShort: "크레딧 사용 중",
      usageCard: {
        projected: "현재 시점 예상",
        reset: "다음 초기화",
      },
      name: "Aldine Account",
      description:
        "로그인하면 요금제로 Octavo의 모델과 웹 검색을 사용할 수 있습니다. 키는 필요 없습니다.",
      signIn: "로그인",
      signingIn: "브라우저에서 로그인을 완료하세요.",
      signInOnComputer: "Pine을 실행 중인 컴퓨터에서 로그인하세요.",
      signOut: "로그아웃",
      signedOutOffline: "이 컴퓨터에서 로그아웃했습니다",
      signedOutOfflineDescription:
        "Aldine Account에 연결할 수 없어 서버의 로그인을 종료하지 못했습니다. 계정 페이지에서 종료할 수 있습니다.",
      manageAccount: "계정 관리",
      plan: "요금제",
      choose: "{plan} 선택",
      upgrade: "{plan}로 업그레이드",
      switchTo: "{plan}로 변경",
      stayOn: "{plan} 계속 사용",
      resume: "구독 재개",
      currentPlan: "현재 요금제",
      startsOn: "{date}부터",
      perMonth: "{price} / 월",
      fullPrice: "정가 {price}",
      firstMonthOnly: "첫 달만 할인, 이후 {price}",
      firstMonthsOnly: "처음 {count}개월만 할인, 이후 {price}",
      basicUsage: "주간 기본 사용량",
      timesFree: "Free 사용량의 {count}배",
      valueNote:
        "채팅 모델 공식 가격으로 계산하면 유료 요금제를 모두 대화에 사용했을 때의 추론 가치는 요금제 가격보다 훨씬 높습니다. 이미지 등 다른 용도는 제외됩니다.",
      priceNote:
        "유료 요금제는 매월 자동 갱신되며 언제든지 취소할 수 있습니다. 결제 통화와 세금은 국가에 따라 다르며 결제할 때 표시됩니다.",
      changesOn: "{date}에 {plan} 요금제로 바뀝니다.",
      updating: "요금제를 업데이트하고 있습니다. 1분 정도 걸릴 수 있습니다.",
      pay: "{amount} 결제",
      chargedNow: "저장된 결제 수단으로 {amount}(세금 포함)이 지금 결제됩니다.",
      notCharged: "지금은 결제되지 않습니다.",
      effect: {
        upgrade:
          "이번 달 남은 기간의 차액입니다. 이번 주 사용 한도는 남은 일수만큼 늘어나며, 초기화 날짜는 그대로입니다. 다음 주부터는 {plan}의 전체 한도를 사용할 수 있습니다.",
        switchTo:
          "다음 갱신 전까지 {current} 요금제를 계속 사용하고, 그 후 {plan} 요금제로 바뀝니다.",
        stayOn:
          "{next} 요금제로의 변경이 취소되고 계속 {plan} 요금제로 갱신됩니다.",
        resume:
          "구독이 재개되어 {date}부터 {plan} 요금제로 다시 자동 갱신됩니다.",
      },
      manageSubscription: "구독 관리",
      renewsOn: "{date}에 갱신됩니다.",
      endsOn: "{date}에 종료되며, 이후 Free 요금제로 바뀝니다.",
      pastDue:
        "지난 결제에 실패했습니다. 요금제를 유지하려면 결제 수단을 업데이트하세요.",
      restorePaid:
        "지금은 유료 요금제가 활성화되어 있지 않습니다. ‘구독 관리’에서 다시 시작할 수 있습니다.",
      paused: "구독이 일시 중지되었습니다.",
      month: "월간 사용 한도",
      week: "주간 사용 한도",
      used: "{percent} 사용",
      limitReached: "이 한도를 모두 사용했습니다.",
      credits: "사용 크레딧",
      creditsLeft: "남은 크레딧",
      creditsLeftCount: "남은 크레딧 {count}",
      creditsExpiring: "다음 만료: {count} 크레딧, {date}",
      creditsNote:
        "구독 없이 한 번만 결제합니다. 사용 한도를 모두 쓰면 자동으로 사용되며 구매 후 1년이 지나면 만료됩니다. 결제 통화와 세금은 국가에 따라 다르며 결제할 때 표시됩니다.",
      creditPack: "{count} 크레딧",
      buy: "구매",
      buyPack: "{count} 크레딧 구매",
      creditsInUse: "크레딧을 사용하고 있습니다.",
      testModels: "테스트 모델",
      oneTimeLimit: "일회성 한도, 초기화되지 않음",
      testModelsDescription:
        "이 계정에 공개된 시험 중인 모델입니다. 모델마다 한도가 따로 있으며 요금제 사용 한도와 크레딧을 쓰지 않습니다.",
      breakdown: "사용한 만큼의 구성",
      usageKind: {
        chat: "대화",
        image: "이미지",
        video: "동영상",
        decisions: "Decisions",
        search: "웹 검색",
        extract: "웹페이지 읽기",
        transcription: "실시간 받아쓰기",
        other: "기타",
      },
      pageDone: "로그인되었습니다",
      pageDoneDescription: "이 페이지를 닫고 Pine으로 돌아가세요.",
      pageFailed: "로그인하지 못했습니다",
      pageFailedDescription: "Pine으로 돌아가 다시 로그인하세요.",
      trial: {
        badge: "체험 중",
        active:
          "{date}까지 체험합니다. 이후 Free 요금제로 바뀌며 요금은 청구되지 않습니다.",
        available:
          "{plan}: {days}일 동안 체험할 수 있습니다. Octavo에 첫 메시지를 보내면 시작되며, 시작 기한은 {date}입니다.",
        review: "체험은 먼저 확인이 필요합니다. 따로 하실 일은 없습니다.",
        allowanceEnds: "{date}에 체험과 함께 종료",
        endsNow:
          "구독하면 체험이 바로 끝나고 남은 날짜는 더해지지 않습니다. 구독 요금은 바로 결제됩니다.",
        isLost:
          "체험이 아직 시작되지 않았습니다. 구독하면 체험을 더 이상 사용할 수 없습니다. 구독 요금은 바로 결제됩니다.",
        continue: "결제 계속",
      },
      referrals: {
        title: "친구 초대",
        limited: "기간 한정",
        fullRules: "전체 규칙 보기",
        link: "초대 링크",
        create: "초대 링크 만들기",
        copy: "링크 복사",
        copied: "초대 링크를 복사했습니다",
        linkOff: "이 링크는 지금 작동하지 않으니 공유하지 마세요.",
        stopped:
          "지금은 새 초대를 받지 않습니다. 친구가 시작한 체험과 이미 받은 혜택은 그대로 유지됩니다.",
        given: "받은 크레딧",
        pending: "받을 예정인 크레딧",
        places: "사용 보상 남은 횟수",
        placesReset: "{date}에 모두 다시 채워집니다.",
        noPlaces: "링크는 계속 작동하며 친구도 체험을 받을 수 있습니다.",
        friend: "친구 {number}",
        showAll: "모두 보기({count})",
        privacy:
          "친구는 번호로만 표시됩니다. 이름, 이메일 주소, 계정은 표시되지 않습니다.",
        state: {
          joined: "가입함, 체험 시작 전",
          expired: "기한 안에 체험을 시작하지 않음",
          trial: "Octavo 체험 중",
          missed: "사용 일수가 조건에 미치지 못함",
          used: "Octavo를 사용함",
          paid: "구독함",
          done: "완료",
          refunded: "결제가 환불됨",
          review: "확인 중",
        },
        step: { used: "사용", paid: "구독" },
        reward: {
          granted: "{credits} 받음, {date}까지 유효",
          grantedNoDate: "{credits} 받음",
          pending: "{date}에 {credits} 받을 예정",
          pendingNoDate: "{credits} 받을 예정",
          review: "{credits} 확인 중",
          none: {
            no_place: "한도에 도달해 크레딧 없음",
            paused: "보상이 일시 중지되어 크레딧 없음",
            declined: "크레딧 없음",
            refunded: "결제가 환불되어 크레딧 없음",
          },
        },
      },
      problem: {
        timeout: "제시간에 로그인이 완료되지 않았습니다. 다시 시도하세요.",
        denied: "브라우저에서 로그인이 거부되었습니다.",
        unreachable:
          "Aldine Account 또는 Octavo에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.",
        "invalid-response":
          "응답을 신뢰할 수 없어 Pine이 사용하지 않았습니다. 나중에 다시 시도하세요.",
        "signed-out": "로그인이 만료되었습니다. 다시 로그인하세요.",
        "no-secure-storage":
          "이 시스템에는 로그인 정보를 안전하게 보관할 곳이 없어 로그인할 수 없습니다.",
        blocked: "Octavo가 이 계정의 접근을 중단했습니다.",
        "plan-closed":
          "지금은 새 계정에서 Free를 사용할 수 없습니다. 유료 요금제 또는 사용 크레딧으로 바로 시작할 수 있습니다.",
        "no-access":
          "이 로그인에는 Octavo가 포함되지 않습니다. 로그아웃한 다음 다시 로그인하세요.",
        "already-subscribed":
          "이 계정에는 이미 구독이 있습니다. ‘구독 관리’에서 요금제를 변경하세요.",
        "payment-failed":
          "결제가 거부되어 요금제가 바뀌지 않았습니다. ‘구독 관리’에서 결제 수단을 바꾼 뒤 다시 시도하세요.",
        "plan-change-unavailable":
          "지금은 요금제를 변경할 수 없습니다. 나중에 다시 시도하거나 ‘구독 관리’를 확인하세요.",
        "plan-change-unknown":
          "응답이 없어 변경이 완료되었는지 Pine이 알 수 없습니다. 다시 시도하기 전에 여기에서 현재 요금제를 확인하세요.",
        "referrals-closed": "지금은 이 계정에서 친구를 초대할 수 없습니다.",
        failed: "문제가 발생했습니다. 다시 시도하세요.",
      },
      requestProblem: {
        signed_out:
          "Aldine Account 로그인이 만료되었습니다. 설정 › Octavo에서 다시 로그인하세요.",
        account_unreachable:
          "Aldine Account에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.",
        invalid_token:
          "Octavo가 이 로그인을 받아들이지 않았습니다. 설정 › Octavo에서 Aldine Account에 다시 로그인하세요.",
        insufficient_scope:
          "이 로그인에는 Octavo가 포함되지 않습니다. 설정 › Octavo에서 Aldine Account를 로그아웃한 다음 다시 로그인하세요.",
        account_blocked: "Octavo가 이 Aldine Account의 접근을 중단했습니다.",
        plan_closed:
          "지금은 새 계정에서 Octavo Free를 사용할 수 없습니다. 설정 › Octavo에서 유료 요금제 또는 사용 크레딧으로 바로 시작할 수 있습니다.",
        invalid_request: "Octavo가 이 요청을 받아들일 수 없습니다.",
        context_length_exceeded:
          "이 대화는 모델이 처리하기에 너무 깁니다. 컨텍스트를 압축하거나 컨텍스트 창이 더 큰 모델을 선택하세요.",
        model_not_found:
          "이 Aldine Account에서는 이 모델을 사용할 수 없습니다. 다른 모델을 선택하세요.",
        already_subscribed:
          "이 Aldine Account에는 이미 Octavo 유료 요금제가 있습니다.",
        usage_limit_reached: "Octavo 사용 한도를 모두 사용했습니다.",
        model_limit_reached:
          "이 테스트 모델의 한도를 모두 사용했습니다. 다른 모델은 계속 사용할 수 있습니다.",
        rate_limited: "지금 Octavo가 혼잡합니다. 잠시 후 다시 시도하세요.",
        upstream_error:
          "모델 제공자가 Octavo에 오류를 반환했습니다. 다시 시도하세요.",
        unavailable:
          "지금은 Octavo를 사용할 수 없습니다. 잠시 후 다시 시도하세요.",
        model_needs_plan:
          "이 모델은 Octavo {plan} 이상의 요금제가 필요합니다. ‘설정 › Octavo’에서 요금제를 변경하거나 다른 모델을 선택하세요.",
      },
      viewPlans: "요금제 보기",
    },
    piProviders: {
      group: "Pi 제공자(CC Switch)",
      groupInMenu: "Pi 제공자",
      title: "Pi의 제공자 사용",
      description:
        "Pi 또는 CC Switch에서 설정한 Pi의 models.json에 있는 제공자를 추가합니다. Pine은 파일을 읽고 변경 사항을 따라가기만 합니다. 이 제공자들은 Pi 또는 CC Switch에서 편집하세요.",
      file: "Pi 모델 파일",
      count: "제공자 {count}개 추가됨",
      off: "꺼져 있습니다. 켜면 이 제공자들을 추가합니다.",
      notFound:
        "아직 models.json이 없습니다. 파일이 생기면 Pine이 제공자를 추가합니다.",
      skipped: "{key} 건너뜀: {reason}",
      reveal: "폴더에서 보기",
      choose: "폴더 선택…",
      useDefault: "기본 폴더 사용",
      reason: {
        commandValue:
          "키나 헤더가 명령을 실행하며, Pine은 이를 실행하지 않습니다",
        noModels: "모델이 없습니다",
        missingBaseUrl: "기본 URL이 없습니다",
        missingApi: "API 유형이 없거나 지원되지 않습니다",
        conflict: "Pine에 같은 ID의 제공자가 이미 있습니다",
        invalid: "설정이 올바르지 않습니다",
      },
      error: {
        tooLarge: "models.json이 1MB보다 커서 Pine이 읽지 않았습니다.",
        invalidJson: "models.json이 올바른 JSON이 아닙니다.",
        unreadable: "Pine이 models.json을 읽을 수 없습니다.",
      },
    },
    remoteKeepAwake: {
      title: "원격 제어가 켜져 있는 동안 컴퓨터가 잠자기 상태가 되지 않게 하기",
      description:
        "브라우저 접속이 켜져 있거나 WeChat이 작업을 받는 동안 적용됩니다. 덮개를 닫으면 여전히 잠자기 상태가 됩니다.",
      idle: "지금 켜진 원격 제어가 없어 컴퓨터가 평소처럼 잠자기 상태가 됩니다.",
    },
    wechatRemote: {
      title: "WeChat",
      description: "ClawBot으로 WeChat에서 Pine에 작업을 보냅니다.",
      notConnected: "연결된 WeChat 계정이 없습니다.",
      connect: "WeChat 연결",
      connectTitle: "WeChat 연결",
      phaseStarting: "코드를 가져오는 중…",
      phaseQr: "휴대폰의 WeChat으로 코드를 스캔하세요.",
      phaseScanned: "스캔했습니다. 휴대폰에서 확인하세요.",
      phaseVerifyCode: "휴대폰 WeChat에 표시된 인증 코드를 입력하세요.",
      phaseConfirming: "확인하는 중…",
      verifyCode: "인증 코드",
      verifyRetry: "코드가 맞지 않습니다. 다시 시도하세요.",
      submit: "제출",
      pairingInstructions:
        "WeChat에서 봇에게 아무 메시지나 보내세요(점 하나면 충분합니다). 봇이 6자리 코드로 답장하면 그 코드를 여기에 입력하세요.",
      pairingCode: "6자리 코드",
      pairingWaiting: "WeChat에서 보낼 메시지를 기다리는 중…",
      pairingSent: "코드를 WeChat으로 보냈습니다.",
      attemptsLeft: "남은 시도: {count}",
      expires: "{time} 후 만료됩니다.",
      expired: "코드가 만료되었습니다.",
      tryAgain: "다시 시도",
      account: "WeChat 계정 {digest}",
      connectedAt: "{date}에 연결됨",
      statusOnline: "온라인",
      statusConnecting: "연결 중",
      statusRetrying: "다시 시도 중",
      statusReauth: "다시 스캔 필요",
      statusPaused: "일시 중지됨",
      receive: "WeChat에서 작업 받기",
      receiveDescription:
        "꺼져 있는 동안 Pine은 WeChat 메시지를 무시합니다. 다시 켜는 것은 이 컴퓨터에서만 할 수 있습니다.",
      scanAgain: "다시 스캔",
      disconnect: "연결 해제",
      disconnectTitle: "WeChat 연결을 해제할까요?",
      disconnectDescription:
        "WeChat만 보유한 세션은 중지되고, WeChat 권한 설정은 기본값으로 돌아갑니다.",
      defaultProject: "기본 프로젝트",
      defaultProjectDescription: "WeChat에서 만든 새 세션이 시작되는 곳입니다.",
      plainTarget: "일반 메시지 받는 곳",
      plainTargetDescription:
        "점 명령이 아닌 WeChat 메시지가 가는 곳입니다. 지휘자는 어느 프로젝트에서든 세션을 시작하고 결과를 알려 줍니다. WeChat에서 .u와 .home으로도 바꿀 수 있습니다.",
      plainTargetAssistant: "지휘자",
      plainTargetSession: "현재 세션",
      ceiling: "최고 승인 모드",
      ceilingDescription:
        "WeChat으로 진행하는 세션은 이보다 감독이 적은 모드로 실행되지 않습니다.",
      yoloWarning:
        "YOLO에서는 WeChat 계정에 들어온 누구나 이 컴퓨터를 제어할 수 있습니다.",
      defaultMode: "기본 승인 모드",
      defaultModeDescription: "WeChat에서 만든 세션의 모드입니다.",
      allowHighRisk: "WeChat에서 고위험 작업 승인 허용",
      allowHighRiskDescription:
        "샌드박스 밖의 네이티브 실행과 파괴적인 명령입니다. 끄면 이 컴퓨터에서만 승인할 수 있습니다.",
      allowFiles: "WeChat으로 파일 보내기 허용",
      allowFilesDescription:
        "세션의 결과물(에이전트가 제출한 파일)만, 파일당 최대 100MB. 파일은 Tencent 서버를 거칩니다.",
      notes: "참고",
      noteRunning: "Pine이 실행 중이고 컴퓨터가 깨어 있을 때만 작동합니다.",
      noteTencent: "메시지는 Tencent 서버를 거칩니다.",
      noteReadScope:
        "연결된 계정은 모든 프로젝트의 세션 제목, 검색 결과, 답장을 읽을 수 있습니다.",
      noteNetwork: "프록시나 해외 네트워크 출구는 차단될 수 있습니다.",
      noteOneComputer: "WeChat 계정 하나는 컴퓨터 한 대에만 연결됩니다.",
      noteHelp:
        "WeChat에서 .help(또는 .?)를 보내면 명령어를 볼 수 있습니다. 그냥 보낸 텍스트는 '일반 메시지 받는 곳'으로 전달됩니다. 카드 12를 승인하려면 批准 12 또는 .y 12로 답장하세요.",
      noteStale:
        "보낸 지 10분이 지나서 Pine에 도착한 작업은 WeChat에서 확인해야 실행됩니다.",
      serverGuide: "서버에서 Pine 실행",
      serverGuideDescription:
        "항상 켜져 있는 기기에서 실행해 WeChat 원격을 언제든 사용할 수 있게 합니다.",
      serverGuideAction: "문서 보기",
      error: {
        encryptionUnavailable:
          "이 컴퓨터는 WeChat 자격 증명을 안전하게 저장할 수 없어 WeChat을 연결할 수 없습니다.",
        bindingExpired: "확인되기 전에 코드가 만료되었습니다. 다시 시도하세요.",
        bindingBlocked:
          "Tencent가 연결을 거부했습니다. 나중에 다시 시도하세요.",
        pairingFailed: "페어링 코드가 확인되지 않았습니다. 다시 연결하세요.",
        bindingFailed: "WeChat을 연결할 수 없습니다. 다시 시도하세요.",
        accountMismatch:
          "다른 WeChat 계정이 코드를 스캔했습니다. 다른 계정을 연결하려면 먼저 연결을 해제하세요.",
        network:
          "Tencent 서버에 연결할 수 없습니다. 네트워크나 프록시를 확인하세요.",
        settingsReset:
          "WeChat 설정을 읽을 수 없어 초기화했습니다. WeChat 원격이 일시 중지되었습니다.",
      },
    },
    memory: {
      title: "세션 간 기억",
      description:
        "Pine은 사용자의 선호, 결정 사항, 배운 내용을 메모로 저장해 이후 세션에 가져옵니다. 메모는 이 기기에만 저장됩니다. 사이드바의 {link}에서 관리할 수 있습니다.",
      descriptionLink: "더 보기 › 메모리",
      empty: "Pine에게 기억해 달라고 요청하면 여기에 표시됩니다.",
      managerTitle: "메모리",
      managerDescription:
        "Pine이 세션 간에 유지하는 메모입니다. 설정 › 에이전트에서 메모리를 꺼도 여기서 확인, 수정, 삭제할 수 있으며, Pine은 켜져 있을 때만 메모를 읽고 저장합니다.",
      editNamed: "{name} 편집",
      scopeProject: "이 프로젝트",
      emptyTitle: "메모리가 없습니다",
      refresh: "메모리 새로 고침",
      scopeGlobal: "모든 프로젝트",
      unverified: "미확인",
      actions: "{name} 작업",
      editTitle: "메모리 편집",
      summaryLabel: "요약",
      detailsLabel: "세부 내용",
      verifiedLabel: "확인됨",
      verifiedDescription:
        "미확인 메모리는 사실이 아니라 확인이 필요한 단서로 취급됩니다.",
      deleteTitle: "메모리 “{name}”을(를) 삭제할까요?",
      deleteDescription:
        "이후 세션에서는 더 이상 참조되지 않습니다. 이 작업은 되돌릴 수 없습니다.",
      loadFailed: "메모리를 불러올 수 없습니다",
      saveFailed: "메모리를 저장할 수 없습니다",
      deleteFailed: "메모리를 삭제할 수 없습니다",
    },
    toolGroups: {
      description:
        "Pine이 할 수 있는 일을 고릅니다. 기본값은 모두 켜짐이며, 변경 사항은 다음 메시지부터 적용됩니다.",
      loadFailed: "도구 설정을 불러올 수 없습니다",
      saveFailed: "도구 설정을 저장할 수 없습니다",
      shell: {
        title: "셸 명령",
        description:
          "터미널 명령을 실행합니다. 승인받은 프로젝트 샌드박스 밖의 명령과 오래 실행되는 백그라운드 작업도 포함합니다.",
      },
      web: {
        title: "웹 검색",
        description: "웹을 검색하고 페이지를 읽습니다.",
        using: "{service} 사용 중입니다.",
        keyMissing: "사용하려면 API 키를 추가하세요.",
      },
      computerUse: {
        title: "컴퓨터 제어",
        description:
          "작업에 필요할 때 화면을 보고 앱과 브라우저 탭을 조작합니다.",
      },
      media: {
        title: "이미지 및 동영상 생성",
        description: "{link}에서 고른 모델로 이미지와 동영상을 만듭니다.",
      },
      workbench: {
        title: "결과물 및 작업대",
        description:
          "결과를 결과물로 저장하고, 파일을 미리 보고, 대화 옆 작업대를 정리합니다.",
      },
      liveContext: {
        title: "실시간 컨텍스트",
        description:
          "말하는 내용의 실시간 기록을 보고, 요청하면 듣기를 시작합니다.",
      },
      sessions: {
        title: "세션",
        description:
          "세션을 검색하고 읽고 정리하며, 하위 세션을 시작하고 메시지를 보내거나 중지합니다.",
      },
      projects: {
        title: "프로젝트",
        description:
          "프로젝트 목록을 보고, 승인을 받아 만들거나 편집하거나 삭제합니다.",
      },
      skills: {
        title: "스킬",
        description: "스킬을 사용하고 대화에서 만들거나 편집합니다.",
      },
      automations: {
        title: "자동화",
        description: "대화에서 예약 자동화를 만들고 편집하고 실행합니다.",
      },
      mcp: {
        title: "MCP 서버",
        description:
          "연결된 MCP 서버의 도구를 사용하고 대화에서 서버를 설정합니다.",
      },
    },
    projectManagement: {
      title: "프로젝트",
      description:
        "모든 프로젝트와 Pine이 데이터 디렉터리에 보관하는 프로젝트별 데이터를 관리합니다. 프로젝트 폴더 자체는 변경되지 않습니다.",
      create: "새 프로젝트",
      edit: "편집",
      actions: "{name} 작업",
      loading: "사용량 측정 중…",
      sessions: "세션 {size}",
      attachments: "첨부 파일 {size}",
      temporary: "임시 파일 {size}",
      cache: "검색 캐시 {size}",
      clearTemporary: "임시 파일 지우기",
      clearAttachments: "첨부 파일 지우기…",
      cleared: "{size}를 정리했습니다",
      clearFailed: "데이터를 지울 수 없습니다",
      loadFailed: "데이터 사용량을 측정할 수 없습니다",
      clearAttachmentsTitle: "'{name}'의 첨부 파일을 지울까요?",
      clearAttachmentsDescription:
        "붙여넣은 이미지와 긴 텍스트({size})가 삭제됩니다. 이를 참조하는 이전 메시지에서는 해당 첨부 파일을 더 이상 미리 볼 수 없습니다.",
      clearAttachmentsAction: "첨부 파일 지우기",
    },
    title: "Pine 설정",
    description:
      "Pine의 모양, 사용할 모델, 그리고 함께 작업하는 방식을 관리합니다.",
    open: "Pine 설정 열기",
    sections: {
      general: "일반",
      appearance: "화면 모양",
      models: "모델",
      octavo: "Octavo",
      sync: "동기화",
      agent: "에이전트",
      personalization: "사용자 프로필",
      projects: "프로젝트",
      remote: "원격 제어",
      users: "여러 사용자",
      about: "정보",
    },
    sync: {
      favoriteModels: "즐겨찾는 모델",
      thinkingLevels: "모델별 추론 강도",
      signInTitle: "로그인하면 동기화할 수 있습니다",
      signInDescription:
        "설정과 프로젝트가 Aldine Account를 따라 모든 기기에서 똑같이 유지됩니다.",
      settings: "설정 동기화",
      settingsDescription:
        "화면 모양, 언어, 사용자 프로필, 모델 선택, 에이전트 스위치가 계정을 따라갑니다. API 키, 마이크, 프록시, 폴더 위치는 이 기기에만 남습니다.",
      lastSynced: "마지막 동기화: {time}",
      syncNow: "지금 동기화",
      choiceTitle: "어떤 설정을 사용할까요?",
      choiceDescription:
        "계정에 이미 설정이 있고, 그중 {count}개가 이 기기와 다릅니다. 선택하지 않은 쪽은 교체됩니다.",
      choiceChanged: "계정 설정이 마지막으로 변경된 시각: {time}",
      useAccount: "계정 설정 사용",
      useDevice: "이 기기 설정 사용",
      cloud: "클라우드의 프로젝트",
      cloudDescription:
        "동기화된 프로젝트를 이 기기에 추가하거나 클라우드 사본을 삭제합니다. 이 기기의 프로젝트를 동기화하려면 해당 프로젝트를 편집하세요.",
      cloudEmpty: "아직 클라우드에 프로젝트가 없습니다.",
      cloudDetail: "{size} · 업데이트: {time}",
      onThisDevice: "이 기기에 있음",
      addToDevice: "이 기기에 추가",
      added: "“{name}”을(를) 추가했습니다. 파일을 다운로드하는 중입니다.",
      deleteCloud: "클라우드 사본 삭제",
      deleteCloudTitle: "“{name}”의 클라우드 사본을 삭제할까요?",
      deleteCloudDescription:
        "모든 기기에서 이 프로젝트의 동기화가 중지됩니다. 기기에 있는 파일은 그대로 남습니다.",
      usage: "클라우드 저장 공간",
      usageAmount: "{limit} 중 {used} 사용",
      private: "비공개 모드",
      privateOff:
        "모든 내용은 업로드 전에 암호화됩니다. 지금은 Aldine이 키를 보관하므로 새 기기에서 로그인만 하면 됩니다. 비공개 모드에서는 본인만 데이터를 열 수 있습니다.",
      privateOn:
        "켜져 있습니다. 아래 방법으로만 데이터를 열 수 있으며 Aldine은 열 수 없습니다.",
      privateTurnOn: "켜기",
      privateNeedsSync:
        "비공개 모드를 사용하려면 먼저 설정 동기화를 켜거나 프로젝트를 동기화하세요.",
      privateNeedsSettings:
        "비공개 모드를 사용하려면 먼저 설정 동기화를 켜세요.",
      privateOnComputer:
        "비공개 모드와 잠금 해제는 Pine이 실행 중인 컴퓨터에서만 할 수 있습니다.",
      wizardTitle: "비공개 모드 켜기",
      wizardIntro:
        "Pine이 본인만 가진 새 키를 만들고 클라우드의 내용을 다시 암호화해 업로드합니다. 데이터가 많으면 시간이 걸립니다.",
      wizardLoss:
        "복구 코드와 잠금 해제된 기기를 모두 잃으면 클라우드의 내용은 누구도, Aldine조차 다시 열 수 없습니다.",
      wizardCloudRun:
        "프로젝트를 클라우드에서 실행하면 해당 클라우드 컴퓨터에 키가 전달됩니다. 키 없이는 작동할 수 없기 때문입니다.",
      wizardContinue: "계속",
      codeTitle: "복구 코드 저장",
      codeDescription:
        "비밀번호 관리자에 저장하거나 종이에 적어 두세요. 이번 한 번만 표시됩니다.",
      copyCode: "복구 코드 복사",
      copied: "복사됨",
      codeSaved: "저장했습니다",
      confirmTitle: "복구 코드 입력",
      confirmDescription:
        "저장한 곳에서 꺼내 한 번 입력해 나중에도 찾을 수 있는지 확인하세요.",
      recoveryCode: "복구 코드",
      reencrypting: "다시 암호화하여 업로드하는 중…",
      privateDone: "비공개 모드가 켜졌습니다",
      locks: "잠금 해제 방법",
      lockAdded: "추가: {time}",
      thisDevice: "이 기기",
      keyTitle: "동기화가 멈췄으며 확인이 필요합니다",
      keyMissing:
        "이 기기에서는 비공개 모드를 사용했지만, 동기화 서비스는 이제 계정에 키가 없다고 합니다.",
      keyMissingMeaning:
        "계정의 동기화 데이터를 직접 지웠다면 계속해도 됩니다. 그렇지 않다면 아직 계속하지 마세요. 클라우드의 내용이 삭제되었거나 동기화 서비스에 문제가 있을 수 있습니다.",
      keyExposed:
        "계정은 비공개 모드를 사용했지만, 지금은 Aldine도 열 수 있는 키로 바뀌었습니다.",
      keyExposedMeaning:
        "다른 기기에서 직접 동기화를 처음부터 다시 시작했다면 계속해도 됩니다. 그렇지 않다면 아직 계속하지 마세요. 누군가 계정에 로그인했거나 동기화 서비스에 문제가 있을 수 있습니다.",
      keySafe:
        "확인하기 전까지 Pine은 아무것도 업로드하지 않습니다. 이 기기의 파일과 설정은 모두 그대로 있습니다.",
      keyMine: "제가 했습니다…",
      keyCheckAgain: "다시 확인",
      keyConfirmTitle: "직접 하신 것이 맞나요?",
      keyMissingConfirm:
        "이 기기는 설정과 모든 프로젝트의 동기화를 중지하며 파일은 그대로 남습니다. 나중에 동기화를 다시 켤 수 있고, 그때 키는 Aldine이 보관합니다. 본인만 열 수 있게 하려면 그 후 비공개 모드를 켜세요.",
      keyMissingConfirmSettings:
        "이 기기는 설정 동기화를 중지하며 지금 설정은 그대로 남습니다. 나중에 동기화를 다시 켤 수 있고, 그때 키는 Aldine이 보관합니다. 본인만 열 수 있게 하려면 그 후 비공개 모드를 켜세요.",
      keyExposedConfirm:
        "이 기기는 동기화를 계속하며, 앞으로 업로드하는 내용은 Aldine도 열 수 있습니다. 본인만 열 수 있게 하려면 비공개 모드를 다시 켜세요.",
      keyMissingAction: "동기화 중지",
      keyExposedAction: "동기화 계속",
      keyMissingDone: "동기화를 중지했습니다. 다시 켤 수 있습니다.",
      keyExposedDone: "확인했습니다",
      removeDevice: "기기 제거",
      removeDeviceIntro:
        "Pine이 그 기기에는 주지 않는 새 키를 만들고, 클라우드의 내용을 다시 암호화해 업로드합니다. 데이터가 많으면 시간이 걸립니다. 다른 기기는 잠금 해제된 상태로 유지됩니다.",
      removeDeviceCode:
        "현재 복구 코드는 더 이상 쓸 수 없습니다. 다음 단계에서 새 코드를 드립니다.",
      removeDevicePasskeys: "추가한 패스키도 더 이상 쓸 수 없습니다.",
      removeDeviceKeeps:
        "이미 다운로드한 파일은 그 기기에 남아 있고, 계정에도 로그인된 상태로 유지됩니다.",
      removeDeviceKeepsSettings:
        "이미 동기화된 설정은 그 기기에 남아 있고, 계정에도 로그인된 상태로 유지됩니다.",
      removeDeviceDone: "“{name}”을(를) 제거했습니다",
      removeLockTitle: "“{name}”을(를) 제거할까요?",
      removeLockDescription:
        "더 이상 이 방법으로 잠금을 해제할 수 없습니다. 이미 잠금 해제된 기기가 바로 잠기지는 않습니다.",
      remove: "제거",
      lockedTitle: "이 기기는 잠겨 있습니다",
      lockedDescription:
        "계정이 비공개 모드를 사용합니다. 복구 코드를 입력하거나 잠금 해제된 기기에서 이 기기를 승인하면 동기화가 계속됩니다.",
      unlock: "잠금 해제",
      unlocked: "잠금 해제됨",
      wrongCode: "복구 코드가 올바르지 않습니다. 확인한 뒤 다시 시도하세요.",
      askDevice: "다른 기기에 요청",
      waitingTitle: "다른 기기에서 이 코드를 입력하세요",
      waitingDescription:
        "잠금 해제된 기기에서 ‘설정 › 동기화’를 열면 이 기기의 요청이 나타납니다. 요청은 15분 동안 유효합니다.",
      passkeyAdd: "패스키 추가",
      passkeyAddDescription:
        "패스키로도 새 기기의 잠금을 해제할 수 있습니다. 브라우저에서 페이지가 열리면 표시된 코드를 여기에 나타나는 요청에 입력하세요.",
      passkeyUnlock: "패스키로 잠금 해제",
      passkeyWaitingTitle: "브라우저에서 이 코드를 입력하세요",
      passkeyWaitingDescription:
        "열린 페이지에서 이 코드와 패스키가 필요합니다. 잠금 해제된 기기의 ‘설정 › 동기화’에서도 입력할 수 있습니다. 코드는 15분 동안 유효합니다.",
      refused: "다른 기기가 요청을 거부했습니다.",
      requestTitle: "“{name}”이(가) 잠금 해제를 요청합니다",
      requestDescription:
        "해당 기기에 표시된 코드를 입력하세요. 본인의 기기가 아니면 거부하세요.",
      requestCode: "해당 기기의 코드",
      requestWrongCode:
        "코드가 일치하지 않습니다. 다른 기기의 표시를 확인하세요.",
      approve: "승인",
      refuse: "거부",
    },
    about: {
      version: "버전 {version}",
      by: "{brand} 제작",
      tagline:
        "모든 사람에게 더 많은 가능성을 열어 주는 AI 에이전트 작업 공간입니다.",
      automaticUpdates: "업데이트 자동 다운로드",
      automaticUpdatesDescription:
        "새 버전을 백그라운드에서 다운로드합니다. 다시 시작할 시점은 직접 정할 수 있습니다.",
      downloadFailed: "Pine {version} 버전을 다운로드하지 못했습니다.",
      downloadFailedRetrying:
        "Pine {version} 버전을 다운로드하지 못했습니다. 나중에 자동으로 다시 시도합니다.",
      checkForUpdates: "업데이트 확인",
      checking: "확인 중…",
      upToDate: "Pine이 최신 버전입니다.",
      checkFailed: "업데이트를 확인할 수 없습니다. 잠시 후 다시 시도하세요.",
      links: "링크",
      docs: "문서",
      source: "소스 코드",
      releaseNotes: "릴리스 노트",
      feedback: "문제 신고",
      license: "라이선스",
      pineLicense: "GNU Affero 일반 공중 사용 허가서 v3.0 이상",
      openSource: "오픈 소스 소프트웨어",
      openSourceDescription:
        "Pine은 아래의 오픈 소스 소프트웨어를 사용합니다. 항목을 선택하면 브라우저에서 프로젝트 페이지가 열립니다.",
      search: "이름 또는 라이선스로 검색",
      noResults: "일치하는 항목이 없습니다.",
      referenced: "이식 및 동봉한 프로젝트",
      referencedDescription:
        "Pine이 이식한 코드와, 패키지로 설치하지 않고 함께 배포하는 컴포넌트, 글꼴, 모델입니다.",
      packages: "패키지({count})",
      kinds: {
        code: "이식한 코드",
        components: "UI 컴포넌트",
        font: "글꼴",
        native: "네이티브 라이브러리",
        model: "음성 모델",
      },
      loadFailed: "오픈 소스 소프트웨어 목록을 불러올 수 없습니다.",
    },
    groups: {
      language: "인터페이스",
      notifications: "알림",
      system: "시스템",
      theme: "테마",
      reading: "읽기",
      defaultModel: "기본 모델",
      modelCatalog: "모델 카탈로그",
      modelRoles: "전용 모델",
      harness: "동작",
      tools: "도구",
    },
    sectionsLabel: "설정 섹션",
    search: {
      label: "설정 검색",
      clear: "검색 지우기",
      empty: "일치하는 설정이 없습니다",
    },
    language: "언어",
    currency: "통화",
    currencyAuto: "시스템 설정 따르기({currency})",
    currencyDescription:
      "대화 비용과 비용 한도를 표시하는 데 사용합니다. 유럽중앙은행의 일일 환율로 환산하며, 환율을 가져올 수 없으면 미국 달러로 표시합니다.",
    transcriptMode: "대화 표시 방식",
    transcriptModeDescription:
      "표준: 답변 전까지 에이전트의 작업을 하나의 실시간 요약으로 묶습니다. 자세히: 모든 단계를 진행되는 대로 보여 줍니다",
    transcriptModeStandard: "표준",
    transcriptModeVerbose: "자세히",
    showCost: "비용 표시",
    showCostDescription:
      "입력창 왼쪽 아래의 컨텍스트 사용량 옆에 대화 비용을 표시합니다",
    swipeGestures: "스와이프 제스처",
    swipeGesturesDescription:
      "대화에서 좌우로 스와이프하거나 모델 또는 승인 모드 버튼 위에서 스크롤하여 모델과 승인 모드를 바꿉니다. 끄면 메뉴에서만 바꿀 수 있습니다.",
    appearance: "색상 모드",
    themeSystem: "시스템",
    themeLight: "라이트",
    themeDark: "다크",
    defaultColorTheme: "Pine 기본 색상 테마",
    defaultColorThemeDescription:
      "기본 테마로 사용되며, 프로젝트 강조 색상이 우선합니다.",
    networkProxy: {
      title: "프록시",
      open: "설정",
      dialogTitle: "프록시 설정",
      description:
        "모델, 웹 검색, 원격 MCP 서버, 업데이트 등 Pine 자체의 요청이 연결되는 방식입니다. 에이전트가 실행하는 명령과 로컬 MCP 서버에는 영향을 주지 않습니다.",
      modeSystem: "시스템 설정 따르기",
      modeSystemDescription:
        "시스템 설정의 프록시를 사용하고 변경 사항도 따릅니다",
      modeManual: "직접 입력",
      modeManualDescription: "항상 입력한 주소를 사용합니다",
      modeNone: "사용 안 함",
      modeNoneDescription: "항상 직접 연결합니다",
      address: "프록시 주소",
      addressDescription: "HTTP 또는 HTTPS 프록시(예: 127.0.0.1:7890)",
      addressInvalid: "http://127.0.0.1:7890 형식의 주소를 입력하세요",
      addressProtocol:
        "HTTP 및 HTTPS 프록시만 지원합니다. 많은 프록시 앱이 HTTP 포트도 제공합니다.",
      addressCredentials:
        "사용자 이름과 비밀번호가 필요한 프록시는 지원하지 않습니다",
      bypass: "직접 연결할 호스트",
      bypassDescription:
        "쉼표로 구분하며 하위 도메인도 포함됩니다. 이 컴퓨터(localhost)에는 항상 직접 연결합니다.",
      bypassInvalid: "잘못된 호스트: {hosts}",
      loadFailed: "프록시 설정을 불러올 수 없음",
      saveFailed: "프록시 설정을 저장할 수 없음",
    },
    octavoInModelMenu: {
      title: "모델 메뉴에 Octavo 항상 표시",
      description:
        "모델 메뉴에서 즐겨찾기 다음에 Octavo의 모델을 항상 표시합니다. 끄면 즐겨찾기가 하나도 없을 때만 표시합니다.",
    },
    connectionReports: {
      group: "환경설정",
      title: "익명 분석 데이터 공유",
      description:
        "하루에 최대 한 번, 이 컴퓨터가 Octavo의 어느 주소에 연결할 수 있었는지와 속도를 Octavo에 알려 더 잘 연결되는 주소를 고르는 데 도움을 줍니다. 계정이나 대화 데이터는 보내지 않습니다. Octavo는 연결에서 지역(성/주)과 통신사를 확인하지만 IP 주소는 저장하지 않습니다. 프록시를 거친 연결은 세지 않습니다.",
      loadFailed: "분석 데이터 설정을 불러올 수 없음",
      saveFailed: "분석 데이터 설정을 저장할 수 없음",
    },
    quickComposer: "빠른 입력창",
    quickComposerDescription:
      "어떤 앱에서든 {shortcut}을(를) 누르면 떠 있는 입력창에서 새 대화를 시작할 수 있습니다.",
    quickComposerCapture: {
      title: "빠른 입력창에서 사용 중인 앱 캡처",
      description:
        "빠른 입력창을 열면 사용 중이던 창을 캡처하고 선택한 텍스트를 읽어 메시지와 함께 보냅니다.",
    },
    dictationDevice: {
      title: "음성 입력 마이크",
      description:
        "선택한 마이크가 연결되어 있지 않으면 시스템 마이크를 사용합니다.",
      system: "시스템 설정 따르기",
      systemNamed: "시스템 설정 따르기({name})",
      notConnected: "{name}(연결 안 됨)",
      loadFailed: "마이크 목록을 불러오지 못했습니다",
    },
    runInBackground: "백그라운드에서 계속 실행",
    runInBackgroundDescriptionMac:
      "마지막 창을 닫아도 Pine이 메뉴 막대에 남아 원격 제어와 빠른 작성기를 계속 사용할 수 있습니다. 종료는 메뉴 막대 아이콘에서 하세요.",
    runInBackgroundDescriptionWindows:
      "마지막 창을 닫아도 Pine이 알림 영역에 남아 원격 제어와 빠른 작성기를 계속 사용할 수 있습니다. 종료는 트레이 아이콘에서 하세요.",
    keepAwakeWhileWorking: {
      title: "에이전트가 작업하는 동안 컴퓨터가 잠자기 상태가 되지 않게 하기",
      description:
        "자리를 비워도 자동 잠자기로 작업이 중단되지 않습니다. 화면은 평소처럼 꺼지며, 덮개를 닫으면 여전히 잠자기 상태가 됩니다.",
    },
    approximateLocation: "AI와 대략적인 위치 공유",
    approximateLocationDescription:
      "Cloudflare에서 이 컴퓨터의 공용 IP 주소를 가져와 Pine에 내장된 GeoIP 데이터베이스(IP Geolocation by DB-IP)로 이 기기에서 도시를 추정합니다. AI에는 도시, 지역, 국가만 전달됩니다. VPN이나 프록시를 사용하면 위치가 부정확할 수 있습니다.",
    completionSignal: "작업 완료 알림",
    completionSignalOff: "끄기",
    completionSignalNotification: "알림",
    completionSignalNotificationSound: "알림 및 소리",
    attentionNotifications: "승인 및 질문 알림",
    attentionNotificationsDescription:
      "Pine이 백그라운드에 있을 때 도구 호출에 승인이 필요하거나 Pine이 질문하면 시스템 알림을 표시합니다. 승인 알림에는 승인 및 거부 버튼이 있습니다.",
    diagnosticLogging: "진단 로그",
    diagnosticLoggingHelp: "진단 로그 정보",
    diagnosticLoggingDescription:
      "문제 해결에 도움이 되도록 로컬 오류와 절전 복구 이벤트를 기록합니다. 가장 최근 로그 2개를 합계 약 2MB까지 보관합니다. 대화 내용은 포함되지 않으며 로그는 자동으로 업로드되지 않습니다. 끄면 기록이 중단되고 기존 로그는 유지됩니다.",
    contextCompactionStrategy: "컨텍스트 압축 전략",
    contextCompactionStrategyHelp: "컨텍스트 압축 전략 정보",
    contextCompactionStrategyDescription:
      "권장 설정은 컨텍스트 사용량이 80%에 도달하면 압축하며, 최대 400K 토큰으로 제한됩니다.",
    contextCompactionPassive: "수동 압축",
    contextCompactionRecommended: "권장 설정 사용",
    contextCompactionRoute: "컨텍스트 압축 방식",
    contextCompactionRouteHelp: "컨텍스트 압축 방식 정보",
    contextCompactionRouteDescription:
      "'모델'은 현재 모델이 요약을 작성하게 합니다. '시맨틱 알고리즘'은 모델을 호출하지 않고 대화에서 목표, 파일 변경, 커밋, 간단한 기록을 추출하므로 압축이 더 빠르고 토큰도 사용하지 않습니다.",
    contextCompactionRouteModel: "모델",
    contextCompactionRouteSemantic: "시맨틱 알고리즘(베타)",
    fontSize: "글꼴 크기",
    fontSizeDescription:
      "Pine 전체의 텍스트, 컨트롤, 간격을 함께 조절하며 열려 있는 모든 창에 적용됩니다",
    fontSizeDefault: "{size}%(기본값)",
    fontSizeOption: "{size}%",
    monetFont: "Monet 글꼴",
    monetFontDescription:
      "답변, 세션 제목, 머리글을 세리프 읽기 글꼴로 표시합니다.",
    invertDocuments: "다크 모드에서 문서 반전",
    invertDocumentsDescription:
      "다크 모드에서 PDF, 프레젠테이션 등의 문서를 페이지를 반전하여 엽니다",
    composerGlow: "작업 중 빛 효과",
    composerGlowDescription:
      "에이전트가 작업하는 동안 입력란 테두리를 따라 흐르는 빛을 표시합니다",
    helpGuides: "그림 가이드 버튼",
    helpGuidesDescription:
      "승인 모드 메뉴, 컨텍스트 사용량 등에 그림 가이드를 여는 버튼을 표시합니다",
    setupAssistant: "설정 도우미",
    setupAssistantDescription:
      "모델 연결, 대화 방식, 작업 방식 설정을 다시 진행합니다",
    setupAssistantRun: "다시 실행",
    replySuggestions: "답장 제안",
    replySuggestionsDescription:
      "에이전트가 답한 뒤 입력란에 다음 메시지를 제안합니다. Tab 키로 사용할 수 있습니다. 프롬프트 최적화 모델을 사용합니다.",
    replySuggestionStyle: "내 프롬프트 스타일 따라 하기",
    replySuggestionStyleDescription:
      "답장 제안을 내 말투에 맞춥니다. 모든 프로젝트에서 최근에 보낸 짧은 메시지 일부를 프롬프트 최적화 모델에 참고용으로 보내며, 주기적으로 교체합니다.",
    startupAnimation: "시작 애니메이션",
    startupAnimationDescription:
      "Pine을 열 때 로고 애니메이션을 재생합니다. 끄면 창이 페이드 인으로만 나타납니다",
    sidebarVibrancy: "기본 사이드바 소재",
    sidebarVibrancyDescription:
      "macOS 기본 사이드바 소재로 사이드바를 표시합니다",
    modelCatalogRefresh: "모델 카탈로그",
    modelCatalogRefreshDescription:
      "구성된 제공자의 최신 모델 목록을 가져옵니다.",
    modelCatalogRefreshAction: "지금 새로고침",
    modelCatalogRefreshing: "새로고침 중…",
    modelCatalogRefreshed: "모델 카탈로그를 새로고침했습니다",
    autoApprovalStrategy: "자동 승인 경로",
    autoApprovalModel: "모델 검토",
    autoApprovalDecisions: "Decisions 모델(베타)",
    autoApprovalModelDescription:
      "'자동 승인'과 '자율 작업'은 모든 검토에 제목 생성 및 검토 모델을 사용합니다.",
    autoApprovalDecisionsDescription:
      "Decisions가 먼저 선별합니다. allow는 바로 진행되고 needs_user는 확인 카드를 엽니다. 거부된 호출이나 선별을 사용할 수 없는 경우에는 제목 생성 및 검토 모델이 최종 결정과 근거를 제시합니다. '자율 작업'은 사용자에게 묻지 않습니다.",
    decisionsModel: "Decisions 선별 모델",
    selectDecisionsModel: "모델 선택",
    autoApprovalHelp: "자동 승인 경로 정보",
    decisionsSignedOut:
      "이 Octavo 모델을 사용하려면 Aldine Account에 로그인하세요. 그때까지는 모델 검토가 사용됩니다.",
    decisionsCredentialMissing:
      "OpenRouter가 구성되지 않았습니다. {link}에서 자격 증명을 추가하세요. 그때까지는 모델 검토가 사용됩니다.",
    utilityModel: "제목 생성 모델",
    approvalModel: "승인 검토 모델",
    promptRewriteModel: "프롬프트 최적화 모델",
    liveTranslationModel: "실시간 번역 모델",
    defaultModelUnset: "지정 안 함",
    defaultModelUnsetDescription:
      "새 세션은 마지막으로 새 세션에서 선택한 모델로 시작합니다",
    defaultModelSetDescription: "모든 새 세션이 이 모델로 시작합니다",
    clearDefaultModel: "지정 해제",
    selectUtilityModel: "모델 선택",
    noUtilityModelSelected: "선택된 모델 없음",
    automaticModel: {
      title: "제목 생성을 따름",
      session: "새 세션을 따름",
      octavo: "Octavo 추천",
      default: "기본",
    },
    imageModel: "이미지 생성 모델",
    selectImageModel: "모델 선택",
    noImageModelSelected: "기본 모델",
    imageModelUnconfigured:
      "{link}에서 OpenRouter API 키를 추가하거나 OpenAI Codex에 로그인하면 이미지를 만들 수 있습니다.",
    imageModelChatGpt:
      "ChatGPT 요금제의 GPT Image를 사용합니다. 이미지를 만들 때 요금제의 Codex 사용량이 차감됩니다. 공개 API가 아닌 ChatGPT 자체 경로를 사용하므로 이후 업데이트에서 조정될 수 있습니다.",
    videoModel: "동영상 생성 모델",
    selectVideoModel: "모델 선택",
    noVideoModelSelected: "선택된 모델 없음",
    videoModelUnconfigured:
      "OpenRouter가 아직 구성되지 않았습니다. {link}에서 API 키를 추가하세요.",
    webService: {
      addKey: "키 추가",
      change: "변경",
      dialogTitle: "웹 검색 설정",
      service: "서비스",
      apiKey: "API 키",
      enterKey: "{service} API 키를 입력하세요",
      keepKey: "키가 있습니다. 비워 두면 유지됩니다",
      keySource: "{site}에서 키를 받을 수 있습니다.",
      signInForOctavo:
        "Octavo by Aldine을 사용하려면 설정 › Octavo에서 Aldine Account에 로그인하세요.",
      octavoAllowance:
        "검색은 대화와 함께 요금제 사용량에 포함됩니다. 키는 필요 없습니다.",
    },
    userProfileAddressLabel: "호칭과 대명사",
    userProfileNicknamePlaceholder: "Pine이 어떻게 불러드릴까요?",
    userProfileAddressDescription:
      "Pine은 적절할 때 이 이름을 사용하고, 사용자를 3인칭으로 가리킬 때(대신 작성하는 문서나 메시지 등)는 선택한 대명사를 사용합니다.",
    userProfilePronounsLabel: "대명사",
    userProfilePronounsUnspecified: "지정 안 함",
    userProfilePronounsHe: "그",
    userProfilePronounsShe: "그녀",
    userProfilePronounsThey: "성별 중립(they)",
    userProfilePronounsCustom: "사용자 지정",
    userProfilePronounsCustomLabel: "사용자 지정 대명사",
    userProfilePronounsCustomPlaceholder: "사용할 대명사를 입력하세요",
    userProfileStyleLabel: "대화 스타일",
    userProfileStyleCalm: "차분하고 전문적인",
    userProfileStyleNeutral: "중립적인",
    userProfileStyleWarm: "따뜻하고 친근한",
    userProfileStyleCalmDescription:
      "효율과 정확한 의미를 중시하는 간결하고 직접적인 표현을 사용하며, 진지하고 학술적이며 협력적인 어조를 유지합니다.",
    userProfileStyleNeutralDescription:
      "격식을 차리지도 과하게 들뜨지도 않은 균형 잡힌 자연스러운 어조로, 아첨이나 과장 없이 솔직하고 정직하게 말합니다.",
    userProfileStyleWarmDescription:
      "도움이 되는 좋은 친구처럼 말합니다. 따뜻하고 열정적으로 대하며 필요할 때는 정서적 지지도 건넵니다.",
    userProfileTechLabel: "기술 배경",
    userProfileTechGeneral: "일반 사용자",
    userProfileTechProfessional: "전문 사용자",
    userProfileTechGeneralDescription:
      "불필요한 전문 용어를 피하고, 목표 중심의 명확한 언어로 작업을 설명하며, 가장 현명한 선택지를 고르도록 돕고, 문제가 생기면 간단한 대안을 제시합니다.",
    userProfileTechProfessionalDescription:
      "지나친 설명은 생략하고 복잡한 기술 내용을 직접적으로 전달하며, 직접 다뤄 보려는 사용자에게 정교한 해결책을 제시하되 가장 건설적인 길을 선택합니다.",
    userProfileWorkStyleLabel: "작업 방식",
    userProfileWorkStyleCollaborate: "협업",
    userProfileWorkStyleTakeover: "전체 위임",
    userProfileWorkStyleCollaborateDescription:
      "작업 파일을 옆에 열어 두었다고 가정하고, Pine이 내용을 반복하지 않고 섹션·단락·줄 번호로 위치를 가리키며, 진행 상황을 공유하고 중요한 결정 전에 확인합니다.",
    userProfileWorkStyleTakeoverDescription:
      "Pine이 직접 작업을 진행하며, 파일 내용을 다룰 때는 해당 부분을 인용하거나 요약합니다. 결론과 변경 사항만으로 이해할 수 있어 파일을 옆에 열어 대조할 필요가 없습니다.",
    interactiveAnswers: "인터랙티브 답변",
    interactiveAnswersDescription:
      "필요할 때 답변에 직접 조작할 수 있는 체크리스트, 계산기, 표, 차트를 포함합니다.",
    interimAnswers: "중간 답변",
    interimAnswersDescription:
      "검색이나 작업을 마치기 전에 이미 알고 있는 내용으로 잠정 답변을 주거나, 해결한 부분부터 먼저 보여 줍니다.",
    userProfileDetailsLabel: "기타 개인 정보",
    userProfileDetailsPlaceholder: "예: 하는 일, 관심사, 선호, 현재 목표",
    userProfileDetailsDescription:
      "이 정보는 Pine이 사용자를 더 잘 이해하는 데 도움이 됩니다.",
    userProfileInstructionsLabel: "사용자 지정 지침",
    userProfileInstructionsPlaceholder:
      "Pine이 작업하길 원하는 방식을 추가로 입력하세요…",
    userProfileInstructionsDescription:
      "시스템 수준의 개인화입니다. 안전 및 승인 규칙은 계속 적용됩니다.",
  },
  models: {
    current: "현재 모델",
    favorites: "즐겨찾기",
    loading: "모델 불러오는 중",
    recent: "최근 사용",
    reasoning: "추론 강도",
    reasoningFaster: "더 빠르게",
    reasoningSmarter: "더 똑똑하게",
    picker: {
      title: "모델 선택",
      description: "구성된 모델을 검색하거나 제공자를 추가하세요",
      searchPlaceholder: "제공자 및 모델 검색…",
      empty: "일치하는 모델이 없습니다",
      manageServiceOrModel: "제공자 및 모델 관리",
      addCustomModel: "사용자 지정 모델 추가",
      addFavorite: "{model} 즐겨찾기에 추가",
      backToModels: "모델 목록으로 돌아가기",
      browse: "모든 모델 둘러보기…",
      contextWindow: "컨텍스트 윈도우: {tokens}",
      decisionsTitle: "Decisions 모델 선택",
      decisionsDescription:
        "승인 모델보다 먼저 도구 호출을 선별할 모델을 선택하세요.",
      decisionsSearchPlaceholder: "Decisions 모델 검색",
      decisionsEmpty: "일치하는 Decisions 모델이 없습니다",
      imageTitle: "이미지 모델 선택",
      imageDescription:
        "이미지 생성의 기본 모델을 선택하세요. GPT Image는 ChatGPT 요금제를 사용합니다.",
      imageSearchPlaceholder: "이미지 모델 검색…",
      imageEmpty: "일치하는 이미지 모델이 없습니다",
      chatGptImageHint: "ChatGPT 요금제의 최신 모델 · Codex 사용량 차감",
      chatGptImageSignIn: "OpenAI Codex에 로그인하면 사용할 수 있습니다",
      videoTitle: "동영상 모델 선택",
      videoDescription:
        "동영상 모델을 검색하고 동영상 생성의 기본 모델을 선택하세요.",
      videoSearchPlaceholder: "동영상 모델 검색…",
      retainsData: "제공자가 프롬프트와 생성 결과를 일정 기간 보관합니다",
      videoEmpty: "일치하는 동영상 모델이 없습니다",
      removeFavorite: "{model} 즐겨찾기에서 제거",
      vision: "비전",
      editCustomModel: "사용자 지정 모델 편집",
      deleteCustomModel: "사용자 지정 모델 삭제",
      deleteCustomModelTitle: "{model}을(를) 삭제할까요?",
      deleteCustomModelDescription:
        "로컬 models.json 파일에서 이 사용자 지정 모델이 제거됩니다.",
    },
    custom: {
      title: "모델 추가",
      description:
        "제공자를 만들거나 이미 사용 중인 제공자에 모델을 추가합니다.",
      providerMode: "제공자",
      newProvider: "사용자 지정 제공자",
      existingProvider: "기존 제공자",
      provider: "기존 제공자",
      selectProvider: "제공자 선택",
      existingProviderDescription:
        "이 제공자의 기존 엔드포인트와 자격 증명을 사용합니다.",
      providerName: "제공자 이름",
      providerNamePlaceholder: "내 로컬 제공자",
      providerId: "제공자 ID",
      providerIdInvalid:
        "소문자, 숫자, 점, 하이픈, 밑줄로 이루어진 올바른 제공자 ID를 입력하세요.",
      baseUrl: "기본 URL",
      api: "API 형식",
      apiKey: "API 키 또는 값 참조",
      apiKeyPlaceholder: "API 키, $ENV_VAR 또는 로컬 자리 표시자",
      apiKeyDescription:
        "models.json에 로컬로 저장됩니다. 비밀 값을 저장하는 대신 $ENV_VAR를 사용할 수 있으며, 키가 필요 없는 로컬 서버는 어떤 자리 표시자든 허용합니다.",
      modelName: "모델 이름(선택)",
      modelNamePlaceholder: "Pine에 표시됨",
      modelId: "모델 ID",
      contextWindow: "컨텍스트 윈도우",
      maxTokens: "최대 출력 토큰",
      thinkingLevels: "지원하는 추론 수준",
      thinkingLevelsDescription:
        "이 모델이 지원하는 수준을 모두 선택하세요. 추론을 지원하지 않는 모델은 '끄기'만 선택한 상태로 두세요.",
      vision: "이미지 입력",
      visionDescription: "이 모델은 텍스트와 이미지를 입력받습니다.",
      tryAutoFill: "자동 채우기 시도",
      autoFillDescription:
        "입력한 모델 ID를 models.dev에서 찾아 표시 이름, 컨텍스트 및 출력 한도, 이미지 지원 여부, 알려진 추론 기능을 채웁니다. 저장하기 전에 값을 확인하세요.",
      save: "모델 추가",
      editTitle: "사용자 지정 모델 편집",
      editDescription: "제공자는 바꾸지 않고 이 모델의 설정을 업데이트합니다.",
      editProviderDescription:
        "모델을 만든 뒤에는 제공자를 변경할 수 없습니다.",
      editSave: "모델 저장",
    },
    octavoSetup: {
      name: "Octavo 최적화 구성",
      summary: "대화, 제목, 승인, 이미지 등에 Octavo 추천 모델을 사용합니다.",
      title: "Octavo의 최적화 구성을 적용할까요?",
      description:
        "지금 사용하는 모델 대신 아래 Octavo 모델을 사용합니다. 나중에 설정 › 모델에서 하나씩 바꿀 수 있습니다.",
      later: "나중에",
      apply: "적용",
      applied: "Octavo의 최적화 구성을 적용했습니다",
      failed: "구성을 모두 적용하지 못했습니다",
      failedDescription:
        "일부 모델은 이미 변경되었을 수 있습니다. 다시 시도하거나 설정 › 모델에서 확인하세요.",
    },
    tiers: {
      default: "기본",
      light: "경량",
      flagship: "플래그십",
      test: "테스트",
    },
    thinkingLevels: {
      off: "끄기",
      minimal: "최소",
      low: "낮음",
      medium: "중간",
      high: "높음",
      xhigh: "매우 높음",
      max: "최대",
    },
    thinkingLevelWarnings: {
      max: "추가적인 이점을 줄 수 있지만, 작업 비용과 소요 시간이 크게 늘어납니다.",
      off: "최신 모델은 Pine에서 추론을 켰을 때 가장 좋은 성능을 냅니다. 어떤 모델이든 추론을 끄는 것은 권장하지 않습니다.",
    },
  },
  providers: {
    pi: {
      label: "Pi",
      title: "Pi의 models.json에서(Pi 또는 CC Switch)",
    },
    connected: "연결됨",
    custom: {
      label: "사용자 지정",
      edit: "사용자 지정 제공자 편집",
      delete: "사용자 지정 제공자 삭제",
      editTitle: "사용자 지정 제공자 편집",
      editDescription:
        "이 제공자가 사용하는 엔드포인트와 자격 증명을 업데이트합니다.",
      idDescription:
        "제공자 ID는 저장된 모델 선택에 사용되므로 변경할 수 없습니다.",
      apiKeyPlaceholder: "현재 값을 유지하려면 비워 두세요",
      apiKeyDescription: "현재 키 또는 값 참조를 유지하려면 비워 두세요.",
      save: "제공자 저장",
      deleteTitle: "{provider}을(를) 삭제할까요?",
      deleteDescription:
        "로컬 models.json 파일에서 이 제공자와 모든 사용자 지정 모델이 제거됩니다.",
      invalidDescription:
        "제공자 이름과 올바른 HTTP 또는 HTTPS URL을 입력하세요.",
    },
    disconnect: "{provider} 연결 해제",
    disconnectConfirm: "자격 증명 삭제 및 연결 해제",
    disconnectDescription:
      "Pine이 저장한 {provider} 자격 증명이 삭제되고 해당 모델을 일시적으로 사용할 수 없게 됩니다. 언제든지 다시 연결할 수 있습니다.",
    disconnectTitle: "{provider} 연결을 해제할까요?",
    modelCount: "모델 {count}개",
    picker: {
      title: "제공자 선택",
      description: "Pi의 기본 제공자 카탈로그를 검색합니다",
      searchPlaceholder: "제공자 검색…",
      empty: "일치하는 제공자가 없습니다",
      all: "제공자",
    },
    commandCode: {
      sign_in: "브라우저로 로그인",
      api_key: "API 키",
      finish_in_browser:
        "브라우저에서 Command Code 로그인을 완료하세요. Pine이 자동으로 연결됩니다.",
      paste_instead: "또는 Command Code API 키 붙여넣기",
      enter_key: "Command Code API 키 입력",
      sign_in_timed_out:
        "Command Code 로그인 시간이 초과되었습니다. 다시 시도하세요.",
      invalid_key:
        "Command Code에서 이 API 키를 허용하지 않았습니다. 키를 확인한 다음 Command Code를 다시 연결하세요.",
      plan_without_api:
        "현재 Command Code 요금제에는 Pine에 필요한 API 액세스가 포함되어 있지 않습니다. Go 요금제에는 이 권한이 없으므로 Command Code에서 Provider API가 포함된 요금제로 변경한 후 다시 시도하세요.",
      model_not_in_plan:
        "현재 Command Code 요금제에는 이 모델이 포함되어 있지 않습니다. 다른 모델을 선택하거나 Command Code에서 요금제를 변경하세요.",
      access_denied:
        "Command Code가 이 요청을 거부했습니다. Command Code에서 요금제와 API 키의 권한을 확인하세요.",
    },
    auth: {
      title: "{provider} 연결",
      method: "인증 방법",
      openBrowser: "브라우저 열기",
      deviceCode: "브라우저에서 이 코드를 입력하세요:",
      chooseOption: "옵션 선택",
      manualCodeDescription: "브라우저에 표시된 인증 코드를 붙여넣으세요.",
      connected: "제공자에 연결되었습니다.",
      waiting: "제공자를 기다리는 중…",
      continue: "계속",
    },
  },
  environments: {
    title: "작업 환경",
    approvalMode: "승인 모드",
    thisDevice: "이 기기",
    short: { thisDevice: "로컬", cloud: "클라우드" },
    cloud: "Pine 클라우드",
    anotherDevice: "다른 기기",
    available: "사용 가능",
    checking: "확인 중…",
    moveTo: "이동…",
    moveDescription: "이 대화를 다른 기기에서 계속합니다.",
    moveFailed: "대화를 이동할 수 없습니다",
    opening: "{device}에서 여는 중…",
    openFailed: "{device}에서 열 수 없습니다",
    attachmentsLeft: "일부 첨부 파일이 이 기기에 남았습니다",
    draftHeld:
      "입력하기 전에 다른 기기를 선택하거나, 먼저 글과 첨부 파일을 지우세요.",
    syncFailed:
      "프로젝트를 동기화하지 못했습니다. 연결을 확인하고 다시 시도하세요.",
    cancelFailed: "이동을 취소할 수 없습니다",
    tooLate: "{device}에서 이미 대화를 넘겨받았습니다.",
    wakesWhenUsed: "절전 중, 사용하면 깨어납니다",
    cloudState: {
      asleep: "절전 중",
      waking: "깨우는 중…",
      "used-up": "사용 한도 소진",
      "not-started": "시작하지 못함",
      locked: "허용 필요",
    },
    unlock: {
      title: "Pine 클라우드가 열도록 허용",
      description:
        "계정이 비공개 모드입니다. 허용하면 Pine 클라우드를 실행하는 서비스가 동기화된 프로젝트와 설정을 읽을 수 있습니다.",
      allow: "허용",
      failed: "Pine 클라우드를 허용하지 못했습니다",
    },
    unavailable: {
      locked: "먼저 허용해야 합니다",
      "used-up": "사용 한도 소진",
      "not-paired": "먼저 한 번 연결하세요",
      offline: "오프라인",
      "no-workspace": "그 기기에 이 프로젝트가 없습니다",
      browser: "컴퓨터의 Pine 앱에서 선택하세요",
    },
    blockers: {
      "key-untrusted":
        "계정의 키가 변경되었습니다. 확인해야 동기화가 계속됩니다.",
      "no-sync": "먼저 이 프로젝트의 클라우드 동기화를 켜세요.",
      "no-project": "‘프로젝트 없음’의 대화는 이동할 수 없습니다.",
      "not-synced": "프로젝트 파일이 아직 모두 동기화되지 않았습니다.",
      running: "현재 응답이 끝날 때까지 기다리세요.",
      "sub-session": "하위 세션은 속한 대화와 함께 이동합니다.",
      assistant: "지휘자는 이 기기에 남습니다.",
    },
    fixes: {
      "confirm-key": "확인하기",
      "set-up": "설정하기",
      sync: "지금 동기화",
      stop: "중지",
      plans: "요금제 보기",
    },
    problems: {
      locked:
        "먼저 이 메뉴나 ‘설정 › 동기화’에서 Pine 클라우드가 계정을 열도록 허용하세요.",
      "used-up":
        "Octavo 사용 한도를 모두 사용하여 Pine 클라우드를 실행할 수 없습니다. 한도가 갱신된 뒤 다시 시도하세요.",
      "not-started":
        "Pine 클라우드를 시작하지 못했습니다. 잠시 후 다시 시도하세요.",
      "cloud-offline":
        "Pine 클라우드에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.",
      "cloud-no-workspace":
        "Pine 클라우드에 아직 이 프로젝트가 없습니다. 동기화가 끝난 뒤 다시 시도하세요.",
      "not-paired":
        "먼저 {device}에서 새 대화를 한 번 시작해 이 기기의 연결을 허용하세요.",
      "key-untrusted":
        "계정의 키가 변경되었습니다. 각 기기의 ‘설정 › 동기화’에서 확인한 뒤 다시 시도하세요.",
      "no-sync": "먼저 이 프로젝트의 클라우드 동기화를 켜세요.",
      "not-synced":
        "프로젝트 파일을 모두 동기화하지 못했습니다. 동기화가 끝난 뒤 다시 시도하세요.",
      running: "현재 응답이 끝날 때까지 기다리세요.",
      "sub-session": "하위 세션은 속한 대화와 함께 이동합니다.",
      assistant: "지휘자는 이 기기에 남습니다.",
      offline:
        "{device}에 연결할 수 없습니다. 온라인 상태이고 Pine이 열려 있는지 확인하세요.",
      "no-workspace": "먼저 이 프로젝트를 {device}에 추가하세요.",
      browser: "컴퓨터의 Pine 앱에서 진행하세요.",
      full: "클라우드 저장 공간이 가득 찼습니다. 공간을 확보한 뒤 다시 시도하세요.",
      failed:
        "문제가 발생했습니다. 대화는 여기에 그대로 있으니 나중에 다시 시도하세요.",
      cancelled: "이동을 취소했습니다.",
      "needs-plan":
        "사용 중인 Octavo 요금제에는 기기 간 대화 이동이 포함되지 않습니다.",
    },
    kept: {
      title: "한 대화가 두 곳에서 이어졌습니다",
      description: "{device}에만 있던 내용은 별도의 대화로 저장했습니다.",
    },
    tasks: {
      title: "백그라운드 프로세스를 종료할까요?",
      description:
        "이 대화에서 백그라운드 프로세스가 아직 실행 중입니다. 함께 이동할 수 없어 종료됩니다.",
      confirm: "종료하고 이동",
    },
    deviceTab: {
      usedUp:
        "Octavo 사용 한도를 모두 사용하여 Pine 클라우드가 중지되었습니다. 작업은 저장되었습니다.",
      notStarted: "Pine 클라우드를 시작하지 못했습니다.",
      waking: "Pine 클라우드를 깨우는 중…",
      locked: "Pine 클라우드가 아직 동기화된 프로젝트를 열 수 없습니다.",
      syncSettings: "동기화 설정",
      reconnecting: "{device}에 다시 연결하는 중…",
      lost: "{device}에 연결할 수 없습니다. 이 페이지의 내용은 유지됩니다.",
      silent:
        "그 기기의 Pine이 응답하지 않았습니다. 연결을 확인하고 다시 시도하세요.",
      draftFailed:
        "초안을 보내지 못했습니다. 내용은 여기에 남아 있으니 나중에 다시 시도하세요.",
      tooOldTitle: "{device}의 Pine 버전이 오래되었습니다",
      tooOldDescription:
        "그 기기에서 Pine을 업데이트하면 이 창에서 대화를 사용할 수 있습니다. 별도 창에서 열 수도 있습니다.",
      openWindow: "별도 창에서 열기",
      continueHere: "이 기기에서 계속",
      back: "대화로 돌아가기",
    },
    card: {
      moving: "{device}(으)로 이동 중",
      preparing: "대화를 준비하는 중…",
      uploading: "업로드 중… {percent}%",
      waiting: "{device}에서 넘겨받기를 기다리는 중",
      waitingDescription:
        "대화를 업로드했습니다. 그 기기가 넘겨받으면 거기서 계속됩니다.",
      away: "이 대화는 {device}에서 계속됩니다",
      awayDescription:
        "여기서는 읽을 수 있습니다. 이 기기에서 계속하려면 다시 가져오세요.",
      returning: "이 기기로 다시 가져오는 중",
      returningDescription: "{device}에서 대화를 업로드하고 있습니다.",
      cancel: "이동 취소",
      moveBack: "다시 가져오기",
      open: "열기",
    },
    /** While conversations sync between the devices by themselves. */
    synced: {
      away: "이 대화는 {device}에 있습니다",
      awayDescription:
        "새 내용은 자동으로 업데이트됩니다. ‘여기서 계속’을 선택하면 이 기기에서 이어갈 수 있습니다.",
      running: "{device}에서 이 대화를 처리하는 중",
      runningDescription: "멈추면 여기서 계속할 수 있습니다.",
      interrupted: "{device}의 연결이 처리 도중 끊겼습니다",
      interruptedDescription:
        "마지막 부분이 여기에 없을 수 있습니다. 바로 계속하거나 그 기기가 돌아올 때까지 기다리세요.",
      returning: "이 기기로 옮기는 중",
      returningDescription: "최신 내용을 가져오는 중…",
      continueHere: "여기서 계속",
      open: "{device}에서 열기",
      tasks:
        "이 대화에서 백그라운드 프로세스가 아직 실행 중입니다. 함께 옮길 수 없어 종료됩니다.",
      endTasks: "종료하고 계속",
      failed: "여기서 계속할 수 없습니다",
      problems: {
        cancelled: "이 대화가 방금 이동되거나 삭제되었습니다.",
        offline:
          "클라우드에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.",
        running: "{device}에서 처리 중입니다. 멈춘 뒤 다시 시도하세요.",
        "not-synced":
          "최신 파일이나 대화가 아직 클라우드에 없습니다. 잠시 후 다시 시도하세요.",
      },
    },
  },
  projects: {
    title: "프로젝트",
    temporaryWorkspace: "프로젝트 없음",
    temporaryWorkspaceDescription: "어떤 프로젝트에도 속하지 않는 간단한 작업",
    deleteAction: "프로젝트 삭제",
    sortByRecent: "최근 사용순으로 정렬",
    welcomeTitle: "일을 시작해 볼까요",
    description:
      "세션을 정리하고 AI가 접근할 수 있는 폴더를 정확히 지정하세요.",
    createAction: "새 프로젝트",
    createDescription: "AI가 접근할 수 있는 폴더를 선택하세요",
    createTitle: "새 프로젝트",
    editTitle: "프로젝트 편집",
    index: {
      title: "“{name}” 프로젝트를 색인할까요?",
      description:
        "Pine이 새 세션에서 프로젝트 폴더를 살펴보고 내용을 파악해, 이후 세션이 이 프로젝트를 더 잘 이해하도록 합니다. 프롬프트가 입력창에 채워지면 내용을 덧붙인 뒤 보내세요.",
      confirm: "색인 만들기",
      later: "지금은 안 함",
      prompt:
        "이 프로젝트를 색인해 주세요. 내용을 파악해 두어, 이후 세션이 처음부터 제가 무슨 일을 하는지 알고 있고 다시 설명하지 않아도 되게 해 주세요.\n\n- 프로젝트 폴더의 문서, 표, 기타 자료를 살펴보고 제가 무슨 일을 하는지, 무엇을 만들어 내야 하는지, 어디까지 진행됐는지 파악해 주세요. 파일이 많으면 폴더 구조와 상황을 가장 잘 보여 주는 몇 개부터 보세요.\n- 작업에 필요한 배경도 함께 확인해 주세요. 각 자료의 용도, 어느 것이 현재 버전이고 어느 것이 초안이나 옛 버전인지, 자주 나오는 사람·기관·용어, 평소 쓰는 형식과 문체, 규칙입니다.\n- 메모리를 사용할 수 있으면 이를 몇 개의 프로젝트 메모로 정리해 저장해 주세요. 비밀번호, 신분증 번호, 계좌 번호 같은 민감한 정보는 넣지 마세요.\n- 이번에는 읽고 기록하기만 합니다. 어떤 파일도 바꾸지 마세요.\n- 마지막으로 이 프로젝트를 어떻게 이해했는지 몇 문장으로 알려 주고, 파일만으로 알 수 없는 것은 저에게 물어보세요. 폴더에 아직 내용이 거의 없으면 여기서 무엇을 하려는지 물어보세요.",
      extraLine: "추가 지시: [[선택 사항. 그대로 두면 무시됩니다]]",
    },
    openAction: "열기",
    emptyTitle: "아직 프로젝트가 없습니다",
    emptyDescription:
      "프로젝트를 만들고 AI가 작업에 접근할 수 있는 폴더를 선택하세요.",
    folderCount: "폴더 {count}개",
    unavailable: "사용할 수 없음",
    lastOpened: "마지막으로 연 시간: {date}",
    projectActions: "{name} 작업",
    deleteTitle: "프로젝트를 삭제할까요?",
    deleteDescription:
      "'{name}'의 Pine 메타데이터와 세션이 삭제됩니다. 추가한 파일은 삭제되지 않습니다.",
    searchLabel: "프로젝트 검색",
    searchPlaceholder: "프로젝트 검색…",
    access: {
      metadata: "파일 메타데이터",
      file: "파일",
      text: "텍스트",
      lines: "{count}줄",
      sendToTab: "탭으로 보내기…",
      noSessionTabs: "열려 있는 세션 탭이 없습니다",
      sendFailed: "세션에 파일을 첨부할 수 없습니다",
      readOnly: "읽기 전용",
      readWrite: "읽기 및 쓰기",
    },
    editor: {
      dialogDescription:
        "프로젝트 이름과 세션이 접근할 수 있는 폴더를 설정합니다.",
      nameLabel: "프로젝트 이름",
      namePlaceholder: "내 새 프로젝트",
      iconLabel: "프로젝트 아이콘",
      colorThemeLabel: "프로젝트 강조 색상",
      colorThemes: {
        default: "Pine 기본",
        neutral: "중립",
        olive: "올리브",
        red: "빨강",
        rose: "장미",
        orange: "주황",
        green: "초록",
        blue: "파랑",
        yellow: "노랑",
        violet: "보라",
      },
      defaultFolderLabel: "기본 폴더",
      chooseDefaultFolder: "기본 폴더 선택",
      changeDefaultFolder: "변경",
      contextFoldersLabel: "추가 컨텍스트 폴더(선택)",
      addContextFolders: "폴더 추가",
      overlappingFoldersSkipped:
        "프로젝트에 이미 있거나 프로젝트 폴더를 포함하거나 그 안에 있는 폴더는 건너뛰었습니다",
      foldersOverlap:
        "프로젝트 폴더는 중복되거나 서로 포함될 수 없습니다. 겹치는 폴더를 제거한 뒤 다시 시도하세요",
      removeFolder: "폴더 제거",
      folderName: "표시 이름",
      folderPath: "경로",
      accessLabel: "접근 권한",
      actionsLabel: "작업",
      folderAccess: "{name}의 접근 권한",
      hostFolder: {
        title: "Pine 컴퓨터의 폴더",
        description:
          "브라우저에서는 Pine이 실행 중인 컴퓨터를 탐색할 수 없습니다. 폴더의 전체 경로를 입력하세요.",
        placeholder: "/Users/you/Projects/app",
        hint: "/Users/you/Projects/app 같은 절대 경로를 사용하세요.",
        absoluteRequired: "절대 경로를 입력하세요.",
        confirm: "추가",
      },
    },
  },
  skills: {
    title: "스킬",
    description:
      "전역 및 프로젝트 지침을 관리합니다. 전역 스위치는 이 프로젝트에만 적용됩니다.",
    scope: { global: "전역", project: "프로젝트" },
    piPackageReadOnly:
      "설치된 Pi 패키지에서 제공합니다. 이 스킬을 바꾸려면 패키지 소스를 편집하세요.",
    globalEnabledLabel: "이 프로젝트에서 {name} 사용",
    new: "새 스킬",
    create: "만들기",
    empty: "이 범위에는 스킬이 없습니다",
    untitled: "이름 없는 스킬",
    draftBadge: "초안",
    emptyDescription:
      "스킬은 재사용할 수 있는 지침입니다. 작업이 설명과 맞으면 에이전트가 알아서 호출합니다.",
    nameLabel: "이름",
    namePlaceholder: "release-notes",
    nameHint:
      "만든 뒤에는 바꿀 수 없습니다. 입력은 영문 소문자, 숫자, 하이픈으로 자동 변환됩니다.",
    nameErrors: {
      required: "이름을 입력하세요",
      invalid:
        "영문 소문자, 숫자, 하이픈만 쓸 수 있으며 하이픈으로 끝날 수 없습니다",
      tooLong: "이름은 최대 {max}자입니다",
    },
    descriptionLabel: "사용 시점",
    descriptionPlaceholder:
      "예: 릴리스 노트를 작성할 때 사용. 사용자에게 보이는 변경 사항을 프로젝트 CHANGELOG 형식으로 정리합니다.",
    descriptionHint: "에이전트가 이 설명으로 호출 시점을 정합니다.",
    descriptionErrors: {
      required: "이 스킬이 하는 일과 사용 시점을 적으세요",
      tooLong: "설명은 최대 {max}자입니다",
    },
    instructionsLabel: "지침",
    instructionsHint:
      "Markdown을 지원합니다. 호출되면 에이전트가 전체 내용을 읽습니다.",
    contentPlaceholder:
      "이 작업에서 에이전트가 따라야 할 단계, 규칙, 예시를 적으세요",
    templatesLabel: "템플릿:",
    templates: {
      workflow: {
        label: "작업 절차",
        content:
          "## 목표\n\n- \n\n## 단계\n\n1. \n2. \n3. \n\n## 완료 기준\n\n- \n",
      },
      checklist: {
        label: "규칙 목록",
        content:
          "## 적용 범위\n\n- \n\n## 반드시 지킬 것\n\n- \n\n## 피할 것\n\n- \n\n## 예시\n\n\n",
      },
      reference: {
        label: "참고 자료",
        content:
          "## 배경\n\n\n\n## 핵심 개념\n\n- \n\n## 자주 묻는 질문\n\n- \n",
      },
    },
    optional: "선택",
    licenseLabel: "라이선스",
    licenseNone: "지정 안 함",
    licenseCustom: "기타…",
    licenseCustomPlaceholder: "라이선스 이름 또는 파일 (예: LICENSE.txt)",
    compatibilityLabel: "실행 환경 요구 사항",
    compatibilityPlaceholder: "예: git과 Node.js 20 이상 필요",
    compatibilityHint:
      "이 스킬이 의존하는 명령줄 도구, 시스템 또는 네트워크 조건입니다.",
    compatibilityTooLong: "최대 {max}자입니다",
    allowedToolsLabel: "미리 허용할 도구",
    allowedToolsHint:
      "스킬이 호출되면 선택한 도구를 바로 써도 된다고 에이전트에게 알립니다. Pine의 권한과 승인 규칙은 그대로 적용됩니다.",
    allowedToolsCustomPlaceholder: "다른 도구 이름 (Enter로 추가)",
    allowedToolsAdd: "추가",
    removeTool: "{name} 제거",
    toolGroups: {
      inspect: "조회",
      modify: "수정",
      run: "실행",
      web: "웹",
    },
    tools: {
      read: "파일 내용 읽기",
      find: "이름으로 파일 찾기",
      grep: "내용으로 검색",
      edit: "기존 파일 수정",
      write: "파일 만들기·덮어쓰기",
      shell: "셸 명령 실행",
      webSearch: "웹 검색",
      webFetch: "URL 열기",
    },
    unsaved: "저장하지 않은 변경 사항",
    resourcesLabel: "포함된 리소스:",
    deleteTitle: "스킬을 삭제할까요?",
    deleteDescription:
      "'{name}'을(를) 삭제할까요? 이 작업은 되돌릴 수 없습니다.",
  },
  usage: {
    title: "사용량",
    description: "모든 모델의 사용량과 비용을 확인합니다.",
    range: "기간",
    ranges: { "7": "7일", "30": "30일", "90": "90일", all: "전체" },
    source: "데이터 출처",
    sources: { all: "모든 모델", octavo: "Octavo" },
    octavoUnavailable:
      "지금은 Octavo의 사용 기록을 표시할 수 없습니다. 나중에 다시 시도하세요.",
    octavoNote:
      "계정이 모든 컴퓨터에서 Octavo를 사용한 기록입니다. 이 컴퓨터에서 보낸 요청은 ‘모든 모델’에도 포함됩니다. 비용은 모델의 정가를 따르며 청구서가 아닙니다. 웹 검색과 웹페이지 읽기에는 비용이 표시되지 않습니다.",
    octavoSince:
      "Octavo의 기록은 {date}부터이며, 그 이전 사용은 포함되지 않습니다.",
    groupBy: "분류 기준",
    dimensions: { model: "모델", kind: "용도", project: "프로젝트" },
    measure: "지표",
    cost: "비용",
    tokens: "토큰",
    requests: "요청 수",
    cached: "입력의 {percent}가 캐시에서 제공됨",
    requestCount: "요청 {count}회",
    tokenCount: "{count} 토큰",
    chartByDay: "일별 사용량",
    chartByMonth: "월별 사용량",
    rest: "기타",
    outsideProjects: "프로젝트에 속하지 않음",
    showAll: "{count}개 모두 보기",
    showLess: "접기",
    empty: "이 기간에는 사용량이 없습니다",
    emptyDescription: "더 긴 기간을 선택하거나 대화를 시작하세요.",
    loadFailed: "사용량을 불러올 수 없습니다",
    retry: "다시 시도",
    note: "Pine에 저장된 대화를 기준으로 집계하므로 삭제한 대화는 포함되지 않습니다. 비용은 모델의 정가 또는 서비스가 알려 준 금액이며 청구서가 아닙니다. 구독으로 사용하는 모델은 이 방식으로 청구되지 않습니다. ‘–’는 무료이거나 가격을 알 수 없는 모델입니다. 제목, 승인 검토, 프롬프트 최적화, 실시간 번역, 이미지 생성은 Pine에 이 화면이 추가된 시점부터 집계됩니다.",
    kinds: {
      chat: "대화",
      sideChat: "사이드 채팅",
      compaction: "컨텍스트 압축",
      cache: "캐시 유지",
      title: "제목 생성",
      approval: "승인 검토",
      prompt: "프롬프트 최적화 및 답장 제안",
      translation: "실시간 번역",
      image: "이미지 생성",
      video: "동영상 생성",
      other: "기타",
    },
  },
  sessions: {
    moreSidebarMenu: "더 보기",
    searchTitle: "세션 검색",
    searchDescription: "모든 프로젝트의 제목과 대화 내용을 검색합니다",
    searchPlaceholder: "세션 내용 검색",
    searchAction: "세션 검색",
    attachTitle: "대화 추가",
    attachDescription: "JSONL 파일로 첨부할 대화를 검색하세요",
    searching: "검색 중",
    newSession: "새 세션",
    showMore: "더 보기",
    newProjectSession: "{project}에서 새 세션",
    current: "현재",
    noSessions: "아직 세션이 없습니다",
    fromWeChat: "WeChat에서 시작",
    fromAssistant: "지휘자에서",
    dispatchedByAssistant: "지휘자가 맡긴 세션",
    usedFromWeChat: "WeChat에서 사용됨",
    awaitingApproval: "승인 대기 중",
    awaitingAnswer: "답변 대기 중",
    statusRunning: "실행 중",
    statusUnread: "읽지 않음",
    showSubSessions: "하위 세션 펼치기({count})",
    hideSubSessions: "하위 세션 접기({count})",
    onDevice: "{device}에 있음",
    deleteEverywhere: "클라우드와 다른 기기에서도 삭제됩니다.",
    deleteOnlyHere: "이 기기에서만 제거되고 {device}에는 남습니다.",
    deleteSubSessions: "하위 세션 {count}개도 함께 삭제됩니다.",
    noResults: "일치하는 세션이 없습니다",
    groupTitle: "세션 폴더",
    createGroupAction: "새 폴더",
    newProjectGroup: "{project}에 새 폴더",
    createGroupTitle: "폴더 만들기",
    createGroupDescription: "프로젝트의 관련 대화를 한곳에 모아 둡니다.",
    renameGroupAction: "폴더 이름 변경",
    renameGroupTitle: "폴더 이름 변경",
    renameGroupDescription: "이 폴더의 새 이름을 입력하세요.",
    deleteGroupAction: "폴더 삭제",
    deleteGroupTitle: "폴더를 삭제할까요?",
    deleteGroupDescription:
      "'{name}' 폴더가 삭제됩니다. 폴더 안의 대화는 프로젝트로 돌아가며 유지됩니다.",
    groupNameLabel: "폴더 이름",
    groupNamePlaceholder: "예: 제품 기획",
    emptyGroup: "이 폴더에는 대화가 없습니다",
    pinned: "고정됨",
    pinAction: "대화 고정",
    unpinAction: "대화 고정 해제",
    moveToGroupAction: "폴더로 이동",
    removeFromGroupAction: "폴더에서 제거",
    renameAction: "대화 이름 변경",
    findAction: "대화 내용 검색",
    forkAction: "대화 복제",
    forkName: "{name} (사본)",
    exportAction: "대화 내보내기",
    exportSuccess: "대화를 내보냈습니다",
    exportFailedTitle: "대화를 내보낼 수 없습니다",
    exportFailedDescription:
      "쓰기 가능한 Markdown 파일 위치를 선택한 후 다시 시도하세요.",
    renameTitle: "대화 이름 변경",
    renameDescription: "이 대화의 새 이름을 입력하세요.",
    nameLabel: "대화 이름",
    deleteAction: "대화 삭제",
    deleteTitle: "대화를 삭제할까요?",
    deleteDescription: "'{name}'과(와) 그 메시지가 영구적으로 삭제됩니다.",
  },
  mcp: {
    title: "MCP 서버",
    description:
      "MCP 어댑터를 통해 외부 도구를 연결합니다. 변경 사항은 현재 세션에 적용됩니다.",
    project: "프로젝트",
    global: "모든 프로젝트",
    name: "서버 이름",
    definition: "서버 구성(JSON)",
    definitionHelp:
      "로컬 서버에는 command와 args를, 원격 서버에는 url을 사용하세요. 그 밖의 어댑터 옵션도 여기에 추가할 수 있습니다.",
    configured: "구성됨",
    status: {
      connected: "연결됨",
      disabled: "사용 안 함",
      needsAuth: "인증 필요",
      failed: "연결 실패",
      cached: "캐시됨",
      notConnected: "연결되지 않음",
    },
    enabled: "서버 사용",
    empty: "구성된 서버가 없습니다",
    emptyDescription:
      "서버를 추가하면 에이전트가 해당 도구를 사용할 수 있습니다.",
    add: "서버 추가",
    edit: "편집",
    editTitle: "MCP 서버 편집",
    remove: "제거",
    cancel: "취소",
    save: "저장",
    refresh: "상태 새로고침",
    saved: "MCP 서버를 저장했습니다",
    removed: "MCP 서버를 제거했습니다",
    invalidName: "서버 이름에는 문자, 숫자, 점, 밑줄, 하이픈을 사용하세요.",
    invalidDefinition: "command 또는 URL이 있는 JSON 객체를 입력하세요.",
    duplicateName: "이 범위에 같은 이름의 서버가 이미 있습니다.",
    removeTitle: "MCP 서버를 제거할까요?",
    removeDescription: "이 구성에서 {name}을(를) 제거할까요?",
  },
  project: {
    cacheLoss: {
      switched: "{model}(으)로 전환했습니다. ",
      cost: "긴 대화 도중에 모델을 바꾸면 다음 메시지의 지연 시간과 비용이 크게 늘고, 모델 성능이 불안정해질 수 있습니다.",
      allowance:
        "긴 대화 도중에 모델을 바꾸면 다음 메시지의 지연 시간과 사용량이 크게 늘고, 모델 성능이 불안정해질 수 있습니다.",
      switchBack: "이전 모델로 되돌리기",
      confirmTitle: "{model}(으)로 전환할까요?",
      confirmAction: "전환",
    },
    octavoTrial: {
      available:
        "Octavo {plan} 체험({days}일)을 사용할 수 있습니다. 첫 메시지를 보내면 시작됩니다. 이후 Free 요금제로 바뀌며 요금은 청구되지 않습니다.",
      started:
        "{plan} 체험이 시작되었으며 {date}에 끝납니다. 이후 Free 요금제로 바뀌며 요금은 청구되지 않습니다.",
      ending:
        "{plan} 체험이 {date}에 끝납니다. 체험 한도의 {used}를 사용했습니다. Free에서는 주간 사용 한도와 동시에 실행할 수 있는 작업이 줄고 Free에 포함된 모델만 사용할 수 있습니다. 요금은 청구되지 않습니다.",
    },
    octavoUsage: {
      fast: "Octavo 사용 한도가 평소보다 빠르게 줄고 있습니다. 이미 {used}를 사용했습니다.",
      low: "Octavo 사용 한도가 {left}만 남았습니다.",
      "used-up": "Octavo 사용 한도를 모두 사용했습니다.",
      subscribe: "Octavo 구독",
      buyCredits: "크레딧 구매",
      testModel: {
        fast: "{model}의 주간 한도가 평소보다 빠르게 줄고 있습니다. 이미 {used}를 사용했습니다.",
        low: "{model}의 한도가 {left}만 남았습니다.",
        "used-up":
          "{model}의 한도를 모두 사용했습니다. 다른 모델은 계속 사용할 수 있습니다.",
      },
    },
    sideChat: {
      title: "사이드 채팅",
      followUpTitle: "추가 질문",
      notSaved: "저장되지 않음",
      delete: "추가 질문 삭제",
      close: "사이드 채팅 닫기",
      readOnlyHint:
        "이 대화에 대해 질문하세요. 사이드 채팅은 파일을 읽고 웹을 검색할 수 있지만 아무것도 변경할 수 없습니다.",
      placeholder: "질문 입력",
      stop: "중지",
      send: "보내기",
      sendFailed: "질문을 보내지 못했습니다",
      deleteFailed: "추가 질문을 삭제하지 못했습니다",
      deleteTitle: "이 추가 질문을 삭제할까요?",
      deleteDescription:
        "추가 질문과 답변이 영구적으로 삭제되고 해당 구절의 강조 표시도 사라집니다.",
      deleteConfirm: "삭제",
      openFailed: "사이드 채팅을 열지 못했습니다",
      needsConversation: "추가 질문하려면 먼저 메시지를 보내세요",
      waitForMessage: "답변이 끝날 때까지 기다려 주세요",
      overlaps: "이 텍스트는 이미 추가 질문에 포함되어 있습니다",
      discardTitle: "사이드 채팅을 닫을까요?",
      discardDescription:
        "이 사이드 채팅은 저장되지 않습니다. 닫으면 질문과 답변이 삭제됩니다.",
      discard: "닫고 삭제",
      discardTabTitle: "이 탭을 닫을까요?",
      discardTabDescription:
        "이 대화에 저장되지 않은 사이드 채팅이 있습니다. 탭을 닫으면 그 안의 질문과 답변이 영구적으로 삭제됩니다.",
      discardTab: "탭 닫기",
    },
    choices: { listLabel: "선택한 내용" },
    quote: {
      label: "인용",
      listLabel: "인용한 구절",
      remove: "인용 삭제",
      comment: "댓글",
    },
    selection: {
      label: "선택한 텍스트",
      quote: "인용",
      followUp: "추가 질문",
    },
    closeProject: "프로젝트 닫기",
    workbench: {
      toggle: "작업대 전환",
      switchPanel: "패널 전환",
      resize: "작업대 크기 조절",
      resizeCards: "카드 크기 조절",
      addCard: "카드 추가",
      closeCard: "카드 닫기",
      beta: "베타",
      panels: {
        artifacts: "결과물",
        tasks: "백그라운드 프로세스",
        preview: "미리보기",
        files: "파일",
        "side-chat": "사이드 채팅",
        "live-context": "실시간 컨텍스트",
      },
      liveContext: {
        start: "시작",
        resume: "계속",
        continue: "이어서 기록",
        pause: "일시정지",
        stop: "중지",
        sources: "소스",
        language: "언어",
        options: "기록 옵션",
        source: {
          mic: "마이크",
          system: "시스템 오디오",
        },
        speaker: {
          mic: "나",
          system: "다른 사람",
        },
        state: {
          preparing: "준비 중…",
          downloading: "음성 모델 다운로드 중…",
          listening: "듣는 중",
          connecting: "연결 중…",
          paused: "일시정지됨",
          stopping: "중지하는 중…",
        },
        engine: {
          label: "기록 방식",
          octavo: "Octavo",
          octavoNote: "화자를 구분하고 언어를 자동으로 인식",
          device: "이 Mac에서",
          deviceNote: "무료이며 오프라인에서도 작동",
          signIn: "로그인하여 Octavo 사용",
          fallbackLanguage: "이 Mac이 대신 기록할 때의 언어",
        },
        fallback: {
          title: "지금은 이 Mac이 기록하고 있습니다",
          usage_limit:
            "Octavo 사용량을 모두 썼습니다. 당분간 화자를 구분하지 않습니다.",
          usage_limit_until:
            "Octavo 사용량을 모두 썼습니다. {time}에 다시 채워지며, 그때까지 화자를 구분하지 않습니다.",
          plan_closed:
            "현재 요금제로는 Octavo를 사용할 수 없습니다. 당분간 화자를 구분하지 않습니다.",
          account:
            "이 계정으로는 Octavo를 사용할 수 없습니다. 당분간 화자를 구분하지 않습니다.",
          signed_out:
            "Aldine Account에서 로그아웃되었습니다. 당분간 화자를 구분하지 않습니다.",
          unreachable:
            "Octavo에 연결할 수 없습니다. Pine이 계속 시도하며 연결되면 자동으로 돌아갑니다.",
          unavailable:
            "지금은 Octavo로 기록할 수 없습니다. 당분간 화자를 구분하지 않습니다.",
        },
        speakers: {
          numbered: "화자 {n}",
          rename: "이름 변경",
          mergeInto: "병합 대상",
          chipHint: "클릭하여 이름 변경 또는 병합",
          resetName: "“{name}”(으)로 되돌리기",
          manage: "화자",
          title: "화자",
          nameOf: "{name}의 이름",
          segments: "{n}개 구간 | {n}개 구간",
          mergeLabel: "{name}을(를) 병합할 대상",
          unknown: "아직 누구인지 알 수 없음",
          echo: "시스템 오디오의 에코",
        },
        elsewhere: "다른 대화에서 실시간 컨텍스트를 기록하고 있습니다.",
        empty: {
          octavo:
            "회의나 수업을 받아 적고 화자를 구분해 이 대화에 사용합니다. 오디오는 기록을 위해 Octavo로 전송되며 저장되지 않습니다.",
          device:
            "이 Mac에서 회의나 수업을 받아 적어 이 대화에 사용합니다. 오디오는 저장하지 않습니다.",
        },
        systemSilent: {
          title: "아직 시스템 오디오가 없음",
          description:
            "소리가 재생 중이라면 시스템 설정 › 개인정보 보호 및 보안 › 화면 및 시스템 오디오 녹음에서 Pine을 허용하세요.",
        },
        languageMismatch: {
          title: "{language}로 들립니다",
          description:
            "실시간 컨텍스트가 {current}로 인식하고 있습니다. 전환해도 기록은 유지되고 {language}로 이어집니다.",
          action: "{language}로 전환",
        },
        transcript: "받아 적은 내용",
        waiting: "첫 마디를 기다리는 중…",
        waitingPaused: "일시정지됨. 계속하면 이어서 받아 적습니다.",
        menu: "실시간 컨텍스트 작업",
        delete: {
          action: "실시간 컨텍스트 삭제",
          title: "이 실시간 컨텍스트를 삭제할까요?",
          description:
            "이 대화의 전사본과 화자 이름이 영구적으로 삭제됩니다. 이 작업은 되돌릴 수 없습니다.",
          stopsCapture: "먼저 기록을 중지합니다.",
          confirm: "삭제",
          failed: "실시간 컨텍스트를 삭제하지 못했습니다",
        },
        level: "입력 레벨",
        levelBoth: "입력 레벨: 마이크는 글자 색, 시스템 오디오는 회색",
        noSession:
          "대화를 열면 그 대화에 실시간 컨텍스트를 기록할 수 있습니다.",
        showElsewhere: "보기",
        openSettings: "시스템 설정 열기",
        translation: {
          toggle: "{language}(으)로 번역",
          into: "번역 언어",
          sameLanguage: "음성이 이미 {language}이므로 번역하지 않습니다.",
          pending: "번역 중",
          error: {
            no_model: {
              title: "번역에 사용할 모델이 없습니다",
              description:
                "설정 › 모델에서 실시간 번역 모델을 선택한 뒤 번역을 다시 켜세요. 받아쓰기는 계속됩니다.",
            },
            failed: {
              title: "지금은 번역이 되지 않습니다",
              description:
                "Pine이 계속 다시 시도합니다. 받아쓰기는 계속됩니다.",
            },
          },
        },
        dismiss: "닫기",
        error: {
          permission: {
            mic: {
              title: "마이크 접근이 꺼져 있음",
              description:
                "시스템 설정 › 개인정보 보호 및 보안 › 마이크에서 Pine을 허용한 뒤 다시 시작하세요.",
            },
            system: {
              title: "시스템 오디오 접근이 꺼져 있음",
              description:
                "시스템 설정 › 개인정보 보호 및 보안 › 화면 및 시스템 오디오 녹음에서 Pine을 허용한 뒤 다시 시작하세요.",
            },
          },
          unsupported_locale: "이 Mac에서는 이 언어를 받아 적을 수 없습니다",
          assets_failed: "음성 모델을 내려받지 못했습니다",
          generic: "실시간 컨텍스트에 문제가 생겼습니다",
        },
        loadFailed: "받아쓴 내용을 불러올 수 없습니다",
        actionFailed: "실시간 컨텍스트가 응답하지 않습니다",
        unavailable: {
          platform: "실시간 컨텍스트에는 macOS 26 이상이 필요합니다.",
          "helper-missing": "이 Pine 빌드에는 실시간 컨텍스트가 없습니다.",
        },
      },
      artifacts: {
        empty: "이 대화에서 Pine이 결과물로 제출한 파일이 여기에 나타납니다.",
        openFailed: "이 파일을 열 수 없습니다",
        preview: "작업대에서 미리보기",
        versions: {
          menu: "버전 기록",
          currentFile: "현재 파일",
          openFailed: "이 버전을 열 수 없음",
          viewing: "{time} 버전",
          backToCurrent: "현재 파일로 돌아가기",
          count: "보관된 버전 {count}개",
          loadFailed: "버전 기록을 불러올 수 없습니다",
          empty:
            "이 파일에 저장된 버전이 없습니다. Pine이 다음에 제출할 때부터 저장됩니다.",
          current: "현재",
          backup: "복원 전",
          pruned: "공간 절약을 위해 삭제됨",
          tooLarge: "너무 커서 저장하지 않음",
          failed: "저장되지 않음",
          compare: "현재 파일과 비교",
          compareFailed: "이 버전을 비교할 수 없습니다",
          identical: "이 버전은 현재 파일과 같습니다.",
          binary: "이 파일은 텍스트로 비교할 수 없습니다.",
          missing: "이 경로에 파일이 더 이상 없습니다.",
          diffTooLarge: "파일이 너무 커서 비교할 수 없습니다.",
          modified: "마지막 제출 이후 파일이 변경되었습니다.",
          readOnly: "읽기·쓰기 프로젝트 폴더의 파일만 복원할 수 있습니다.",
          restore: "복원",
          restoreTitle: "이 버전을 복원할까요?",
          restoreDescription:
            "{name}이(가) {time} 버전으로 바뀝니다. 현재 파일은 기록에 남아 되돌릴 수 있습니다.",
          restored: "버전을 복원했습니다",
          restoreFailed: "이 버전을 복원할 수 없습니다",
          saveAs: "다른 이름으로 저장…",
          saveFailed: "이 버전을 저장할 수 없습니다",
          saved: "이 버전의 사본을 저장했습니다",
        },
      },
      preview: {
        empty: "결과물에서 파일을 선택하면 여기에서 미리 볼 수 있습니다.",
        failed: "이 파일을 불러올 수 없습니다",
        unsupported: "이 파일은 미리 볼 수 없습니다",
        openInTab: "탭에서 열기",
      },
    },
    todos: {
      heading: "할 일",
      progress: "{completed}/{total}",
      blockedBy: "{ids} 이후",
      statuses: {
        pending: "대기 중",
        in_progress: "진행 중",
        completed: "완료됨",
        deleted: "삭제됨",
      },
      dialog: {
        title: "모든 할 일",
        summaryCompleted: "{completed}/{total} 완료",
        summaryInProgress: "{count}개 진행 중",
        summaryPending: "{count}개 대기 중",
        emptyTitle: "아직 할 일이 없습니다",
        emptyDescription: "에이전트에게 추가해 달라고 요청해 보세요!",
      },
    },
    backgroundTasks: {
      heading: "백그라운드 프로세스",
      running: "{count}개 실행 중",
      empty: "백그라운드 프로세스가 없습니다",
      stop: "중지",
      native: "네이티브 권한",
      sandboxed: "프로젝트 샌드박스",
      exitCode: "종료 {code}",
      stopped: "{name}을(를) 중지했습니다",
      stopFailed: "프로세스를 중지할 수 없습니다",
      statuses: {
        running: "실행 중",
        completed: "완료됨",
        failed: "실패",
        killed: "중지됨",
      },
      dialog: {
        description: "{status} · {id}",
        duration: "소요 시간",
        started: "시작",
        ended: "종료",
        permissions: "권한",
        timeout: "제한 시간",
        timeoutValue: "{seconds}초",
        exitCode: "종료 코드",
        command: "명령",
        details: "설명",
        outputFile: "출력 파일",
        error: "오류",
        output: "출력",
        noOutput: "아직 출력이 없습니다",
        outputTail: "전체 {total} 중 마지막 {shown}을(를) 표시합니다",
        outputFailed: "출력을 읽을 수 없습니다",
        copyPath: "경로 복사",
        pathCopied: "출력 경로를 복사했습니다",
        copyFailed: "경로를 복사할 수 없습니다",
        gone: "이 프로세스는 더 이상 사용할 수 없습니다.",
      },
    },
    preferences: "프로젝트 설정",
    manageProjects: "프로젝트 관리",
    version: "버전 {version}",
    skills: "스킬",
    preview: {
      file: "파일",
      text: "텍스트",
      lines: "{count}줄",
      pages: "{count}페이지",
      sendToTab: "탭으로 보내기…",
      sendSelectionToTab: "선택 항목을 탭으로 보내기…",
      rendered: "렌더링됨",
      invertColors: "색상 반전",
      zoom: "확대/축소",
      zoomValue: "확대/축소: {value}%",
      openDefault: "기본 앱으로 열기",
      openDefaultFailed: "기본 앱으로 파일을 열 수 없습니다",
      selectedContent: "선택한 내용",
      newSession: "세션 만들기",
      noSessionTabs: "열려 있는 세션 탭이 없습니다",
      sendFailed: "세션에 파일을 첨부할 수 없습니다",
      failedTitle: "파일을 미리 볼 수 없습니다",
      failedDescription:
        "파일이 이동되거나 삭제되었거나, 지원하지 않는 인코딩 또는 미디어 형식일 수 있습니다.",
      retry: "다시 시도",
      unsupportedTitle: "미리보기를 사용할 수 없습니다",
      unsupportedDescription:
        "텍스트와 코드, 이미지, 오디오와 비디오, PDF, Office 문서, 압축 파일, 이메일, 전자책, CAD 도면, 3D 모델 등을 지원합니다.",
      tooLarge: "2MB를 넘는 텍스트 파일은 아직 미리 볼 수 없습니다.",
      documentTooLarge: "1GB를 넘는 파일은 아직 미리 볼 수 없습니다.",
      documentControls: "문서 컨트롤",
      search: "문서 검색",
      searchPrevious: "이전 검색 결과",
      searchNext: "다음 검색 결과",
      searchCount: "{current}/{total}",
      previousPage: "이전 페이지",
      nextPage: "다음 페이지",
      page: "페이지",
      fitWidth: "너비에 맞춤",
      play: "재생",
      pause: "일시정지",
      seek: "재생 위치",
      mute: "음소거",
      unmute: "음소거 해제",
      media: {
        controls: "플레이어 컨트롤",
        loop: "반복 재생",
        speed: "재생 속도",
        volume: "볼륨",
        fullscreen: "전체 화면",
        exitFullscreen: "전체 화면 종료",
        pictureInPicture: "PIP 모드",
        exitPictureInPicture: "PIP 모드 종료",
        commentMoment: "이 시점에 댓글 달기",
        commentSpan: "{span}에 댓글 달기",
        commentHint:
          "Shift를 누른 채 타임라인을 드래그하거나 I와 O를 눌러 구간을 지정하세요.",
        commentAt: "{time}의 댓글: {comment}",
      },
      rotateLeft: "왼쪽으로 회전",
      rotateRight: "오른쪽으로 회전",
      tableSize: "{rows}행 · {columns}열",
      rowNumber: "행 번호",
      truncatedRows: "처음 {count}행을 표시합니다",
      table: "표",
      fontSamplePlaceholder: "샘플 텍스트 입력",
      fontSampleCjk: "天地玄黄 宇宙洪荒 The quick brown fox",
      fontVersion: "버전 {version}",
      fontGlyphs: "글리프 {count}개",
      copyColor: "{color} 복사",
      colorCopied: "{color}을(를) 복사했습니다",
      colorCopyFailed: "색상을 복사할 수 없습니다",
      paletteEmpty: "팔레트에 색상이 없습니다",
      layers: "레이어",
      showAllLayers: "모든 레이어 표시",
      hideAllLayers: "모든 레이어 숨기기",
      pianoRoll: "피아노 롤",
      midiTempo: "{bpm} BPM",
      midiTracks: "트랙 {count}개",
      midiNotes: "노트 {count}개",
      midiTrack: "트랙",
      midiInstrument: "악기",
      midiChannel: "채널",
      midiNoteCount: "노트",
      psdUntitledLayer: "이름 없는 레이어",
      midiUntitled: "트랙 {index}",
      midiPercussion: "퍼커션",
      toggleTrack: "{name} 표시/숨기기",
      archiveFilter: "파일 필터",
      archiveChoose: "미리 볼 파일을 선택하세요",
      archiveLocked: "이 압축 파일은 암호화되어 있습니다",
      archiveWrongPassword: "비밀번호가 올바르지 않습니다",
      archivePassword: "비밀번호",
      archiveUnlock: "열기",
      sheet: "시트",
      sheetFallback: "시트 {index}",
      geoNoProperties: "이 피처에는 속성이 없습니다",
      modelFit: "화면에 맞춤",
      modelDisplay: "표시 옵션",
      modelWireframe: "와이어프레임",
      modelGrid: "격자",
      modelAxes: "축",
      modelRotate: "자동 회전",
      modelStats: "메시 {meshes}개 · 삼각형 {triangles}개",
      modelUnsupported:
        "IFC와 Rhino 3DM에는 Pine에 아직 포함되지 않은 모델링 엔진이 필요합니다.",
      modelPoints: "점 {points}개",
      zoomIn: "확대",
      zoomOut: "축소",
      cadMonochrome: "단색",
      cadExport: "이미지로 내보내기",
      cadStats: "객체 {entities}개 · 레이어 {layers}개",
      edaView: "내용 보기",
      edaStreams: "스트림 {count}",
      edaStrings: "텍스트 {count}",
      edaStream: "스트림",
      edaSize: "바이트",
      edaText: "텍스트",
      edaLayer: "레이어 {layer}",
      ebookContents: "목차",
      ebookChapterFailed: "이 챕터를 열 수 없습니다.",
      worksheet: "워크시트",
      slideshow: "프레젠테이션",
      pageLabel: "{page}페이지",
      typstFailed: "이 Typst 문서는 컴파일되지 않습니다",
      mailView: "메시지 보기",
      mailBody: "본문",
      mailHeaders: "헤더",
      mailFrom: "보낸 사람",
      mailTo: "받는 사람",
      mailCc: "참조",
      mailDate: "날짜",
      mailEmpty: "이 메시지에는 본문이 없습니다",
      mailNoSubject: "(제목 없음)",
      mailUnknownSender: "알 수 없는 발신자",
      archiveEmpty: "파일을 찾을 수 없습니다",
      archiveEmptyDescription:
        "압축 파일이 비어 있거나 Zstandard처럼 Pine이 읽을 수 없는 압축 방식을 사용합니다.",
      details: {
        title: "세부 정보",
        hide: "사이드바 숨기기",
        type: "유형",
        size: "크기",
        modified: "수정한 날짜",
        created: "만든 날짜",
        location: "위치",
        encoding: "인코딩",
        lines: "줄 수",
        dimensions: "크기(픽셀)",
        duration: "재생 시간",
        pages: "페이지 수",
        rows: "행 수",
        columns: "열 수",
        yes: "예",
        no: "아니요",
        properties: {
          title: "제목",
          subject: "주제",
          author: "작성자",
          lastModifiedBy: "마지막으로 수정한 사람",
          application: "응용 프로그램",
          producer: "생성 도구",
          keywords: "키워드",
          documentCreated: "문서 작성일",
          documentModified: "문서 수정일",
          published: "출판일",
          publisher: "출판사",
          identifier: "식별자",
          language: "언어",
          version: "형식 버전",
          words: "단어 수",
          characters: "문자 수",
          paragraphs: "단락 수",
          slides: "슬라이드 수",
          sheets: "시트 수",
          chapters: "장 수",
          tables: "테이블 수",
          layers: "레이어 수",
          colorMode: "색상 모드",
          bitDepth: "비트 심도",
          resolution: "해상도",
          frames: "프레임 수",
          camera: "카메라",
          taken: "촬영 날짜",
          codec: "코덱",
          frameRate: "프레임 속도",
          sampleRate: "샘플 속도",
          channels: "채널",
          bitrate: "비트 전송률",
          artist: "아티스트",
          album: "앨범",
          from: "보낸 사람",
          to: "받는 사람",
          cc: "참조",
          sent: "보낸 날짜",
          attachments: "첨부 파일",
          delimiter: "구분 기호",
          lineEndings: "줄 바꿈",
          syntax: "구문",
          entries: "항목 수",
          topics: "토픽 수",
          encrypted: "암호화됨",
          fontFamily: "글꼴 패밀리",
          fontStyle: "스타일",
          glyphs: "글리프 수",
          features: "피처 수",
          geometry: "지오메트리",
          vertices: "정점 수",
          meshes: "메시 수",
          materials: "재질 수",
          tracks: "트랙 수",
          tempo: "템포",
          timeSignature: "박자표",
          colors: "색상 수",
          units: "단위",
          entities: "개체 수",
          uncompressedSize: "압축 해제 크기",
          comment: "설명",
        },
      },
      annotations: {
        comment: "댓글",
        placeholder: "댓글 추가…",
        cancel: "취소",
        title: "댓글",
        empty: "아직 댓글이 없습니다",
        emptyDescription: "미리 보기에서 추가한 댓글이 여기에 표시됩니다.",
        send: "댓글 {count}개 보내기 | 댓글 {count}개 보내기",
        clearAll: "모두 지우기",
        clearTitle: "댓글을 모두 지울까요?",
        clearDescription:
          "이 파일의 댓글 {count}개가 삭제됩니다. | 이 파일의 댓글 {count}개가 삭제됩니다.",
        clearConfirm: "지우기",
        edit: "편집",
        delete: "삭제",
        save: "저장",
        orphaned: "원문이 변경됨",
        fileChanged: "파일이 변경됨",
        line: "{line}번 줄",
        lines: "{start}–{end}번 줄",
        sourceView: "소스 보기",
        renderedView: "렌더링 보기",
        page: "{number}페이지",
        slide: "슬라이드 {number}",
        area: "영역",
        regionPercent:
          "영역: 왼쪽에서 {x}%, 위에서 {y}%, 너비 {width}%, 높이 {height}%",
        regionOfSize: "{area} (전체: {width} × {height} {unit})",
        emptyArea: "바꿀 부분을 영역으로 지정하고 댓글을 남기세요.",
        emptyAreaOrText:
          "바꿀 부분을 영역으로 지정하거나 텍스트를 선택하고 댓글을 남기세요.",
        commentOnArea: "영역에 댓글",
        drawHint: "드래그해 영역을 지정하세요",
        limit: "파일 하나에 댓글은 최대 {max}개까지 달 수 있습니다.",
      },
    },
    contentTabs: {
      emptyTitle: "열려 있는 탭이 없습니다",
      emptyDescription:
        "사이드바에서 파일을 선택해 미리 보거나 새 세션을 시작하세요.",
      newSession: "새 세션",
      addTab: "세션 탭 추가",
      moreActions: "기타 작업",
      closeTab: "{name} 닫기",
      switchTab: "탭 전환",
      switchComputer: "컴퓨터 전환",
      tabListLabel: "열려 있는 콘텐츠",
      shortcuts: {
        newTab: "새 탭",
        closeTab: "탭 닫기",
        newWindow: "새 창",
        toggleSidebar: "왼쪽 사이드바 전환",
      },
    },
    composer: {
      sendTo: "{name}에게 보내기",
      sendToLabel: "이 세션의 프로젝트 선택",
      chooseProjectLabel: "프로젝트",
      chooseProjectPlaceholder: "프로젝트 이름 입력…",
      chooseProjectHint: "선택",
      skipProjectHint: "닫기",
      noProjectMatches: "일치하는 프로젝트가 없습니다",
      commands: {
        label: "명령",
        mode: "승인 모드",
        run: "실행",
        complete: "자동 완성",
        noOptions: "일치하는 옵션이 없습니다",
        needsConversation: "첫 메시지를 보낸 뒤 사용 가능",
        whileRunning: "응답이 끝난 뒤 사용 가능",
        notRunning: "진행 중인 응답 없음",
        noEffort: "이 모델에서는 조정할 수 없음",
        text: {
          compact: "요약에서 중점적으로 남길 내용",
          rename: "새 이름",
          side: "바로 물어볼 질문",
          new: "새 세션의 첫 메시지",
          search: "검색할 내용",
          orchestrator: "지휘자에게 보낼 메시지",
        },
        groups: {
          session: "세션",
          message: "메시지",
          pine: "Pine",
        },
      },
      label: "세션 메시지",
      placeholder: "작업을 설명하거나 필요한 내용을 구체적으로 알려 주세요…",
      draftPlaceholder:
        "작업을 설명하거나 {'@'}을(를) 입력해 프로젝트를 선택하세요",
      steeringPlaceholder: "요구 사항을 추가하거나 방향을 바꾸세요…",
      optimizePrompt: "프롬프트 최적화",
      optimizingPrompt: "최적화하는 중…",
      optimizePromptFailed: "프롬프트를 최적화하지 못했습니다",
      optimizePromptFailedDescription:
        "설정 › 모델에서 프롬프트 최적화 모델을 확인한 뒤 다시 시도하세요.",
      undoPromptOptimization: "최적화 실행 취소",
      acceptReplySuggestion: "Tab 또는 → 키로 제안 사용",
      useReplySuggestion: "제안 사용",
      addAttachment: "첨부 파일 추가",
      addFile: "파일 추가",
      addFolder: "폴더 추가",
      addSession: "대화",
      addProject: "프로젝트",
      projectAttachment: "프로젝트",
      attachProjectTitle: "프로젝트 추가",
      attachProjectDescription:
        "에이전트가 그 폴더에서도 해당 프로젝트와 같은 권한으로 작업할 수 있습니다.",
      noOtherProjects: "추가할 수 있는 다른 프로젝트가 없습니다.",
      folderAttachment: "폴더",
      sessionAttachment: "대화",
      untitledSessionAttachment: "제목 없는 대화",
      attachmentLines: "{startLine}–{endLine}줄",
      openAttachment: "첨부 파일 {name} 열기",
      attachmentOpenFailed: "시스템 기본 앱으로 첨부 파일을 열 수 없습니다",
      removeAttachment: "첨부 파일 {name} 제거",
      contextSelection: "선택: '{text}'",
      authoring: {
        skill: "Pine과 함께 스킬 만드는 중",
        automation: "Pine과 함께 자동화 만드는 중",
        mcp: "Pine과 함께 MCP 서버 관리 중",
        remove: "일반 대화로 전환",
      },
      folderGrants: {
        label: "이 대화에서 사용할 수 있는 폴더",
        revoke: "{path} 접근 권한 취소",
        revokeFailed: "폴더 접근 권한을 취소하지 못했습니다",
      },
      contextCapturing: "사용 중이던 앱을 캡처하는 중…",
      contextRemove: "제거하려면",
      contextRemoveButton: "컨텍스트 제거",
      attachmentPickerFailed: "선택한 항목을 열거나 확인할 수 없습니다",
      attachmentDropFailed: "끌어다 놓은 첨부 파일을 확인할 수 없습니다",
      attachmentPasteFailed:
        "붙여넣은 텍스트, 이미지 또는 파일을 저장할 수 없습니다",
      sessionAttachmentFailed: "선택한 대화를 첨부할 수 없습니다",
      dropAttachmentsTitle: "놓아서 첨부 파일 추가",
      dropAttachmentsDescription:
        "여러 파일이나 폴더를 한 번에 추가할 수 있습니다",
      send: "메시지 보내기",
      steer: "응답 방향 조정",
      stop: "응답 중지",
      sendWithoutScrolling: "맨 아래로 이동하지 않고 보내기",
      sendInBackground: "백그라운드에서 보내기",
      dictate: "음성 입력",
      stopDictation: "음성 입력 중지",
      dictationPreparing: "준비하는 중…",
      dictationListening: "듣는 중…",
      dictationFinishing: "마지막 말을 입력하는 중…",
      dictationFailed: "음성 입력에 실패했습니다",
      steerWithoutScrolling: "맨 아래로 이동하지 않고 방향 조정",
      withdrawSteering: "대기 중인 메시지 철회",
      withdrawSteeringFailed: "대기 중인 메시지를 철회할 수 없습니다",
      withdrawSteeringLabel: "철회",
      titleSuggestion: "이 세션 이름을 “{title}”(으)로 바꿀까요?",
      titleSuggestionHint:
        "이 세션 이름은 직접 지정하셨기 때문에 Pine이 바꾸기 전에 먼저 묻습니다.",
      titleSuggestionAccept: "이름 바꾸기",
      titleSuggestionDismiss: "나중에",
      titleSuggestionNever: "다시 제안하지 않기",
      titleSuggestionFailed: "세션 제목을 업데이트할 수 없습니다",
      sendSteeringNow: "대기 중인 메시지 지금 보내기",
      sendSteeringNowLabel: "지금 보내기",
      sendSteeringNowFailed: "대기 중인 메시지를 보낼 수 없습니다",
      sendAllSteeringNowFailed: "대기 중인 메시지를 한꺼번에 보낼 수 없습니다",
      model: "모델",
      selectModel: "모델 선택",
      reasoningEffort: "추론 강도",
      approval: {
        askForPermissionLabel: "직접 검토",
        askForPermission:
          "작업 공간 밖의 승인되지 않은 작업은 확인을 요청합니다.",
        agentDecidesLabel: "자동 승인",
        agentDecides: "자율성과 통제의 균형을 맞추며 필요할 때만 묻습니다.",
        autonomousLabel: "자율 작업",
        autonomous: "자율성을 극대화하며 묻기 위해 멈추지 않습니다.",
        yoloLabel: "YOLO",
        yolo: "모든 권한 제한을 해제합니다. 권장하지 않습니다.",
        yoloConfirmTitle: "'YOLO'를 켤까요?",
        yoloConfirmDescription:
          "최신 언어 모델은 크게 발전했지만 출력은 여전히 예측할 수 없을 수 있습니다. 이 옵션을 켜면 되돌릴 수 없는 데이터 손실과 그 밖의 잠재적 위험에 대한 책임을 사용자가 지게 됩니다.",
        yoloConfirmAction: "켜기",
        yoloDontShowAgain: "다시 표시 안 함",
        yoloHint:
          "YOLO를 켰습니다. 모든 권한 제한이 해제되며, 되돌릴 수 없는 데이터 손실로 이어질 수 있습니다.",
      },
      contextUsage: {
        label: "컨텍스트 사용량",
        usedTokens: "사용한 토큰",
        contextWindow: "컨텍스트 윈도우",
        utilization: "사용률",
        cost: "대화 비용",
        cacheHitRate: "캐시 적중률",
        responseSpeed: "응답 속도",
        peak: "피크",
        peakDescription: "지금 시간대에는 DeepSeek 요금이 두 배입니다.",
        cacheExpired: "캐시 만료",
        cacheExpiredIdle:
          "대화가 한동안 멈춰 있어 모델이 전체 내용을 다시 처리해야 합니다. 다음 메시지는 더 느리고 사용량도 늘 수 있습니다.",
        cacheExpiredSwitchedAllowance:
          "새 모델이 먼저 대화 전체를 처리해야 합니다. 다음 메시지는 더 느리고 사용량도 늘 수 있습니다.",
        cacheExpiredSwitchedCost:
          "새 모델이 먼저 대화 전체를 처리해야 합니다. 다음 메시지는 더 느리고 비용도 늘 수 있습니다.",
        cacheExpiredLevelAllowance:
          "추론 강도가 바뀌어 모델이 대화 전체를 다시 처리해야 할 수 있습니다. 다음 메시지는 더 느리고 사용량도 늘 수 있습니다.",
        cacheExpiredLevelCost:
          "추론 강도가 바뀌어 모델이 대화 전체를 다시 처리해야 할 수 있습니다. 다음 메시지는 더 느리고 비용도 늘 수 있습니다.",
        unknown: "알 수 없음",
        compactNow: "지금 컨텍스트 압축",
        compacting: "압축 중…",
        costLimit: "세션 비용 한도",
        limitReachedTitle: "비용 한도에 도달했습니다",
        limitReachedDescription:
          "이 세션이 {cost}를 사용해 한도 {limit}에 도달하여 중지되었습니다.",
        limitReachedPrompt:
          "이 세션은 비용 한도에 도달했습니다. 계속하려면 한도를 높이거나 해제하세요.",
      },
    },
    approvalReasons: {
      failures: {
        noApprovalModel: "승인 모델이 설정되지 않았습니다.",
        noResponse: "검토 모델이 응답하지 않았습니다.",
        noRuling: "검토 모델이 판정을 제출하지 않았습니다.",
        malformedRulings: "검토 모델의 판정 형식이 올바르지 않습니다.",
        rulingCountMismatch:
          "검토 모델이 도구 호출마다 판정을 하나씩 반환하지 않았습니다.",
        streamFailed: "검토 모델의 스트림이 실패했습니다.",
        omittedCall: "검토 모델의 판정에서 이 도구 호출이 빠졌습니다.",
      },
      autoReviewUnavailable: "자동 검토를 사용할 수 없음: {detail}",
      autoReviewerDenied: "자동 검토가 이 호출을 거부했습니다.",
      escalationLimit:
        "이번 턴에 에스컬레이션이 너무 많습니다. 에이전트가 작업과 근거를 수정한 뒤 다시 시도해야 합니다.",
      authorizationUnclear:
        "근거만으로는 이 호출이 승인되었다고 볼 수 없습니다. 에이전트가 정확한 필요성과 범위를 설명한 뒤 다시 시도해야 합니다.",
    },
    approvalRequest: {
      autoApprovalFailed: "자동 승인에 실패했습니다",
      autoApprovalFallback: "자동 승인에 실패했습니다. 직접 검토해 주세요.",
      title: "승인 필요",
      triggerPreExecution: "Pine이 이 작업을 실행하기 전에 확인을 요청합니다.",
      triggerSandboxDenied:
        "이 작업은 샌드박스에서 차단되었습니다. 승인하면 샌드박스 밖에서 다시 실행됩니다.",
      triggerAuthorizeDenied:
        "이 작업은 Pine과 공유된 폴더 밖의 경로에 접근합니다. 승인하면 폴더 권한과 관계없이 진행됩니다.",
      triggerDestructivePattern:
        "이 작업은 파괴적 명령 판별 규칙과 일치합니다. 실행하기 전에 검토해 주세요.",
      triggerPrivilegedExecution:
        "이 작업은 Pine의 프로젝트 샌드박스 밖에서의 네이티브 실행을 요청합니다.",
      triggerLongContextActivation:
        "Pine이 새 도구를 활성화하려고 합니다. 진행하기 전에 확인해 주세요.",
      explanationLoading: "승인 모델이 이 작업을 설명하는 중…",
      risks: "위험",
      details: "기술 세부 정보",
      explainedBy: "승인 모델의 설명",
      explanationCaveat:
        "승인 모델이 요청을 해석한 내용입니다. 실제로 실행되는 것은 '기술 세부 정보'의 원래 매개변수입니다.",
      detailsReason: "확인이 필요한 이유",
      detailsDescription: "에이전트의 설명",
      detailsParameters: "원래 매개변수",
      mcp: {
        titleAdd: "Pine이 MCP 서버 “{name}”을(를) 추가하려고 합니다.",
        titleUpdate: "Pine이 MCP 서버 “{name}”을(를) 변경하려고 합니다.",
        titleRename:
          "Pine이 MCP 서버 “{previousName}”을(를) 변경하고 이름을 “{name}”(으)로 바꾸려고 합니다.",
        titleEnable: "Pine이 MCP 서버 “{name}”을(를) 다시 켜려고 합니다.",
        intro:
          "승인하면 다음 메시지부터 에이전트가 이 서버의 도구를 사용할 수 있습니다.",
        runs: "이 컴퓨터에서 실행",
        runsNote: "사용자 권한으로, Pine 샌드박스 밖에서 실행됩니다.",
        connects: "연결 대상",
        scope: "사용 범위",
        scopeGlobal: "모든 프로젝트",
        scopeProject: "이 프로젝트만",
        credentials: "전달되는 자격 증명",
        credentialsNote: "값은 숨겨져 있습니다.",
        definition: "서버 정의",
      },
      liveContext: {
        title: "Pine이 이 대화에서 실시간 컨텍스트를 시작하려고 합니다.",
        intro: {
          octavo:
            "들리는 내용을 Octavo로 보내 기록하며, 에이전트가 그 기록을 읽을 수 있습니다. 오디오는 저장되지 않습니다.",
          device:
            "이 Mac에서 들리는 내용을 기록하며, 에이전트가 그 기록을 읽을 수 있습니다. 오디오는 저장되지 않습니다.",
        },
        note: "실시간 컨텍스트 카드에서 언제든지 일시 정지하거나 중지할 수 있습니다.",
      },
      folderAccess: {
        title:
          "Pine이 이 대화에서 프로젝트 밖의 폴더를 사용하도록 허용해 달라고 요청합니다.",
        note: "이 대화에만 적용됩니다. 허용한 폴더는 입력창 위에 표시되며 언제든지 하나씩 취소할 수 있습니다.",
        include: "{path} 접근 허용",
        access: "{path} 접근 권한",
        allow: "이 대화에서 허용",
        addToProject: "프로젝트에 추가",
        addFailed: "폴더를 프로젝트에 추가하지 못했습니다",
        addFailedDescription:
          "프로젝트의 다른 대화가 작업 중이거나 폴더가 프로젝트의 기존 폴더와 겹칠 수 있습니다. 이 대화에서만 허용할 수는 있습니다.",
      },
      detailsReviewerNotes: "검토 메모",
      approve: "승인",
      reject: "거부",
      activateNow: "바로 활성화",
      compactFirst: "압축 후 계속",
      abortActivation: "중지",
      activationTools: {
        activate_computer_use:
          "컴퓨터 제어: Pine이 화면을 보고 앱을 조작할 수 있습니다.",
        activate_skill_authoring:
          "Skill 작성: Pine이 Skill을 만들고 수정할 수 있습니다.",
        activate_automation_authoring:
          "자동화 작성: Pine이 자동화를 만들고 수정할 수 있습니다.",
        activate_mcp_authoring:
          "MCP 관리: Pine이 MCP 서버를 추가, 수정, 삭제할 수 있습니다.",
        activate_media_generation:
          "미디어 생성: Pine이 이미지와 동영상을 생성할 수 있습니다.",
      },
      activationWhy:
        "이 모델은 대화 중간에 도구를 추가할 수 없습니다. 활성화하면 요청의 앞부분이 바뀌어, 제공업체가 캐시해 둔 약 {tokens}의 컨텍스트를 쓸 수 없게 됩니다.",
      activationNowEffect:
        "바로 활성화: 이번 턴에는 전체 컨텍스트를 정가로 다시 처리하므로 응답이 느려지고 비용이 늘어납니다. 이후에는 캐시가 정상적으로 동작합니다.",
      activationCompactEffect:
        "압축 후 계속: 먼저 대화를 요약한 뒤 도구를 활성화합니다. 압축은 캐시된 컨텍스트를 재사용하므로 다시 처리하는 것보다 비용이 대체로 훨씬 적고, 이후 대화도 더 짧고 저렴해집니다. 초기 세부 내용이 요약에서 빠질 수 있습니다.",
      guide: "안내와 함께 거부",
    },
    questionnaireRequest: {
      progress: "질문 {current}/{total}",
      customAnswer: "직접 입력…",
      required: "계속하려면 답변을 선택하세요.",
      previous: "이전",
      next: "다음",
      cancel: "취소",
      submit: "제출",
    },
    transcript: {
      search: {
        placeholder: "대화에서 검색",
        results: "검색 결과",
        noResults: "일치하는 내용이 없습니다",
        loading: "이전 메시지 검색 중",
        you: "나",
        pine: "Pine",
      },
      deleteMessage: "메시지 삭제",
      confirmDeleteMessage: "삭제 확인",
      deleteMessageFailed: "메시지를 삭제할 수 없습니다",
      copyMessage: "메시지 복사",
      copyMessageFailed: "메시지를 복사할 수 없습니다",
      editMessage: "메시지 편집",
      retry: "다시 시도",
      retryFailed: "다시 시도할 수 없습니다",
      editMessageFailed: "편집한 메시지를 다시 보낼 수 없습니다",
      editMessageLabel: "편집한 메시지",
      sendEditedMessage: "보내기",
      error: "오류",
      stopped: "중지됨",
      busyError: {
        retrying: "모델 서비스가 혼잡하여 다시 시도하는 중…",
        retryingCount:
          "모델 서비스가 혼잡하여 다시 시도하는 중({max}회 중 {attempt}회)…",
      },
      networkError: {
        retrying: "네트워크에 문제가 있어 다시 시도하는 중…",
        retryingCount:
          "네트워크에 문제가 있어 다시 시도하는 중({max}회 중 {attempt}회)…",
        failed:
          "연결이 끊겨 이 답변을 완료하지 못했습니다. 네트워크를 확인한 후 다시 시도하세요.",
        failedAfterRetries:
          "연결이 끊겼고 {retries}회 다시 시도해도 복구되지 않았습니다. 네트워크를 확인한 후 다시 시도하세요.",
      },
      queuedSubSession: {
        status: "이 하위 세션은 차례를 기다리고 있습니다.",
        hint: "동시에 실행되는 하위 세션이 Octavo 요금제의 한도에 도달했습니다. 다른 하위 세션이 끝나면 자동으로 시작됩니다.",
      },
      queuedRequest: {
        status: "이 답변은 차례를 기다리고 있습니다.",
        hint: "동시에 처리되는 요청이 Octavo 요금제의 한도에 도달했습니다. 다른 요청이 끝나면 자동으로 계속됩니다.",
      },
      awaitingResponse: {
        status: "Pine이 아직 모델 제공업체의 응답을 기다리고 있습니다.",
        hint: "이 메시지가 수십 초가 지나도 사라지지 않으면 네트워크 연결과 모델 제공업체의 서비스 상태를 확인해 보세요.",
      },
      emptyDescription: "질문, 작업, 뜻밖의 영감 무엇이든 시작해 보세요",
      emptyTitle: "불가능에 도전해 보세요",
      loadHistory: "이전 메시지 불러오기",
      loadingHistory: "불러오는 중",
      scrollToBottom: "맨 아래로 스크롤",
      outline: "대화 개요",
      outlineAttachments: "[첨부 파일]",
      outlineInteractive: "[대화형 콘텐츠]",
      outlineEmpty: "메시지를 보내면 내 발언이 여기에 표시됩니다.",
      thinking: "추론",
      thinkingActive: "생각하는 중({duration})",
      thinkingComplete: "{duration} 동안 생각함",
      thinkingCompleteWithoutDuration: "생각함",
      workBlock: {
        failed: "실패",
        steps: "작업 {count}단계 수행함",
        thinking: "생각 중",
        writing: "작성 중",
        preparing: "도구 호출 준비 중",
        working: "작업 중",
        done: "완료",
        thinkingDialogDescription: "이 단계에서 모델이 한 생각 전체",
      },
      thinkingDuration: {
        minutes: "{minutes}분 {seconds}초",
        seconds: "{value}초",
      },
      sessionNotice: {
        finished: "하위 세션 {name} 완료됨",
        failed: "하위 세션 {name} 실패함",
        awaitingApproval: "하위 세션 {name}이(가) 승인을 기다리는 중",
        stopped: "하위 세션 {name}을(를) 중지했습니다",
        untitled: "제목 없음",
      },
      relay: {
        startedBy: "{name}에서 시작됨",
        from: "{name}에서 보냄",
      },
      backgroundTask: {
        completed: "백그라운드 프로세스 {name}이(가) 완료되었습니다",
        failed: "백그라운드 프로세스 {name}이(가) 실패했습니다",
        killed: "백그라운드 프로세스 {name}이(가) 중지되었습니다",
        running: "백그라운드 프로세스 {name}이(가) 실행 중입니다",
      },
      compaction: {
        running: "컨텍스트 압축 중",
        complete: "컨텍스트를 압축했습니다",
        error: "컨텍스트 압축에 실패했습니다",
        aborted: "컨텍스트 압축이 취소되었습니다",
      },
      toolSteps: {
        bash: {
          active: "명령 {count}개 실행 중",
          complete: "명령 {count}개 실행함",
        },
        browser: {
          active: "브라우저 작업 {count}개 사용 중",
          complete: "브라우저 작업 {count}개 사용함",
        },
        computer: {
          active: "컴퓨터 작업 {count}개 사용 중",
          complete: "컴퓨터 작업 {count}개 사용함",
        },
        edit: {
          active: "파일 {count}개 편집 중",
          complete: "파일 {count}개 편집함",
        },
        generic: {
          active: "도구 {count}개 사용 중",
          complete: "도구 {count}개 사용함",
        },
        read: {
          active: "파일 {count}개 읽는 중",
          complete: "파일 {count}개 읽음",
        },
        readMedia: {
          active: "미디어 파일 {count}개 읽는 중",
          complete: "미디어 파일 {count}개 읽음",
        },
        fileSearch: {
          active: "파일을 {count}회 검색 중",
          complete: "파일을 {count}회 검색함",
        },
        search: {
          active: "{count}회 검색 중",
          complete: "{count}회 검색함",
        },
        recall: {
          active: "기록을 {count}회 검색 중",
          complete: "기록을 {count}회 검색함",
        },
        fetch: {
          active: "웹 페이지 {count}개 가져오는 중",
          complete: "웹 페이지 {count}개 가져옴",
        },
        media: {
          active: "이미지 {count}개 생성 중",
          complete: "이미지 {count}개 생성함",
        },
        mcp: {
          active: "MCP 작업 {count}개 실행 중",
          complete: "MCP 작업 {count}개 실행함",
        },
        presentFile: {
          active: "파일 {count}개 표시 중",
          complete: "파일 {count}개 표시함",
        },
        submitArtifact: {
          active: "결과물 {count}회 제출 중",
          complete: "결과물 {count}회 제출함",
        },
        workbenchState: {
          active: "작업대 상태 확인 중",
          complete: "작업대 상태를 확인함",
        },
        workbench: {
          active: "작업대 정리 중",
          complete: "작업대를 정리함",
        },
        automation: {
          active: "자동화 작업 {count}개 실행 중",
          complete: "자동화 작업 {count}개 실행함",
        },
        model: {
          active: "모델 {count}회 조회 중",
          complete: "모델 {count}회 조회함",
        },
        datetime: {
          active: "시간을 {count}회 확인하는 중",
          complete: "시간을 {count}회 확인했습니다",
        },
        orchestrator: {
          active: "지휘 작업 {count}회 실행 중",
          complete: "지휘 작업 {count}회 실행했습니다",
        },
        liveContext: {
          active: "실시간 컨텍스트를 {count}회 사용하는 중",
          complete: "실시간 컨텍스트를 {count}회 사용했습니다",
        },
        memory: {
          active: "메모리를 {count}회 사용하는 중",
          complete: "메모리를 {count}회 사용함",
        },
        mcpConfig: {
          active: "MCP 서버를 {count}회 구성하는 중",
          complete: "MCP 서버를 {count}회 구성함",
        },
        project: {
          active: "프로젝트 작업 {count}개 실행 중",
          complete: "프로젝트 작업 {count}개 실행함",
        },
        session: {
          active: "세션 작업 {count}개 실행 중",
          complete: "세션 작업 {count}개 실행함",
        },
        background: {
          active: "백그라운드 프로세스 {count}개 관리 중",
          complete: "백그라운드 프로세스 {count}개 관리함",
        },
        todo: {
          active: "할 일을 {count}회 업데이트 중",
          complete: "할 일을 {count}회 업데이트함",
        },
        write: {
          active: "파일 {count}개 쓰는 중",
          complete: "파일 {count}개 씀",
        },
        skill: {
          active: "스킬 {count}개 처리 중",
          complete: "스킬 {count}개 처리함",
        },
      },
      automationRun: {
        started: "자동화 실행",
      },
      toolKinds: {
        bash: "명령 실행",
        browser: "브라우저 작업",
        computer: "컴퓨터 작업",
        edit: "편집",
        generic: "도구",
        media: "이미지 생성",
        mcp: "MCP 작업",
        read: "읽기",
        readMedia: "미디어 읽기",
        search: "검색",
        fileSearch: "파일 검색",
        recall: "기록 검색",
        fetch: "웹 가져오기",
        presentFile: "파일 표시",
        submitArtifact: "결과물 제출",
        workbench: "작업대 변경",
        workbenchState: "작업대 상태",
        automation: "자동화 작업",
        model: "모델 조회",
        datetime: "날짜 및 시간",
        orchestrator: "지휘 작업",
        liveContext: "실시간 컨텍스트",
        mcpConfig: "MCP 구성",
        memory: "메모리",
        project: "프로젝트 작업",
        session: "세션 작업",
        background: "백그라운드 프로세스",
        todo: "할 일",
        skill: "스킬",
        write: "쓰기",
      },
      toolParams: {
        invalidUrl: "잘못된 URL",
        searchDomainTypeSuffix: "{value}",
        searchTypes: {
          web: "웹",
          news: "뉴스",
          researchPaper: "연구 논문",
        },
        searchRecency: "최근 {value}",
        searchRecencyUnits: {
          days: "{count}일",
          hours: "{count}시간",
          minutes: "{count}분",
        },
        searchIncludedDomain: "사이트 {value}",
        searchMoreSites: "사이트 {count}개 더",
        searchPage: "{value}페이지",
        fetchMoreUrls: "외 웹 페이지 {count}개",
        fetchHighlights: "하이라이트: {value}",
      },
      toolDetails: {
        reviewHistory: "검토 기록",
        noReviewModel: "승인 모델을 사용할 수 없음",
        reviewKinds: {
          decisions: "Decisions 사전 검토",
          model: "승인 모델",
        },
        reviewOutcomes: {
          allow: "허용",
          deny: "거부",
          needs_user: "사용자 확인 필요",
          fallback: "모델 검토로 전환",
          error: "검토 실패",
        },
        reviewReasons: {
          decisionsAllow:
            "Decisions 1차 심사에서 이 작업이 사용자 권한과 승인 규칙에 맞는다고 판단했습니다.",
          decisionsNeedsUser:
            "Decisions 1차 심사에서 이 작업의 권한과 위험을 확인해 달라고 요청했습니다.",
          decisionsModelReview: "Decisions가 모델의 상세 심사를 요청했습니다.",
          decisionsNoAnswer:
            "Decisions가 이 도구 호출에 유효한 답변을 반환하지 않았습니다.",
          decisionsNoApiKey:
            "Decisions 1차 심사에 사용할 OpenRouter API 키가 없습니다.",
        },
        title: "도구 호출 세부 정보",
        description: "이 도구 호출의 상태, 매개변수, 결과를 확인합니다.",
        status: "실행 상태",
        approval: "승인 상태",
        tool: "도구",
        callId: "호출 ID",
        duration: "소요 시간",
        durationMilliseconds: "{value}ms",
        durationSeconds: "{value}초",
        submittedFiles: "제출한 파일",
        parameters: "LLM 매개변수",
        result: "도구 결과",
        rejectionReason: "거부 사유",
        noParameters: "매개변수 없음",
        noResult: "아직 결과가 없습니다",
        editHunk: "편집 {count}",
        webPage: "페이지",
        webSnippet: "스니펫",
        question: "질문",
        answer: "답변",
        file: "파일",
        line: "줄",
        match: "일치",
        moreResults:
          "결과가 더 있습니다. 에이전트가 이어서 가져올 수 있습니다.",
        format: "형식",
        kind: "종류",
        imageResult: "이미지 결과",
        multipleChoice: "복수 선택",
        embeddedImage: "삽입된 이미지",
        statuses: {
          pending: "대기 중",
          running: "실행 중",
          complete: "완료됨",
          error: "실패",
          reviewing: "자동 승인 진행 중",
          awaitingApproval: "사용자 승인 대기 중",
          autoApprovalDenied: "자동 승인에서 거부됨",
          userApprovalDenied: "사용자가 거부함",
          stopped: "중지됨",
          sandboxDenied: "샌드박스에서 거부됨",
        },
        approvals: {
          awaitingApproval: "사용자 승인 대기 중",
          autoApproved: "자동 승인됨",
          autoDenied: "자동 거부됨",
          userApproved: "사용자가 승인함",
          userDenied: "사용자가 거부함",
          sandboxDenied: "샌드박스에서 거부됨",
        },
      },
      tools: {
        operationSeparator: ": ",
        activateComputerUse: {
          complete: "컴퓨터 사용을 활성화함",
          error: "컴퓨터 사용을 활성화할 수 없습니다",
          running: "컴퓨터 사용 활성화 중",
          awaiting: "컴퓨터 제어를 활성화하기 전에 선택을 기다리는 중",
          denied: "컴퓨터 제어가 활성화되지 않음",
        },
        activatePineOps: {
          complete: "Pine 작업을 활성화함",
          error: "Pine 작업을 활성화할 수 없습니다",
          running: "Pine 작업 활성화 중",
        },
        questionnaire: {
          complete: "질문 {count}개에 대한 답변을 받음",
          error: "질문을 준비할 수 없습니다",
          running: "질문 준비 중",
        },
        presentFile: {
          complete: "표시함: ",
          error: "표시할 수 없음: ",
          running: "표시 중: ",
        },
        submitArtifact: {
          complete: "파일 {count}개 제출함: ",
          completeOne: "파일 제출함: ",
          error: "제출할 수 없음: ",
          partial: "파일 {total}개 중 {count}개 제출함: ",
          partialOne: "파일 {total}개 중 1개 제출함: ",
          running: "파일 {count}개 제출 중: ",
          runningOne: "파일 제출 중: ",
        },
        workbench: {
          state: {
            complete: "작업대 상태를 확인함",
            error: "작업대 상태를 확인할 수 없습니다",
            running: "작업대 상태 확인 중",
          },
          open: {
            complete: "작업대에 {panel}을(를) 표시함",
            error: "작업대에 {panel}을(를) 표시할 수 없습니다",
            running: "작업대에 {panel} 표시 중",
          },
          closeCard: {
            complete: "{panel} 카드를 닫음",
            error: "{panel} 카드를 닫을 수 없습니다",
            running: "{panel} 카드 닫는 중",
          },
          close: {
            complete: "작업대를 닫음",
            error: "작업대를 닫을 수 없습니다",
            running: "작업대 닫는 중",
          },
          arrange: {
            complete:
              "작업대를 정리함: {top}을(를) 위에, {bottom}을(를) 아래에 배치",
            completeSingle: "작업대를 정리하여 {panel}만 표시함",
            error: "작업대를 정리할 수 없습니다",
            running: "작업대 정리 중",
          },
          guide: {
            complete: "“{guide}” 가이드를 열었습니다",
            error: "“{guide}” 가이드를 열 수 없습니다",
            running: "“{guide}” 가이드를 여는 중",
          },
          guideUnknown: {
            complete: "가이드를 열었습니다",
            error: "가이드를 열 수 없습니다",
            running: "가이드를 여는 중",
          },
        },
        automation: {
          activate: {
            running: "자동화 도구 불러오는 중",
            complete: "자동화 도구를 불러왔습니다",
            error: "자동화 도구를 불러오지 못했습니다",
          },
          list: {
            running: "자동화 목록 확인 중",
            complete: "자동화 목록을 확인했습니다",
            error: "자동화 목록을 불러오지 못했습니다",
          },
          get: {
            running: "자동화 읽는 중: ",
            complete: "자동화를 읽었습니다: ",
            error: "자동화를 읽지 못했습니다: ",
          },
          check: {
            running: "자동화 검사 중: ",
            complete: "자동화를 검사했습니다: ",
            error: "자동화를 검사하지 못했습니다: ",
          },
          create: {
            running: "자동화 만드는 중: ",
            complete: "자동화를 만들었습니다: ",
            error: "자동화를 만들지 못했습니다: ",
          },
          update: {
            running: "자동화 업데이트 중: ",
            complete: "자동화를 업데이트했습니다: ",
            error: "자동화를 업데이트하지 못했습니다: ",
          },
          pause: {
            running: "자동화 일시 중지 중: ",
            complete: "자동화를 일시 중지했습니다: ",
            error: "자동화를 일시 중지하지 못했습니다: ",
          },
          resume: {
            running: "자동화 재개 중: ",
            complete: "자동화를 재개했습니다: ",
            error: "자동화를 재개하지 못했습니다: ",
          },
          runNow: {
            running: "자동화 시작 중: ",
            complete: "자동화를 시작했습니다: ",
            error: "자동화를 시작하지 못했습니다: ",
          },
          delete: {
            running: "자동화 삭제 중: ",
            complete: "자동화를 삭제했습니다: ",
            error: "자동화를 삭제하지 못했습니다: ",
          },
          report: {
            running: "실행 결과 보고 중",
            complete: "새 결과를 보고했습니다: ",
            nothing: "새 내용이 없다고 보고했습니다: ",
            error: "실행 결과를 보고하지 못했습니다",
          },
        },
        model: {
          list: {
            running: "사용 가능한 모델 확인 중",
            complete: "사용 가능한 모델을 확인했습니다",
            error: "모델 목록을 불러오지 못했습니다",
          },
        },
        datetime: {
          running: "날짜와 시간을 가져오는 중",
          complete: "날짜와 시간을 가져왔습니다",
          error: "날짜와 시간을 가져오지 못했습니다",
        },
        orchestrator: {
          overview: {
            running: "Pine 상황을 살펴보는 중",
            complete: "Pine 상황을 살펴봤습니다",
            error: "Pine 상황을 살펴보지 못했습니다",
          },
          dispatch: {
            running: "맡기는 중",
            complete: "맡겼습니다",
            error: "맡기지 못했습니다",
          },
          digest: {
            running: "세션 진행 상황을 확인하는 중",
            complete: "세션 진행 상황을 확인했습니다",
            error: "세션 진행 상황을 확인하지 못했습니다",
          },
          watch: {
            running: "세션 지켜보기를 설정하는 중",
            complete: "세션 지켜보기를 설정했습니다",
            error: "세션 지켜보기를 설정하지 못했습니다",
          },
          settings: {
            running: "설정을 확인하는 중",
            complete: "설정을 확인했습니다",
            error: "설정을 확인하지 못했습니다",
          },
          file: {
            running: "WeChat으로 파일 보내는 중",
            complete: "WeChat으로 파일을 보냄",
            error: "파일을 보내지 못함",
          },
          quiet: {
            running: "지금은 알리지 않기로 하는 중",
            complete: "지금은 알리지 않기로 함",
            error: "먼저 답장해야 함",
          },
        },
        liveContext: {
          read: {
            running: "실시간 컨텍스트 기록을 읽는 중",
            complete: "실시간 컨텍스트 기록을 읽었습니다",
            error: "실시간 컨텍스트 기록을 읽지 못했습니다",
          },
          start: {
            running: "실시간 컨텍스트를 시작하는 중",
            complete: "실시간 컨텍스트를 시작했습니다",
            error: "실시간 컨텍스트를 시작하지 못했습니다",
          },
          pause: {
            running: "실시간 컨텍스트를 일시 정지하는 중",
            complete: "실시간 컨텍스트를 일시 정지했습니다",
            error: "실시간 컨텍스트를 일시 정지하지 못했습니다",
          },
          resume: {
            running: "실시간 컨텍스트를 재개하는 중",
            complete: "실시간 컨텍스트를 재개했습니다",
            error: "실시간 컨텍스트를 재개하지 못했습니다",
          },
          stop: {
            running: "실시간 컨텍스트를 중지하는 중",
            complete: "실시간 컨텍스트를 중지했습니다",
            error: "실시간 컨텍스트를 중지하지 못했습니다",
          },
        },
        memory: {
          list: {
            running: "메모리 목록을 확인하는 중",
            complete: "메모리 목록을 확인함",
            error: "메모리 목록을 읽을 수 없음",
          },
          read: {
            running: "메모리 읽는 중: ",
            complete: "메모리 읽음: ",
            error: "메모리를 읽을 수 없음: ",
          },
          save: {
            running: "메모리 저장 중: ",
            complete: "메모리 저장함: ",
            error: "메모리를 저장할 수 없음: ",
          },
          remove: {
            running: "메모리 삭제 중: ",
            complete: "메모리 삭제함: ",
            error: "메모리를 삭제할 수 없음: ",
          },
        },
        mcpConfig: {
          activate: {
            running: "MCP 구성 도구를 불러오는 중",
            complete: "MCP 구성 도구를 불러옴",
            error: "MCP 구성 도구를 불러올 수 없음",
          },
          list: {
            running: "MCP 서버 목록을 확인하는 중",
            complete: "MCP 서버 목록을 확인함",
            error: "MCP 서버 목록을 읽을 수 없음",
          },
          create: {
            running: "MCP 서버 추가 중: ",
            complete: "MCP 서버 추가함: ",
            error: "MCP 서버를 추가할 수 없음: ",
          },
          update: {
            running: "MCP 서버 업데이트 중: ",
            complete: "MCP 서버 업데이트함: ",
            error: "MCP 서버를 업데이트할 수 없음: ",
          },
          enable: {
            running: "MCP 서버 활성화 중: ",
            complete: "MCP 서버 활성화함: ",
            error: "MCP 서버를 활성화할 수 없음: ",
          },
          disable: {
            running: "MCP 서버 비활성화 중: ",
            complete: "MCP 서버 비활성화함: ",
            error: "MCP 서버를 비활성화할 수 없음: ",
          },
          remove: {
            running: "MCP 서버 제거 중: ",
            complete: "MCP 서버 제거함: ",
            error: "MCP 서버를 제거할 수 없음: ",
          },
        },
        project: {
          folderAccess: {
            complete: "접근 허용됨: ",
            error: "접근하지 못함: ",
            running: "접근 요청 중: ",
            unchanged: "접근 권한 확인함: ",
          },
          list: {
            complete: "프로젝트 목록을 확인함",
            error: "프로젝트 목록을 확인할 수 없습니다",
            running: "프로젝트 목록 확인 중",
          },
          teleport: {
            complete: "프로젝트로 이동함: ",
            declined: "프로젝트로 이동하지 않음: ",
            error: "프로젝트로 이동할 수 없음: ",
            running: "프로젝트 이동 요청 중: ",
          },
          create: {
            running: "프로젝트 만드는 중: ",
            complete: "프로젝트 만듦: ",
            declined: "프로젝트를 만들지 않음: ",
            error: "프로젝트를 만들 수 없음: ",
          },
          update: {
            running: "프로젝트 편집 중: ",
            complete: "프로젝트 편집함: ",
            declined: "프로젝트를 편집하지 않음: ",
            error: "프로젝트를 편집할 수 없음: ",
          },
          delete: {
            running: "프로젝트 삭제 중: ",
            complete: "프로젝트 삭제함: ",
            declined: "프로젝트를 삭제하지 않음: ",
            error: "프로젝트를 삭제할 수 없음: ",
          },
        },
        session: {
          search: {
            running: "세션 검색 중: ",
            complete: "세션 검색함: ",
            error: "세션을 검색할 수 없음: ",
          },
          recent: {
            running: "최근 세션 나열 중",
            complete: "최근 세션을 나열함",
            error: "세션을 나열할 수 없음",
          },
          new: {
            running: "세션 시작 중",
            complete: "세션을 시작함. 프로젝트: ",
            declined: "세션을 시작하지 않음",
            error: "세션을 시작할 수 없음",
            model: " ({model})",
          },
          tree: {
            running: "세션 폴더 읽는 중: ",
            complete: "세션 폴더 읽음: ",
            error: "세션 폴더를 읽을 수 없음: ",
          },
          organize: {
            running: "세션 정리 중: ",
            complete: "세션 정리함: ",
            declined: "세션을 정리하지 않음: ",
            error: "세션을 정리할 수 없음: ",
          },
          rename: {
            running: "세션 제목 변경 중: ",
            complete: "세션 제목 변경함: ",
            kept: "세션 제목을 유지함",
            error: "세션 제목을 변경할 수 없음",
          },
          relatives: {
            running: "관련 세션 나열 중",
            complete: "관련 세션 나열함",
            error: "관련 세션을 나열할 수 없음",
          },
          read: {
            running: "세션 읽는 중: ",
            complete: "세션 읽음: ",
            error: "세션을 읽을 수 없음: ",
          },
          send: {
            running: "세션에 메시지 보내는 중: ",
            complete: "세션에 메시지 보냄: ",
            error: "세션에 메시지를 보낼 수 없음: ",
          },
          stop: {
            running: "세션 중지 중: ",
            complete: "세션을 중지함: ",
            idle: "실행 중이 아니어서 중지할 것 없음: ",
            declined: "세션을 중지하지 않음: ",
            error: "세션을 중지할 수 없음: ",
          },
          delete: {
            running: "세션 삭제 중",
            complete: "세션 삭제함: ",
            declined: "세션을 삭제하지 않음",
            error: "세션을 삭제할 수 없음",
          },
        },
        background: {
          run: {
            running: "백그라운드 프로세스 시작 중: ",
            complete: "백그라운드 프로세스를 시작함: ",
            error: "백그라운드 프로세스를 시작할 수 없음: ",
          },
          status: {
            running: "백그라운드 프로세스 확인 중",
            complete: "백그라운드 프로세스를 확인함",
            error: "백그라운드 프로세스를 확인할 수 없습니다",
          },
          logs: {
            running: "출력 읽는 중: ",
            complete: "출력을 읽음: ",
            error: "출력을 읽을 수 없음: ",
          },
          kill: {
            running: "중지하는 중: ",
            complete: "중지함: ",
            error: "중지할 수 없음: ",
          },
        },
        todo: {
          create: { running: "할 일 추가 중: ", complete: "할 일을 추가함: " },
          start: { running: "할 일 시작 중: ", complete: "할 일을 시작함: " },
          complete: {
            running: "할 일 완료 처리 중: ",
            complete: "할 일을 완료함: ",
          },
          reopen: {
            running: "대기 중으로 되돌리는 중: ",
            complete: "대기 중으로 되돌림: ",
          },
          update: {
            running: "할 일 업데이트 중: ",
            complete: "할 일을 업데이트함: ",
          },
          delete: { running: "할 일 삭제 중: ", complete: "할 일을 삭제함: " },
          get: { running: "할 일 읽는 중: ", complete: "할 일을 읽음: " },
          list: {
            running: "할 일 목록 읽는 중",
            complete: "할 일 목록을 읽음",
          },
          clear: { running: "할 일 지우는 중", complete: "할 일을 지움" },
          error: "할 일 변경이 거부됨: ",
        },
        reviewing: "{tool} 검토 중: ",
        writeLines: "({count}줄)",
        denied: "{tool} 거부됨: ",
        awaitingApproval: "이 {tool}에 대한 승인을 기다리는 중: ",
        skillScopes: {
          global: "전역",
          project: "프로젝트",
        },
        skillOperations: {
          activateAuthoring: {
            label: "스킬 작성 활성화",
            complete: "스킬 작성을 활성화함",
            running: "스킬 작성 활성화 중",
            error: "스킬 작성을 활성화할 수 없습니다",
          },
          invoke: {
            label: "스킬 호출",
            complete: "스킬을 호출함",
            running: "스킬 호출 중",
            error: "스킬을 호출할 수 없습니다",
          },
          listResources: {
            label: "스킬 리소스 나열",
            complete: "스킬 리소스를 나열함",
            running: "스킬 리소스 나열 중",
            error: "스킬 리소스를 나열할 수 없습니다",
          },
          readResource: {
            label: "스킬 리소스 읽기",
            complete: "스킬 리소스를 읽음",
            running: "스킬 리소스 읽는 중",
            error: "스킬 리소스를 읽을 수 없습니다",
          },
          create: {
            label: "스킬 만들기",
            complete: "{scope} 스킬을 만듦",
            running: "{scope} 스킬 만드는 중",
            error: "{scope} 스킬을 만들 수 없습니다",
          },
          edit: {
            label: "스킬 편집",
            complete: "{scope} 스킬을 편집함",
            running: "{scope} 스킬 편집 중",
            error: "{scope} 스킬을 편집할 수 없습니다",
          },
          remove: {
            label: "스킬 제거",
            complete: "{scope} 스킬을 제거함",
            running: "{scope} 스킬 제거 중",
            error: "{scope} 스킬을 제거할 수 없습니다",
          },
        },
        mediaOperations: {
          activateMediaGeneration: {
            label: "미디어 생성 활성화",
            complete: "미디어 생성을 활성화함",
            running: "미디어 생성 활성화 중",
            error: "미디어 생성을 활성화할 수 없습니다",
          },
          generateImage: {
            label: "이미지 생성",
            complete: "이미지를 생성함",
            running: "이미지 생성 중",
            error: "이미지를 생성할 수 없습니다",
          },
          generateVideo: {
            saved: "동영상을 저장함",
            pending: "동영상 대기 중",
            inProgress: "동영상 생성 진행 중",
            label: "동영상 생성",
            complete: "동영상 생성을 요청함",
            running: "동영상 생성 중",
            error: "동영상을 생성할 수 없습니다",
          },
          listVideoModels: {
            label: "동영상 모델 확인",
            complete: "동영상 모델을 확인함",
            running: "동영상 모델 확인 중",
            error: "동영상 모델을 확인할 수 없습니다",
          },
          getVideoGeneration: {
            saved: "동영상을 저장함",
            pending: "동영상 대기 중",
            inProgress: "동영상 생성 진행 중",
            label: "동영상 생성 상태 확인",
            complete: "동영상 생성 상태를 확인함",
            running: "동영상 생성 상태 확인 중",
            error: "동영상 생성 상태를 확인할 수 없습니다",
          },
        },
        bash: {
          complete: { before: "실행함: ", after: "" },
          error: { before: "실행하지 못함: ", after: "" },
          running: { before: "실행 중: ", after: "" },
        },
        browser: {
          complete: { before: "브라우저 작업을 사용함: ", after: "" },
          error: { before: "브라우저 작업 실패: ", after: "" },
          running: { before: "브라우저 작업 사용 중: ", after: "" },
        },
        computer: {
          complete: { before: "컴퓨터 작업을 사용함: ", after: "" },
          error: { before: "컴퓨터 작업 실패: ", after: "" },
          running: { before: "컴퓨터 작업 사용 중: ", after: "" },
        },
        computerOperations: {
          screen: "화면",
          requestPermissions: {
            label: "시스템 권한 요청",
            complete: "시스템 권한을 요청함",
            running: "시스템 권한 요청 중",
            error: "시스템 권한을 요청할 수 없습니다",
          },
          installExtension: {
            label: "브라우저 확장 프로그램 설치",
            complete: "브라우저 확장 프로그램을 설치함",
            running: "브라우저 확장 프로그램 설치 중",
            error: "브라우저 확장 프로그램을 설치할 수 없습니다",
          },
          listApps: {
            label: "열려 있는 앱 보기",
            complete: "열려 있는 앱을 확인함",
            running: "열려 있는 앱 확인 중",
            error: "열려 있는 앱을 확인할 수 없습니다",
          },
          getAppState: {
            label: "앱 상태 보기",
            complete: "{app} 앱 상태를 확인함",
            completeNoApp: "앱 상태를 확인함",
            running: "{app} 앱 상태 확인 중",
            runningNoApp: "앱 상태 확인 중",
            error: "{app} 앱 상태를 확인할 수 없습니다",
            errorNoApp: "앱 상태를 확인할 수 없습니다",
          },
          click: {
            label: "인터페이스 요소 클릭",
            complete: "인터페이스에서 {target}을(를) 클릭함",
            completeNoTarget: "인터페이스를 클릭함",
            running: "인터페이스에서 {target} 클릭 중",
            runningNoTarget: "인터페이스 클릭 중",
            error: "인터페이스에서 {target}을(를) 클릭할 수 없습니다",
            errorNoTarget: "인터페이스를 클릭할 수 없습니다",
          },
          typeText: {
            label: "텍스트 입력",
            complete: "텍스트를 입력함",
            running: "텍스트 입력 중",
            error: "텍스트를 입력할 수 없습니다",
          },
          pressKey: {
            label: "키 누르기",
            complete: "키를 누름",
            running: "키 누르는 중",
            error: "키를 누를 수 없습니다",
          },
          scroll: {
            label: "인터페이스 스크롤",
            complete: "인터페이스를 스크롤함",
            running: "인터페이스 스크롤 중",
            error: "인터페이스를 스크롤할 수 없습니다",
          },
          activateApp: {
            label: "앱으로 전환",
            complete: "{app}(으)로 전환함",
            completeNoApp: "앱으로 전환함",
            running: "{app}(으)로 전환 중",
            runningNoApp: "앱으로 전환 중",
            error: "{app}(으)로 전환할 수 없습니다",
            errorNoApp: "앱으로 전환할 수 없습니다",
          },
          screenshot: {
            label: "화면 캡처",
            complete: "{app} 스크린샷을 찍고 검토함",
            completeNoApp: "스크린샷을 찍고 검토함",
            running: "{app} 스크린샷을 찍고 검토하는 중",
            runningNoApp: "스크린샷을 찍고 검토하는 중",
            error: "{app} 스크린샷을 찍을 수 없습니다",
            errorNoApp: "스크린샷을 찍고 검토할 수 없습니다",
          },
          listDisplays: {
            label: "디스플레이 보기",
            complete: "디스플레이를 확인함",
            running: "디스플레이 확인 중",
            error: "디스플레이를 확인할 수 없습니다",
          },
          rightClick: {
            label: "인터페이스 요소 마우스 오른쪽 클릭",
            complete: "인터페이스 요소를 마우스 오른쪽 클릭함",
            running: "인터페이스 요소를 마우스 오른쪽 클릭하는 중",
            error: "인터페이스 요소를 마우스 오른쪽 클릭할 수 없습니다",
          },
          drag: {
            label: "인터페이스 요소 드래그",
            complete: "인터페이스 요소를 드래그함",
            running: "인터페이스 요소 드래그 중",
            error: "인터페이스 요소를 드래그할 수 없습니다",
          },
          setValue: {
            label: "필드 값 설정",
            complete: "필드 값을 설정함",
            running: "필드 값 설정 중",
            error: "필드 값을 설정할 수 없습니다",
          },
          browserOpenTab: {
            label: "브라우저 탭 열기",
            complete: "브라우저 탭을 엶",
            running: "브라우저 탭 여는 중",
            error: "브라우저 탭을 열 수 없습니다",
          },
          browserListTabs: {
            label: "브라우저 탭 보기",
            complete: "브라우저 탭을 확인함",
            running: "브라우저 탭 확인 중",
            error: "브라우저 탭을 확인할 수 없습니다",
          },
          browserUseTab: {
            label: "브라우저 탭 사용",
            complete: "브라우저 탭을 사용함",
            running: "브라우저 탭 사용 중",
            error: "브라우저 탭을 사용할 수 없습니다",
          },
          browserReleaseTab: {
            label: "브라우저 탭 해제",
            complete: "브라우저 탭을 해제함",
            running: "브라우저 탭 해제 중",
            error: "브라우저 탭을 해제할 수 없습니다",
          },
          browserSelectTab: {
            label: "브라우저 탭 전환",
            complete: "브라우저 탭을 전환함",
            running: "브라우저 탭 전환 중",
            error: "브라우저 탭을 전환할 수 없습니다",
          },
          browserCloseTab: {
            label: "브라우저 탭 닫기",
            complete: "브라우저 탭을 닫음",
            running: "브라우저 탭 닫는 중",
            error: "브라우저 탭을 닫을 수 없습니다",
          },
          browserSnapshot: {
            label: "웹 페이지 보기",
            complete: "웹 페이지 {target}을(를) 확인함",
            completeNoTarget: "웹 페이지를 확인함",
            running: "웹 페이지 {target} 확인 중",
            runningNoTarget: "웹 페이지 확인 중",
            error: "웹 페이지 {target}을(를) 확인할 수 없습니다",
            errorNoTarget: "웹 페이지를 확인할 수 없습니다",
          },
          browserClick: {
            label: "웹 페이지 요소 클릭",
            complete: "웹 페이지 요소를 클릭함",
            running: "웹 페이지 요소 클릭 중",
            error: "웹 페이지 요소를 클릭할 수 없습니다",
          },
          browserType: {
            label: "웹 페이지에 입력",
            complete: "웹 페이지에 입력함",
            running: "웹 페이지에 입력 중",
            error: "웹 페이지에 입력할 수 없습니다",
          },
          browserPressKey: {
            label: "웹 페이지에서 키 누르기",
            complete: "웹 페이지에서 키를 누름",
            running: "웹 페이지에서 키 누르는 중",
            error: "웹 페이지에서 키를 누를 수 없습니다",
          },
          browserCloseAllTabs: {
            label: "모든 브라우저 탭 닫기",
            complete: "모든 브라우저 탭을 닫음",
            running: "모든 브라우저 탭 닫는 중",
            error: "모든 브라우저 탭을 닫을 수 없습니다",
          },
          browserNavigate: {
            label: "웹 페이지로 이동",
            complete: "웹 페이지로 이동함",
            running: "웹 페이지로 이동 중",
            error: "웹 페이지로 이동할 수 없습니다",
          },
          zoom: {
            label: "인터페이스 확대",
            complete: "인터페이스를 확대함",
            running: "인터페이스 확대 중",
            error: "인터페이스를 확대할 수 없습니다",
          },
          hover: {
            label: "요소 위에 마우스 올리기",
            complete: "요소 위에 마우스를 올림",
            running: "요소 위에 마우스 올리는 중",
            error: "요소 위에 마우스를 올릴 수 없습니다",
          },
          wait: {
            label: "인터페이스 대기",
            complete: "인터페이스를 기다림",
            running: "인터페이스 기다리는 중",
            error: "인터페이스를 기다릴 수 없습니다",
          },
          selectText: {
            label: "텍스트 선택",
            complete: "텍스트를 선택함",
            running: "텍스트 선택 중",
            error: "텍스트를 선택할 수 없습니다",
          },
        },
        edit: {
          complete: { before: "편집함: ", after: "" },
          error: { before: "편집할 수 없음: ", after: "" },
          running: { before: "편집 중: ", after: "" },
        },
        generic: {
          complete: { before: "사용함: ", after: "" },
          error: { before: "실패: ", after: "" },
          running: { before: "사용 중: ", after: "" },
        },
        mcp: {
          complete: "MCP {operation}을(를) 실행함",
          error: "MCP {operation} 실패",
          running: "MCP {operation} 실행 중",
          operations: {
            call: "도구 호출",
            search: "도구 검색",
            connect: "서버 연결",
            describe: "도구 조회",
            instructions: "지침 조회",
            action: "작업",
            script: "스크립트",
            status: "상태 확인",
          },
        },
        read: {
          complete: { before: "읽음: ", after: "" },
          error: { before: "읽을 수 없음: ", after: "" },
          running: { before: "읽는 중: ", after: "" },
        },
        readMedia: {
          frames: "프레임 {count}개",
          audio: {
            label: "오디오 읽기",
            complete: { before: "오디오 읽음: ", after: "" },
            error: { before: "오디오 읽을 수 없음: ", after: "" },
            running: { before: "오디오 읽는 중: ", after: "" },
          },
          video: {
            label: "동영상 읽기",
            complete: { before: "동영상 읽음: ", after: "" },
            error: { before: "동영상 읽을 수 없음: ", after: "" },
            running: { before: "동영상 읽는 중: ", after: "" },
          },
          file: {
            label: "미디어 읽기",
            complete: { before: "미디어 읽음: ", after: "" },
            error: { before: "미디어 읽을 수 없음: ", after: "" },
            running: { before: "미디어 읽는 중: ", after: "" },
          },
        },
        fileSearch: {
          find: {
            running: { before: "파일 찾는 중: ", after: "" },
            complete: { before: "파일 찾음: ", after: "" },
            error: { before: "파일을 찾을 수 없음: ", after: "" },
          },
          grep: {
            running: { before: "내용 검색 중: ", after: "" },
            complete: { before: "내용 검색함: ", after: "" },
            error: { before: "내용을 검색할 수 없음: ", after: "" },
          },
          found: " · {count}개 찾음",
          none: " · 결과 없음",
        },
        search: {
          complete: { before: "검색함: ", after: "" },
          error: { before: "검색할 수 없음: ", after: "" },
          running: { before: "검색 중: ", after: "" },
        },
        recall: {
          complete: { before: "기록을 검색함: ", after: "" },
          error: { before: "기록을 검색할 수 없음: ", after: "" },
          running: { before: "기록 검색 중: ", after: "" },
        },
        recallTargets: {
          recent: "최근 항목",
          touched: "변경된 파일",
        },
        fetch: {
          complete: { before: "가져옴: ", after: "" },
          error: { before: "가져올 수 없음: ", after: "" },
          running: { before: "가져오는 중: ", after: "" },
        },
        write: {
          complete: { before: "씀: ", after: "" },
          error: { before: "쓸 수 없음: ", after: "" },
          running: { before: "쓰는 중: ", after: "" },
        },
      },
    },
    files: {
      open: "열기",
      reveal: "파일 관리자에서 보기",
      copyPath: "경로 복사",
      newFolder: "새 폴더",
      rename: "이름 변경",
      trash: "휴지통으로 이동",
      refresh: "새로고침",
      name: "이름",
      nameDescription: "파일 또는 폴더 이름을 입력하세요.",
      trashDescription: "'{name}'을(를) 시스템 휴지통으로 이동할까요?",
      operationFailed: "파일 작업에 실패했습니다",
      loading: "불러오는 중",
      emptyTitle: "접근 가능한 폴더가 없습니다",
      emptyDescription: "프로젝트 설정에서 폴더를 추가하세요.",
    },
  },
  assistant: {
    name: "지휘자",
    emptyTitle: "어떤 일을 맡길까요?",
    emptyDescription:
      "지휘자가 알맞은 프로젝트의 세션에 작업을 맡기고 진행 상황을 챙깁니다. 끝나거나 결정이 필요하면 여기에서 알려 드립니다.",
    placeholder: "동료에게 부탁하듯 작업을 설명해 주세요…",
    targetDescription: "작업을 알맞은 프로젝트에 맡깁니다",
    clear: {
      action: "대화 지우기",
      title: "지휘자의 대화를 지울까요?",
      description:
        "메시지가 지워지고, 다음 메시지부터 새 대화가 시작됩니다. 지휘자가 맡긴 세션은 그대로 남지만 더 이상 여기로 보고하지 않습니다. ‘메모리’의 메모는 유지됩니다.",
      confirm: "지우기",
    },
    source: {
      desktop: "데스크톱에서",
      wechat: "WeChat에서",
    },
    typing: "입력 중…",
    thinking: "생각하는 중",
  },
  quickComposer: {
    permission: {
      screen: "Pine이 현재 사용 중인 앱의 창을 캡처하도록 허용",
      accessibility:
        "Pine이 현재 사용 중인 앱의 창 제목과 선택한 텍스트를 읽도록 허용",
      both: "Pine이 현재 사용 중인 앱을 캡처하고 선택한 텍스트를 읽도록 허용",
    },
    openSettings: "설정 열기",
  },
  agentDefaults: {
    title: "새 기본 설정이 있습니다",
    description:
      "Aldine이 Pine의 기본 설정을 업데이트했습니다. 아래 항목은 직접 변경하셨으므로 지금 설정이 그대로 유지되고 있습니다. 새 기본값을 적용하면 이후 업데이트도 따릅니다.",
    now: "현재:",
    new: "새 설정:",
    on: "켜짐",
    off: "꺼짐",
    keep: "내 설정 유지",
    use: "새 기본값 적용",
    failed: "선택을 저장하지 못했습니다",
  },
  octavoLineup: {
    title: "Octavo 변경 사항",
    description:
      "아래 모델이나 기본 설정이 바뀌었습니다. Octavo를 따르는 항목은 이미 전환되었습니다.",
    descriptionModels: "Octavo에서 사용할 수 있는 모델이 바뀌었습니다.",
    chat: "채팅 모델",
    models: "사용 가능한 모델",
    removed: "삭제됨:",
    added: "추가됨:",
    gone: "제공 종료",
    kept: "지금도 {model} 모델을 사용 중입니다",
    keptFor: "{work}: 지금도 {model} 모델을 사용 중입니다",
  },
  deviceLinks: {
    retry: "다시 시도",
    menu: { usage: "요금제 및 사용량", devices: "내 기기" },
    settings: {
      description:
        "같은 Aldine Account에 로그인한 다른 기기의 Pine을 코드 없이 엽니다.",
      show: "기기 보기",
    },
    dialog: {
      title: "내 기기",
      description:
        "내 Aldine Account에 로그인한 기기입니다. 기기를 열면 그 기기의 Pine을 여기 창에서 사용할 수 있습니다.",
      signInTitle: "로그인하면 내 기기가 표시됩니다",
      signInDescription:
        "각 기기의 Pine에서 같은 Aldine Account에 로그인하면 여기에 표시됩니다.",
      failed: "기기를 불러오지 못했습니다. 연결을 확인하고 다시 시도하세요.",
      notListed:
        "이 컴퓨터가 내 기기에서 제거되었습니다. 다시 추가하려면 다시 로그인하거나 여기에서 'Aldine을 통한 원격 제어'를 켜세요.",
      empty:
        "아직 다른 기기가 없습니다. 다른 기기의 Pine에서 같은 Aldine Account에 로그인하고 'Aldine을 통한 원격 제어'를 켜세요.",
    },
    device: {
      thisDevice: "이 기기",
      lastSeenAt: "마지막 접속 {date}",
      remoteOff: "그 기기에서 원격 제어가 꺼져 있습니다",
      browser: "브라우저",
      open: "열기",
      remove: "제거",
      removeTitle: "'{name}'을(를) 제거할까요?",
      removeDescription:
        "내 기기들과 연결이 끊기고 목록에서 사라집니다. 되돌리려면 그 기기의 Pine에서 Aldine Account에 다시 로그인하거나 'Aldine을 통한 원격 제어'를 켜세요.",
    },
    request: {
      title: "'{name}'이(가) 이 Pine을 사용하도록 허용할까요?",
      description:
        "이 기기는 같은 Aldine Account에 로그인되어 있습니다. 허용하면 이 Pine에서 내가 할 수 있는 모든 일을 할 수 있습니다. 내 기기이고 같은 숫자가 표시될 때만 허용하세요:",
      allow: "허용",
      deny: "허용 안 함",
    },
    window: {
      waking: {
        title: "Pine 클라우드를 깨우는 중",
        description:
          "사용하지 않을 때는 절전 상태가 됩니다. 깨우는 데 시간이 조금 걸릴 수 있습니다.",
      },
      connecting: { title: "연결 중", description: "이 기기를 찾고 있습니다." },
      confirming: {
        title: "다른 기기에서 허용하세요",
        description:
          "그 기기의 Pine이 이 컴퓨터를 허용할지 묻고 있습니다. 같은 숫자가 표시되는지 확인하세요.",
      },
      problems: {
        network: {
          title: "연결 없음",
          description:
            "이 컴퓨터의 인터넷 연결을 확인하세요. Pine이 계속 시도합니다.",
        },
        offline: {
          title: "그 기기에서 Pine이 실행 중이 아닙니다",
          description:
            "그 기기에서 Pine을 열고 절전 모드로 들어가지 않게 하세요. 연결할 수 있게 되면 이 창이 자동으로 연결됩니다.",
        },
        "remote-off": {
          title: "그 기기에서 원격 제어가 꺼져 있습니다",
          description:
            "그 기기의 Pine에서 설정 › 원격 제어의 'Aldine을 통한 원격 제어'를 켜세요.",
        },
        busy: {
          title: "상대 기기가 다른 요청을 처리하고 있습니다",
          description:
            "다른 기기를 확인하고 있거나 짧은 시간에 요청이 너무 많았습니다. 그 기기에서 요청에 답하거나 몇 분 뒤에 다시 시도하세요.",
        },
        declined: {
          title: "허용되지 않음",
          description:
            "다른 기기에서 요청을 거부했거나 아무도 응답하지 않았습니다.",
        },
        unavailable: {
          title: "그 기기에서 브라우저 접속이 꺼져 있습니다",
          description:
            "그 기기의 Pine에서 설정 › 원격 제어의 '브라우저 접속'을 켜세요.",
        },
        outdated: {
          title: "그 기기의 Pine이 오래되었습니다",
          description: "그 기기의 Pine을 업데이트한 다음 다시 연결하세요.",
        },
        "signed-out": {
          title: "그 기기에서 로그아웃됨",
          description: "그 기기의 Pine에서 같은 Aldine Account에 로그인하세요.",
        },
        "not-signed-in": {
          title: "로그인하지 않음",
          description:
            "이 컴퓨터의 Pine에서 Aldine Account에 로그인한 다음 다시 시도하세요.",
        },
        removed: {
          title: "이 기기는 제거되었습니다",
          description:
            "그 기기 또는 이 컴퓨터가 더 이상 내 계정에 없습니다. 제거된 쪽의 Pine에서 다시 로그인하거나 'Aldine을 통한 원격 제어'를 켜세요.",
        },
        "not-allowed": {
          title: "Pine 클라우드를 사용할 수 없음",
          description: "이 계정은 Pine 클라우드를 사용할 수 없습니다.",
        },
        "used-up": {
          title: "Octavo 사용 한도 소진",
          description:
            "Pine 클라우드가 작업을 저장하고 중지되었습니다. 한도가 갱신되면 다시 사용할 수 있습니다.",
        },
        "not-started": {
          title: "Pine 클라우드를 시작하지 못함",
          description: "작업은 저장되었습니다. 잠시 후 다시 시도하세요.",
        },
        failed: {
          title: "연결할 수 없음",
          description:
            "두 기기가 서로 연결되지 못했습니다. Pine이 계속 시도합니다.",
        },
      },
    },
    errors: {
      open: "이 기기를 열 수 없습니다",
      remove: "이 기기를 제거할 수 없습니다",
      answer: "요청에 응답할 수 없습니다",
    },
  },
  users: {
    title: "누가 Pine을 사용하나요?",
    add: "사용자 추가",
    remember: "이 컴퓨터에서 선택 기억하기",
    fallbackName: "나",
    name: "이름",
    avatar: "아바타",
    initial: "첫 글자",
    color: "색상",
    colors: {
      green: "초록",
      blue: "파랑",
      violet: "보라",
      rose: "로즈",
      amber: "호박색",
      teal: "청록",
      orange: "주황",
      slate: "슬레이트",
    },
    addTitle: "사용자 추가",
    addDescription: "새 사용자는 자신만의 대화, 프로젝트, 메모리로 시작합니다.",
    editTitle: "사용자 편집",
    copyConnections: "내 모델 연결 복사",
    copyConnectionsHint:
      "API 키, 로그인, 모델 선택을 복사해 줍니다. 그 밖의 것은 복사하지 않습니다.",
    create: "사용자 추가",
    save: "저장",
    errors: {
      "duplicate-name": "다른 사용자가 이미 이 이름을 사용하고 있습니다.",
      damaged: "Pine이 사용자 목록을 읽을 수 없어 변경하지 않습니다.",
      "trash-failed":
        "사용자 폴더를 휴지통으로 옮길 수 없어 아무것도 삭제하지 않았습니다.",
      protected: "이 사용자는 삭제할 수 없습니다.",
      generic: "변경 사항을 저장할 수 없습니다.",
    },
    settings: {
      description:
        "이 컴퓨터를 함께 쓰는 사람마다 자신만의 Pine을 가질 수 있습니다. 대화, 프로젝트, 메모리, 모델 연결이 따로 관리됩니다.",
      notSecure:
        "사용자에게는 비밀번호가 없습니다. 이 컴퓨터 계정을 쓸 수 있는 사람은 누구나 모든 사용자를 열 수 있으므로, 서로 섞이지 않게 할 뿐 비공개는 아닙니다.",
      current: "현재",
      switch: "이 사용자로 전환",
      delete: "사용자 삭제",
      deleteTitle: "{name}을(를) 삭제할까요?",
      deleteDescription:
        "대화, 프로젝트, 메모리, 모델 연결이 휴지통으로 이동합니다. 프로젝트 폴더의 파일은 건드리지 않습니다.",
      askAtLaunch: "Pine을 열 때 누가 사용하는지 묻기",
      askAtLaunchHint: "끄면 마지막으로 사용한 사용자로 열립니다.",
      background:
        "자동화와 WeChat 원격은 지금 Pine을 쓰는 사람의 것만 실행됩니다. 다른 사람의 것은 그 사람이 다음에 Pine을 열 때 이어서 실행됩니다.",
      actions: "{name} 작업",
    },
    switcher: {
      label: "사용자 전환",
      manage: "사용자 관리…",
      current: "{name}(으)로 사용 중",
    },
  },
  webSignIn: {
    title: "Pine에 로그인",
    description: "원격 제어 비밀번호를 입력하세요.",
    password: "비밀번호",
    submit: "계속",
    signingIn: "로그인 중…",
    "wrong-password": "비밀번호가 올바르지 않습니다.",
    locked: "시도 횟수가 너무 많습니다. {seconds}초 후에 다시 시도하세요.",
    unavailable: "Pine에 연결할 수 없습니다. Pine이 실행 중인지 확인하세요.",
  },
  errors: {
    assistantOpen: {
      title: "지휘자를 열 수 없습니다",
      description: "잠시 후 다시 시도해 주세요.",
    },
    skills: {
      title: "스킬을 업데이트할 수 없습니다",
      description:
        "스킬 이름과 SKILL.md 프런트매터를 확인한 후 다시 시도하세요",
    },
    customModel: {
      title: "사용자 지정 모델을 추가할 수 없습니다",
      description: "엔드포인트와 모델 설정을 확인한 후 다시 시도하세요",
    },
    customProvider: {
      title: "사용자 지정 제공자를 업데이트할 수 없습니다",
      description: "제공자 엔드포인트를 확인한 후 다시 시도하세요",
    },
    customDelete: {
      title: "사용자 지정 구성을 삭제할 수 없습니다",
      description:
        "사용자 지정 제공자 또는 모델이 삭제되지 않았습니다. 다시 시도하세요",
    },
    modelMetadata: {
      title: "모델 메타데이터를 자동으로 채울 수 없습니다",
      description:
        "모델 ID를 확인하거나 전체 제공자/모델 ID를 입력한 후 다시 시도하세요",
    },
    contextCompaction: {
      title: "컨텍스트를 압축할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    autoApprovalSettings: {
      title: "자동 승인 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    contextCompactionStrategy: {
      title: "컨텍스트 압축 전략을 업데이트할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    contextCompactionRoute: {
      title: "컨텍스트 압축 방식을 업데이트할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    remoteControl: {
      loadTitle: "원격 제어 설정을 불러올 수 없습니다",
      saveTitle: "브라우저 접속을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
      portInUse:
        "포트 {port}은(는) 이미 사용 중입니다. 다른 포트를 선택하세요.",
      passwordTitle: "접속 비밀번호를 저장할 수 없습니다",
      signOutTitle: "브라우저를 로그아웃할 수 없습니다",
    },
    relayRemote: {
      loadTitle: "원격 제어 설정을 불러올 수 없습니다",
      saveTitle: "원격 제어를 업데이트할 수 없습니다",
      pairTitle: "페어링 코드를 만들 수 없습니다",
      deviceTitle: "이 기기를 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    piProviders: {
      loadTitle: "Pi 제공자를 불러올 수 없습니다",
      saveTitle: "Pi 제공자를 업데이트할 수 없습니다",
      description: "잠시 후 다시 시도하세요.",
    },
    desktopSwitches: {
      loadTitle: "이 설정을 불러올 수 없습니다",
      saveTitle: "이 설정을 업데이트할 수 없습니다",
      description: "잠시 후 다시 시도하세요.",
    },
    remoteKeepAwake: {
      loadTitle: "잠자기 방지 설정을 불러올 수 없습니다",
      saveTitle: "잠자기 방지 설정을 업데이트할 수 없습니다",
      description: "잠시 후 다시 시도하세요.",
    },
    wechatRemote: {
      loadTitle: "WeChat 설정을 불러올 수 없습니다",
      saveTitle: "WeChat 설정을 업데이트할 수 없습니다",
      connectTitle: "WeChat을 연결할 수 없습니다",
      codeTitle: "코드를 제출할 수 없습니다",
      disconnectTitle: "WeChat 연결을 해제할 수 없습니다",
      description: "잠시 후 다시 시도하세요.",
    },
    quickComposer: {
      title: "빠른 입력창 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    runInBackground: {
      title: "백그라운드 실행 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도해 주세요.",
    },
    approximateLocation: {
      title: "대략적인 위치 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    quickComposerShortcutTaken: {
      title: "단축키를 사용할 수 없습니다",
      description:
        "다른 앱에서 이미 {shortcut}을(를) 사용 중입니다. 해당 앱을 종료하거나 단축키를 변경한 후 다시 시도하세요.",
    },
    completionSignal: {
      title: "완료 알림 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    attentionNotifications: {
      title: "승인 및 질문 알림 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    diagnosticLogging: {
      title: "진단 로그 설정을 업데이트할 수 없습니다",
      description: "나중에 다시 시도하세요.",
    },
    defaultModel: {
      title: "기본 모델을 업데이트할 수 없습니다",
      description: "모델 제공업체를 확인한 후 다시 시도하세요",
    },
    utilityModel: {
      title: "유틸리티 모델을 업데이트할 수 없습니다",
      description: "모델 제공자를 확인한 후 다시 시도하세요",
    },
    approvalModel: {
      title: "승인 검토 모델을 업데이트할 수 없습니다",
      description: "모델 제공자를 확인한 후 다시 시도하세요",
    },
    promptRewriteModel: {
      title: "프롬프트 최적화 모델을 업데이트할 수 없습니다",
      description: "모델 제공업체를 확인한 뒤 다시 시도하세요",
    },
    liveTranslationModel: {
      title: "실시간 번역 모델을 업데이트할 수 없습니다",
      description: "모델 제공업체를 확인한 뒤 다시 시도하세요",
    },
    imageModel: {
      title: "이미지 모델을 업데이트할 수 없습니다",
      description: "제공자 로그인 상태를 확인한 후 다시 시도하세요",
    },
    videoModel: {
      title: "동영상 모델을 업데이트할 수 없습니다",
      description: "제공자 로그인 상태를 확인한 후 다시 시도하세요",
    },
    providerDisconnect: {
      title: "제공자 연결을 해제할 수 없습니다",
      description: "자격 증명이 삭제되지 않았습니다. 잠시 후 다시 시도하세요",
    },
    webService: {
      title: "웹 검색 설정을 저장할 수 없습니다",
      description:
        "시스템 보안 자격 증명 저장소를 사용할 수 있는지 확인한 후 다시 시도하세요",
    },
    userProfile: {
      title: "사용자 프로필을 저장할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    modelCatalogRefresh: {
      title: "모델 카탈로그를 새로고침할 수 없습니다",
      description: "네트워크 연결을 확인한 후 다시 시도하세요",
    },
    projectList: {
      title: "프로젝트를 불러올 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    projectClose: {
      title: "프로젝트를 닫을 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    projectCreate: {
      title: "프로젝트를 만들 수 없습니다",
      description: "이름과 폴더를 확인한 후 다시 시도하세요",
    },
    projectUpdate: {
      title: "프로젝트를 업데이트할 수 없습니다",
      description: "선택한 폴더에 접근할 수 있는지 확인하세요",
    },
    projectOpen: {
      title: "프로젝트를 열 수 없습니다",
      description: "기본 폴더가 이동되었거나 사용할 수 없게 되었을 수 있습니다",
    },
    projectDelete: {
      title: "프로젝트를 삭제할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    sessionSearch: {
      title: "세션을 검색할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    sessionResume: {
      title: "세션을 열 수 없습니다",
      description: "세션이 이동되었거나 삭제되었을 수 있습니다",
    },
    sessionHistory: {
      title: "이전 메시지를 불러올 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    sessionPrompt: {
      title: "메시지를 보낼 수 없습니다",
      description: "모델 설정과 인증을 확인한 후 다시 시도하세요",
    },
    sessionAbort: {
      title: "응답을 중지할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    sessionDelete: {
      title: "대화를 삭제할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    sessionRename: {
      title: "대화 이름을 변경할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    sessionFork: {
      title: "대화를 복제할 수 없습니다",
      description: "사본이 만들어지지 않았습니다. 다시 시도하세요.",
    },
    sessionPin: {
      title: "고정 상태를 변경할 수 없습니다",
      description: "잠시 후 다시 시도하세요",
    },
    projectFiles: {
      title: "파일을 읽을 수 없습니다",
      description: "프로젝트 폴더에 접근할 수 있는지 확인하세요",
    },
  },
  automations: {
    editor: {
      create: "정의 직접 작성",
      edit: "정의 편집",
      newTitle: "새 자동화",
      editTitle: "'{name}' 편집",
      description:
        "자동화 정의를 JSON으로 작성합니다. 여기서 저장하면 승인한 것으로 간주됩니다.",
      definition: "정의",
      definitionHelp:
        "Pine이 자동화를 작성할 때와 같은 형식입니다. 저장하기 전에 확인으로 동작을 볼 수 있습니다.",
      invalidJson: "정의는 JSON 객체여야 합니다.",
      check: "확인",
      save: "저장",
      saved: "자동화를 저장했습니다",
      dryRun: "시험 실행 결과",
    },
    title: "자동화",
    description:
      "정해진 시간, 파일 변경, 웹사이트 업데이트에 맞춰 Pine이 스스로 하는 작업입니다. 대화에서 Pine에게 요청해 만드세요.",
    backgroundNotice:
      "자동화는 Pine이 열려 있을 때만 실행됩니다. 창을 닫은 뒤에도 계속하려면 환경설정에서 백그라운드 실행을 켜세요.",
    started: "실행을 시작했습니다",
    enabled: "사용",
    runNow: "지금 실행",
    instructions: "지시",
    orchestrator: "지휘자에게 알리기",
    orchestratorDescription:
      "실행할 때마다 결과를 지휘자에게 전하고, 알릴 만할 때 지휘자가 알려 줍니다.",
    refresh: "새로고침",
    showNothingRuns: "새 내용이 없는 실행도 표시",
    markAllRead: "모두 읽음으로 표시",
    unread: "읽지 않음",
    noRuns: "아직 활동이 없습니다",
    empty: "아직 자동화가 없습니다",
    emptyHint:
      "대화에서 원하는 작업을 설명하세요. 예: “평일 9시에 Reports의 새 파일을 요약해 줘”.",
    next: "다음 {time}",
    deleteTitle: "이 자동화를 삭제할까요?",
    deleteDescription:
      "“{name}”과 실행 기록이 삭제됩니다. 만들어진 파일은 그대로 남습니다.",
    tabs: {
      activity: "활동",
      automations: "자동화",
      secrets: "시크릿",
    },
    status: {
      running: "실행 중",
      findings: "발견함",
      nothing: "새 내용 없음",
      failed: "실패",
      interrupted: "중단됨",
      skipped: "건너뜀",
    },
    state: {
      active: "켜짐",
      disabled: "꺼짐",
      paused: "일시 중지됨",
    },
    trigger: {
      schedule: "일정",
      folder: "폴더 변경",
      system: "시스템 이벤트",
      script: "웹사이트·피드 확인",
      manual: "수동",
      batch: "여러 트리거",
    },
    pause: {
      failures: "{count}회 연속 실패하여 일시 중지했습니다.",
      "script-failures": "확인이 {count}회 연속 실패하여 일시 중지했습니다.",
      permission:
        "프로젝트 권한이 더 이상 허용하지 않아 일시 중지했습니다({detail}).",
      secret: "시크릿 {secret}이(가) 삭제되어 일시 중지했습니다.",
    },
    run: {
      noSession:
        "이 실행에는 대화가 없습니다. 에이전트가 시작되기 전에 멈췄습니다.",
    },
    secrets: {
      description:
        "API 토큰처럼 자동화가 사용하는 값입니다. 이 컴퓨터에 암호화되어 저장되고, 이름을 지정한 자동화에만 전달되며, 에이전트가 읽는 내용에서는 가려집니다.",
      noValue: "값 없음",
      usedBy: "{names}에서 사용",
      setValue: "값 설정",
      name: "이름",
      descriptionLabel: "설명",
      value: "값",
      short: "{count}자 미만의 값은 결과에서 확실히 가릴 수 없습니다.",
      add: "시크릿 추가",
      desktopOnly: "시크릿은 이 컴퓨터의 Pine에서만 바꿀 수 있습니다.",
    },
    approval: {
      title: {
        create: "새 자동화",
        update: "자동화 변경",
        enable: "자동화 켜기",
        delete: "자동화 삭제",
      },
      description:
        "{project}의 에이전트가 요청했습니다. 아래 권한 안에서 무인으로 실행됩니다.",
      explanationNote:
        "승인 모델이 작성한 요약입니다. 아래 세부 정보가 기준입니다.",
      showScript: "확인 스크립트 보기",
      hideScript: "확인 스크립트 숨기기",
      reject: "거부",
      approve: {
        create: "승인",
        update: "변경 승인",
        enable: "켜기",
        delete: "삭제",
      },
      viaWeChat: "WeChat에서 요청함",
      desktopOnly: "실행할 컴퓨터의 Pine에서 승인하세요.",
    },
    warnings: {
      "script-read-and-network":
        "확인 스크립트가 파일을 읽고 인터넷에도 접근할 수 있습니다.",
      "secret-network": "저장된 시크릿을 인터넷으로 보냅니다.",
      "folder-overlaps-write": "감시하는 폴더에 씁니다.",
      "after-external-content":
        "에이전트가 웹이나 도구 내용을 읽은 뒤 제안한 자동화입니다.",
      "privileged-tools":
        "샌드박스 밖의 셸을 사용할 수 있습니다(호출마다 검토됨).",
      networkExecution: "실행하는 명령이 {hosts}에 접근할 수 있습니다.",
      mcpOutsideSandbox:
        "사용하는 MCP 서버({servers})는 샌드박스 밖에서 실행되며 자체적으로 파일과 인터넷에 접근할 수 있습니다. 목록에 있는 도구만 호출할 수 있습니다.",
    },
    facts: {
      missing: "없음",
      localTime: "현지 시간",
      schedule: "{rule} ({zone})",
      folder: "{folder}에서 {include}와 일치하는 파일: {events}",
      change: {
        added: "추가",
        changed: "변경",
        removed: "삭제",
      },
      system: {
        resume: "컴퓨터가 깨어날 때",
        unlock: "화면 잠금을 해제할 때",
        "app-start": "Pine이 시작될 때",
        idle: "{minutes}분 동안 유휴 상태일 때",
      },
      window: "{from}~{to} 사이",
      oncePer: {
        day: "하루 한 번",
        week: "일주일에 한 번",
      },
      script: "{every}마다 확인, 접속 대상 {hosts}",
      none: "없음",
      manual: "직접 시작할 때만",
      triggers: "실행 시점",
      read: "읽기",
      write: "쓰기",
      network: "인터넷",
      tools: "도구",
      secrets: "시크릿",
      skills: "스킬",
      outputs: "결과 위치",
      limits: "한도",
      limitValues: "하루 최대 {runs}회, 회당 {minutes}분",
      changed: "변경됨",
      mcp: "MCP",
      model: "모델",
      thinking: "추론 수준 {level}",
      defaultModel: "기본 모델",
    },
  },
  onboarding: {
    welcome: "환영합니다",
    steps: {
      model: "모델",
      octavo: "Octavo",
      you: "사용자 정보",
      work: "Pine의 작업 방식",
      start: "시작",
    },
    skip: "건너뛰기",
    model: {
      title: "모델 연결",
      description:
        "Pine은 선택한 AI 모델로 작동합니다. 편한 방법을 고르세요. 다른 방법도 언제든지 추가할 수 있습니다.",
      accountTitle: "Aldine Account",
      accountDescription:
        "로그인하면 키 없이 Octavo의 모델과 웹 검색을 사용할 수 있습니다.",
      signedInAs:
        "{name}(으)로 로그인했습니다. Octavo의 모델을 사용할 수 있습니다.",
      modelsPending: "로그인했지만 Octavo의 모델을 아직 불러오지 못했습니다.",
      loadModels: "모델 불러오기",
      ownTitle: "내 구독 또는 API 키",
      ownDescription:
        "ChatGPT처럼 이미 사용 중인 구독으로 로그인하거나 모델 제공업체의 API 키를 입력하세요.",
      connectedTo: "{providers}에 연결되었습니다.",
      ownAction: "연결",
      noneChosen: "아직 선택하지 않음",
    },
    octavo: {
      applying: "Octavo 최적화 구성을 적용하는 중",
      title: "Octavo 최적화 구성을 적용했습니다",
      description:
        "로그인했으므로 이제 이 작업들에 아래 Octavo 모델을 사용합니다. 나중에 설정 › 모델에서 하나씩 바꿀 수 있습니다.",
      useOwn: "나중에 내 설정을 사용할게요",
      retry: "다시 시도",
      undoFailed: "이전 설정을 모두 되돌리지 못했습니다",
    },
    you: {
      title: "Pine이 어떻게 대화하면 좋을까요?",
      description:
        "Pine이 대화하고 작업할 때 이 내용을 참고합니다. 나중에 ‘설정 › 사용자 프로필’에서 바꿀 수 있습니다.",
    },
    work: {
      title: "Pine의 작업 방식 선택",
      description:
        "마음에 드는 것으로 시작하세요. 나중에 모두 바꿀 수 있습니다.",
      approvalLabel: "Pine이 먼저 물어보는 시점",
      recommended: "추천",
      approvalNote:
        "지금 시작하는 대화에 적용됩니다. 이후 대화는 ‘자동 승인’으로 시작하며, 입력란 아래에서 언제든지 바꿀 수 있습니다.",
    },
    start: {
      title: "대화 시작",
      description: "시작할 곳을 고른 다음 Pine에게 하고 싶은 일을 알려 주세요.",
      projectTitle: "프로젝트 만들기",
      projectDescription: "선택한 폴더에서 Pine이 작업합니다.",
      projectAction: "만들기",
      chatTitle: "폴더 없이 시작",
      chatDescription:
        "바로 질문하거나 작업을 맡기세요. 폴더는 나중에 선택할 수 있습니다.",
      chatAction: "시작",
    },
    confirm: {
      modelTitle: "모델 확인",
      modelDescription:
        "Pine이 이미 모델에 연결되어 있습니다. 그대로 두거나 다른 방법을 추가할 수 있습니다.",
      youTitle: "Pine의 대화 방식 확인",
      youDescription:
        "현재 선택한 내용입니다. 여기에서 바꾸거나 나중에 설정에서 바꿀 수 있습니다.",
    },
    hint: {
      text: "모델을 연결하면 Pine과 대화를 시작할 수 있습니다.",
      action: "모델 연결",
    },
    reopen: {
      title: "Pine 설정",
      description:
        "모델을 연결하고 Pine의 작업 방식을 고른 뒤 대화를 시작합니다.",
    },
  },
  help: {
    previous: "이전",
    next: "다음",
    done: "완료",
    stepOf: "{total}단계 중 {current}단계",
    goToStep: "{step}단계로 이동",
    tip: "팁",
    caution: "주의",
    approvalModesGuide: "승인 모드 사용법",
    contextWindowGuide: "컨텍스트란?",
    modelsGuide: "모델 선택 방법",
    reasoningEffortGuide: "추론 강도 조절 방법",
    projectFoldersGuide: "폴더 권한 설정 방법",
    learnWhy: "이유 알아보기",
    whyBlocked: "왜 차단되었나요?",
    automationsGuide: "자동화 사용법",
    skillsGuide: "스킬 사용법",
    mcpGuide: "MCP 서버 사용법",
    memoryGuide: "메모리 사용법",
    hintShowGuide: "가이드 보기",
    hintDismiss: "알겠어요",
    hints: {
      approvalCard: "첫 승인인가요? Pine이 언제 물어보는지 알아보세요.",
      compaction:
        "Pine이 방금 컨텍스트를 압축했습니다. 이전 대화는 요약이 되었고 전체 기록은 그대로 보관됩니다.",
      artifacts:
        "Pine이 전달한 파일은 여기에 모입니다. 폴더로 묶고, 버전을 돌아보고, 바로 끌어다 놓을 수 있습니다.",
      subSessions: "하위 세션은 병렬로 작업하고 끝나면 상위 세션에 알립니다.",
      automationRun: "자동화 실행입니다. Pine이 이 작업을 스스로 해냈어요.",
      memorySaved: "Pine이 메모를 저장했어요. 다음 대화에서도 쓸 수 있어요.",
      stopped:
        "멈췄어요. 지금까지의 변경은 남아 있으니 다음 할 일을 말해 주세요.",
      steering:
        "Pine이 지금 단계를 마치면 읽어요. Enter를 한 번 더 누르면 지금 보내요.",
      skillUsed: "Pine이 스킬을 사용해 그 방법대로 작업하고 있어요.",
      mcpUsed: "Pine이 MCP 서버를 통해 외부 도구를 사용했어요.",
    },
    firstUseHints: "처음 한 번 보는 팁",
    firstUseHintsDescription: "기능을 처음 만날 때 짧은 팁을 보여 줍니다.",
    firstUseHintsReset: "다시 보기",
    guides: "가이드",
    guidesDescription:
      "Pine으로 할 수 있는 일과 더 잘 쓰는 방법을 그림과 함께 짧게 소개합니다.",
    groups: {
      start: "시작하기",
      work: "일상 사용",
      extend: "Pine 확장하기",
      settings: "설정 설명",
    },
  },
} as const;
