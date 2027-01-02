export default {
  common: {
    manageWithPine: "Mit Pine verwalten",
    back: "Zurück",
    downloadFile: "Datei herunterladen",
    cancel: "Abbrechen",
    close: "Schließen",
    delete: "Löschen",
    edit: "Bearbeiten",
    done: "Fertig",
    help: "Hilfe",
    save: "Speichern",
    saving: "Wird gespeichert",
  },
  intelligentUi: {
    sendUnavailable: "Diese Antwort kann hier keine Nachrichten senden.",
    carousel: {
      previous: "Zurück",
      next: "Weiter",
    },
    image: {
      unsupported:
        "Dieser Bildpfad wird nicht unterstützt: Verwende einen absoluten Pfad, ~/…, einen Pfad im Projektordner oder eine Webadresse",
      denied: "Diese Datei liegt außerhalb der Projektordner",
      missing: "Bilddatei nicht gefunden",
      failed: "Das Bild konnte nicht geladen werden",
    },
    datePicker: {
      placeholder: "Datum wählen",
    },
    timer: {
      start: "Starten",
      pause: "Pausieren",
      reset: "Zurücksetzen",
    },
    flashcard: {
      flip: "Zum Umdrehen klicken",
      showFront: "Vorderseite zeigen",
      showBack: "Rückseite zeigen",
    },
    rules: {
      required: "Erforderlich",
      email: "Gib eine gültige E-Mail-Adresse ein",
      url: "Gib eine gültige URL ein",
      numeric: "Gib eine Zahl ein",
      min: "Mindestens {arg}",
      max: "Höchstens {arg}",
      minLength: "Mindestens {arg} Zeichen",
      maxLength: "Höchstens {arg} Zeichen",
      pattern: "Entspricht nicht dem erwarteten Format",
    },
  },
  markdown: {
    copyCode: "Code kopieren",
    copyCodeFailed: "Code konnte nicht kopiert werden",
    imageLoadFailed: "Bild konnte nicht geladen werden",
    externalLinkTitle: "Externen Link öffnen?",
    externalLinkDescription:
      "Nach der Bestätigung wird diese URL in Ihrem Standardbrowser geöffnet:",
    openExternalLink: "Link öffnen",
    externalLinkOpenFailed: "Der Link konnte nicht im Browser geöffnet werden.",
    fileLinkOpenFailed:
      "Diese Datei konnte nicht geöffnet werden. Sie liegt möglicherweise außerhalb der Projektordner.",
    imageViewer: {
      open: "{name} vergrößert anzeigen",
      untitled: "Bild",
      description:
        "Vergrößertes Bild. Mit der Werkzeugleiste oder ⌘ oder Strg + Scrollen zoomen, mit den Pfeiltasten zwischen Bildern wechseln, mit Esc oder einem Klick neben das Bild schließen.",
      close: "Bild schließen",
      controls: "Bildsteuerung",
      previous: "Vorheriges Bild",
      next: "Nächstes Bild",
      position: "{index} / {count}",
      fit: "An Fenster anpassen",
    },
    table: {
      rows: "{total} Zeilen",
      export: "Exportieren",
      exportCsv: "CSV (.csv)",
      exportExcel: "Excel (.xlsx)",
      exportJpg: "Bild (.jpg)",
      exportSuccess: "Tabelle exportiert",
      exportFailedTitle: "Tabelle konnte nicht exportiert werden",
      exportFailedDescription:
        "Versuche es erneut oder speichere sie an einem anderen Ort.",
      exportTooLarge:
        "Die Tabelle ist zu groß für ein Bild. Exportiere sie stattdessen als CSV oder Excel.",
      search: "Zeilen durchsuchen",
      matches: "{count} von {total} Zeilen",
      sortBy: "Nach {column} sortieren",
      noMatches: "Keine Zeilen entsprechen deiner Suche.",
    },
  },
  sync: {
    indicator: {
      conflict: "Dateien im Konflikt: {count}",
      full: "Cloud-Speicher ist voll",
      locked: "Zum Synchronisieren entsperren",
      settings: "Einstellungen auswählen",
      syncing: "Wird synchronisiert",
    },
    problem: {
      "key-untrusted": "Bitte Schlüssel bestätigen",
      "cloud-deleted": "Cloud-Kopie wurde gelöscht",
      "many-deletions": "Löschen bestätigen",
      "folder-missing": "Projektordner nicht gefunden",
      failed: "Problem beim Synchronisieren",
      "needs-plan": "Dein Tarif synchronisiert keine Projekte",
    },
    problemDetail: {
      "key-untrusted":
        "Der Schlüssel des Kontos ist nicht der, den dieses Gerät kennt. Pine lädt nichts hoch, bis du bestätigst.",
      "cloud-deleted":
        "Sie wurde auf einem anderen Gerät gelöscht. Die Dateien auf diesem Gerät sind alle noch da. Du kannst die Synchronisierung beenden und später neu aktivieren.",
      "many-deletions":
        "Viele Dateien würden auf einmal gelöscht, daher hat Pine angehalten. Fahre fort, wenn das beabsichtigt war, oder stelle die Dateien wieder her.",
      "folder-missing":
        "Der Ordner wurde vielleicht verschoben oder umbenannt, oder sein Laufwerk ist nicht verbunden. Sobald er wieder da ist, geht es weiter; die Dateien in der Cloud sind sicher.",
      failed:
        "Pine versucht es von selbst weiter. Deine Dateien sind nicht betroffen.",
      "needs-plan":
        "Neue Änderungen werden nicht hochgeladen. Was schon in der Cloud liegt, kann weiterhin heruntergeladen und entfernt werden.",
    },
    cloud: {
      projects:
        "Jedes Projekt, das du synchronisierst, lässt sich hier öffnen. Beim ersten Mal werden seine Dateien geladen.",
      here: "Geladen",
      download: "Laden",
      notHere: "Noch nicht geladen",
      openTitle: "„{name}“ öffnen und Dateien laden",
      unlockNotice:
        "Nach dem Entsperren kann der Dienst, der Pine Cloud betreibt, deine Projekte und Einstellungen lesen.",
      privateOn:
        "Der private Modus ist aktiv und diese Maschine ist entsperrt. Der Dienst, der Pine Cloud betreibt, kann deine Projekte und Einstellungen also lesen. Den privaten Modus verwaltest du auf deinen eigenen Geräten.",
      privateOff:
        "Den privaten Modus kannst du auf einem deiner eigenen Geräte aktivieren.",
      downloading: "Die Dateien des Projekts werden geladen.",
      downloadingAmount:
        "Die Dateien des Projekts werden geladen: {done} von {total}.",
      checking: "Die neuesten Dateien des Projekts werden geholt.",
      startsAfter: "Deine Nachricht startet, sobald sie da sind.",
      messageProblem: {
        asleep:
          "Pine Cloud ist eingeschlafen, bevor deine Nachricht gestartet ist. Sende sie erneut.",
        locked:
          "Pine Cloud ist gesperrt. Entsperre es unter Einstellungen › Synchronisierung und sende die Nachricht erneut.",
        files:
          "Die Dateien des Projekts konnten nicht geladen werden. Sende die Nachricht erneut, um es noch einmal zu versuchen.",
      },
    },
    requestProblem: {
      "no-key":
        "Das Konto hat noch keinen Schlüssel. Aktiviere die Synchronisierung zuerst auf einem deiner eigenen Geräte.",
      "key-untrusted":
        "Bestätige zuerst den Schlüssel des Kontos unter Einstellungen › Synchronisierung.",
      unfinished:
        "Die Inhalte in der Cloud werden noch neu verschlüsselt. Versuche es danach erneut.",
      "signed-out": "Melde dich zuerst bei Aldine Account an.",
      offline:
        "Der Synchronisierungsdienst ist nicht erreichbar. Prüfe die Verbindung und versuche es erneut.",
      locked:
        "Entsperre dieses Gerät zuerst unter Einstellungen › Synchronisierung.",
      full: "Der Cloud-Speicher reicht nicht aus. Lösche einige Projekte aus der Cloud und versuche es erneut.",
      "not-allowed":
        "Für dieses Konto ist die Synchronisierung noch nicht verfügbar.",
      "wrong-code": "Der Code stimmt nicht. Prüfe ihn und versuche es erneut.",
      failed: "Das hat nicht geklappt. Versuche es gleich noch einmal.",
      "needs-plan":
        "Dein Octavo-Tarif enthält keine Synchronisierung von Projekten und Unterhaltungen.",
      "plan-to-move":
        "Dein Tarif speichert keine Projekte, daher können die in der Cloud nicht auf einen neuen Schlüssel umziehen. Lösche sie zuerst aus der Cloud oder wechsle in einen größeren Tarif.",
    },
    details: {
      settingsDescription:
        "Die Einstellungen deines Kontos weichen von diesem Gerät ab. Die Synchronisierung beginnt, sobald du dich entschieden hast.",
      settingsDecline: "Nicht synchronisieren",
      settingsChoose: "Auswählen",
      review: "Prüfen",
      title: "Synchronisierung",
      description:
        "Was deine Aufmerksamkeit braucht und was gerade synchronisiert wird.",
      quiet: "Alles ist synchronisiert",
      openSettings: "Synchronisierungseinstellungen",
      settingsProblem: "Einstellungen wurden nicht synchronisiert",
      moreRoom: "Der Tarif {plan} bietet mehr Speicherplatz.",
      fullDescription:
        "Neue Änderungen werden vorerst nicht hochgeladen; die Dateien auf diesem Gerät sind nicht betroffen. Lösche Projekte aus der Cloud oder nimm große Dateien aus, um fortzufahren.",
      manage: "Verwalten",
      progress: "{done} von {total}",
    },
    phase: {
      idle: "Synchronisiert",
      scanning: "Dateien werden geprüft",
      syncing: "Wird synchronisiert",
      waiting: "Synchronisiert, sobald der Agent pausiert",
      newKeyHere: "Wechselt zum neuen Schlüssel, danach geht es weiter",
      newKeyElsewhere:
        "Ein anderes Gerät wechselt den Schlüssel, danach geht es weiter",
      paused: "Pausiert",
      offline: "Offline, geht nach dem Verbinden weiter",
      locked: "Gesperrt",
      full: "Cloud-Speicher ist voll",
      error: "Problem beim Synchronisieren",
    },
    project: {
      makeCloud: "Zum Cloud-Projekt machen",
      manageCloud: "Cloud-Synchronisierung verwalten",
      label: "Cloud-Synchronisierung",
      off: "Nutze die Dateien dieses Projekts auch auf deinen anderen Geräten.",
      setUp: "Einrichten",
      setUpTitle: "„{name}“ synchronisieren",
      setUpDescription:
        "Sieh vor dem Start, was hochgeladen wird. Dateien werden auf diesem Gerät verschlüsselt und dann in dein Konto geladen.",
      setUpSyncedDescription:
        "Sieh vor dem Start, was hochgeladen wird. Auch die Unterhaltungen des Projekts werden hochgeladen und belegen Cloud-Speicher, damit deine anderen Geräte sie zeigen können. Alles wird zuerst auf diesem Gerät verschlüsselt.",
      upload: "Wird hochgeladen",
      stays: "Bleibt auf diesem Gerät",
      amount: "Dateien: {count} · {size}",
      allSynced: "Alle Dateien werden synchronisiert",
      skippedTitle: "Nicht synchronisierte Dateien",
      skippedDescription:
        "Schalte einen Eintrag ein, um ihn auch zu synchronisieren.",
      syncItem: "„{name}“ synchronisieren",
      more: "{count} weitere",
      notEnough:
        "In der Cloud sind nur noch {size} frei, zu wenig für alle Dateien.",
      start: "Synchronisierung starten",
      tryAgain: "Erneut versuchen",
      manageTitle: "Synchronisierung von „{name}“",
      manageDescription:
        "Geräte mit demselben Konto können dieses Projekt unter Einstellungen › Synchronisierung hinzufügen.",
      elsewhere: "Nur auf anderen Geräten",
      elsewhereOn: "Nur auf „{device}“",
      stop: "Synchronisierung beenden",
      stopTitle: "Synchronisierung von „{name}“ beenden?",
      stopDescription:
        "Die Dateien auf diesem Gerät bleiben. Behalte die Cloud-Kopie, dann synchronisieren deine anderen Geräte weiter, oder lösche sie mit, dann hören alle auf.",
      stopOnly: "Beenden, Cloud-Kopie behalten",
      stopAndDelete: "Beenden und Cloud-Kopie löschen",
      allowDeletions: "Weiter löschen",
      restoreFiles: "Dateien wiederherstellen",
      planTitle: "Synchronisierung von Projekten und Unterhaltungen",
    },
    reason: {
      rebuildable:
        "Lassen sich neu erzeugen: Abhängigkeiten, Caches und Build-Ergebnisse",
      temporary: "System- und temporäre Dateien",
      secret: "Enthalten möglicherweise Passwörter oder Schlüssel",
      large: "Sehr große Dateien",
      project: "Das Projekt selbst kennzeichnet sie als nicht aufzubewahren",
      chosen: "Von dir ausgenommen",
      unsupported:
        "Verknüpfungen und besondere Dateien, die sich nicht synchronisieren lassen",
      unreadable: "Derzeit nicht lesbar; Pine versucht es erneut",
      always: "Von dir hinzugefügt",
    },
    conflict: {
      title: "Dateien im Konflikt",
      both: "Dieses Gerät und „{device}“ haben sie geändert. Beide Versionen liegen im Ordner.",
      deletedHere:
        "Du hast sie auf diesem Gerät gelöscht, aber „{device}“ hat sie geändert.",
      deletedThere:
        "„{device}“ hat sie gelöscht, aber du hast sie auf diesem Gerät geändert.",
      otherDevice: "einem anderen Gerät",
      merge: "Agent zusammenführen lassen",
      merging:
        "Der Agent führt diese Datei in einer neuen Unterhaltung zusammen",
      keepThis: "Version dieses Geräts behalten",
      keepOther: "Die andere behalten",
      keepBoth: "Beide behalten",
      keepFile: "Datei behalten",
      deleteFile: "Datei löschen",
    },
    files: {
      synced: "Synchronisiert",
      notSynced: "Nicht synchronisiert",
      conflict: "Im Konflikt",
      always: "Immer synchronisieren",
      never: "Nicht synchronisieren",
    },
  },
  updater: {
    available: "Neue Pine-Version verfügbar",
    title: "Pine aktualisieren?",
    description:
      "Pine {version} ist verfügbar. Sehen Sie sich die Änderungen vor dem Update an.",
    download: "Update herunterladen",
    downloading: "Update wird heruntergeladen",
    background: "Im Hintergrund laden",
    preparing: "Update wird vorbereitet",
    ready:
      "Das Update ist bereit. Pine startet neu, um die Installation abzuschließen.",
    readyShort: "Update bereit",
    restart: "Neu starten und installieren",
    installing: "Installationsprogramm wird gestartet",
    later: "Später",
    failed: "Das Update konnte nicht installiert werden.",
    keptDownload:
      "Der bereits heruntergeladene Teil bleibt erhalten; ein neuer Versuch setzt dort fort.",
    downloadFailed: "Das Update konnte nicht heruntergeladen werden.",
    updatedTitle: "Pine wurde auf {version} aktualisiert",
    updatedDescription: "Das hat sich mit diesem Update geändert.",
  },
  preferences: {
    remoteControl: {
      browserAccess: "Browserzugriff",
      browserAccessDescription:
        "Pine im Browser verwenden. Pine muss dafür weiterlaufen.",
      browserAccessNeedsPassword:
        "Legen Sie ein Zugriffspasswort fest, um dies zu aktivieren.",
      browserAccessRunning: "Läuft unter {address}.",
      password: "Zugriffspasswort",
      passwordSet: "Browser melden sich mit diesem Passwort an.",
      passwordNotSet: "Noch kein Passwort festgelegt.",
      setPassword: "Passwort festlegen",
      changePassword: "Passwort ändern",
      passwordDialogDescription:
        "Jeder, der dieses Passwort kennt, kann Pine über einen Browser steuern. Verwenden Sie daher ein Passwort, das Sie nirgendwo sonst nutzen.",
      newPassword: "Neues Passwort",
      confirmPassword: "Passwort bestätigen",
      passwordTooShort: "Verwenden Sie mindestens {min} Zeichen.",
      passwordMismatch: "Die Passwörter stimmen nicht überein.",
      changePasswordSignsOut:
        "Durch die Änderung werden alle Browser abgemeldet.",
      passwordSaved: "Zugriffspasswort gespeichert",
      requirePassword: "Passwort verlangen",
      requirePasswordDescription:
        "Browser müssen das Zugriffspasswort eingeben, bevor sie Pine nutzen können.",
      requirePasswordOff:
        "Aus. Jeder, der diese Adresse erreichen kann, steuert Pine ohne Anmeldung.",
      disablePasswordTitle: "Passwort ausschalten?",
      disablePasswordDescription:
        "Tun Sie dies nur, wenn bereits etwas vor Pine, etwa Cloudflare Access, die Anmeldung übernimmt.",
      disablePasswordRiskControl:
        "Jeder, der die Adresse von Pine erreicht, kann Ihre Projekte lesen, Agenten ausführen und Befehle auf diesem Computer ausführen.",
      disablePasswordRiskLocal:
        "Jedes Programm und jeder Benutzer auf diesem Computer kann 127.0.0.1 öffnen und dasselbe tun.",
      disablePasswordRiskLan:
        "Bei aktiviertem LAN-Zugriff kann jedes Gerät im selben Netzwerk dasselbe tun.",
      disablePasswordAction: "Passwort ausschalten",
      rememberFor: "Angemeldet bleiben",
      rememberForDescription:
        "Wie lange ein Browser nach Eingabe des Passworts angemeldet bleibt.",
      remember: {
        session: "Bis der Browser geschlossen wird",
        "1d": "1 Tag",
        "7d": "7 Tage",
        "30d": "30 Tage",
      },
      lan: "LAN-Zugriff erlauben",
      lanDescription:
        "Andere Geräte in Ihrem Netzwerk können Pine öffnen. Der Datenverkehr läuft über unverschlüsseltes HTTP, nutzen Sie daher nur vertrauenswürdige Netzwerke.",
      lanWithoutPassword:
        "Das Passwort ist deaktiviert: Sobald dies aktiv ist, kann jedes Gerät im selben Netzwerk Pine ohne Anmeldung steuern und Befehle auf diesem Computer ausführen.",
      publicOrigin: "Öffentliche Adresse",
      publicOriginDescription:
        "Wenn ein Reverse-Proxy oder Tunnel wie Cloudflare Tunnel Pine bereitstellt, geben Sie dessen Adresse ein.",
      invalidPublicOrigin:
        "Geben Sie eine Adresse wie https://pine.example.com ohne Pfad ein.",
      port: "Port",
      portDescription:
        "Öffnen Sie nach einer Änderung den Zugriffslink erneut.",
      invalidPort: "Verwenden Sie einen Port von {min} bis {max}.",
      accessLink: "Zugriffslink",
      accessLinkDescription: "Öffnet Pine auf diesem Computer unter 127.0.0.1.",
      copyLink: "Link kopieren",
      linkCopied: "Zugriffslink kopiert",
      open: "Im Browser öffnen",
      signOut: "Angemeldete Browser",
      signOutDescription: "Jeder Browser muss das Passwort erneut eingeben.",
      signOutAction: "Alle abmelden",
      signedOut: "Alle Browser abgemeldet",
    },
    relayRemote: {
      title: "Fernsteuerung über {brand}",
      description:
        "Koppeln Sie beliebige Geräte per QR-Code oder Link. Ohne Portweiterleitung und Ende-zu-Ende-verschlüsselt.",
      needsWebAccess:
        "Andere Geräte verbinden sich über den Browserzugriff. Aktivieren Sie zuerst unten „Browserzugriff“.",
      accountTitle: "Zum Verwenden bei Aldine Account anmelden",
      accountDescription:
        "Die Fernsteuerung über Aldine erfordert einen Aldine Account. Ein Tarif ist nicht nötig.",
      accountPausedDescription:
        "Die Fernsteuerung über Aldine erfordert einen Aldine Account. Ein Tarif ist nicht nötig. Nach der Anmeldung wird sie automatisch fortgesetzt, und Ihre Geräte bleiben gekoppelt.",
      takenOutTitle: "Dieser Computer wurde aus Ihren Geräten entfernt",
      takenOutDescription:
        "Die Fernsteuerung wurde ausgeschaltet, und bisher verbundene Geräte müssen erneut zugelassen werden. Schalten Sie sie ein, um diesen Computer wieder hinzuzufügen.",
      outdatedTitle: "Fernsteuerung ist pausiert",
      outdatedDescription:
        "Pine {version} auf diesem Computer ist älter als die Fernsteuerungsseite ({page}). Andere Geräte können sich daher vorerst nicht über Aldine verbinden. Nach dem Update von Pine wird die Fernsteuerung automatisch fortgesetzt.",
      updatePine: "Pine aktualisieren",
      pair: "Gerät koppeln",
      pairTitle: "Gerät koppeln",
      pairDescription:
        "Scannen Sie den Code mit der Kamera des Geräts oder öffnen Sie den Kopplungslink in dessen Browser. Dieser Computer bittet Sie dann um Bestätigung.",
      pairBrowserHint:
        "Verwende für die Fernsteuerung möglichst den QR-Scanner des Systems (meist die Kamera) und den nativen Browser. Wenn Pine Remote auf deinem Home-Bildschirm liegt, scanne in dieser App, um den Computer dort zu speichern.",
      pairExpires: "Code und Link laufen in {time} ab.",
      pairExpired: "Der Code ist abgelaufen.",
      pairAgain: "Neuer Code",
      fingerprint: "Fingerabdruck dieses Computers: {fingerprint}",
      pairLink: "Kopplungslink",
      copyPairLink: "Kopplungslink kopieren",
      pairLinkCopied: "Kopplungslink kopiert",
      devices: "Gekoppelte Geräte",
      noDevices: "Noch keine Geräte gekoppelt.",
      online: "Online",
      pairedAt: "Gekoppelt am {date}",
      lastSeenAt: "Zuletzt verbunden {date}",
      rename: "Umbenennen",
      renameTitle: "Gerät umbenennen",
      deviceName: "Name",
      remove: "Entfernen",
      removeTitle: "„{name}“ entfernen?",
      removeDescription:
        "Dieses Gerät wird sofort getrennt und muss erneut gekoppelt werden, um sich wieder zu verbinden.",
    },
    octavo: {
      keyGroup: "Schlüssel",
      keyUnnamed: "Octavo-Schlüssel",
      keyUnused:
        "Pine verwendet diesen Schlüssel nicht mehr. Er ist noch auf diesem Computer gespeichert.",
      removeKey: "Schlüssel entfernen",
      removeKeyTitle: "Gespeicherten Octavo-Schlüssel entfernen?",
      removeKeyDescription:
        "Der Schlüssel wird von diesem Computer gelöscht. Das lässt sich nicht rückgängig machen.",
      moveToAccount: {
        title: "Octavo nutzt du jetzt mit einem Aldine Account",
        description:
          "Pine verbindet sich nicht mehr per Schlüssel mit Octavo. Dein gespeicherter Schlüssel wird daher nicht mehr verwendet. Melde dich bei Aldine Account an, um die Modelle von Octavo weiter zu nutzen.",
        details:
          "Deine Unterhaltungen sind alle noch da. Wo der Schlüssel genutzt wurde, geht es mit einem anderen Modell weiter; prüfe es vorher im Modellmenü. Der alte Schlüssel bleibt auf diesem Computer, bis du ihn unter Einstellungen › Octavo entfernst.",
      },
      usedOfProjected: "{used} verbraucht, {projected} bis jetzt erwartet",
      resetsOn: "Reset: {date}",
      every: "alle {period}",
      window: "Zeitfenster: {period}",
      modelsGroup: "Verfügbare Modelle",
      noModels:
        "Noch keine Modelle. Aktualisiere den Modellkatalog unter Einstellungen › Modelle.",
      refresh: "Aktualisieren",
      updatedAt: "Aktualisiert um {time}",
    },
    aldineAccount: {
      provider: "Octavo (Aldine Account)",
      notSignedIn: "Nicht angemeldet",
      signingInShort: "Anmeldung läuft …",
      signInQuestion: "Bei Aldine Account anmelden?",
      signInQuestionDescription:
        "Pine öffnet dafür deinen Browser. Danach nutzt du die Modelle und die Websuche von Octavo ohne Schlüssel.",
      usedShort: "{percent} genutzt",
      creditsShort: "Nutzt Credits",
      usageCard: {
        projected: "Bis jetzt erwartet",
        reset: "Nächster Reset",
      },
      name: "Aldine Account",
      description:
        "Melde dich an, um die Modelle und die Websuche von Octavo mit einem Tarif zu nutzen. Ein Schlüssel ist nicht nötig.",
      signIn: "Anmelden",
      signingIn: "Schließe die Anmeldung im Browser ab.",
      signInOnComputer: "Melde dich auf dem Computer an, auf dem Pine läuft.",
      signOut: "Abmelden",
      signedOutOffline: "Auf diesem Computer abgemeldet",
      signedOutOfflineDescription:
        "Aldine Account war nicht erreichbar, daher besteht die Anmeldung dort noch. Du kannst sie auf der Kontoseite beenden.",
      manageAccount: "Konto verwalten",
      plan: "Tarif",
      choose: "{plan} wählen",
      upgrade: "Auf {plan} upgraden",
      switchTo: "Zu {plan} wechseln",
      stayOn: "Bei {plan} bleiben",
      resume: "Abo fortsetzen",
      currentPlan: "Aktueller Tarif",
      startsOn: "Ab {date}",
      perMonth: "{price} / Monat",
      fullPrice: "Regulärer Preis: {price}",
      firstMonthOnly: "Nur im ersten Monat, danach {price}",
      firstMonthsOnly: "Nur in den ersten {count} Monaten, danach {price}",
      basicUsage: "Wöchentliches Grundkontingent",
      timesFree: "{count}-mal so viel Nutzung wie Free",
      valueNote:
        "Zu den offiziellen Preisen der Chatmodelle ist ein bezahlter Tarif, der ganz für Unterhaltungen genutzt wird, weit mehr wert, als er kostet.",
      priceNote:
        "Bezahlte Tarife verlängern sich monatlich und sind jederzeit kündbar. Währung und Steuern richten sich nach deinem Land und werden beim Bezahlen angezeigt.",
      changesOn: "Wechselt am {date} zu {plan}.",
      updating: "Dein Tarif wird aktualisiert. Das kann eine Minute dauern.",
      pay: "{amount} bezahlen",
      chargedNow:
        "{amount} werden jetzt über deine gespeicherte Zahlungsmethode abgebucht, Steuern inbegriffen.",
      notCharged: "Jetzt wird nichts abgebucht.",
      effect: {
        upgrade:
          "Das ist die Differenz für den Rest des Monats. Dein Kontingent für diese Woche wächst für die verbleibenden Tage und wird weiterhin am selben Tag zurückgesetzt. Ab nächster Woche gilt das volle Kontingent von {plan}.",
        switchTo:
          "Du behältst {current} bis zur nächsten Verlängerung. Danach hast du den Tarif {plan}.",
        stayOn:
          "Der Wechsel zu {next} wird aufgehoben, und dein Tarif verlängert sich weiter als {plan}.",
        resume:
          "Dein Abo läuft weiter und verlängert sich wieder automatisch, ab dem {date} als {plan}.",
      },
      manageSubscription: "Abo verwalten",
      renewsOn: "Verlängert sich am {date}.",
      endsOn: "Endet am {date}. Danach gilt der Tarif Free.",
      pastDue:
        "Die letzte Zahlung ist fehlgeschlagen. Aktualisiere die Zahlungsmethode, um deinen Tarif zu behalten.",
      restorePaid:
        "Dein bezahlter Tarif ist gerade nicht aktiv. Unter „Abo verwalten“ kannst du ihn wiederherstellen.",
      paused: "Das Abo ist pausiert.",
      month: "Monatskontingent",
      week: "Wochenkontingent",
      used: "{percent} verbraucht",
      limitReached: "Dieses Kontingent ist aufgebraucht.",
      credits: "Nutzungs-Credits",
      creditsLeft: "Verbleibende Credits",
      creditsLeftCount: "Verbleibende Credits: {count}",
      creditsExpiring: "Als Nächstes verfallen: {count} am {date}",
      creditsNote:
        "Einmaliger Kauf ohne Abo. Die Credits werden genutzt, sobald dein Kontingent aufgebraucht ist, und verfallen ein Jahr nach dem Kauf. Währung und Steuern richten sich nach deinem Land und werden beim Bezahlen angezeigt.",
      creditPack: "{count} Credits",
      buy: "Kaufen",
      buyPack: "{count} Credits kaufen",
      creditsInUse: "Credits werden genutzt.",
      testModels: "Testmodelle",
      oneTimeLimit: "Einmaliges Limit, wird nicht zurückgesetzt",
      testModelsDescription:
        "Modelle in Erprobung, die für dein Konto freigegeben sind. Jedes hat ein eigenes Limit und nutzt weder dein Kontingent noch Credits.",
      breakdown: "Wofür es genutzt wurde",
      usageKind: {
        chat: "Unterhaltungen",
        image: "Bilder",
        video: "Videos",
        decisions: "Decisions",
        search: "Websuche",
        extract: "Lesen von Webseiten",
        transcription: "Live-Transkription",
        other: "Sonstiges",
      },
      pageDone: "Du bist angemeldet",
      pageDoneDescription:
        "Du kannst diese Seite schließen und zu Pine zurückkehren.",
      pageFailed: "Nicht angemeldet",
      pageFailedDescription: "Kehre zu Pine zurück und melde dich erneut an.",
      trial: {
        badge: "Testphase",
        active:
          "Testphase bis {date}. Danach gilt der Tarif Free, und es wird nichts abgebucht.",
        available:
          "Du kannst {plan} {days} Tage lang testen. Die Testphase beginnt mit deiner ersten Nachricht an Octavo, spätestens am {date}.",
        review:
          "Deine Testphase muss erst bestätigt werden. Du musst nichts tun.",
        allowanceEnds: "Endet mit der Testphase am {date}",
        endsNow:
          "Deine Testphase endet, sobald du ein Abo abschließt. Die übrigen Tage werden nicht angerechnet. Das Abo wird sofort bezahlt.",
        isLost:
          "Deine Testphase hat noch nicht begonnen. Nach dem Abschluss eines Abos kannst du sie nicht mehr nutzen. Das Abo wird sofort bezahlt.",
        continue: "Weiter zur Zahlung",
      },
      referrals: {
        title: "Freunde einladen",
        limited: "Zeitlich begrenzt",
        fullRules: "Alle Regeln lesen",
        link: "Einladungslink",
        create: "Einladungslink erstellen",
        copy: "Link kopieren",
        copied: "Einladungslink kopiert",
        linkOff:
          "Dieser Link funktioniert gerade nicht. Teile ihn vorerst nicht.",
        stopped:
          "Derzeit sind keine neuen Einladungen möglich. Begonnene Testphasen deiner Freunde und deine verdienten Credits bleiben bestehen.",
        given: "Erhaltene Credits",
        pending: "Ausstehende Credits",
        places: "Verbleibende Belohnungen für die Nutzung",
        placesReset: "Am {date} sind alle wieder verfügbar.",
        noPlaces:
          "Dein Link funktioniert weiterhin, und Freunde bekommen weiterhin ihre Testphase.",
        friend: "Freund {number}",
        showAll: "Alle anzeigen ({count})",
        privacy:
          "Freunde erscheinen nur als Nummer. Namen, Adressen und Konten siehst du nicht.",
        state: {
          joined: "Registriert, Testphase nicht begonnen",
          expired: "Testphase nicht rechtzeitig begonnen",
          trial: "Testet Octavo",
          missed: "Octavo nicht an genügend Tagen genutzt",
          used: "Hat Octavo genutzt",
          paid: "Hat ein Abo abgeschlossen",
          done: "Abgeschlossen",
          refunded: "Die Zahlung wurde erstattet",
          review: "Wird geprüft",
        },
        step: { used: "Nutzung", paid: "Abo" },
        reward: {
          granted: "{credits} erhalten, gültig bis {date}",
          grantedNoDate: "{credits} erhalten",
          pending: "{credits} voraussichtlich am {date}",
          pendingNoDate: "{credits} ausstehend",
          review: "{credits} in Prüfung",
          none: {
            no_place: "Keine Credits, da das Limit erreicht war",
            paused: "Keine Credits, da sie pausiert waren",
            declined: "Keine Credits dafür",
            refunded: "Keine Credits, da die Zahlung erstattet wurde",
          },
        },
      },
      problem: {
        timeout:
          "Die Anmeldung wurde nicht rechtzeitig abgeschlossen. Versuche es erneut.",
        denied: "Die Anmeldung wurde im Browser abgelehnt.",
        unreachable:
          "Aldine Account oder Octavo ist nicht erreichbar. Prüfe die Internetverbindung und versuche es erneut.",
        "invalid-response":
          "Die Antwort war nicht vertrauenswürdig, daher hat Pine sie nicht verwendet. Versuchen Sie es später erneut.",
        "signed-out": "Die Anmeldung ist abgelaufen. Melde dich erneut an.",
        "no-secure-storage":
          "Dieses System hat keinen sicheren Ort für die Anmeldedaten, daher ist keine Anmeldung möglich.",
        blocked: "Octavo hat den Zugriff für dieses Konto gesperrt.",
        "plan-closed":
          "Free ist für neue Konten derzeit nicht verfügbar. Du kannst direkt mit einem kostenpflichtigen Tarif oder Nutzungs-Credits starten.",
        "no-access":
          "Diese Anmeldung umfasst Octavo nicht. Melde dich ab und dann erneut an.",
        "already-subscribed":
          "Dieses Konto hat bereits ein Abo. Ändere den Tarif unter „Abo verwalten“.",
        "payment-failed":
          "Die Zahlung wurde abgelehnt, dein Tarif bleibt unverändert. Ändere die Zahlungsmethode unter „Abo verwalten“ und versuche es dann erneut.",
        "plan-change-unavailable":
          "Der Tarif kann gerade nicht geändert werden. Versuche es später erneut oder sieh unter „Abo verwalten“ nach.",
        "plan-change-unknown":
          "Es kam keine Antwort, daher weiß Pine nicht, ob die Änderung geklappt hat. Prüfe hier deinen Tarif, bevor du es erneut versuchst.",
        "referrals-closed":
          "Von diesem Konto aus lassen sich gerade keine Freunde einladen.",
        failed: "Etwas ist schiefgelaufen. Versuche es erneut.",
      },
      requestProblem: {
        signed_out:
          "Die Anmeldung bei Aldine Account ist abgelaufen. Melde dich unter Einstellungen › Octavo erneut an.",
        account_unreachable:
          "Aldine Account ist nicht erreichbar. Prüfe die Internetverbindung und versuche es erneut.",
        invalid_token:
          "Octavo hat diese Anmeldung nicht akzeptiert. Melde dich unter Einstellungen › Octavo erneut bei Aldine Account an.",
        insufficient_scope:
          "Diese Anmeldung umfasst Octavo nicht. Melde dich unter Einstellungen › Octavo von Aldine Account ab und dann erneut an.",
        account_blocked:
          "Octavo hat den Zugriff für diesen Aldine Account gesperrt.",
        plan_closed:
          "Octavo Free ist für neue Konten derzeit nicht verfügbar. Unter Einstellungen › Octavo kannst du direkt mit einem kostenpflichtigen Tarif oder Nutzungs-Credits starten.",
        invalid_request: "Octavo konnte diese Anfrage nicht annehmen.",
        context_length_exceeded:
          "Diese Unterhaltung ist zu lang für das Modell. Komprimiere den Kontext oder wähle ein Modell mit größerem Kontextfenster.",
        model_not_found:
          "Octavo bietet dieses Modell für deinen Aldine Account nicht an. Wähle ein anderes Modell.",
        already_subscribed:
          "Dieser Aldine Account hat bereits einen bezahlten Octavo-Tarif.",
        usage_limit_reached: "Dein Octavo-Kontingent ist aufgebraucht.",
        model_limit_reached:
          "Das eigene Limit dieses Testmodells ist aufgebraucht. Andere Modelle funktionieren weiterhin.",
        rate_limited:
          "Octavo ist gerade ausgelastet. Versuche es gleich noch einmal.",
        upstream_error:
          "Der Modellanbieter hat Octavo einen Fehler gemeldet. Versuche es erneut.",
        unavailable:
          "Octavo ist gerade nicht verfügbar. Versuche es in Kürze erneut.",
        model_needs_plan:
          "Dieses Modell erfordert Octavo {plan} oder einen größeren Tarif. Wechsle den Tarif unter „Einstellungen › Octavo“ oder wähle ein anderes Modell.",
      },
      viewPlans: "Tarife ansehen",
    },
    piProviders: {
      group: "Pi-Anbieter (CC Switch)",
      groupInMenu: "Pi-Anbieter",
      title: "Anbieter aus Pi verwenden",
      description:
        "Fügt die Anbieter aus Pis models.json hinzu, wie sie in Pi oder CC Switch eingerichtet sind. Pine liest die Datei nur und übernimmt Änderungen; bearbeite diese Anbieter in Pi oder CC Switch.",
      file: "Pi-Modelldatei",
      count: "{count} Anbieter hinzugefügt",
      off: "Aus. Schalte es ein, um diese Anbieter hinzuzufügen.",
      notFound:
        "Hier gibt es noch keine models.json. Pine fügt die Anbieter hinzu, sobald die Datei erscheint.",
      skipped: "{key} übersprungen: {reason}",
      reveal: "Im Ordner zeigen",
      choose: "Ordner wählen…",
      useDefault: "Standardordner verwenden",
      reason: {
        commandValue:
          "sein Schlüssel oder ein Header führt einen Befehl aus, was Pine nie tut",
        noModels: "er enthält keine Modelle",
        missingBaseUrl: "ihm fehlt die Basis-URL",
        missingApi: "der API-Typ fehlt oder wird nicht unterstützt",
        conflict: "Pine hat bereits einen Anbieter mit dieser ID",
        invalid: "seine Einstellungen sind ungültig",
      },
      error: {
        tooLarge:
          "models.json ist größer als 1 MB, daher hat Pine sie nicht gelesen.",
        invalidJson: "models.json ist kein gültiges JSON.",
        unreadable: "Pine konnte models.json nicht lesen.",
      },
    },
    remoteKeepAwake: {
      title: "Computer wach halten, solange die Fernsteuerung an ist",
      description:
        "Gilt, solange der Browserzugriff an ist oder WeChat Aufgaben empfängt. Ein geschlossener Deckel versetzt den Computer trotzdem in den Ruhezustand.",
      idle: "Gerade ist keine Fernsteuerung an, daher schläft der Computer wie gewohnt.",
    },
    wechatRemote: {
      title: "WeChat",
      description: "Sende Pine Aufgaben aus WeChat per ClawBot.",
      notConnected: "Kein WeChat-Konto verbunden.",
      connect: "WeChat verbinden",
      connectTitle: "WeChat verbinden",
      phaseStarting: "Code wird abgerufen…",
      phaseQr: "Scanne den Code mit WeChat auf deinem Handy.",
      phaseScanned: "Gescannt. Bestätige auf deinem Handy.",
      phaseVerifyCode:
        "Gib den Bestätigungscode ein, den WeChat auf deinem Handy zeigt.",
      phaseConfirming: "Wird bestätigt…",
      verifyCode: "Bestätigungscode",
      verifyRetry: "Der Code wurde nicht akzeptiert. Versuche es erneut.",
      submit: "Senden",
      pairingInstructions:
        "Sende dem Bot in WeChat eine beliebige Nachricht (ein einzelner Punkt genügt). Er antwortet mit einem 6-stelligen Code. Gib ihn hier ein.",
      pairingCode: "6-stelliger Code",
      pairingWaiting: "Warte auf deine Nachricht in WeChat…",
      pairingSent: "Der Code wurde an WeChat gesendet.",
      attemptsLeft: "Verbleibende Versuche: {count}",
      expires: "Läuft in {time} ab.",
      expired: "Der Code ist abgelaufen.",
      tryAgain: "Erneut versuchen",
      account: "WeChat-Konto {digest}",
      connectedAt: "Verbunden {date}",
      statusOnline: "Online",
      statusConnecting: "Verbindet",
      statusRetrying: "Neuer Versuch",
      statusReauth: "Erneut scannen nötig",
      statusPaused: "Pausiert",
      receive: "Aufgaben aus WeChat empfangen",
      receiveDescription:
        "Solange dies aus ist, ignoriert Pine Nachrichten aus WeChat. Nur dieser Computer kann es wieder einschalten.",
      scanAgain: "Erneut scannen",
      disconnect: "Trennen",
      disconnectTitle: "WeChat trennen?",
      disconnectDescription:
        "Sitzungen, die nur WeChat hält, werden beendet, und die WeChat-Berechtigungen kehren zu ihren Standardwerten zurück.",
      defaultProject: "Standardprojekt",
      defaultProjectDescription: "Hier beginnt eine neue Sitzung aus WeChat.",
      plainTarget: "Normale Nachrichten gehen an",
      plainTargetDescription:
        "Wohin eine WeChat-Nachricht geht, die kein Punktbefehl ist. Der Dirigent kann in jedem Projekt Sitzungen starten und berichtet zurück; in WeChat wechseln .u und .home.",
      plainTargetAssistant: "Dirigent",
      plainTargetSession: "Aktuelle Sitzung",
      ceiling: "Höchster Freigabemodus",
      ceilingDescription:
        "Aus WeChat gesteuerte Sitzungen laufen nie mit weniger Aufsicht als hier eingestellt.",
      yoloWarning:
        "Mit YOLO steuert jeder, der in dein WeChat-Konto gelangt, diesen Computer.",
      defaultMode: "Standard-Freigabemodus",
      defaultModeDescription:
        "Der Modus von Sitzungen, die aus WeChat gestartet werden.",
      allowHighRisk: "Freigabe riskanter Aktionen aus WeChat erlauben",
      allowHighRiskDescription:
        "Native Ausführung außerhalb der Sandbox und zerstörerische Befehle. Aus: Sie können nur auf diesem Computer freigegeben werden.",
      allowFiles: "Senden von Dateien an WeChat erlauben",
      allowFilesDescription:
        "Nur die Artefakte der Sitzung (vom Agenten eingereichte Dateien), bis 100 MB pro Datei. Dateien laufen über Tencents Server.",
      notes: "Gut zu wissen",
      noteRunning:
        "Funktioniert nur, solange Pine läuft und der Computer wach ist.",
      noteTencent: "Nachrichten laufen über Tencents Server.",
      noteReadScope:
        "Das verbundene Konto kann Sitzungstitel, Suchergebnisse und Antworten aller Projekte lesen.",
      noteNetwork:
        "Ein Proxy oder ein Netzwerkausgang im Ausland kann blockiert werden.",
      noteOneComputer: "Ein WeChat-Konto verbindet sich mit einem Computer.",
      noteHelp:
        "Sende in WeChat .help (oder .?), um die Befehle zu sehen. Normaler Text geht dorthin, wo „Normale Nachrichten gehen an“ es festlegt; mit 批准 12 oder .y 12 gibst du Karte 12 frei.",
      noteStale:
        "Aufgaben, die Pine erst mehr als 10 Minuten nach dem Senden erreichen, warten, bis du sie in WeChat bestätigst.",
      serverGuide: "Pine auf einem Server ausführen",
      serverGuideDescription:
        "Hält WeChat-Fernzugriff auf einem ständig laufenden Rechner verfügbar.",
      serverGuideAction: "Dokumentation ansehen",
      error: {
        encryptionUnavailable:
          "Dieser Computer kann die WeChat-Zugangsdaten nicht sicher speichern, daher lässt sich WeChat nicht verbinden.",
        bindingExpired:
          "Der Code ist vor der Bestätigung abgelaufen. Versuche es erneut.",
        bindingBlocked:
          "Tencent hat die Verbindung abgelehnt. Versuchen Sie es später erneut.",
        pairingFailed:
          "Der Kopplungscode wurde nicht bestätigt. Verbinde erneut, um neu zu beginnen.",
        bindingFailed:
          "WeChat konnte nicht verbunden werden. Versuche es erneut.",
        accountMismatch:
          "Ein anderes WeChat-Konto hat den Code gescannt. Trenne zuerst, um ein anderes Konto zu verbinden.",
        network:
          "Tencents Server sind nicht erreichbar. Prüfe das Netzwerk oder den Proxy.",
        settingsReset:
          "Die WeChat-Einstellungen konnten nicht gelesen werden und wurden zurückgesetzt. WeChat-Fernsteuerung ist pausiert.",
      },
    },
    memory: {
      title: "Über Sitzungen hinweg merken",
      description:
        "Pine speichert Notizen zu deinen Vorlieben, Entscheidungen und Erkenntnissen und bringt sie in spätere Sitzungen ein. Die Notizen bleiben auf diesem Gerät. Verwalte sie in der Seitenleiste unter {link}.",
      descriptionLink: "Mehr › Gedächtnis",
      empty: "Bitte Pine, sich etwas zu merken, dann erscheint es hier.",
      managerTitle: "Gedächtnis",
      managerDescription:
        "Notizen, die Pine sitzungsübergreifend behält. Du kannst sie hier ansehen, korrigieren und löschen, auch wenn das Gedächtnis unter Einstellungen › Agent aus ist; Pine liest und speichert sie nur, solange es an ist.",
      editNamed: "{name} bearbeiten",
      scopeProject: "Dieses Projekt",
      emptyTitle: "Keine Erinnerungen",
      refresh: "Erinnerungen aktualisieren",
      scopeGlobal: "Alle Projekte",
      unverified: "Ungeprüft",
      actions: "Aktionen für {name}",
      editTitle: "Erinnerung bearbeiten",
      summaryLabel: "Zusammenfassung",
      detailsLabel: "Details",
      verifiedLabel: "Geprüft",
      verifiedDescription:
        "Ungeprüfte Erinnerungen behandelt Pine als Hinweise, die zu bestätigen sind, nicht als Fakten.",
      deleteTitle: "Erinnerung „{name}“ löschen?",
      deleteDescription:
        "Pine sieht sie in späteren Sitzungen nicht mehr. Dies kann nicht rückgängig gemacht werden.",
      loadFailed: "Erinnerungen konnten nicht geladen werden",
      saveFailed: "Die Erinnerung konnte nicht gespeichert werden",
      deleteFailed: "Die Erinnerung konnte nicht gelöscht werden",
    },
    toolGroups: {
      description:
        "Legen Sie fest, was Pine tun kann. Standardmäßig ist alles eingeschaltet; eine Änderung gilt ab Ihrer nächsten Nachricht.",
      loadFailed: "Die Werkzeugeinstellungen konnten nicht geladen werden",
      saveFailed: "Die Werkzeugeinstellung konnte nicht gespeichert werden",
      shell: {
        title: "Shell-Befehle",
        description:
          "Terminalbefehle ausführen, auch genehmigte außerhalb der Projekt-Sandbox und lang laufende Hintergrundaufgaben.",
      },
      web: {
        title: "Websuche",
        description: "Im Web suchen und Seiten lesen.",
        using: "Genutzter Dienst: {service}.",
        keyMissing: "Fügen Sie einen API-Schlüssel hinzu, um sie zu nutzen.",
      },
      computerUse: {
        title: "Computersteuerung",
        description:
          "Ihren Bildschirm sehen und Apps sowie Browser-Tabs bedienen, wenn eine Aufgabe es erfordert.",
      },
      media: {
        title: "Bild- und Videoerzeugung",
        description:
          "Bilder und Videos mit den unter {link} gewählten Modellen erstellen.",
      },
      workbench: {
        title: "Artefakte und Arbeitsbereich",
        description:
          "Ergebnisse als Artefakte speichern, Dateien in der Vorschau zeigen und den Arbeitsbereich neben der Unterhaltung anordnen.",
      },
      liveContext: {
        title: "Live-Kontext",
        description:
          "Das Live-Transkript des Gesagten sehen und auf Ihre Bitte mit dem Zuhören beginnen.",
      },
      sessions: {
        title: "Sitzungen",
        description:
          "Ihre Sitzungen durchsuchen, lesen und ordnen sowie Untersitzungen starten, ihnen schreiben und sie stoppen.",
      },
      projects: {
        title: "Projekte",
        description:
          "Ihre Projekte auflisten und sie mit Ihrer Genehmigung erstellen, bearbeiten oder löschen.",
      },
      skills: {
        title: "Skills",
        description:
          "Ihre Skills verwenden und sie in einer Unterhaltung erstellen oder bearbeiten.",
      },
      automations: {
        title: "Automationen",
        description:
          "Geplante Automationen in einer Unterhaltung erstellen, bearbeiten und ausführen.",
      },
      mcp: {
        title: "MCP-Server",
        description:
          "Werkzeuge verbundener MCP-Server verwenden und Server in einer Unterhaltung einrichten.",
      },
    },
    projectManagement: {
      title: "Projekte",
      description:
        "Verwalten Sie alle Projekte und die Daten, die Pine dafür in seinem Datenverzeichnis ablegt. Die Projektordner selbst werden nie verändert.",
      create: "Neues Projekt",
      edit: "Bearbeiten",
      actions: "Aktionen für {name}",
      loading: "Nutzung wird ermittelt…",
      sessions: "Sitzungen {size}",
      attachments: "Anhänge {size}",
      temporary: "Temporäre Dateien {size}",
      cache: "Suchcache {size}",
      clearTemporary: "Temporäre Dateien löschen",
      clearAttachments: "Anhänge löschen…",
      cleared: "{size} freigegeben",
      clearFailed: "Die Daten konnten nicht gelöscht werden",
      loadFailed: "Die Datennutzung konnte nicht ermittelt werden",
      clearAttachmentsTitle: "Anhänge von „{name}“ löschen?",
      clearAttachmentsDescription:
        "Eingefügte Bilder und lange Texte ({size}) werden gelöscht. Frühere Nachrichten, die darauf verweisen, können diese Anhänge nicht mehr in der Vorschau anzeigen.",
      clearAttachmentsAction: "Anhänge löschen",
    },
    title: "Pine-Einstellungen",
    description:
      "Legen Sie fest, wie Pine aussieht, welche Modelle es nutzt und wie es mit Ihnen zusammenarbeitet.",
    open: "Pine-Einstellungen öffnen",
    sections: {
      general: "Allgemein",
      appearance: "Darstellung",
      models: "Modelle",
      octavo: "Octavo",
      sync: "Synchronisierung",
      agent: "Agent",
      personalization: "Benutzerprofil",
      projects: "Projekte",
      remote: "Fernsteuerung",
      users: "Mehrere Benutzer",
      about: "Über",
    },
    sync: {
      favoriteModels: "Favorisierte Modelle",
      thinkingLevels: "Denkaufwand jedes Modells",
      signInTitle: "Zum Synchronisieren anmelden",
      signInDescription:
        "Einstellungen und Projekte folgen deinem Aldine Account und bleiben auf jedem Gerät gleich.",
      settings: "Einstellungen synchronisieren",
      settingsDescription:
        "Darstellung, Sprache, Profil, Modellauswahl und Agent-Schalter folgen deinem Konto. API-Schlüssel, Mikrofon, Proxy und Ordnerpfade bleiben auf diesem Gerät.",
      lastSynced: "Zuletzt synchronisiert: {time}",
      syncNow: "Jetzt synchronisieren",
      choiceTitle: "Welche Einstellungen verwenden?",
      choiceDescription:
        "Dein Konto hat bereits Einstellungen, {count} davon weichen von diesem Gerät ab. Die nicht gewählten werden ersetzt.",
      choiceChanged: "Kontoeinstellungen zuletzt geändert: {time}",
      useAccount: "Die des Kontos verwenden",
      useDevice: "Die dieses Geräts verwenden",
      cloud: "Projekte in der Cloud",
      cloudDescription:
        "Füge ein synchronisiertes Projekt zu diesem Gerät hinzu oder lösche seine Kopie in der Cloud. Um ein Projekt dieses Geräts zu synchronisieren, bearbeite es.",
      cloudEmpty: "Noch keine Projekte in der Cloud.",
      cloudDetail: "{size} · aktualisiert: {time}",
      onThisDevice: "Auf diesem Gerät",
      addToDevice: "Zu diesem Gerät hinzufügen",
      added: "„{name}“ hinzugefügt. Die Dateien werden geladen.",
      deleteCloud: "Cloud-Kopie löschen",
      deleteCloudTitle: "Cloud-Kopie von „{name}“ löschen?",
      deleteCloudDescription:
        "Alle Geräte beenden die Synchronisierung dieses Projekts. Die Dateien auf deinen Geräten bleiben erhalten.",
      usage: "Cloud-Speicher",
      usageAmount: "{used} von {limit} belegt",
      private: "Privater Modus",
      privateOff:
        "Alles wird vor dem Hochladen verschlüsselt. Derzeit verwahrt Aldine den Schlüssel für dich, sodass die Anmeldung auf einem neuen Gerät genügt. Im privaten Modus kannst nur du deine Daten öffnen.",
      privateOn:
        "Aktiv. Nur die folgenden Wege öffnen deine Daten; Aldine kann es nicht.",
      privateTurnOn: "Aktivieren",
      privateNeedsSync:
        "Aktiviere zuerst die Synchronisierung der Einstellungen oder eines Projekts, um den privaten Modus zu nutzen.",
      privateNeedsSettings:
        "Aktiviere zuerst die Synchronisierung der Einstellungen, um den privaten Modus zu nutzen.",
      privateOnComputer:
        "Privater Modus und Entsperren sind nur auf dem Computer verfügbar, auf dem Pine läuft.",
      wizardTitle: "Privaten Modus aktivieren",
      wizardIntro:
        "Pine erstellt einen neuen Schlüssel, den nur du besitzt, verschlüsselt den Cloud-Inhalt neu und lädt ihn hoch. Bei vielen Daten dauert das eine Weile.",
      wizardLoss:
        "Verlierst du den Wiederherstellungscode und alle entsperrten Geräte, kann niemand mehr den Cloud-Inhalt öffnen, auch Aldine nicht.",
      wizardCloudRun:
        "Läuft ein Projekt in der Cloud, erhält diese Cloud-Maschine den Schlüssel, weil sie ohne ihn nicht arbeiten kann.",
      wizardContinue: "Weiter",
      codeTitle: "Wiederherstellungscode sichern",
      codeDescription:
        "Speichere ihn in einem Passwortmanager oder schreibe ihn auf. Er wird nur dieses eine Mal angezeigt.",
      copyCode: "Wiederherstellungscode kopieren",
      copied: "Kopiert",
      codeSaved: "Ich habe ihn gesichert",
      confirmTitle: "Wiederherstellungscode eingeben",
      confirmDescription:
        "Gib ihn einmal von dort ein, wo du ihn gesichert hast, damit du weißt, dass du ihn wiederfindest.",
      recoveryCode: "Wiederherstellungscode",
      reencrypting: "Wird neu verschlüsselt und hochgeladen …",
      privateDone: "Privater Modus ist aktiv",
      locks: "Wege zum Entsperren",
      lockAdded: "Hinzugefügt: {time}",
      thisDevice: "Dieses Gerät",
      keyTitle: "Synchronisierung angehalten: Bestätigung nötig",
      keyMissing:
        "Dieses Gerät hat den privaten Modus verwendet, aber der Synchronisierungsdienst meldet jetzt, dass dein Konto keinen Schlüssel hat.",
      keyMissingMeaning:
        "Fahre fort, wenn du die Synchronisierungsdaten deines Kontos selbst gelöscht hast. Wenn nicht, fahre noch nicht fort: Die Inhalte in der Cloud wurden vielleicht gelöscht, oder mit dem Dienst stimmt etwas nicht.",
      keyExposed:
        "Dein Konto hat den privaten Modus verwendet und hat jetzt einen Schlüssel, den auch Aldine öffnen kann.",
      keyExposedMeaning:
        "Fahre fort, wenn du die Synchronisierung auf einem anderen Gerät neu begonnen hast. Wenn nicht, fahre noch nicht fort: Vielleicht hat sich jemand in deinem Konto angemeldet, oder mit dem Dienst stimmt etwas nicht.",
      keySafe:
        "Pine lädt nichts hoch, bis du bestätigst. Die Dateien und Einstellungen auf diesem Gerät sind alle noch da.",
      keyMine: "Das war ich …",
      keyCheckAgain: "Erneut prüfen",
      keyConfirmTitle: "Warst das wirklich du?",
      keyMissingConfirm:
        "Dieses Gerät synchronisiert seine Einstellungen und alle Projekte nicht mehr; die Dateien bleiben. Du kannst die Synchronisierung später wieder einschalten, dann verwahrt Aldine den Schlüssel. Schalte danach den privaten Modus ein, wenn nur du deine Daten öffnen können sollst.",
      keyMissingConfirmSettings:
        "Dieses Gerät synchronisiert seine Einstellungen nicht mehr und behält die vorhandenen. Du kannst die Synchronisierung später wieder einschalten, dann verwahrt Aldine den Schlüssel. Schalte danach den privaten Modus ein, wenn nur du deine Daten öffnen können sollst.",
      keyExposedConfirm:
        "Dieses Gerät synchronisiert weiter, und Aldine kann öffnen, was es ab jetzt hochlädt. Schalte den privaten Modus wieder ein, wenn nur du deine Daten öffnen können sollst.",
      keyMissingAction: "Nicht mehr synchronisieren",
      keyExposedAction: "Weiter synchronisieren",
      keyMissingDone:
        "Die Synchronisierung ist aus. Du kannst sie wieder einschalten.",
      keyExposedDone: "Bestätigt",
      removeDevice: "Gerät entfernen",
      removeDeviceIntro:
        "Pine erstellt einen neuen Schlüssel, den das entfernte Gerät nicht erhält, verschlüsselt die Inhalte in der Cloud neu und lädt sie hoch. Bei vielen Daten dauert das eine Weile. Deine anderen Geräte bleiben entsperrt.",
      removeDeviceCode:
        "Dein aktueller Wiederherstellungscode wird ungültig. Im nächsten Schritt bekommst du einen neuen.",
      removeDevicePasskeys: "Auch hinzugefügte Passkeys werden ungültig.",
      removeDeviceKeeps:
        "Das entfernte Gerät behält bereits heruntergeladene Dateien und bleibt in deinem Konto angemeldet.",
      removeDeviceKeepsSettings:
        "Das entfernte Gerät behält seine bisherigen Einstellungen und bleibt in deinem Konto angemeldet.",
      removeDeviceDone: "„{name}“ wurde entfernt",
      removeLockTitle: "„{name}“ entfernen?",
      removeLockDescription:
        "Damit lassen sich deine Daten nicht mehr entsperren. Ein bereits entsperrtes Gerät wird nicht sofort gesperrt.",
      remove: "Entfernen",
      lockedTitle: "Dieses Gerät ist gesperrt",
      lockedDescription:
        "Dein Konto nutzt den privaten Modus. Gib den Wiederherstellungscode ein oder genehmige dieses Gerät auf einem entsperrten, um weiter zu synchronisieren.",
      unlock: "Entsperren",
      unlocked: "Entsperrt",
      wrongCode:
        "Der Wiederherstellungscode stimmt nicht. Prüfe ihn und versuche es erneut.",
      askDevice: "Anderes Gerät fragen",
      waitingTitle: "Gib diesen Code auf einem anderen Gerät ein",
      waitingDescription:
        "Öffne auf einem entsperrten Gerät Einstellungen › Synchronisierung; dort erscheint die Anfrage. Sie gilt 15 Minuten.",
      passkeyAdd: "Passkey hinzufügen",
      passkeyAddDescription:
        "Auch ein Passkey kann ein neues Gerät entsperren. Pine öffnet eine Seite im Browser; gib den Code von dort hier bei der Anfrage ein.",
      passkeyUnlock: "Mit Passkey entsperren",
      passkeyWaitingTitle: "Gib diesen Code im Browser ein",
      passkeyWaitingDescription:
        "Die geöffnete Seite fragt nach diesem Code und deinem Passkey. Du kannst ihn auch auf einem entsperrten Gerät unter Einstellungen › Synchronisierung eingeben. Er gilt 15 Minuten.",
      refused: "Das andere Gerät hat die Anfrage abgelehnt.",
      requestTitle: "„{name}“ möchte entsperrt werden",
      requestDescription:
        "Gib den Code ein, den das Gerät anzeigt. Lehne ab, wenn es nicht dein eigenes ist.",
      requestCode: "Code auf dem Gerät",
      requestWrongCode:
        "Der Code stimmt nicht überein. Prüfe die Anzeige des anderen Geräts.",
      approve: "Genehmigen",
      refuse: "Ablehnen",
    },
    about: {
      version: "Version {version}",
      by: "Von {brand}",
      tagline:
        "Ein KI-Agenten-Arbeitsbereich, der allen mehr Möglichkeiten eröffnet.",
      automaticUpdates: "Updates automatisch herunterladen",
      automaticUpdatesDescription:
        "Neue Versionen werden im Hintergrund geladen. Sie entscheiden, wann Pine neu startet.",
      downloadFailed: "Pine {version} konnte nicht heruntergeladen werden.",
      downloadFailedRetrying:
        "Pine {version} konnte nicht heruntergeladen werden. Pine versucht es später automatisch erneut.",
      checkForUpdates: "Nach Updates suchen",
      checking: "Wird geprüft …",
      upToDate: "Pine ist auf dem neuesten Stand.",
      checkFailed:
        "Updates konnten nicht geprüft werden. Versuchen Sie es später erneut.",
      links: "Links",
      docs: "Dokumentation",
      source: "Quellcode",
      releaseNotes: "Versionshinweise",
      feedback: "Problem melden",
      license: "Lizenz",
      pineLicense: "GNU Affero General Public License v3.0 oder neuer",
      openSource: "Open-Source-Software",
      openSourceDescription:
        "Pine basiert auf der folgenden Open-Source-Software. Wählen Sie einen Eintrag, um seine Projektseite im Browser zu öffnen.",
      search: "Nach Name oder Lizenz suchen",
      noResults: "Keine Treffer.",
      referenced: "Übernommene und mitgelieferte Projekte",
      referencedDescription:
        "Code, den Pine übernommen hat, sowie Komponenten, Schriften und Modelle, die Pine ohne Paketinstallation mitliefert.",
      packages: "Pakete ({count})",
      kinds: {
        code: "Übernommener Code",
        components: "UI-Komponenten",
        font: "Schrift",
        native: "Native Bibliothek",
        model: "Sprachmodell",
      },
      loadFailed: "Die Open-Source-Liste konnte nicht geladen werden.",
    },
    groups: {
      language: "Oberfläche",
      notifications: "Benachrichtigungen",
      system: "System",
      theme: "Design",
      reading: "Lesen",
      defaultModel: "Standardmodell",
      modelCatalog: "Modellkatalog",
      modelRoles: "Spezialisierte Modelle",
      harness: "Verhalten",
      tools: "Werkzeuge",
    },
    sectionsLabel: "Einstellungsbereiche",
    search: {
      label: "Einstellungen suchen",
      clear: "Suche löschen",
      empty: "Keine passenden Einstellungen",
    },
    language: "Sprache",
    currency: "Währung",
    currencyAuto: "System folgen ({currency})",
    currencyDescription:
      "Für die Anzeige von Gesprächskosten und Kostenlimits, umgerechnet zum Tageskurs der EZB. Ohne Kurse werden US-Dollar angezeigt.",
    transcriptMode: "Verlaufsansicht",
    transcriptModeDescription:
      "Standard fasst die Arbeit des Agenten vor jeder Antwort in einer Live-Zusammenfassung zusammen; Ausführlich zeigt jeden Schritt, sobald er passiert",
    transcriptModeStandard: "Standard",
    transcriptModeVerbose: "Ausführlich",
    showCost: "Kosten anzeigen",
    showCostDescription:
      "Zeigt die Kosten des Gesprächs neben der Kontextauslastung unten links im Textfeld",
    swipeGestures: "Wischgesten",
    swipeGesturesDescription:
      "Seitliches Wischen in einer Unterhaltung oder Scrollen über der Schaltfläche für Modell oder Freigabemodus wechselt das Modell oder den Freigabemodus. Wenn deaktiviert, geht das nur über die Menüs.",
    appearance: "Farbmodus",
    themeSystem: "System",
    themeLight: "Hell",
    themeDark: "Dunkel",
    defaultColorTheme: "Standard-Farbdesign von Pine",
    defaultColorThemeDescription:
      "Wird als Standarddesign verwendet; die Akzentfarben der Projekte haben Vorrang.",
    networkProxy: {
      title: "Proxy",
      open: "Einrichten",
      dialogTitle: "Proxy-Einstellungen",
      description:
        "So verbinden sich Pines eigene Anfragen, etwa an Modelle, Websuche, entfernte MCP-Server und für Updates. Vom Agenten ausgeführte Befehle und lokale MCP-Server sind nicht betroffen.",
      modeSystem: "System folgen",
      modeSystemDescription:
        "Verwendet den Proxy aus den Systemeinstellungen und folgt dessen Änderungen",
      modeManual: "Manuell festlegen",
      modeManualDescription: "Verwendet immer die eingegebene Adresse",
      modeNone: "Keinen Proxy verwenden",
      modeNoneDescription: "Verbindet immer direkt",
      address: "Proxy-Adresse",
      addressDescription: "Ein HTTP- oder HTTPS-Proxy, z. B. 127.0.0.1:7890",
      addressInvalid: "Gib eine Adresse wie http://127.0.0.1:7890 ein",
      addressProtocol:
        "Nur HTTP- und HTTPS-Proxys werden unterstützt. Viele Proxy-Apps bieten auch einen HTTP-Port an.",
      addressCredentials:
        "Proxys mit Benutzername und Passwort werden nicht unterstützt",
      bypass: "Direkt verbinden mit",
      bypassDescription:
        "Hosts durch Kommas trennen; Subdomains sind eingeschlossen. Dieser Computer (localhost) wird immer direkt erreicht.",
      bypassInvalid: "Ungültiger Host: {hosts}",
      loadFailed: "Proxy-Einstellungen konnten nicht geladen werden",
      saveFailed: "Proxy-Einstellungen konnten nicht gespeichert werden",
    },
    octavoInModelMenu: {
      title: "Octavo immer im Modellmenü anzeigen",
      description:
        "Das Modellmenü führt die Modelle von Octavo immer auf, nach deinen Favoriten. Wenn ausgeschaltet, nur solange du keine Favoriten hast.",
    },
    connectionReports: {
      group: "Präferenzen",
      title: "Anonyme Analysedaten teilen",
      description:
        "Teilt Octavo höchstens einmal am Tag mit, welche seiner Adressen dieser Computer erreichen konnte und wie schnell, damit Octavo besser erreichbare Adressen wählen kann. Konto- oder Unterhaltungsdaten werden nicht gesendet. Octavo liest Provinz bzw. Region und Netzbetreiber aus der Verbindung ab und speichert die IP-Adresse nicht. Verbindungen über einen Proxy werden nicht gezählt.",
      loadFailed: "Einstellung für Analysedaten konnte nicht geladen werden",
      saveFailed:
        "Einstellung für Analysedaten konnte nicht gespeichert werden",
    },
    quickComposer: "Schnelleingabe",
    quickComposerDescription:
      "Drücken Sie {shortcut} in einer beliebigen App, um aus einem schwebenden Eingabefeld eine neue Unterhaltung zu starten.",
    quickComposerCapture: {
      title: "Schnelleingabe erfasst die aktuelle App",
      description:
        "Beim Öffnen der Schnelleingabe wird das zuletzt verwendete Fenster als Bildschirmfoto aufgenommen und der dort ausgewählte Text gelesen, um beides mit der Nachricht zu senden.",
    },
    dictationDevice: {
      title: "Mikrofon für das Diktat",
      description:
        "Ist es nicht angeschlossen, verwendet das Diktat das Mikrofon des Systems.",
      system: "System folgen",
      systemNamed: "System folgen ({name})",
      notConnected: "{name} (nicht angeschlossen)",
      loadFailed: "Mikrofone konnten nicht aufgelistet werden",
    },
    runInBackground: "Im Hintergrund weiterlaufen",
    runInBackgroundDescriptionMac:
      "Wenn Sie das letzte Fenster schließen, bleibt Pine in der Menüleiste, sodass Fernsteuerung und Schnelleingabe verfügbar bleiben. Beenden Sie Pine über das Menüleistensymbol.",
    runInBackgroundDescriptionWindows:
      "Wenn Sie das letzte Fenster schließen, bleibt Pine im Infobereich, sodass Fernsteuerung und Schnelleingabe verfügbar bleiben. Beenden Sie Pine über das Symbol im Infobereich.",
    keepAwakeWhileWorking: {
      title: "Computer wach halten, während ein Agent arbeitet",
      description:
        "Die Arbeit wird nicht unterbrochen, wenn der Computer unbeaufsichtigt ist. Der Bildschirm kann sich weiterhin ausschalten, und ein geschlossener Deckel versetzt den Computer trotzdem in den Ruhezustand.",
    },
    approximateLocation: "Ungefähren Standort mit der KI teilen",
    approximateLocationDescription:
      "Ermittelt die öffentliche IP-Adresse dieses Computers über Cloudflare und schätzt Ihre Stadt auf diesem Gerät mit der in Pine integrierten GeoIP-Datenbank (IP Geolocation by DB-IP). Nur Stadt, Region und Land gelangen zur KI. Ein VPN oder Proxy kann den Standort ungenau machen.",
    completionSignal: "Signal bei Abschluss der Arbeit",
    completionSignalOff: "Aus",
    completionSignalNotification: "Benachrichtigung",
    completionSignalNotificationSound: "Benachrichtigung und Ton",
    attentionNotifications: "Bei Freigaben und Fragen benachrichtigen",
    attentionNotificationsDescription:
      "Zeigt eine Systembenachrichtigung an, wenn Pine im Hintergrund läuft und ein Werkzeugaufruf freigegeben werden muss oder Pine Ihnen eine Frage stellt. Freigabe-Benachrichtigungen haben die Schaltflächen „Genehmigen“ und „Ablehnen“.",
    diagnosticLogging: "Diagnoseprotokollierung",
    diagnosticLoggingHelp: "Über die Diagnoseprotokollierung",
    diagnosticLoggingDescription:
      "Zeichnet lokal Fehler und Ereignisse bei der Wiederherstellung nach dem Ruhezustand auf, um die Fehlersuche zu erleichtern. Die beiden neuesten Protokolle werden aufbewahrt, insgesamt höchstens etwa 2 MB. Unterhaltungstexte sind ausgeschlossen, und Protokolle werden nie automatisch hochgeladen. Beim Ausschalten wird die Aufzeichnung gestoppt, vorhandene Protokolle bleiben erhalten.",
    contextCompactionStrategy: "Strategie zur Kontextverdichtung",
    contextCompactionStrategyHelp: "Über die Strategie zur Kontextverdichtung",
    contextCompactionStrategyDescription:
      "Die empfohlenen Einstellungen verdichten bei 80 % Kontextauslastung, begrenzt auf 400 K Token.",
    contextCompactionPassive: "Passive Verdichtung",
    contextCompactionRecommended: "Empfohlene Einstellungen verwenden",
    contextCompactionRoute: "Methode der Kontextverdichtung",
    contextCompactionRouteHelp: "Über die Methoden der Kontextverdichtung",
    contextCompactionRouteDescription:
      "„Modell“ lässt das aktuelle Modell die Zusammenfassung schreiben. Der „Semantische Algorithmus“ ruft kein Modell auf: Er extrahiert Ziele, Dateiänderungen, Commits und ein kurzes Protokoll aus der Unterhaltung, sodass die Verdichtung schneller ist und keine Token verbraucht.",
    contextCompactionRouteModel: "Modell",
    contextCompactionRouteSemantic: "Semantischer Algorithmus (Beta)",
    fontSize: "Schriftgröße",
    fontSizeDescription:
      "Skaliert Text, Bedienelemente und Abstände in ganz Pine, in allen offenen Fenstern",
    fontSizeDefault: "{size} % (Standard)",
    fontSizeOption: "{size} %",
    monetFont: "Monet-Schriftfamilie",
    monetFontDescription:
      "Zeigt Antworten, Sitzungstitel und Überschriften in einer Serifen-Leseschrift.",
    invertDocuments: "Dokumente im Dunkelmodus invertieren",
    invertDocumentsDescription:
      "Öffnet PDFs, Präsentationen und andere Dokumente im Dunkelmodus mit invertierten Seiten",
    composerGlow: "Leuchten bei der Arbeit",
    composerGlowDescription:
      "Zeigt ein Licht, das am Rand des Eingabefelds entlangläuft, während der Agent arbeitet",
    helpGuides: "Schaltflächen für Anleitungen",
    helpGuidesDescription:
      "Zeigt Schaltflächen, die bebilderte Anleitungen öffnen, etwa im Menü der Freigabemodi und bei der Kontextnutzung",
    setupAssistant: "Einrichtungsassistent",
    setupAssistantDescription:
      "Modell verbinden, Umgangston und Arbeitsweise noch einmal durchgehen",
    setupAssistantRun: "Erneut starten",
    replySuggestions: "Antwortvorschläge",
    replySuggestionsDescription:
      "Schlägt nach der Antwort des Agenten eine nächste Nachricht im Eingabefeld vor; mit Tab übernehmen. Nutzt das Modell für Prompt-Optimierung.",
    replySuggestionStyle: "Meinen Prompt-Stil nachahmen",
    replySuggestionStyleDescription:
      "Formuliert Antwortvorschläge so, wie Sie schreiben. Sendet eine regelmäßig erneuerte Auswahl Ihrer letzten kurzen Nachrichten aus allen Projekten als Referenz an das Modell für Prompt-Optimierung.",
    startupAnimation: "Startanimation",
    startupAnimationDescription:
      "Spielt beim Öffnen von Pine die Logo-Animation ab. Wenn aus, wird das Fenster einfach eingeblendet",
    sidebarVibrancy: "Natives Seitenleistenmaterial",
    sidebarVibrancyDescription:
      "Stellt die Seitenleiste mit dem nativen macOS-Seitenleistenmaterial dar",
    modelCatalogRefresh: "Modellkataloge",
    modelCatalogRefreshDescription:
      "Ruft die neuesten Modelllisten der eingerichteten Anbieter ab.",
    modelCatalogRefreshAction: "Jetzt aktualisieren",
    modelCatalogRefreshing: "Wird aktualisiert…",
    modelCatalogRefreshed: "Modellkataloge aktualisiert",
    autoApprovalStrategy: "Pfad der automatischen Freigabe",
    autoApprovalModel: "Prüfung durch ein Modell",
    autoApprovalDecisions: "Decisions-Modell (Beta)",
    autoApprovalModelDescription:
      "„Automatisch genehmigen“ und „Autonomes Arbeiten“ verwenden für jede Prüfung das Modell für Titelerzeugung und Prüfung.",
    autoApprovalDecisionsDescription:
      "Decisions sortiert zuerst vor: allow läuft direkt weiter, und needs_user öffnet eine Bestätigungskarte. Abgelehnte Aufrufe oder eine nicht verfügbare Vorsortierung gehen an das Modell für Titelerzeugung und Prüfung, das die endgültige Entscheidung samt Begründung trifft. „Autonomes Arbeiten“ fragt den Benutzer nicht.",
    decisionsModel: "Decisions-Vorsortiermodell",
    selectDecisionsModel: "Modell auswählen",
    autoApprovalHelp: "Über die Pfade der automatischen Freigabe",
    decisionsSignedOut:
      "Melden Sie sich bei Ihrem Aldine Account an, um dieses Octavo-Modell zu nutzen; bis dahin wird die Prüfung durch ein Modell verwendet.",
    decisionsCredentialMissing:
      "OpenRouter ist nicht eingerichtet. Fügen Sie unter {link} Zugangsdaten hinzu; bis dahin wird die Prüfung durch ein Modell verwendet.",
    utilityModel: "Modell für Titelerzeugung",
    approvalModel: "Modell für Freigabeprüfung",
    promptRewriteModel: "Modell für Prompt-Optimierung",
    liveTranslationModel: "Modell für Live-Übersetzung",
    defaultModelUnset: "Nicht festgelegt",
    defaultModelUnsetDescription:
      "Neue Sitzungen starten mit dem Modell, das du zuletzt für eine neue Sitzung gewählt hast",
    defaultModelSetDescription: "Jede neue Sitzung startet mit diesem Modell",
    clearDefaultModel: "Zurücksetzen",
    selectUtilityModel: "Modell auswählen",
    noUtilityModelSelected: "Kein Modell ausgewählt",
    automaticModel: {
      title: "Wie Titel",
      session: "Wie neue Sitzungen",
      octavo: "Empfohlen",
      default: "Standard",
    },
    imageModel: "Modell für Bilderzeugung",
    selectImageModel: "Modell auswählen",
    noImageModelSelected: "Standardmodell",
    imageModelUnconfigured:
      "Fügen Sie unter {link} einen OpenRouter-API-Schlüssel hinzu oder melden Sie sich bei OpenAI Codex an, um Bilder zu erzeugen.",
    imageModelChatGpt:
      "GPT Image über Ihr ChatGPT-Abo. Bilder nutzen das Codex-Kontingent des Abos. Der Weg führt über ChatGPT selbst statt über eine öffentliche API und kann sich mit einem späteren Update ändern.",
    videoModel: "Modell für Videoerzeugung",
    selectVideoModel: "Modell auswählen",
    noVideoModelSelected: "Kein Modell ausgewählt",
    videoModelUnconfigured:
      "OpenRouter ist noch nicht eingerichtet. Fügen Sie über {link} den API-Schlüssel hinzu.",
    webService: {
      addKey: "Schlüssel hinzufügen",
      change: "Ändern",
      dialogTitle: "Websuche einrichten",
      service: "Dienst",
      apiKey: "API-Schlüssel",
      enterKey: "Geben Sie Ihren {service}-API-Schlüssel ein",
      keepKey: "Schlüssel vorhanden; leer lassen, um ihn zu behalten",
      keySource: "Einen Schlüssel erhalten Sie auf {site}.",
      signInForOctavo:
        "Melden Sie sich unter Einstellungen › Octavo bei Aldine Account an, um Octavo by Aldine zu nutzen.",
      octavoAllowance:
        "Suchen zählen wie Unterhaltungen zum Kontingent Ihres Tarifs. Ein Schlüssel ist nicht nötig.",
    },
    userProfileAddressLabel: "Name und Pronomen",
    userProfileNicknamePlaceholder: "Wie soll Pine Sie nennen?",
    userProfileAddressDescription:
      "Pine verwendet diesen Namen, wenn es passt, und die Pronomen, wenn es in der dritten Person über Sie schreibt, etwa in Dokumenten oder Nachrichten, die es für Sie verfasst.",
    userProfilePronounsLabel: "Pronomen",
    userProfilePronounsUnspecified: "Keine Angabe",
    userProfilePronounsHe: "er/ihm",
    userProfilePronounsShe: "sie/ihr",
    userProfilePronounsThey: "they/them (neutral)",
    userProfilePronounsCustom: "Benutzerdefiniert",
    userProfilePronounsCustomLabel: "Eigene Pronomen",
    userProfilePronounsCustomPlaceholder: "Eigene Pronomen eingeben",
    userProfileStyleLabel: "Kommunikationsstil",
    userProfileStyleCalm: "Ruhig und professionell",
    userProfileStyleNeutral: "Neutral",
    userProfileStyleWarm: "Warm und freundlich",
    userProfileStyleCalmDescription:
      "Verwendet knappe, direkte Sprache mit Fokus auf Effizienz und präzise Bedeutung, in einem ernsten, sachlichen und kooperativen Ton.",
    userProfileStyleNeutralDescription:
      "Ein ausgewogener, natürlicher Ton, weder förmlich noch überschwänglich: direkt und ehrlich, ohne Schmeichelei und Übertreibung.",
    userProfileStyleWarmDescription:
      "Spricht wie ein hilfsbereiter guter Freund: herzlich und begeistert und bei Bedarf auch emotional unterstützend.",
    userProfileTechLabel: "Technischer Hintergrund",
    userProfileTechGeneral: "Allgemeiner Benutzer",
    userProfileTechProfessional: "Professioneller Benutzer",
    userProfileTechGeneralDescription:
      "Vermeidet unnötigen Fachjargon, erklärt die Arbeit in klarer, zielorientierter Sprache, hilft bei der Wahl der klügsten Option und bietet einfache Alternativen an, wenn etwas schiefgeht.",
    userProfileTechProfessionalDescription:
      "Verzichtet auf übermäßige Erklärungen, vermittelt komplexe technische Details direkt und bietet einem experimentierfreudigen Benutzer anspruchsvolle Lösungen, wobei der konstruktivste Weg gewählt wird.",
    userProfileWorkStyleLabel: "Arbeitsstil",
    userProfileWorkStyleCollaborate: "Zusammenarbeit",
    userProfileWorkStyleTakeover: "Vollständige Übernahme",
    userProfileWorkStyleCollaborateDescription:
      "Pine geht davon aus, dass du die Datei neben dem Chat geöffnet hast, verweist auf Abschnitte, Absätze oder Zeilennummern, statt sie zu wiederholen, hält dich auf dem Laufenden und fragt vor wichtigen Entscheidungen nach.",
    userProfileWorkStyleTakeoverDescription:
      "Pine treibt die Aufgabe selbst voran und zitiert oder fasst die besprochenen Stellen einer Datei zusammen, sodass du Ergebnisse und Änderungen verstehst, ohne die Datei zu öffnen.",
    interactiveAnswers: "Interaktive Antworten",
    interactiveAnswersDescription:
      "Pine darf bei Bedarf interaktive Checklisten, Rechner, Tabellen und Diagramme in Antworten einfügen.",
    interimAnswers: "Zwischenantworten",
    interimAnswersDescription:
      "Pine darf eine vorläufige Antwort aus seinem Wissen oder jeden gelösten Teil zeigen, bevor es mit Suchen oder Arbeiten fertig ist.",
    userProfileDetailsLabel: "Weitere persönliche Angaben",
    userProfileDetailsPlaceholder:
      "Zum Beispiel: Ihr Beruf, Interessen, Vorlieben oder aktuelle Ziele",
    userProfileDetailsDescription:
      "Diese Angaben helfen Pine, Sie besser zu verstehen.",
    userProfileInstructionsLabel: "Benutzerdefinierte Anweisungen",
    userProfileInstructionsPlaceholder:
      "Geben Sie weitere Wünsche an, wie Pine arbeiten soll…",
    userProfileInstructionsDescription:
      "Personalisierung auf Systemebene; Sicherheits- und Freigaberegeln gelten weiterhin.",
  },
  models: {
    current: "Aktuelles Modell",
    favorites: "Favoriten",
    loading: "Modelle werden geladen",
    recent: "Zuletzt verwendet",
    reasoning: "Denkaufwand",
    reasoningFaster: "Schneller",
    reasoningSmarter: "Gründlicher",
    picker: {
      title: "Modell auswählen",
      description:
        "Durchsuchen Sie eingerichtete Modelle oder fügen Sie einen Anbieter hinzu",
      searchPlaceholder: "Anbieter und Modelle suchen…",
      empty: "Keine passenden Modelle",
      manageServiceOrModel: "Anbieter und Modelle verwalten",
      addCustomModel: "Eigenes Modell hinzufügen",
      addFavorite: "{model} als Favorit markieren",
      backToModels: "Zurück zu den Modellen",
      browse: "Alle Modelle durchsuchen…",
      contextWindow: "Kontextfenster: {tokens}",
      decisionsTitle: "Decisions-Modell auswählen",
      decisionsDescription:
        "Wählen Sie das Modell, das Tool-Aufrufe vor dem Genehmigungsmodell vorsortiert.",
      decisionsSearchPlaceholder: "Decisions-Modelle suchen",
      decisionsEmpty: "Keine passenden Decisions-Modelle",
      imageTitle: "Bildmodell auswählen",
      imageDescription:
        "Wählen Sie das Standardmodell für die Bilderzeugung. GPT Image läuft über Ihr ChatGPT-Abo.",
      imageSearchPlaceholder: "Bildmodelle suchen…",
      imageEmpty: "Keine passenden Bildmodelle",
      chatGptImageHint:
        "Neuestes Modell Ihres ChatGPT-Abos · nutzt Codex-Kontingent",
      chatGptImageSignIn:
        "Melden Sie sich bei OpenAI Codex an, um es zu nutzen",
      videoTitle: "Videomodell auswählen",
      videoDescription:
        "Durchsuchen Sie die Videomodelle und wählen Sie das Standardmodell für die Videoerzeugung.",
      videoSearchPlaceholder: "Videomodelle suchen…",
      retainsData:
        "Der Anbieter speichert Prompts und Ergebnisse eine Zeit lang",
      videoEmpty: "Keine passenden Videomodelle",
      removeFavorite: "{model} aus den Favoriten entfernen",
      vision: "Bilderkennung",
      editCustomModel: "Eigenes Modell bearbeiten",
      deleteCustomModel: "Eigenes Modell löschen",
      deleteCustomModelTitle: "{model} löschen?",
      deleteCustomModelDescription:
        "Das eigene Modell wird aus der lokalen Datei models.json entfernt.",
    },
    custom: {
      title: "Modell hinzufügen",
      description:
        "Erstellen Sie einen Anbieter oder fügen Sie einem bereits genutzten Anbieter ein Modell hinzu.",
      providerMode: "Anbieter",
      newProvider: "Eigener Anbieter",
      existingProvider: "Vorhandener Anbieter",
      provider: "Vorhandener Anbieter",
      selectProvider: "Anbieter auswählen",
      existingProviderDescription:
        "Verwendet den vorhandenen Endpunkt und die Zugangsdaten dieses Anbieters.",
      providerName: "Anbietername",
      providerNamePlaceholder: "Mein lokaler Anbieter",
      providerId: "Anbieter-ID",
      providerIdInvalid:
        "Geben Sie eine gültige Anbieter-ID aus Kleinbuchstaben, Ziffern, Punkten, Bindestrichen oder Unterstrichen ein.",
      baseUrl: "Basis-URL",
      api: "API-Format",
      apiKey: "API-Schlüssel oder Wertreferenz",
      apiKeyPlaceholder: "API-Schlüssel, $ENV_VAR oder ein lokaler Platzhalter",
      apiKeyDescription:
        "Wird lokal in models.json gespeichert. Statt ein Geheimnis zu speichern, können Sie $ENV_VAR verwenden; lokale Server ohne Schlüssel akzeptieren jeden Platzhalter.",
      modelName: "Modellname (optional)",
      modelNamePlaceholder: "In Pine angezeigt",
      modelId: "Modell-ID",
      contextWindow: "Kontextfenster",
      maxTokens: "Maximale Ausgabe-Token",
      thinkingLevels: "Unterstützte Denkstufen",
      thinkingLevelsDescription:
        "Wählen Sie alle Stufen, die dieses Modell akzeptiert. Lassen Sie bei einem Modell ohne Denkfunktion nur „Aus“ ausgewählt.",
      vision: "Bildeingabe",
      visionDescription: "Das Modell akzeptiert Text und Bilder.",
      tryAutoFill: "Automatisch ausfüllen",
      autoFillDescription:
        "Sucht die eingegebene Modell-ID in models.dev und füllt Anzeigename, Kontext- und Ausgabelimits, Bildunterstützung und die bekannte Denkfähigkeit aus. Prüfen Sie die Werte vor dem Speichern.",
      save: "Modell hinzufügen",
      editTitle: "Eigenes Modell bearbeiten",
      editDescription:
        "Aktualisieren Sie die Einstellungen dieses Modells, ohne den Anbieter zu ändern.",
      editProviderDescription:
        "Der Anbieter kann nach dem Erstellen des Modells nicht mehr geändert werden.",
      editSave: "Modell speichern",
    },
    octavoSetup: {
      name: "Octavos optimierte Konfiguration",
      summary:
        "Nutzt Octavos empfohlene Modelle für Chats, Titel, Freigaben, Bilder und mehr.",
      title: "Octavos optimierte Konfiguration übernehmen?",
      description:
        "Pine nutzt dann die folgenden Octavo-Modelle anstelle deiner bisherigen. Du kannst jedes später unter Einstellungen › Modelle ändern.",
      later: "Nicht jetzt",
      apply: "Übernehmen",
      applied: "Octavos Konfiguration ist übernommen",
      failed: "Konfiguration nicht vollständig übernommen",
      failedDescription:
        "Einige Modelle wurden möglicherweise schon geändert. Versuche es erneut oder prüfe sie unter Einstellungen › Modelle.",
    },
    tiers: {
      default: "Standard",
      light: "Leicht",
      flagship: "Flaggschiff",
      test: "Test",
    },
    thinkingLevels: {
      off: "Aus",
      minimal: "Minimal",
      low: "Niedrig",
      medium: "Mittel",
      high: "Hoch",
      xhigh: "Sehr hoch",
      max: "Maximum",
    },
    thinkingLevelWarnings: {
      max: "Kann zusätzlichen Nutzen bringen, erhöht aber Kosten und Dauer der Aufgabe deutlich.",
      off: "Moderne Modelle erreichen in Pine ihre beste Leistung mit aktiviertem Denken. Wir raten bei keinem Modell davon ab, das Denken zu deaktivieren.",
    },
  },
  providers: {
    pi: {
      label: "Pi",
      title: "Aus Pis models.json (Pi oder CC Switch)",
    },
    connected: "Verbunden",
    custom: {
      label: "Benutzerdefiniert",
      edit: "Eigenen Anbieter bearbeiten",
      delete: "Eigenen Anbieter löschen",
      editTitle: "Eigenen Anbieter bearbeiten",
      editDescription:
        "Aktualisieren Sie den Endpunkt und die Zugangsdaten dieses Anbieters.",
      idDescription:
        "Die Anbieter-ID wird von gespeicherten Modellauswahlen verwendet und kann nicht geändert werden.",
      apiKeyPlaceholder: "Leer lassen, um den aktuellen Wert beizubehalten",
      apiKeyDescription:
        "Leer lassen, um den aktuellen Schlüssel oder die Wertreferenz beizubehalten.",
      save: "Anbieter speichern",
      deleteTitle: "{provider} löschen?",
      deleteDescription:
        "Der Anbieter und alle seine eigenen Modelle werden aus der lokalen Datei models.json entfernt.",
      invalidDescription:
        "Geben Sie einen Anbieternamen und eine gültige HTTP- oder HTTPS-URL ein.",
    },
    disconnect: "{provider} trennen",
    disconnectConfirm: "Zugangsdaten löschen und trennen",
    disconnectDescription:
      "Dadurch werden die von Pine gespeicherten Zugangsdaten für {provider} gelöscht und seine Modelle vorübergehend nicht verfügbar. Sie können sich jederzeit wieder verbinden.",
    disconnectTitle: "{provider} trennen?",
    modelCount: "{count} Modelle",
    picker: {
      title: "Anbieter auswählen",
      description: "Den integrierten Anbieterkatalog von Pi durchsuchen",
      searchPlaceholder: "Anbieter suchen…",
      empty: "Keine passenden Anbieter",
      all: "Anbieter",
    },
    commandCode: {
      sign_in: "Im Browser anmelden",
      api_key: "API-Schlüssel",
      finish_in_browser:
        "Schließen Sie die Anmeldung bei Command Code im Browser ab. Pine verbindet sich dann automatisch.",
      paste_instead: "Oder einen Command Code-API-Schlüssel einfügen",
      enter_key: "Command Code-API-Schlüssel eingeben",
      sign_in_timed_out:
        "Die Anmeldung bei Command Code hat zu lange gedauert. Versuchen Sie es erneut.",
      invalid_key:
        "Command Code hat diesen API-Schlüssel nicht akzeptiert. Prüfen Sie den Schlüssel und verbinden Sie Command Code erneut.",
      plan_without_api:
        "Ihr Command Code-Tarif enthält nicht den API-Zugriff, den Pine benötigt. Der Tarif Go bietet ihn nicht; wählen Sie in Command Code einen Tarif mit Zugriff auf die Provider API und versuchen Sie es erneut.",
      model_not_in_plan:
        "Ihr Command Code-Tarif enthält dieses Modell nicht. Wählen Sie ein anderes Modell oder ändern Sie Ihren Tarif in Command Code.",
      access_denied:
        "Command Code hat diese Anfrage abgelehnt. Prüfen Sie in Command Code, was Ihr Tarif und Ihr API-Schlüssel erlauben.",
    },
    auth: {
      title: "{provider} verbinden",
      method: "Authentifizierungsmethode",
      openBrowser: "Browser öffnen",
      deviceCode: "Geben Sie diesen Code im Browser ein:",
      chooseOption: "Option auswählen",
      manualCodeDescription:
        "Fügen Sie den Autorisierungscode aus Ihrem Browser ein.",
      connected: "Anbieter verbunden.",
      waiting: "Warten auf den Anbieter…",
      continue: "Weiter",
    },
  },
  environments: {
    title: "Umgebung",
    approvalMode: "Freigabemodus",
    thisDevice: "Dieses Gerät",
    short: { thisDevice: "Lokal", cloud: "Cloud" },
    cloud: "Pine Cloud",
    anotherDevice: "einem anderen Gerät",
    available: "Verfügbar",
    checking: "Wird geprüft…",
    moveTo: "Verschieben nach…",
    moveDescription: "Diese Unterhaltung auf einem anderen Gerät fortsetzen.",
    moveFailed: "Unterhaltung konnte nicht verschoben werden",
    opening: "Wird auf {device} geöffnet…",
    openFailed: "Öffnen auf {device} nicht möglich",
    attachmentsLeft: "Einige Anhänge sind auf diesem Gerät geblieben",
    draftHeld:
      "Wähle ein anderes Gerät, bevor du tippst, oder lösche zuerst Text und Anhänge.",
    syncFailed:
      "Das Projekt konnte nicht synchronisiert werden. Prüfe die Verbindung und versuche es erneut.",
    cancelFailed: "Verschieben konnte nicht abgebrochen werden",
    tooLate: "{device} hat die Unterhaltung bereits übernommen.",
    wakesWhenUsed: "Im Ruhezustand, startet bei Verwendung",
    cloudState: {
      asleep: "Im Ruhezustand",
      waking: "Wird gestartet…",
      "used-up": "Kontingent aufgebraucht",
      "not-started": "Nicht gestartet",
      locked: "Erlaubnis nötig",
    },
    unlock: {
      title: "Pine Cloud das Öffnen erlauben",
      description:
        "Dein Konto ist im privaten Modus. Danach kann der Dienst, der Pine Cloud betreibt, deine synchronisierten Projekte und Einstellungen lesen.",
      allow: "Erlauben",
      failed: "Pine Cloud konnte nicht erlaubt werden",
    },
    unavailable: {
      locked: "Braucht zuerst deine Erlaubnis",
      "used-up": "Kontingent aufgebraucht",
      "not-paired": "Zuerst einmal verbinden",
      offline: "Offline",
      "no-workspace": "Dieses Projekt ist nicht auf dem Gerät",
      browser: "In der Pine-App auf dem Computer auswählbar",
    },
    blockers: {
      "key-untrusted":
        "Der Schlüssel des Kontos hat sich geändert. Bestätige ihn, damit die Synchronisierung weitergeht.",
      "no-sync": "Synchronisiere dieses Projekt zuerst mit der Cloud.",
      "no-project":
        "Unterhaltungen ohne Projekt lassen sich nicht verschieben.",
      "not-synced":
        "Die Projektdateien sind noch nicht vollständig synchronisiert.",
      running: "Warte, bis die aktuelle Antwort fertig ist.",
      "sub-session":
        "Eine Untersitzung wird mit ihrer Unterhaltung verschoben.",
      assistant: "Der Dirigent bleibt auf diesem Gerät.",
    },
    fixes: {
      "confirm-key": "Prüfen",
      "set-up": "Einrichten",
      sync: "Synchronisieren",
      stop: "Stoppen",
      plans: "Tarife ansehen",
    },
    problems: {
      locked:
        "Erlaube Pine Cloud zuerst, dein Konto zu öffnen, in diesem Menü oder unter Einstellungen › Synchronisierung.",
      "used-up":
        "Dein Octavo-Kontingent ist aufgebraucht, deshalb kann Pine Cloud nicht laufen. Versuche es erneut, sobald es sich erneuert hat.",
      "not-started":
        "Pine Cloud konnte nicht gestartet werden. Versuche es gleich noch einmal.",
      "cloud-offline":
        "Pine Cloud ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.",
      "cloud-no-workspace":
        "Pine Cloud hat dieses Projekt noch nicht. Versuche es nach der Synchronisierung erneut.",
      "not-paired":
        "Beginne zuerst eine neue Unterhaltung auf {device}, damit es dieses Gerät zulässt.",
      "key-untrusted":
        "Der Schlüssel des Kontos hat sich geändert. Bestätige ihn auf deinen Geräten unter Einstellungen › Synchronisierung und versuche es erneut.",
      "no-sync": "Synchronisiere dieses Projekt zuerst mit der Cloud.",
      "not-synced":
        "Die Projektdateien konnten nicht vollständig synchronisiert werden. Versuche es danach erneut.",
      running: "Warte, bis die aktuelle Antwort fertig ist.",
      "sub-session":
        "Eine Untersitzung wird mit ihrer Unterhaltung verschoben.",
      assistant: "Der Dirigent bleibt auf diesem Gerät.",
      offline:
        "{device} ist nicht erreichbar. Prüfe, ob es online und Pine geöffnet ist.",
      "no-workspace": "Füge dieses Projekt zuerst auf {device} hinzu.",
      browser: "Nutze dafür die Pine-App auf dem Computer.",
      full: "Dein Cloud-Speicher ist voll. Gib Speicherplatz frei und versuche es erneut.",
      failed:
        "Etwas ist schiefgelaufen. Die Unterhaltung ist noch hier; versuche es später erneut.",
      cancelled: "Das Verschieben wurde abgebrochen.",
      "needs-plan":
        "Dein Octavo-Tarif enthält das Verschieben von Unterhaltungen zwischen Geräten nicht.",
    },
    kept: {
      title: "Eine Unterhaltung ging an zwei Orten weiter",
      description:
        "Was nur auf {device} war, ist jetzt eine eigene Unterhaltung.",
    },
    tasks: {
      title: "Hintergrundprozesse beenden?",
      description:
        "In dieser Unterhaltung laufen noch Hintergrundprozesse. Sie können nicht mitkommen und werden beendet.",
      confirm: "Beenden und verschieben",
    },
    deviceTab: {
      usedUp:
        "Dein Octavo-Kontingent ist aufgebraucht, deshalb wurde Pine Cloud angehalten. Deine Arbeit ist gespeichert.",
      notStarted: "Pine Cloud konnte nicht gestartet werden.",
      waking: "Pine Cloud wird gestartet…",
      locked:
        "Pine Cloud kann deine synchronisierten Projekte noch nicht öffnen.",
      syncSettings: "Synchronisierung",
      reconnecting: "Verbindung zu {device} wird wiederhergestellt…",
      lost: "{device} ist nicht erreichbar. Der Inhalt dieser Seite bleibt erhalten.",
      silent:
        "Pine hat dort nicht geantwortet. Prüfe die Verbindung und versuche es erneut.",
      draftFailed:
        "Der Entwurf konnte nicht gesendet werden. Er ist noch hier; versuche es später erneut.",
      tooOldTitle: "Pine auf {device} ist veraltet",
      tooOldDescription:
        "Aktualisiere Pine dort, um die Unterhaltungen in diesem Fenster zu nutzen, oder öffne es in einem eigenen Fenster.",
      openWindow: "In eigenem Fenster öffnen",
      continueHere: "Auf diesem Gerät fortfahren",
      back: "Zurück zur Unterhaltung",
    },
    card: {
      moving: "Wird nach {device} verschoben",
      preparing: "Unterhaltung wird vorbereitet…",
      uploading: "Wird hochgeladen… {percent} %",
      waiting: "Warten auf {device}",
      waitingDescription:
        "Die Unterhaltung ist hochgeladen. Sie geht dort weiter, sobald das Gerät sie übernimmt.",
      away: "Diese Unterhaltung geht auf {device} weiter",
      awayDescription:
        "Hier kannst du sie lesen. Hole sie zurück, um auf diesem Gerät weiterzumachen.",
      returning: "Wird auf dieses Gerät zurückgeholt",
      returningDescription: "{device} lädt die Unterhaltung hoch.",
      cancel: "Verschieben abbrechen",
      moveBack: "Zurückholen",
      open: "Öffnen",
    },
    /** While conversations sync between the devices by themselves. */
    synced: {
      away: "Diese Unterhaltung ist auf {device}",
      awayDescription:
        "Sie wird hier automatisch aktualisiert. Mit „Hier fortsetzen“ machst du auf diesem Gerät weiter.",
      running: "{device} arbeitet an dieser Unterhaltung",
      runningDescription: "Sobald sie anhält, kannst du sie hier fortsetzen.",
      interrupted: "{device} wurde mitten in der Arbeit getrennt",
      interruptedDescription:
        "Der letzte Teil fehlt hier vielleicht. Mach trotzdem weiter oder warte, bis das Gerät zurück ist.",
      returning: "Wird auf dieses Gerät geholt",
      returningDescription: "Neueste Nachrichten werden geladen…",
      continueHere: "Hier fortsetzen",
      open: "Auf {device} öffnen",
      tasks:
        "In dieser Unterhaltung laufen noch Hintergrundprozesse. Sie können nicht mitkommen und werden beendet.",
      endTasks: "Beenden und fortsetzen",
      failed: "Konnte hier nicht fortgesetzt werden",
      problems: {
        cancelled: "Die Unterhaltung wurde gerade verschoben oder gelöscht.",
        offline:
          "Die Cloud ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.",
        running:
          "{device} arbeitet daran. Versuche es erneut, sobald es anhält.",
        "not-synced":
          "Die neuesten Dateien oder Nachrichten sind noch nicht in der Cloud. Versuche es gleich noch einmal.",
      },
    },
  },
  projects: {
    title: "Projekte",
    temporaryWorkspace: "Kein Projekt",
    temporaryWorkspaceDescription:
      "Schnelle Arbeit, die zu keinem Projekt gehört",
    deleteAction: "Projekt löschen",
    sortByRecent: "Nach letzter Nutzung sortieren",
    welcomeTitle: "Legen wir los",
    description:
      "Ordnen Sie Sitzungen und legen Sie genau fest, auf welche Ordner die KI zugreifen darf.",
    createAction: "Neues Projekt",
    createDescription: "Wählen Sie Ordner, auf die die KI zugreifen darf",
    createTitle: "Neues Projekt",
    editTitle: "Projekt bearbeiten",
    index: {
      title: "„{name}“ indexieren?",
      description:
        "Pine erkundet in einer neuen Sitzung die Projektordner und lernt ihren Inhalt kennen, damit spätere Sitzungen das Projekt besser verstehen. Der Prompt steht im Eingabefeld, damit Sie ihn ergänzen und senden können.",
      confirm: "Projekt indexieren",
      later: "Jetzt nicht",
      prompt:
        "Indexiere dieses Projekt: Mach dich mit den Inhalten vertraut, damit spätere Sitzungen von Anfang an wissen, woran ich arbeite, und ich es nicht erneut erklären muss.\n\n- Sieh dir die Dokumente, Tabellen und anderen Unterlagen in den Projektordnern an und finde heraus, woran ich arbeite, was ich abliefern muss und wie weit es ist. Bei vielen Dateien beginne mit der Ordnerstruktur und den wenigen, die am meisten verraten.\n- Achte auf den Hintergrund, auf dem die Arbeit aufbaut: wozu die Unterlagen dienen, welche Fassungen aktuell und welche Entwürfe oder veraltet sind, häufig vorkommende Personen, Organisationen und Begriffe sowie die üblichen Formate, Stil und Konventionen.\n- Wenn das Gedächtnis verfügbar ist, halte das in wenigen Projektnotizen fest. Passwörter, Ausweisnummern, Kontonummern und andere sensible Angaben gehören nicht hinein.\n- Lies nur und mache Notizen: Ändere keine Datei.\n- Beschreibe zum Schluss in ein paar Sätzen, wie du das Projekt verstehst, und frag mich, was die Dateien nicht zeigen. Wenn die Ordner noch kaum etwas enthalten, frag mich, was ich hier vorhabe.",
      extraLine:
        "Zusätzliche Anweisungen: [[optional, wird unverändert ignoriert]]",
    },
    openAction: "Öffnen",
    emptyTitle: "Noch keine Projekte",
    emptyDescription:
      "Erstellen Sie ein Projekt und wählen Sie die Ordner aus, auf die die KI für ihre Aufgaben zugreifen darf.",
    folderCount: "{count} Ordner",
    unavailable: "Nicht verfügbar",
    lastOpened: "Zuletzt geöffnet: {date}",
    projectActions: "Aktionen für {name}",
    deleteTitle: "Projekt löschen?",
    deleteDescription:
      "Dadurch werden die Pine-Metadaten und Sitzungen von „{name}“ gelöscht. Von Ihnen hinzugefügte Dateien werden nie gelöscht.",
    searchLabel: "Projekte durchsuchen",
    searchPlaceholder: "Projekte suchen…",
    access: {
      metadata: "Dateimetadaten",
      file: "Datei",
      text: "Text",
      lines: "{count} Zeilen",
      sendToTab: "An Tab senden…",
      noSessionTabs: "Keine Sitzungs-Tabs geöffnet",
      sendFailed: "Die Datei konnte der Sitzung nicht angehängt werden",
      readOnly: "Nur Lesen",
      readWrite: "Lesen und Schreiben",
    },
    editor: {
      dialogDescription:
        "Legen Sie den Projektnamen und die Ordner fest, auf die seine Sitzungen zugreifen dürfen.",
      nameLabel: "Projektname",
      namePlaceholder: "Mein neues Projekt",
      iconLabel: "Projektsymbol",
      colorThemeLabel: "Akzentfarbe des Projekts",
      colorThemes: {
        default: "Pine-Standard",
        neutral: "Neutral",
        olive: "Oliv",
        red: "Rot",
        rose: "Rosa",
        orange: "Orange",
        green: "Grün",
        blue: "Blau",
        yellow: "Gelb",
        violet: "Violett",
      },
      defaultFolderLabel: "Standardordner",
      chooseDefaultFolder: "Standardordner auswählen",
      changeDefaultFolder: "Ändern",
      contextFoldersLabel: "Zusätzliche Kontextordner (optional)",
      addContextFolders: "Ordner hinzufügen",
      overlappingFoldersSkipped:
        "Ordner übersprungen, die bereits im Projekt sind oder einen Projektordner enthalten bzw. darin liegen",
      foldersOverlap:
        "Die Ordner eines Projekts dürfen sich nicht wiederholen oder ineinander liegen. Entferne den überlappenden Ordner und versuche es erneut",
      removeFolder: "Ordner entfernen",
      folderName: "Anzeigename",
      folderPath: "Pfad",
      accessLabel: "Zugriff",
      actionsLabel: "Aktionen",
      folderAccess: "Zugriff für {name}",
      hostFolder: {
        title: "Ordner auf dem Pine-Computer",
        description:
          "Der Browser kann den Computer, auf dem Pine läuft, nicht durchsuchen. Geben Sie den vollständigen Pfad des Ordners ein.",
        placeholder: "/Users/sie/Projects/app",
        hint: "Verwenden Sie einen absoluten Pfad, etwa /Users/sie/Projects/app.",
        absoluteRequired: "Geben Sie einen absoluten Pfad ein.",
        confirm: "Hinzufügen",
      },
    },
  },
  skills: {
    title: "Skills",
    description:
      "Verwalten Sie globale und projektbezogene Anweisungen. Globale Schalter gelten nur für dieses Projekt.",
    scope: { global: "Global", project: "Projekt" },
    piPackageReadOnly:
      "Wird von einem installierten Pi-Paket bereitgestellt. Bearbeiten Sie die Paketquelle, um diesen Skill zu ändern.",
    globalEnabledLabel: "{name} in diesem Projekt verwenden",
    new: "Neuer Skill",
    create: "Erstellen",
    empty: "Keine Skills in diesem Bereich",
    untitled: "Unbenannter Skill",
    draftBadge: "Entwurf",
    emptyDescription:
      "Ein Skill ist eine wiederverwendbare Anweisung. Der Agent nutzt ihn selbstständig, wenn eine Aufgabe zur Beschreibung passt.",
    nameLabel: "Name",
    namePlaceholder: "release-notes",
    nameHint:
      "Lässt sich später nicht ändern. Eingaben werden in Kleinbuchstaben, Ziffern und Bindestriche umgewandelt.",
    nameErrors: {
      required: "Geben Sie einen Namen ein",
      invalid:
        "Nur Kleinbuchstaben, Ziffern und Bindestriche, ohne Bindestrich am Ende",
      tooLong: "Der Name darf höchstens {max} Zeichen lang sein",
    },
    descriptionLabel: "Wann verwenden",
    descriptionPlaceholder:
      "Zum Beispiel: Beim Schreiben von Release Notes verwenden. Fasst sichtbare Änderungen im CHANGELOG-Format des Projekts zusammen.",
    descriptionHint: "Der Agent entscheidet hieran, wann er den Skill nutzt.",
    descriptionErrors: {
      required: "Beschreiben Sie, was dieser Skill tut und wann er passt",
      tooLong: "Die Beschreibung darf höchstens {max} Zeichen lang sein",
    },
    instructionsLabel: "Anweisungen",
    instructionsHint:
      "Markdown wird unterstützt. Der Agent liest den gesamten Inhalt, wenn er den Skill nutzt.",
    contentPlaceholder:
      "Schreiben Sie die Schritte, Regeln und Beispiele, denen der Agent bei dieser Aufgabe folgen soll",
    templatesLabel: "Vorlage:",
    templates: {
      workflow: {
        label: "Ablauf",
        content:
          "## Ziel\n\n- \n\n## Schritte\n\n1. \n2. \n3. \n\n## Fertig, wenn\n\n- \n",
      },
      checklist: {
        label: "Regelliste",
        content:
          "## Gilt für\n\n- \n\n## Immer\n\n- \n\n## Vermeiden\n\n- \n\n## Beispiele\n\n\n",
      },
      reference: {
        label: "Referenz",
        content:
          "## Hintergrund\n\n\n\n## Wichtige Begriffe\n\n- \n\n## Häufige Fragen\n\n- \n",
      },
    },
    optional: "Optional",
    licenseLabel: "Lizenz",
    licenseNone: "Keine",
    licenseCustom: "Andere…",
    licenseCustomPlaceholder: "Lizenzname oder -datei, z. B. LICENSE.txt",
    compatibilityLabel: "Umgebungsanforderungen",
    compatibilityPlaceholder: "Zum Beispiel: Benötigt git und Node.js 20+",
    compatibilityHint:
      "Kommandozeilenwerkzeuge, Systeme oder Netzwerkzugriff, von denen dieser Skill abhängt.",
    compatibilityTooLong: "Höchstens {max} Zeichen",
    allowedToolsLabel: "Vorab erlaubte Werkzeuge",
    allowedToolsHint:
      "Teilt dem Agenten mit, dass er diese Werkzeuge sofort nutzen darf, wenn der Skill verwendet wird. Pines Berechtigungen und Freigaben gelten weiterhin.",
    allowedToolsCustomPlaceholder: "Weiteres Werkzeug, mit Enter hinzufügen",
    allowedToolsAdd: "Hinzufügen",
    removeTool: "{name} entfernen",
    toolGroups: {
      inspect: "Ansehen",
      modify: "Ändern",
      run: "Ausführen",
      web: "Web",
    },
    tools: {
      read: "Datei lesen",
      find: "Dateien nach Namen finden",
      grep: "Inhalte durchsuchen",
      edit: "Vorhandene Dateien bearbeiten",
      write: "Dateien anlegen oder überschreiben",
      shell: "Shell-Befehle ausführen",
      webSearch: "Im Web suchen",
      webFetch: "URL öffnen",
    },
    unsaved: "Ungespeicherte Änderungen",
    resourcesLabel: "Mitgelieferte Ressourcen:",
    deleteTitle: "Skill löschen?",
    deleteDescription:
      "Möchten Sie „{name}“ wirklich löschen? Dies kann nicht rückgängig gemacht werden.",
  },
  usage: {
    title: "Nutzung",
    description: "Was jedes Modell verbraucht und gekostet hat.",
    range: "Zeitraum",
    ranges: { "7": "7 Tage", "30": "30 Tage", "90": "90 Tage", all: "Gesamt" },
    source: "Quelle",
    sources: { all: "Alle Modelle", octavo: "Octavo" },
    octavoUnavailable:
      "Octavo kann seine Aufzeichnungen gerade nicht anzeigen. Versuchen Sie es später erneut.",
    octavoNote:
      "Was Ihr Konto auf allen Computern mit Octavo verbraucht hat. Anfragen von diesem Computer stehen auch unter „Alle Modelle“. Die Kosten richten sich nach dem Listenpreis des Modells und sind keine Rechnung; für Websuche und das Lesen von Webseiten gibt es keine Angabe.",
    octavoSince:
      "Octavo führt Aufzeichnungen seit dem {date}; frühere Nutzung ist nicht enthalten.",
    groupBy: "Gruppieren nach",
    dimensions: { model: "Modell", kind: "Zweck", project: "Projekt" },
    measure: "Messgröße",
    cost: "Kosten",
    tokens: "Tokens",
    requests: "Anfragen",
    cached: "{percent} der Eingabe aus dem Cache",
    requestCount: "{count} Anfragen",
    tokenCount: "{count} Tokens",
    chartByDay: "Nutzung pro Tag",
    chartByMonth: "Nutzung pro Monat",
    rest: "Andere",
    outsideProjects: "Keinem Projekt zugeordnet",
    showAll: "Alle {count} anzeigen",
    showLess: "Weniger anzeigen",
    empty: "Keine Nutzung in diesem Zeitraum",
    emptyDescription:
      "Wähle einen längeren Zeitraum oder beginne ein Gespräch.",
    loadFailed: "Nutzung konnte nicht geladen werden",
    retry: "Erneut versuchen",
    note: "Gezählt aus den Gesprächen, die Pine aufbewahrt; gelöschte sind nicht enthalten. Die Kosten richten sich nach dem Listenpreis des Modells oder der Angabe des Dienstes. Sie sind keine Rechnung, und über ein Abo genutzte Modelle werden nicht so abgerechnet. „–“ bedeutet, dass das Modell kostenlos oder sein Preis unbekannt ist. Titel, Freigabeprüfungen, Prompt-Optimierung, Live-Übersetzung und Bilderzeugung werden gezählt, seit es diese Seite in Pine gibt.",
    kinds: {
      chat: "Gespräche",
      sideChat: "Nebenchats",
      compaction: "Kontextverdichtung",
      cache: "Cache-Erhalt",
      title: "Titel",
      approval: "Freigabeprüfungen",
      prompt: "Prompt-Optimierung und Antwortvorschläge",
      translation: "Live-Übersetzung",
      image: "Bilderzeugung",
      video: "Videoerzeugung",
      other: "Sonstiges",
    },
  },
  sessions: {
    moreSidebarMenu: "Mehr",
    searchTitle: "Sitzungen durchsuchen",
    searchDescription:
      "Titel und Unterhaltungsinhalte in allen Projekten durchsuchen",
    searchPlaceholder: "Sitzungsinhalte durchsuchen",
    searchAction: "Sitzungen durchsuchen",
    attachTitle: "Unterhaltung hinzufügen",
    attachDescription:
      "Suchen Sie eine Unterhaltung, die als JSONL-Datei angehängt werden soll",
    searching: "Suche läuft",
    newSession: "Neue Sitzung",
    showMore: "Mehr anzeigen",
    newProjectSession: "Neue Sitzung in {project}",
    current: "Aktuell",
    noSessions: "Noch keine Sitzungen",
    fromWeChat: "Aus WeChat",
    fromAssistant: "Vom Dirigenten",
    dispatchedByAssistant: "Vom Dirigenten übergeben",
    usedFromWeChat: "Aus WeChat verwendet",
    awaitingApproval: "Wartet auf deine Freigabe",
    awaitingAnswer: "Wartet auf deine Antwort",
    statusRunning: "Läuft",
    statusUnread: "Ungelesen",
    showSubSessions: "Untersitzungen anzeigen ({count})",
    hideSubSessions: "Untersitzungen ausblenden ({count})",
    onDevice: "Auf {device}",
    deleteEverywhere:
      "Sie wird auch in der Cloud und auf deinen anderen Geräten gelöscht.",
    deleteOnlyHere:
      "Sie wird nur von diesem Gerät entfernt und bleibt auf {device}.",
    deleteSubSessions: "Mitgelöschte Untersitzungen: {count}.",
    noResults: "Keine passenden Sitzungen",
    groupTitle: "Sitzungsordner",
    createGroupAction: "Neuer Ordner",
    newProjectGroup: "Neuer Ordner in {project}",
    createGroupTitle: "Ordner erstellen",
    createGroupDescription:
      "Fassen Sie zusammengehörige Unterhaltungen des Projekts zusammen.",
    renameGroupAction: "Ordner umbenennen",
    renameGroupTitle: "Ordner umbenennen",
    renameGroupDescription:
      "Geben Sie einen neuen Namen für diesen Ordner ein.",
    deleteGroupAction: "Ordner löschen",
    deleteGroupTitle: "Ordner löschen?",
    deleteGroupDescription:
      "Der Ordner „{name}“ wird gelöscht. Seine Unterhaltungen kehren ins Projekt zurück und bleiben erhalten.",
    groupNameLabel: "Ordnername",
    groupNamePlaceholder: "z. B. Produktplanung",
    emptyGroup: "Keine Unterhaltungen in diesem Ordner",
    pinned: "Angeheftet",
    pinAction: "Unterhaltung anheften",
    unpinAction: "Unterhaltung lösen",
    moveToGroupAction: "In Ordner verschieben",
    removeFromGroupAction: "Aus Ordner entfernen",
    renameAction: "Unterhaltung umbenennen",
    findAction: "Unterhaltung durchsuchen",
    forkAction: "Unterhaltung duplizieren",
    forkName: "{name} (Kopie)",
    exportAction: "Unterhaltung exportieren",
    exportSuccess: "Unterhaltung exportiert",
    exportFailedTitle: "Die Unterhaltung konnte nicht exportiert werden",
    exportFailedDescription:
      "Wählen Sie einen beschreibbaren Speicherort für die Markdown-Datei und versuchen Sie es erneut.",
    renameTitle: "Unterhaltung umbenennen",
    renameDescription:
      "Geben Sie einen neuen Namen für diese Unterhaltung ein.",
    nameLabel: "Name der Unterhaltung",
    deleteAction: "Unterhaltung löschen",
    deleteTitle: "Unterhaltung löschen?",
    deleteDescription:
      "„{name}“ und die zugehörigen Nachrichten werden dauerhaft gelöscht.",
  },
  mcp: {
    title: "MCP-Server",
    description:
      "Verbinden Sie externe Werkzeuge über den MCP-Adapter. Änderungen gelten für die aktuelle Sitzung.",
    project: "Projekt",
    global: "Alle Projekte",
    name: "Servername",
    definition: "Serverkonfiguration (JSON)",
    definitionHelp:
      "Verwenden Sie command und args für einen lokalen Server oder url für einen entfernten Server. Weitere Adapteroptionen können hier ergänzt werden.",
    configured: "Eingerichtet",
    status: {
      connected: "Verbunden",
      disabled: "Deaktiviert",
      needsAuth: "Autorisierung erforderlich",
      failed: "Verbindung fehlgeschlagen",
      cached: "Zwischengespeichert",
      notConnected: "Nicht verbunden",
    },
    enabled: "Server aktivieren",
    empty: "Keine Server eingerichtet",
    emptyDescription:
      "Fügen Sie einen Server hinzu, damit der Agent seine Werkzeuge nutzen kann.",
    add: "Server hinzufügen",
    edit: "Bearbeiten",
    editTitle: "MCP-Server bearbeiten",
    remove: "Entfernen",
    cancel: "Abbrechen",
    save: "Speichern",
    refresh: "Status aktualisieren",
    saved: "MCP-Server gespeichert",
    removed: "MCP-Server entfernt",
    invalidName:
      "Verwenden Sie für den Servernamen Buchstaben, Ziffern, Punkte, Unterstriche oder Bindestriche.",
    invalidDefinition:
      "Geben Sie ein JSON-Objekt mit einem Befehl oder einer URL ein.",
    duplicateName:
      "In diesem Bereich gibt es bereits einen Server mit diesem Namen.",
    removeTitle: "MCP-Server entfernen?",
    removeDescription: "{name} aus dieser Konfiguration entfernen?",
  },
  project: {
    cacheLoss: {
      switched: "Zu {model} gewechselt. ",
      cost: "Ein Modellwechsel mitten in einer langen Unterhaltung kann die nächste Nachricht deutlich verlangsamen und verteuern, und das Modell arbeitet womöglich weniger zuverlässig.",
      allowance:
        "Ein Modellwechsel mitten in einer langen Unterhaltung kann die nächste Nachricht deutlich verlangsamen und viel mehr Kontingent verbrauchen, und das Modell arbeitet womöglich weniger zuverlässig.",
      switchBack: "Zurückwechseln",
      confirmTitle: "Zu {model} wechseln?",
      confirmAction: "Wechseln",
    },
    octavoTrial: {
      available:
        "Sie können Octavo {plan} {days} Tage lang testen. Die Testphase beginnt mit Ihrer ersten Nachricht. Danach gilt der Tarif Free, und es wird nichts abgebucht.",
      started:
        "Ihre Testphase für {plan} hat begonnen und endet am {date}. Danach gilt der Tarif Free, und es wird nichts abgebucht.",
      ending:
        "Ihre Testphase für {plan} endet am {date}. Sie haben {used} des Kontingents verbraucht. Mit Free ist das Wochenkontingent kleiner, es läuft weniger gleichzeitig, und nur die Modelle von Free sind enthalten. Es wird nichts abgebucht.",
    },
    octavoUsage: {
      fast: "Ihr Octavo-Kontingent wird schneller verbraucht, als es sich erneuert: Bereits {used} sind aufgebraucht.",
      low: "Von Ihrem Octavo-Kontingent sind nur noch {left} übrig.",
      "used-up": "Ihr Octavo-Kontingent ist aufgebraucht.",
      subscribe: "Abonnieren",
      buyCredits: "Credits kaufen",
      testModel: {
        fast: "Das Wochenlimit von {model} wird schneller verbraucht, als es sich erneuert: Bereits {used} sind aufgebraucht.",
        low: "Vom Limit von {model} sind nur noch {left} übrig.",
        "used-up":
          "Das Limit von {model} ist aufgebraucht. Andere Modelle funktionieren weiterhin.",
      },
    },
    sideChat: {
      title: "Seitenchat",
      followUpTitle: "Nachfrage",
      notSaved: "Nicht gespeichert",
      delete: "Nachfrage löschen",
      close: "Seitenchat schließen",
      readOnlyHint:
        "Frag zu diesem Gespräch. Ein Seitenchat kann Dateien lesen und im Web suchen, aber nichts ändern.",
      placeholder: "Frage stellen",
      stop: "Stoppen",
      send: "Senden",
      sendFailed: "Frage konnte nicht gesendet werden",
      deleteFailed: "Nachfrage konnte nicht gelöscht werden",
      deleteTitle: "Diese Nachfrage löschen?",
      deleteDescription:
        "Die Nachfrage und ihre Antworten werden dauerhaft gelöscht, und die Textstelle wird nicht mehr hervorgehoben.",
      deleteConfirm: "Löschen",
      openFailed: "Seitenchat konnte nicht geöffnet werden",
      needsConversation: "Sende zuerst eine Nachricht",
      waitForMessage: "Warte, bis die Antwort fertig ist",
      overlaps: "Dieser Text gehört schon zu einer Nachfrage",
      discardTitle: "Seitenchat schließen?",
      discardDescription:
        "Dieser Seitenchat wird nicht gespeichert. Beim Schließen gehen Fragen und Antworten verloren.",
      discard: "Schließen und verwerfen",
      discardTabTitle: "Diesen Tab schließen?",
      discardTabDescription:
        "Diese Unterhaltung hat einen nicht gespeicherten Seitenchat. Beim Schließen des Tabs werden seine Fragen und Antworten dauerhaft gelöscht.",
      discardTab: "Tab schließen",
    },
    choices: { listLabel: "Ausgewählt" },
    quote: {
      label: "Zitat",
      listLabel: "Zitierte Stellen",
      remove: "Zitat entfernen",
      comment: "Kommentar",
    },
    selection: {
      label: "Ausgewählter Text",
      quote: "Zitieren",
      followUp: "Nachfragen",
    },
    closeProject: "Projekt schließen",
    workbench: {
      toggle: "Arbeitsbereich ein-/ausblenden",
      switchPanel: "Bereich wechseln",
      resize: "Größe des Arbeitsbereichs ändern",
      resizeCards: "Größe der Karten ändern",
      addCard: "Karte hinzufügen",
      closeCard: "Karte schließen",
      beta: "Beta",
      panels: {
        artifacts: "Artefakte",
        tasks: "Hintergrundprozesse",
        preview: "Vorschau",
        files: "Dateien",
        "side-chat": "Seitenchat",
        "live-context": "Live-Kontext",
      },
      liveContext: {
        start: "Starten",
        resume: "Fortsetzen",
        continue: "Weiter aufnehmen",
        pause: "Pausieren",
        stop: "Beenden",
        sources: "Quellen",
        language: "Sprache",
        options: "Aufnahmeoptionen",
        source: {
          mic: "Mikrofon",
          system: "Systemaudio",
        },
        speaker: {
          mic: "Ich",
          system: "Andere",
        },
        state: {
          preparing: "Wird vorbereitet …",
          downloading: "Sprachmodell wird geladen …",
          listening: "Hört zu",
          connecting: "Verbindung wird hergestellt …",
          paused: "Pausiert",
          stopping: "Wird beendet …",
        },
        engine: {
          label: "Transkribieren mit",
          octavo: "Octavo",
          octavoNote: "Unterscheidet Sprecher und erkennt die Sprache",
          device: "Auf diesem Mac",
          deviceNote: "Kostenlos, auch offline",
          signIn: "Für Octavo anmelden",
          fallbackLanguage: "Sprache, falls dieser Mac übernimmt",
        },
        fallback: {
          title: "Gerade transkribiert dieser Mac",
          usage_limit:
            "Deine Octavo-Nutzung ist aufgebraucht. Sprecher werden vorerst nicht unterschieden.",
          usage_limit_until:
            "Deine Octavo-Nutzung ist bis {time} aufgebraucht. Sprecher werden so lange nicht unterschieden.",
          plan_closed:
            "Dein Tarif umfasst Octavo derzeit nicht. Sprecher werden vorerst nicht unterschieden.",
          account:
            "Octavo ist für dein Konto nicht verfügbar. Sprecher werden vorerst nicht unterschieden.",
          signed_out:
            "Du bist bei Aldine Account abgemeldet. Sprecher werden vorerst nicht unterschieden.",
          unreachable:
            "Octavo ist nicht erreichbar. Pine versucht es weiter und wechselt von selbst zurück.",
          unavailable:
            "Octavo kann gerade nicht transkribieren. Sprecher werden vorerst nicht unterschieden.",
        },
        speakers: {
          numbered: "Sprecher {n}",
          rename: "Umbenennen",
          mergeInto: "Zusammenführen mit",
          chipHint: "Klicken zum Umbenennen oder Zusammenführen",
          resetName: "„{name}“ verwenden",
          manage: "Sprecher",
          title: "Sprecher",
          nameOf: "Name für {name}",
          segments: "{n} Abschnitt | {n} Abschnitte",
          mergeLabel: "{name} zusammenführen mit",
          unknown: "Noch unklar, wer spricht",
          echo: "Echo des Systemtons",
        },
        elsewhere: "Eine andere Unterhaltung nimmt gerade Live-Kontext auf.",
        empty: {
          octavo:
            "Transkribiert ein Meeting oder eine Vorlesung für diese Unterhaltung und unterscheidet die Sprecher. Das Audio geht zum Transkribieren an Octavo und wird nie gespeichert.",
          device:
            "Transkribiert ein Meeting oder eine Vorlesung auf diesem Mac für diese Unterhaltung. Audio wird nie gespeichert.",
        },
        systemSilent: {
          title: "Noch kein Systemaudio",
          description:
            "Wenn etwas abgespielt wird, erlaube Pine unter Systemeinstellungen › Datenschutz & Sicherheit › Bildschirm- & Systemaudioaufnahme.",
        },
        languageMismatch: {
          title: "Klingt nach {language}",
          description:
            "Live-Kontext erkennt gerade {current}. Beim Wechsel bleibt das Transkript erhalten und es geht auf {language} weiter.",
          action: "Zu {language} wechseln",
        },
        transcript: "Transkript",
        waiting: "Warte auf die ersten Worte…",
        waitingPaused: "Pausiert. Fortsetzen, um weiter zu transkribieren.",
        menu: "Live-Kontext-Aktionen",
        delete: {
          action: "Live-Kontext löschen",
          title: "Diesen Live-Kontext löschen?",
          description:
            "Das Transkript und die Sprechernamen dieser Unterhaltung werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.",
          stopsCapture: "Die Aufnahme wird zuerst beendet.",
          confirm: "Löschen",
          failed: "Live-Kontext konnte nicht gelöscht werden",
        },
        level: "Eingangspegel",
        levelBoth: "Eingangspegel: Mikrofon in Textfarbe, Systemaudio in Grau",
        noSession:
          "Öffne eine Unterhaltung, um Live-Kontext dafür aufzunehmen.",
        showElsewhere: "Anzeigen",
        openSettings: "Systemeinstellungen öffnen",
        translation: {
          toggle: "Übersetzen in {language}",
          into: "Übersetzen in",
          sameLanguage:
            "Die Sprache ist bereits {language}, daher wird nichts übersetzt.",
          pending: "Wird übersetzt",
          error: {
            no_model: {
              title: "Kein Modell zum Übersetzen",
              description:
                "Wähle unter Einstellungen › Modelle ein Modell für Live-Übersetzung und schalte die Übersetzung erneut ein. Die Transkription läuft weiter.",
            },
            failed: {
              title: "Die Übersetzung funktioniert gerade nicht",
              description:
                "Pine versucht es weiter. Die Transkription läuft weiter.",
            },
          },
        },
        dismiss: "Schließen",
        error: {
          permission: {
            mic: {
              title: "Mikrofonzugriff ist aus",
              description:
                "Erlaube Pine unter Systemeinstellungen › Datenschutz & Sicherheit › Mikrofon und starte dann erneut.",
            },
            system: {
              title: "Zugriff auf Systemaudio ist aus",
              description:
                "Erlaube Pine unter Systemeinstellungen › Datenschutz & Sicherheit › Bildschirm- & Systemaudioaufnahme und starte dann erneut.",
            },
          },
          unsupported_locale:
            "Diese Sprache kann auf diesem Mac nicht transkribiert werden",
          assets_failed: "Das Sprachmodell konnte nicht geladen werden",
          generic: "Beim Live-Kontext ist ein Problem aufgetreten",
        },
        loadFailed: "Transkript konnte nicht geladen werden",
        actionFailed: "Live-Kontext reagiert nicht",
        unavailable: {
          platform: "Live-Kontext benötigt macOS 26 oder neuer.",
          "helper-missing": "Dieser Pine-Build enthält keinen Live-Kontext.",
        },
      },
      artifacts: {
        empty:
          "Dateien, die Pine in dieser Unterhaltung als Ergebnis einreicht, erscheinen hier.",
        openFailed: "Diese Datei konnte nicht geöffnet werden",
        preview: "Im Arbeitsbereich ansehen",
        versions: {
          menu: "Versionsverlauf",
          currentFile: "Aktuelle Datei",
          openFailed: "Diese Version konnte nicht geöffnet werden",
          viewing: "Version vom {time}",
          backToCurrent: "Zurück zur aktuellen Datei",
          count: "{count} Versionen gespeichert",
          loadFailed: "Der Versionsverlauf konnte nicht geladen werden",
          empty:
            "Für diese Datei wurden keine Versionen gespeichert. Versionen werden ab der nächsten Einreichung durch Pine gespeichert.",
          current: "Aktuell",
          backup: "Vor dem Wiederherstellen",
          pruned: "Entfernt, um Speicher zu sparen",
          tooLarge: "Zu groß zum Speichern",
          failed: "Nicht gespeichert",
          compare: "Mit aktueller Datei vergleichen",
          compareFailed: "Diese Version konnte nicht verglichen werden",
          identical: "Diese Version entspricht der aktuellen Datei.",
          binary: "Diese Datei kann nicht als Text verglichen werden.",
          missing: "Unter diesem Pfad gibt es die Datei nicht mehr.",
          diffTooLarge: "Diese Datei ist zu groß zum Vergleichen.",
          modified: "Die Datei wurde seit der letzten Einreichung geändert.",
          readOnly:
            "Nur Dateien in einem Projektordner mit Lese- und Schreibzugriff können wiederhergestellt werden.",
          restore: "Wiederherstellen",
          restoreTitle: "Diese Version wiederherstellen?",
          restoreDescription:
            "{name} wird durch die Version vom {time} ersetzt. Die aktuelle Datei bleibt im Verlauf, sodass du das rückgängig machen kannst.",
          restored: "Version wiederhergestellt",
          restoreFailed: "Diese Version konnte nicht wiederhergestellt werden",
          saveAs: "Speichern unter…",
          saveFailed: "Diese Version konnte nicht gespeichert werden",
          saved: "Kopie dieser Version gespeichert",
        },
      },
      preview: {
        empty:
          "Wählen Sie unter Artefakte eine Datei aus, um sie hier anzuzeigen.",
        failed: "Diese Datei konnte nicht geladen werden",
        unsupported: "Für diese Datei ist keine Vorschau möglich",
        openInTab: "In Tab öffnen",
      },
    },
    todos: {
      heading: "Aufgaben",
      progress: "{completed}/{total}",
      blockedBy: "nach {ids}",
      statuses: {
        pending: "Offen",
        in_progress: "In Arbeit",
        completed: "Erledigt",
        deleted: "Gelöscht",
      },
      dialog: {
        title: "Alle Aufgaben",
        summaryCompleted: "{completed}/{total} erledigt",
        summaryInProgress: "{count} in Arbeit",
        summaryPending: "{count} offen",
        emptyTitle: "Noch keine Aufgaben",
        emptyDescription: "Bitten Sie den Agenten, welche anzulegen!",
      },
    },
    backgroundTasks: {
      heading: "Hintergrundprozesse",
      running: "{count} laufen",
      empty: "Keine Hintergrundprozesse",
      stop: "Beenden",
      native: "Native Berechtigungen",
      sandboxed: "Projekt-Sandbox",
      exitCode: "Exit {code}",
      stopped: "{name} beendet",
      stopFailed: "Der Prozess konnte nicht beendet werden",
      statuses: {
        running: "Läuft",
        completed: "Abgeschlossen",
        failed: "Fehlgeschlagen",
        killed: "Beendet",
      },
      dialog: {
        description: "{status} · {id}",
        duration: "Dauer",
        started: "Gestartet",
        ended: "Beendet",
        permissions: "Berechtigungen",
        timeout: "Zeitlimit",
        timeoutValue: "{seconds} s",
        exitCode: "Exit-Code",
        command: "Befehl",
        details: "Beschreibung",
        outputFile: "Ausgabedatei",
        error: "Fehler",
        output: "Ausgabe",
        noOutput: "Noch keine Ausgabe",
        outputTail: "Die letzten {shown} von {total} werden angezeigt",
        outputFailed: "Die Ausgabe konnte nicht gelesen werden",
        copyPath: "Pfad kopieren",
        pathCopied: "Ausgabepfad kopiert",
        copyFailed: "Der Pfad konnte nicht kopiert werden",
        gone: "Dieser Prozess ist nicht mehr verfügbar.",
      },
    },
    preferences: "Projekteinstellungen",
    manageProjects: "Projekte verwalten",
    version: "Version {version}",
    skills: "Skills",
    preview: {
      file: "Datei",
      text: "Text",
      lines: "{count} Zeilen",
      pages: "{count} Seiten",
      sendToTab: "An Tab senden…",
      sendSelectionToTab: "Auswahl an Tab senden…",
      rendered: "Gerendert",
      invertColors: "Farben invertieren",
      zoom: "Zoom",
      zoomValue: "Zoom: {value} %",
      openDefault: "Mit Standardanwendung öffnen",
      openDefaultFailed:
        "Die Datei konnte nicht mit der Standardanwendung geöffnet werden",
      selectedContent: "Ausgewählter Inhalt",
      newSession: "Sitzung erstellen",
      noSessionTabs: "Keine Sitzungs-Tabs geöffnet",
      sendFailed: "Die Datei konnte der Sitzung nicht angehängt werden",
      failedTitle: "Vorschau der Datei nicht möglich",
      failedDescription:
        "Die Datei wurde möglicherweise verschoben oder gelöscht oder verwendet eine nicht unterstützte Kodierung oder ein nicht unterstütztes Medienformat.",
      retry: "Erneut versuchen",
      unsupportedTitle: "Vorschau nicht verfügbar",
      unsupportedDescription:
        "Unterstützt werden Text und Code, Bilder, Audio und Video, PDF, Office-Dokumente, Archive, E-Mails, E-Books, CAD-Zeichnungen, 3D-Modelle und mehr.",
      tooLarge:
        "Textdateien über 2 MB können noch nicht in der Vorschau angezeigt werden.",
      documentTooLarge:
        "Dateien über 1 GB können noch nicht in der Vorschau angezeigt werden.",
      documentControls: "Dokumentsteuerung",
      search: "Im Dokument suchen",
      searchPrevious: "Vorheriger Treffer",
      searchNext: "Nächster Treffer",
      searchCount: "{current}/{total}",
      previousPage: "Vorherige Seite",
      nextPage: "Nächste Seite",
      page: "Seite",
      fitWidth: "An Breite anpassen",
      play: "Wiedergabe",
      pause: "Pause",
      seek: "Wiedergabeposition",
      mute: "Stummschalten",
      unmute: "Ton einschalten",
      media: {
        controls: "Wiedergabesteuerung",
        loop: "Wiederholen",
        speed: "Wiedergabegeschwindigkeit",
        volume: "Lautstärke",
        fullscreen: "Vollbild",
        exitFullscreen: "Vollbild beenden",
        pictureInPicture: "Bild-im-Bild",
        exitPictureInPicture: "Bild-im-Bild beenden",
        commentMoment: "Diesen Moment kommentieren",
        commentSpan: "{span} kommentieren",
        commentHint:
          "Mit gedrückter Umschalttaste über die Zeitleiste ziehen oder I und O drücken, um einen Abschnitt zu markieren.",
        commentAt: "Kommentar bei {time}: {comment}",
      },
      rotateLeft: "Nach links drehen",
      rotateRight: "Nach rechts drehen",
      tableSize: "{rows} Zeilen · {columns} Spalten",
      rowNumber: "Zeilennummer",
      truncatedRows: "Die ersten {count} Zeilen werden angezeigt",
      table: "Tabelle",
      fontSamplePlaceholder: "Beispieltext eingeben",
      fontSampleCjk: "天地玄黄 宇宙洪荒 The quick brown fox",
      fontVersion: "Version {version}",
      fontGlyphs: "{count} Glyphen",
      copyColor: "{color} kopieren",
      colorCopied: "{color} kopiert",
      colorCopyFailed: "Die Farbe konnte nicht kopiert werden",
      paletteEmpty: "Die Palette enthält keine Farben",
      layers: "Ebenen",
      showAllLayers: "Alle Ebenen anzeigen",
      hideAllLayers: "Alle Ebenen ausblenden",
      pianoRoll: "Piano Roll",
      midiTempo: "{bpm} BPM",
      midiTracks: "{count} Spuren",
      midiNotes: "{count} Noten",
      midiTrack: "Spur",
      midiInstrument: "Instrument",
      midiChannel: "Kanal",
      midiNoteCount: "Noten",
      psdUntitledLayer: "Unbenannte Ebene",
      midiUntitled: "Spur {index}",
      midiPercussion: "Schlagzeug",
      toggleTrack: "{name} ein- oder ausblenden",
      archiveFilter: "Dateien filtern",
      archiveChoose: "Wählen Sie eine Datei für die Vorschau",
      archiveLocked: "Dieses Archiv ist verschlüsselt",
      archiveWrongPassword: "Das Passwort ist falsch",
      archivePassword: "Passwort",
      archiveUnlock: "Öffnen",
      sheet: "Tabellenblatt",
      sheetFallback: "Tabellenblatt {index}",
      geoNoProperties: "Dieses Objekt hat keine Eigenschaften",
      modelFit: "An Ansicht anpassen",
      modelDisplay: "Anzeigeoptionen",
      modelWireframe: "Drahtgitter",
      modelGrid: "Raster",
      modelAxes: "Achsen",
      modelRotate: "Automatisch drehen",
      modelStats: "{meshes} Meshes · {triangles} Dreiecke",
      modelUnsupported:
        "IFC und Rhino 3DM benötigen eine Modellierungs-Engine, die Pine noch nicht enthält.",
      modelPoints: "{points} Punkte",
      zoomIn: "Vergrößern",
      zoomOut: "Verkleinern",
      cadMonochrome: "Einfarbig",
      cadExport: "Als Bild exportieren",
      cadStats: "{entities} Objekte · {layers} Ebenen",
      edaView: "Inhaltsansicht",
      edaStreams: "Streams {count}",
      edaStrings: "Text {count}",
      edaStream: "Stream",
      edaSize: "Bytes",
      edaText: "Text",
      edaLayer: "Ebene {layer}",
      ebookContents: "Inhaltsverzeichnis",
      ebookChapterFailed: "Dieses Kapitel konnte nicht geöffnet werden.",
      worksheet: "Arbeitsblatt",
      slideshow: "Präsentieren",
      pageLabel: "Seite {page}",
      typstFailed: "Dieses Typst-Dokument lässt sich nicht kompilieren",
      mailView: "Nachrichtenansicht",
      mailBody: "Nachricht",
      mailHeaders: "Header",
      mailFrom: "Von",
      mailTo: "An",
      mailCc: "Cc",
      mailDate: "Datum",
      mailEmpty: "Diese Nachricht hat keinen Inhalt",
      mailNoSubject: "(Kein Betreff)",
      mailUnknownSender: "Unbekannter Absender",
      archiveEmpty: "Keine Dateien gefunden",
      archiveEmptyDescription:
        "Das Archiv ist leer oder verwendet eine Kompression, die Pine nicht lesen kann, etwa Zstandard.",
      details: {
        title: "Details",
        hide: "Seitenleiste ausblenden",
        type: "Typ",
        size: "Größe",
        modified: "Geändert",
        created: "Erstellt",
        location: "Ort",
        encoding: "Kodierung",
        lines: "Zeilen",
        dimensions: "Abmessungen",
        duration: "Dauer",
        pages: "Seiten",
        rows: "Zeilen",
        columns: "Spalten",
        yes: "Ja",
        no: "Nein",
        properties: {
          title: "Titel",
          subject: "Betreff",
          author: "Autor",
          lastModifiedBy: "Zuletzt geändert von",
          application: "Anwendung",
          producer: "Erzeugt mit",
          keywords: "Stichwörter",
          documentCreated: "Dokument erstellt",
          documentModified: "Dokument geändert",
          published: "Veröffentlicht",
          publisher: "Verlag",
          identifier: "Kennung",
          language: "Sprache",
          version: "Formatversion",
          words: "Wörter",
          characters: "Zeichen",
          paragraphs: "Absätze",
          slides: "Folien",
          sheets: "Tabellenblätter",
          chapters: "Kapitel",
          tables: "Tabellen",
          layers: "Ebenen",
          colorMode: "Farbmodus",
          bitDepth: "Farbtiefe",
          resolution: "Auflösung",
          frames: "Frames",
          camera: "Kamera",
          taken: "Aufgenommen",
          codec: "Codec",
          frameRate: "Bildrate",
          sampleRate: "Abtastrate",
          channels: "Kanäle",
          bitrate: "Bitrate",
          artist: "Interpret",
          album: "Album",
          from: "Von",
          to: "An",
          cc: "Cc",
          sent: "Gesendet",
          attachments: "Anhänge",
          delimiter: "Trennzeichen",
          lineEndings: "Zeilenenden",
          syntax: "Syntax",
          entries: "Einträge",
          topics: "Themen",
          encrypted: "Verschlüsselt",
          fontFamily: "Schriftfamilie",
          fontStyle: "Schnitt",
          glyphs: "Glyphen",
          features: "Features",
          geometry: "Geometrie",
          vertices: "Eckpunkte",
          meshes: "Meshes",
          materials: "Materialien",
          tracks: "Spuren",
          tempo: "Tempo",
          timeSignature: "Taktart",
          colors: "Farben",
          units: "Einheiten",
          entities: "Objekte",
          uncompressedSize: "Entpackte Größe",
          comment: "Kommentar",
        },
      },
      annotations: {
        comment: "Kommentieren",
        placeholder: "Kommentar hinzufügen…",
        cancel: "Abbrechen",
        title: "Kommentare",
        empty: "Noch keine Kommentare",
        emptyDescription:
          "Kommentare, die Sie in der Vorschau hinzufügen, erscheinen hier.",
        send: "{count} Kommentar senden | {count} Kommentare senden",
        clearAll: "Alle löschen",
        clearTitle: "Alle Kommentare löschen?",
        clearDescription:
          "Dadurch wird {count} Kommentar zu dieser Datei entfernt. | Dadurch werden {count} Kommentare zu dieser Datei entfernt.",
        clearConfirm: "Löschen",
        edit: "Bearbeiten",
        delete: "Löschen",
        save: "Speichern",
        orphaned: "Originaltext geändert",
        fileChanged: "Datei geändert",
        line: "Zeile {line}",
        lines: "Zeilen {start}–{end}",
        sourceView: "Quelltextansicht",
        renderedView: "Gerenderte Ansicht",
        page: "Seite {number}",
        slide: "Folie {number}",
        area: "Bereich",
        regionPercent:
          "Bereich: {x} % von links, {y} % von oben, {width} % breit, {height} % hoch",
        regionOfSize: "{area} (gesamt: {width} × {height} {unit})",
        emptyArea:
          "Markieren Sie einen Bereich und schreiben Sie einen Kommentar.",
        emptyAreaOrText:
          "Markieren Sie einen Bereich oder Text und schreiben Sie einen Kommentar.",
        commentOnArea: "Bereich kommentieren",
        drawHint: "Ziehen, um einen Bereich zu markieren",
        limit: "Eine Datei kann bis zu {max} Kommentare enthalten.",
      },
    },
    contentTabs: {
      emptyTitle: "Keine Tabs geöffnet",
      emptyDescription:
        "Wählen Sie in der Seitenleiste eine Datei für die Vorschau aus oder starten Sie eine neue Sitzung.",
      newSession: "Neue Sitzung",
      addTab: "Sitzungs-Tab hinzufügen",
      moreActions: "Weitere Aktionen",
      closeTab: "{name} schließen",
      switchTab: "Tab wechseln",
      switchComputer: "Computer wechseln",
      tabListLabel: "Geöffnete Inhalte",
      shortcuts: {
        newTab: "Neuer Tab",
        closeTab: "Tab schließen",
        newWindow: "Neues Fenster",
        toggleSidebar: "Linke Seitenleiste ein-/ausblenden",
      },
    },
    composer: {
      sendTo: "An {name} senden",
      sendToLabel: "Projekt für diese Sitzung auswählen",
      chooseProjectLabel: "Projekte",
      chooseProjectPlaceholder: "Projektnamen eingeben…",
      chooseProjectHint: "auswählen",
      skipProjectHint: "schließen",
      noProjectMatches: "Keine passenden Projekte",
      commands: {
        label: "Befehle",
        mode: "Freigabemodus",
        run: "ausführen",
        complete: "vervollständigen",
        noOptions: "Keine passenden Optionen",
        needsConversation: "nach der ersten Nachricht verfügbar",
        whileRunning: "nach Ende der Antwort verfügbar",
        notRunning: "keine laufende Antwort",
        noEffort: "bei diesem Modell nicht einstellbar",
        text: {
          compact: "worauf sich die Zusammenfassung konzentrieren soll",
          rename: "der neue Name",
          side: "eine Frage, die sofort gestellt wird",
          new: "die erste Nachricht der neuen Sitzung",
          search: "wonach gesucht werden soll",
          orchestrator: "eine Nachricht an den Dirigenten",
        },
        groups: {
          session: "Sitzung",
          message: "Nachricht",
          pine: "Pine",
        },
      },
      label: "Sitzungsnachricht",
      placeholder:
        "Beschreiben Sie eine Aufgabe oder präzisieren Sie, was Sie brauchen…",
      draftPlaceholder:
        "Beschreiben Sie eine Aufgabe oder geben Sie {'@'} ein, um ein Projekt auszuwählen",
      steeringPlaceholder: "Anforderungen ergänzen oder die Richtung ändern…",
      optimizePrompt: "Prompt optimieren",
      optimizingPrompt: "Wird optimiert…",
      optimizePromptFailed: "Der Prompt konnte nicht optimiert werden",
      optimizePromptFailedDescription:
        "Prüfe das Modell für Prompt-Optimierung unter Einstellungen › Modelle und versuche es erneut.",
      undoPromptOptimization: "Optimierung rückgängig machen",
      acceptReplySuggestion: "Mit Tab oder → den Vorschlag übernehmen",
      useReplySuggestion: "Vorschlag übernehmen",
      addAttachment: "Anhang hinzufügen",
      addFile: "Datei hinzufügen",
      addFolder: "Ordner hinzufügen",
      addSession: "Unterhaltung",
      addProject: "Projekt",
      projectAttachment: "Projekt",
      attachProjectTitle: "Projekt hinzufügen",
      attachProjectDescription:
        "Der Agent kann auch in dessen Ordnern arbeiten, mit demselben Zugriff wie in jenem Projekt.",
      noOtherProjects: "Es gibt kein weiteres Projekt zum Hinzufügen.",
      folderAttachment: "Ordner",
      sessionAttachment: "Unterhaltung",
      untitledSessionAttachment: "Unbenannte Unterhaltung",
      attachmentLines: "Zeilen {startLine}–{endLine}",
      openAttachment: "Anhang {name} öffnen",
      attachmentOpenFailed:
        "Der Anhang konnte nicht mit der Standardanwendung des Systems geöffnet werden",
      removeAttachment: "Anhang {name} entfernen",
      contextSelection: "Ausgewählt: „{text}“",
      authoring: {
        skill: "Skill mit Pine erstellen",
        automation: "Automatisierung mit Pine erstellen",
        mcp: "MCP-Server mit Pine verwalten",
        remove: "Stattdessen normal unterhalten",
      },
      folderGrants: {
        label: "Für diese Unterhaltung geöffnete Ordner",
        revoke: "Zugriff auf {path} entziehen",
        revokeFailed: "Der Zugriff auf den Ordner konnte nicht entzogen werden",
      },
      contextCapturing: "Die vorherige App wird erfasst…",
      contextRemove: "zum Entfernen",
      contextRemoveButton: "Kontext entfernen",
      attachmentPickerFailed:
        "Die ausgewählten Elemente konnten nicht geöffnet oder geprüft werden",
      attachmentDropFailed:
        "Die abgelegten Anhänge konnten nicht geprüft werden",
      attachmentPasteFailed:
        "Der eingefügte Text, das Bild oder die Datei konnte nicht gespeichert werden",
      sessionAttachmentFailed:
        "Die ausgewählte Unterhaltung konnte nicht angehängt werden",
      dropAttachmentsTitle: "Zum Hinzufügen von Anhängen ablegen",
      dropAttachmentsDescription:
        "Sie können mehrere Dateien oder Ordner gleichzeitig hinzufügen",
      send: "Nachricht senden",
      steer: "Antwort lenken",
      stop: "Antwort stoppen",
      sendWithoutScrolling: "Senden, ohne nach unten zu scrollen",
      sendInBackground: "Im Hintergrund senden",
      dictate: "Diktieren",
      stopDictation: "Diktat beenden",
      dictationPreparing: "Wird vorbereitet …",
      dictationListening: "Hört zu …",
      dictationFinishing: "Letzte Wörter werden eingefügt …",
      dictationFailed: "Das Diktat ist fehlgeschlagen",
      steerWithoutScrolling: "Lenken, ohne nach unten zu scrollen",
      withdrawSteering: "Vorgemerkte Nachricht zurückziehen",
      withdrawSteeringFailed:
        "Die vorgemerkte Nachricht konnte nicht zurückgezogen werden",
      withdrawSteeringLabel: "Zurückziehen",
      titleSuggestion: "Diese Sitzung in „{title}“ umbenennen?",
      titleSuggestionHint:
        "Du hast diese Sitzung selbst benannt, daher fragt Pine, bevor der Titel geändert wird.",
      titleSuggestionAccept: "Umbenennen",
      titleSuggestionDismiss: "Nicht jetzt",
      titleSuggestionNever: "Nicht mehr vorschlagen",
      titleSuggestionFailed:
        "Der Sitzungstitel konnte nicht aktualisiert werden",
      sendSteeringNow: "Vorgemerkte Nachricht jetzt senden",
      sendSteeringNowLabel: "Jetzt senden",
      sendSteeringNowFailed:
        "Die vorgemerkte Nachricht konnte nicht gesendet werden",
      sendAllSteeringNowFailed:
        "Die vorgemerkten Nachrichten konnten nicht gesendet werden",
      model: "Modell",
      selectModel: "Modell auswählen",
      reasoningEffort: "Denkaufwand",
      approval: {
        askForPermissionLabel: "Selbst prüfen",
        askForPermission:
          "Fragt bei nicht autorisierten Vorgängen außerhalb des Arbeitsbereichs nach Bestätigung.",
        agentDecidesLabel: "Automatisch genehmigen",
        agentDecides: "Balanciert Autonomie und Kontrolle; fragt gezielt nach.",
        autonomousLabel: "Autonomes Arbeiten",
        autonomous: "Maximale Autonomie; hält nie zum Nachfragen an.",
        yoloLabel: "YOLO",
        yolo: "Hebt alle Berechtigungsbeschränkungen auf. Nicht empfohlen.",
        yoloConfirmTitle: "„YOLO“ aktivieren?",
        yoloConfirmDescription:
          "Auch wenn moderne Sprachmodelle deutlich besser geworden sind, können ihre Ergebnisse weiterhin unvorhersehbar sein. Wenn Sie diese Option aktivieren, übernehmen Sie die Verantwortung für unwiderruflichen Datenverlust und andere mögliche Risiken.",
        yoloConfirmAction: "Aktivieren",
        yoloDontShowAgain: "Nicht mehr anzeigen",
        yoloHint:
          "YOLO ist aktiviert. Es hebt alle Berechtigungsbeschränkungen auf. Das kann zu unwiderruflichem Datenverlust führen.",
      },
      contextUsage: {
        label: "Kontextauslastung",
        usedTokens: "Verbrauchte Token",
        contextWindow: "Kontextfenster",
        utilization: "Auslastung",
        cost: "Kosten der Unterhaltung",
        cacheHitRate: "Cache-Trefferquote",
        responseSpeed: "Antworttempo",
        peak: "Spitze",
        peakDescription:
          "DeepSeek berechnet zu dieser Tageszeit den doppelten Preis.",
        cacheExpired: "Cache abgelaufen",
        cacheExpiredIdle:
          "Die Unterhaltung hat eine Weile geruht, daher muss das Modell sie ganz neu verarbeiten. Die nächste Nachricht kann langsamer sein und mehr Kontingent verbrauchen.",
        cacheExpiredSwitchedAllowance:
          "Das neue Modell muss zuerst die ganze Unterhaltung verarbeiten. Die nächste Nachricht kann langsamer sein und mehr Kontingent verbrauchen.",
        cacheExpiredSwitchedCost:
          "Das neue Modell muss zuerst die ganze Unterhaltung verarbeiten. Die nächste Nachricht kann langsamer sein und mehr kosten.",
        cacheExpiredLevelAllowance:
          "Der Denkaufwand wurde geändert, daher muss das Modell eventuell die ganze Unterhaltung erneut verarbeiten. Die nächste Nachricht kann langsamer sein und mehr Kontingent verbrauchen.",
        cacheExpiredLevelCost:
          "Der Denkaufwand wurde geändert, daher muss das Modell eventuell die ganze Unterhaltung erneut verarbeiten. Die nächste Nachricht kann langsamer sein und mehr kosten.",
        unknown: "Unbekannt",
        compactNow: "Kontext jetzt verdichten",
        compacting: "Wird verdichtet…",
        costLimit: "Kostenlimit der Sitzung",
        limitReachedTitle: "Kostenlimit erreicht",
        limitReachedDescription:
          "Diese Sitzung hat {cost} ausgegeben, das Limit von {limit} erreicht und wurde gestoppt.",
        limitReachedPrompt:
          "Diese Sitzung hat ihr Kostenlimit erreicht. Erhöhe oder entferne das Limit, um fortzufahren.",
      },
    },
    approvalReasons: {
      failures: {
        noApprovalModel: "Es ist kein Freigabemodell konfiguriert.",
        noResponse: "Das Prüfmodell hat keine Antwort geliefert.",
        noRuling: "Das Prüfmodell hat keine Entscheidung abgegeben.",
        malformedRulings:
          "Die Entscheidungen des Prüfmodells waren fehlerhaft.",
        rulingCountMismatch:
          "Das Prüfmodell hat nicht genau eine Entscheidung pro Tool-Aufruf geliefert.",
        streamFailed: "Der Stream des Prüfmodells ist fehlgeschlagen.",
        omittedCall:
          "Das Prüfmodell hat diesen Tool-Aufruf in seinen Entscheidungen ausgelassen.",
      },
      autoReviewUnavailable: "Automatische Prüfung nicht verfügbar: {detail}",
      autoReviewerDenied:
        "Die automatische Prüfung hat diesen Aufruf abgelehnt.",
      escalationLimit:
        "Zu viele Eskalationen in diesem Durchgang; der Agent muss Aktion und Begründung überarbeiten, bevor er es erneut versucht.",
      authorizationUnclear:
        "Die Begründung belegt noch keine Berechtigung für diesen Aufruf; der Agent muss genauen Bedarf und Umfang erklären, bevor er es erneut versucht.",
    },
    approvalRequest: {
      autoApprovalFailed: "Automatische Freigabe fehlgeschlagen",
      autoApprovalFallback:
        "Die automatische Freigabe ist fehlgeschlagen. Bitte manuell prüfen.",
      title: "Freigabe erforderlich",
      triggerPreExecution:
        "Pine bittet vor der Ausführung dieses Vorgangs um Bestätigung.",
      triggerSandboxDenied:
        "Dieser Vorgang wurde von der Sandbox blockiert. Bei Freigabe wird er außerhalb der Sandbox erneut ausgeführt.",
      triggerAuthorizeDenied:
        "Dieser Vorgang greift auf einen Pfad außerhalb der mit Pine geteilten Ordner zu. Bei Freigabe wird er unabhängig von den Ordnerfreigaben ausgeführt.",
      triggerDestructivePattern:
        "Dieser Vorgang entspricht einem Muster für destruktive Befehle. Bitte prüfen Sie ihn vor der Ausführung.",
      triggerPrivilegedExecution:
        "Dieser Vorgang verlangt eine native Ausführung außerhalb der Projekt-Sandbox von Pine.",
      triggerLongContextActivation:
        "Pine möchte neue Tools aktivieren. Bitte bestätigen Sie das zuerst.",
      explanationLoading: "Das Freigabemodell beschreibt diesen Vorgang…",
      risks: "Risiken",
      details: "Technische Details",
      explainedBy: "Vom Freigabemodell erklärt",
      explanationCaveat:
        "So versteht das Freigabemodell die Anfrage. Ausgeführt werden die ursprünglichen Parameter unter „Technische Details“.",
      detailsReason: "Warum Pine fragt",
      detailsDescription: "Beschreibung des Agenten",
      detailsParameters: "Ursprüngliche Parameter",
      mcp: {
        titleAdd: "Pine möchte den MCP-Server „{name}“ hinzufügen.",
        titleUpdate: "Pine möchte den MCP-Server „{name}“ ändern.",
        titleRename:
          "Pine möchte den MCP-Server „{previousName}“ ändern und in „{name}“ umbenennen.",
        titleEnable: "Pine möchte den MCP-Server „{name}“ wieder aktivieren.",
        intro:
          "Nach der Freigabe kann der Agent ab der nächsten Nachricht seine Werkzeuge verwenden.",
        runs: "Läuft auf diesem Computer",
        runsNote: "Mit Ihren Berechtigungen, außerhalb der Sandbox von Pine.",
        connects: "Verbindet sich mit",
        scope: "Verfügbar in",
        scopeGlobal: "Allen Projekten",
        scopeProject: "Nur diesem Projekt",
        credentials: "Erhaltene Zugangsdaten",
        credentialsNote: "Die Werte sind ausgeblendet.",
        definition: "Serverdefinition",
      },
      liveContext: {
        title: "Pine möchte in diesem Gespräch den Live-Kontext starten.",
        intro: {
          octavo:
            "Er sendet, was er hört, zum Transkribieren an Octavo, und der Agent kann das Transkript lesen. Audio wird nie gespeichert.",
          device:
            "Er transkribiert, was dieser Mac hört, und der Agent kann das Transkript lesen. Audio wird nie gespeichert.",
        },
        note: "Du kannst ihn jederzeit über die Live-Kontext-Karte pausieren oder beenden.",
      },
      folderAccess: {
        title:
          "Pine möchte in dieser Unterhaltung Ordner außerhalb des Projekts verwenden.",
        note: "Das gilt nur für diese Unterhaltung. Die Ordner erscheinen dann über dem Textfeld, wo Sie jeden einzeln wieder entziehen können.",
        include: "Zugriff auf {path} erlauben",
        access: "Zugriffsrecht für {path}",
        allow: "In dieser Unterhaltung erlauben",
        addToProject: "Zum Projekt hinzufügen",
        addFailed: "Die Ordner wurden nicht zum Projekt hinzugefügt",
        addFailedDescription:
          "Möglicherweise arbeitet gerade eine andere Unterhaltung des Projekts, oder ein Ordner überschneidet sich mit einem des Projekts. Sie können die Ordner weiterhin nur für diese Unterhaltung erlauben.",
      },
      detailsReviewerNotes: "Hinweise der Prüfung",
      approve: "Genehmigen",
      reject: "Ablehnen",
      activateNow: "Jetzt aktivieren",
      compactFirst: "Komprimieren, dann fortfahren",
      abortActivation: "Stoppen",
      activationTools: {
        activate_computer_use:
          "Computersteuerung: Pine kann Ihren Bildschirm sehen und Ihre Apps bedienen.",
        activate_skill_authoring:
          "Skill-Erstellung: Pine kann Skills erstellen und bearbeiten.",
        activate_automation_authoring:
          "Automatisierungen erstellen: Pine kann Automatisierungen erstellen und bearbeiten.",
        activate_mcp_authoring:
          "MCP-Verwaltung: Pine kann MCP-Server hinzufügen, ändern und entfernen.",
        activate_media_generation:
          "Mediengenerierung: Pine kann Bilder und Videos erzeugen.",
      },
      activationWhy:
        "Dieses Modell kann mitten in einer Unterhaltung keine neuen Tools aufnehmen. Die Aktivierung ändert den Anfang der Anfrage, sodass der vom Anbieter zwischengespeicherte Kontext von etwa {tokens} unbrauchbar wird.",
      activationNowEffect:
        "Jetzt aktivieren: In dieser Runde wird der gesamte Kontext zum vollen Preis neu verarbeitet, die Antwort ist langsamer und teurer. Danach funktioniert das Caching wieder normal.",
      activationCompactEffect:
        "Komprimieren, dann fortfahren: Die Unterhaltung wird zuerst zusammengefasst, danach werden die Tools aktiviert. Das Komprimieren nutzt den zwischengespeicherten Kontext und kostet meist deutlich weniger als eine Neuverarbeitung; spätere Runden sind kürzer und günstiger. Frühe Details können in der Zusammenfassung fehlen.",
      guide: "Mit Hinweis ablehnen",
    },
    questionnaireRequest: {
      progress: "Frage {current} von {total}",
      customAnswer: "Eigene Antwort eingeben…",
      required: "Wählen Sie eine Antwort, um fortzufahren.",
      previous: "Zurück",
      next: "Weiter",
      cancel: "Abbrechen",
      submit: "Absenden",
    },
    transcript: {
      search: {
        placeholder: "In der Unterhaltung suchen",
        results: "Suchergebnisse",
        noResults: "Keine Treffer gefunden",
        loading: "Frühere Nachrichten werden durchsucht",
        you: "Du",
        pine: "Pine",
      },
      deleteMessage: "Nachricht löschen",
      confirmDeleteMessage: "Löschen bestätigen",
      deleteMessageFailed: "Die Nachricht konnte nicht gelöscht werden",
      copyMessage: "Nachricht kopieren",
      copyMessageFailed: "Die Nachricht konnte nicht kopiert werden",
      editMessage: "Nachricht bearbeiten",
      retry: "Erneut versuchen",
      retryFailed: "Erneuter Versuch nicht möglich",
      editMessageFailed:
        "Die bearbeitete Nachricht konnte nicht erneut gesendet werden",
      editMessageLabel: "Bearbeitete Nachricht",
      sendEditedMessage: "Senden",
      error: "Fehler",
      stopped: "Gestoppt",
      busyError: {
        retrying: "Der Modelldienst ist ausgelastet. Neuer Versuch…",
        retryingCount:
          "Der Modelldienst ist ausgelastet. Neuer Versuch ({attempt} von {max})…",
      },
      networkError: {
        retrying: "Netzwerkproblem. Neuer Versuch…",
        retryingCount: "Netzwerkproblem. Neuer Versuch ({attempt} von {max})…",
        failed:
          "Die Verbindung wurde unterbrochen, daher ist diese Antwort unvollständig. Prüfen Sie Ihr Netzwerk und versuchen Sie es erneut.",
        failedAfterRetries:
          "Die Verbindung wurde unterbrochen und kam auch nach {retries} neuen Versuchen nicht zurück. Prüfen Sie Ihr Netzwerk und versuchen Sie es erneut.",
      },
      queuedSubSession: {
        status: "Diese Untersitzung wartet, bis sie an der Reihe ist.",
        hint: "Ihr Octavo-Tarif führt bereits so viele Untersitzungen gleichzeitig aus wie möglich. Diese beginnt von selbst, sobald eine andere fertig ist.",
      },
      queuedRequest: {
        status: "Diese Antwort wartet, bis sie an der Reihe ist.",
        hint: "Ihr Octavo-Tarif führt bereits so viele Anfragen gleichzeitig aus wie möglich. Diese wird von selbst fortgesetzt, sobald eine andere fertig ist.",
      },
      awaitingResponse: {
        status: "Pine wartet noch auf eine Antwort des Modellanbieters.",
        hint: "Wenn diese Meldung länger als einige Dutzend Sekunden bleibt, prüfen Sie Ihre Netzwerkverbindung und die Verfügbarkeit des Modellanbieters.",
      },
      emptyDescription: "Fragen, delegieren oder einem Einfall folgen",
      emptyTitle: "Wagen Sie das Unmögliche",
      loadHistory: "Frühere Nachrichten laden",
      loadingHistory: "Wird geladen",
      scrollToBottom: "Nach unten scrollen",
      outline: "Gliederung der Unterhaltung",
      outlineAttachments: "[Anhang]",
      outlineInteractive: "[Interaktiver Inhalt]",
      outlineEmpty:
        "Ihre Beiträge erscheinen hier, sobald Sie eine Nachricht senden.",
      thinking: "Denkprozess",
      thinkingActive: "Denkt nach ({duration})",
      thinkingComplete: "Nachgedacht: {duration}",
      thinkingCompleteWithoutDuration: "Nachgedacht",
      workBlock: {
        failed: "Fehlgeschlagen",
        steps: "{count} Schritte ausgeführt",
        thinking: "Denkt nach",
        writing: "Schreibt",
        preparing: "Bereitet einen Werkzeugaufruf vor",
        working: "Arbeitet",
        done: "Erledigt",
        thinkingDialogDescription:
          "Die vollständigen Überlegungen des Modells zu diesem Schritt",
      },
      thinkingDuration: {
        minutes: "{minutes} min {seconds} s",
        seconds: "{value} s",
      },
      sessionNotice: {
        finished: "Untersitzung {name} abgeschlossen",
        failed: "Untersitzung {name} fehlgeschlagen",
        awaitingApproval: "Untersitzung {name} wartet auf deine Freigabe",
        stopped: "Du hast die Untersitzung {name} gestoppt",
        untitled: "Ohne Titel",
      },
      relay: {
        startedBy: "Gestartet von {name}",
        from: "Von {name}",
      },
      backgroundTask: {
        completed: "Hintergrundprozess {name} abgeschlossen",
        failed: "Hintergrundprozess {name} fehlgeschlagen",
        killed: "Hintergrundprozess {name} wurde beendet",
        running: "Hintergrundprozess {name} läuft",
      },
      compaction: {
        running: "Kontext wird verdichtet",
        complete: "Kontext verdichtet",
        error: "Kontextverdichtung fehlgeschlagen",
        aborted: "Kontextverdichtung abgebrochen",
      },
      toolSteps: {
        bash: {
          active: "{count} Befehle werden ausgeführt",
          complete: "{count} Befehle ausgeführt",
        },
        browser: {
          active: "{count} Browseraktionen werden verwendet",
          complete: "{count} Browseraktionen verwendet",
        },
        computer: {
          active: "{count} Computeraktionen werden verwendet",
          complete: "{count} Computeraktionen verwendet",
        },
        edit: {
          active: "{count} Dateien werden bearbeitet",
          complete: "{count} Dateien bearbeitet",
        },
        generic: {
          active: "{count} Werkzeuge werden verwendet",
          complete: "{count} Werkzeuge verwendet",
        },
        read: {
          active: "{count} Dateien werden gelesen",
          complete: "{count} Dateien gelesen",
        },
        readMedia: {
          active: "{count} Mediendateien werden gelesen",
          complete: "{count} Mediendateien gelesen",
        },
        fileSearch: {
          active: "Dateisuche läuft ({count}-mal)",
          complete: "{count}-mal Dateien durchsucht",
        },
        search: {
          active: "Suche läuft ({count}-mal)",
          complete: "{count}-mal gesucht",
        },
        recall: {
          active: "Verlauf wird durchsucht ({count}-mal)",
          complete: "Verlauf {count}-mal durchsucht",
        },
        fetch: {
          active: "{count} Webseiten werden abgerufen",
          complete: "{count} Webseiten abgerufen",
        },
        media: {
          active: "{count} Bilder werden erzeugt",
          complete: "{count} Bilder erzeugt",
        },
        mcp: {
          active: "{count} MCP-Vorgänge werden ausgeführt",
          complete: "{count} MCP-Vorgänge ausgeführt",
        },
        presentFile: {
          active: "{count} Dateien werden präsentiert",
          complete: "{count} Dateien präsentiert",
        },
        submitArtifact: {
          active: "Artefakte werden {count}-mal eingereicht",
          complete: "Artefakte {count}-mal eingereicht",
        },
        workbenchState: {
          active: "Status des Arbeitsbereichs wird geprüft",
          complete: "Status des Arbeitsbereichs geprüft",
        },
        workbench: {
          active: "Arbeitsbereich wird angeordnet",
          complete: "Arbeitsbereich angeordnet",
        },
        automation: {
          active: "{count} Automatisierungsaktionen laufen",
          complete: "{count} Automatisierungsaktionen ausgeführt",
        },
        model: {
          active: "Modelle werden {count}-mal abgefragt",
          complete: "Modelle {count}-mal abgefragt",
        },
        datetime: {
          active: "Uhrzeit wird {count}-mal abgefragt",
          complete: "Uhrzeit {count}-mal abgefragt",
        },
        orchestrator: {
          active: "Pine wird {count}-mal genutzt",
          complete: "Pine {count}-mal genutzt",
        },
        liveContext: {
          active: "Live-Kontext wird {count}-mal verwendet",
          complete: "Live-Kontext {count}-mal verwendet",
        },
        memory: {
          active: "Nutze Gedächtnis ({count}×)",
          complete: "Gedächtnis genutzt ({count}×)",
        },
        mcpConfig: {
          active: "Konfiguriere MCP-Server ({count}×)",
          complete: "MCP-Server konfiguriert ({count}×)",
        },
        project: {
          active: "{count} Projektaktionen werden ausgeführt",
          complete: "{count} Projektaktionen ausgeführt",
        },
        session: {
          active: "{count} Sitzungsaktionen werden ausgeführt",
          complete: "{count} Sitzungsaktionen ausgeführt",
        },
        background: {
          active: "{count} Hintergrundprozesse werden verwaltet",
          complete: "{count} Hintergrundprozesse verwaltet",
        },
        todo: {
          active: "Aufgaben werden aktualisiert ({count}-mal)",
          complete: "Aufgaben {count}-mal aktualisiert",
        },
        write: {
          active: "{count} Dateien werden geschrieben",
          complete: "{count} Dateien geschrieben",
        },
        skill: {
          active: "{count} Skills werden verarbeitet",
          complete: "{count} Skills verarbeitet",
        },
      },
      automationRun: {
        started: "Automatisierungslauf",
      },
      toolKinds: {
        bash: "Befehlsausführung",
        browser: "Browseraktion",
        computer: "Computeraktion",
        edit: "Bearbeitung",
        generic: "Werkzeug",
        media: "Bilderzeugung",
        mcp: "MCP-Vorgang",
        read: "Lesen",
        readMedia: "Medien lesen",
        search: "Suche",
        fileSearch: "Dateisuche",
        recall: "Verlaufssuche",
        fetch: "Webabruf",
        presentFile: "Dateipräsentation",
        submitArtifact: "Artefakteinreichung",
        workbench: "Änderung am Arbeitsbereich",
        workbenchState: "Status des Arbeitsbereichs",
        automation: "Automatisierungsaktion",
        model: "Modellabfrage",
        datetime: "Datum und Uhrzeit",
        orchestrator: "Dirigenten-Aktion",
        liveContext: "Live-Kontext",
        mcpConfig: "MCP-Konfiguration",
        memory: "Gedächtnis",
        project: "Projektaktion",
        session: "Sitzungsaktion",
        background: "Hintergrundprozess",
        todo: "Aufgaben",
        skill: "Skill",
        write: "Schreiben",
      },
      toolParams: {
        invalidUrl: "ungültige URL",
        searchDomainTypeSuffix: "{value}",
        searchTypes: {
          web: "Web",
          news: "Nachrichten",
          researchPaper: "Forschungsarbeiten",
        },
        searchRecency: "letzte {value}",
        searchRecencyUnits: {
          days: "{count} T.",
          hours: "{count} Std.",
          minutes: "{count} Min.",
        },
        searchIncludedDomain: "Website {value}",
        searchMoreSites: "{count} weitere Websites",
        searchPage: "Seite {value}",
        fetchMoreUrls: "und {count} weitere Webseiten",
        fetchHighlights: "Highlights: {value}",
      },
      toolDetails: {
        reviewHistory: "Prüfverlauf",
        noReviewModel: "Genehmigungsmodell nicht verfügbar",
        reviewKinds: {
          decisions: "Decisions-Vorprüfung",
          model: "Genehmigungsmodell",
        },
        reviewOutcomes: {
          allow: "Erlaubt",
          deny: "Abgelehnt",
          needs_user: "Benutzerbestätigung erforderlich",
          fallback: "An das Prüfmodell weitergeleitet",
          error: "Prüfung fehlgeschlagen",
        },
        reviewReasons: {
          decisionsAllow:
            "Die Decisions-Vorprüfung hat diese Aktion als autorisiert und zulässig eingestuft.",
          decisionsNeedsUser:
            "Die Decisions-Vorprüfung bittet Sie, Berechtigung und Risiken dieser Aktion zu bestätigen.",
          decisionsModelReview:
            "Decisions hat eine ausführliche Prüfung durch das Modell angefordert.",
          decisionsNoAnswer:
            "Decisions hat für diesen Werkzeugaufruf keine gültige Antwort geliefert.",
          decisionsNoApiKey:
            "Für die Decisions-Vorprüfung ist kein OpenRouter-API-Schlüssel verfügbar.",
        },
        title: "Details des Werkzeugaufrufs",
        description:
          "Sehen Sie sich Status, Parameter und Ergebnis dieses Werkzeugaufrufs an.",
        status: "Ausführungsstatus",
        approval: "Freigabestatus",
        tool: "Werkzeug",
        callId: "Aufruf-ID",
        duration: "Dauer",
        durationMilliseconds: "{value} ms",
        durationSeconds: "{value} s",
        submittedFiles: "Übergebene Dateien",
        parameters: "LLM-Parameter",
        result: "Werkzeugergebnis",
        rejectionReason: "Ablehnungsgrund",
        noParameters: "Keine Parameter",
        noResult: "Noch kein Ergebnis",
        editHunk: "Änderung {count}",
        webPage: "Seite",
        webSnippet: "Ausschnitt",
        question: "Frage",
        answer: "Antwort",
        file: "Datei",
        line: "Zeile",
        match: "Treffer",
        moreResults:
          "Es gibt weitere Ergebnisse; der Agent kann dort fortfahren, wo die Suche endete.",
        format: "Format",
        kind: "Art",
        imageResult: "Bildergebnis",
        multipleChoice: "Mehrfachauswahl",
        embeddedImage: "Eingebettetes Bild",
        statuses: {
          pending: "Ausstehend",
          running: "Läuft",
          complete: "Abgeschlossen",
          error: "Fehlgeschlagen",
          reviewing: "Automatische Freigabe läuft",
          awaitingApproval: "Wartet auf Freigabe durch den Benutzer",
          autoApprovalDenied: "Von der automatischen Freigabe abgelehnt",
          userApprovalDenied: "Vom Benutzer abgelehnt",
          stopped: "Gestoppt",
          sandboxDenied: "Von der Sandbox abgelehnt",
        },
        approvals: {
          awaitingApproval: "Wartet auf Freigabe durch den Benutzer",
          autoApproved: "Automatisch genehmigt",
          autoDenied: "Automatisch abgelehnt",
          userApproved: "Vom Benutzer genehmigt",
          userDenied: "Vom Benutzer abgelehnt",
          sandboxDenied: "Von der Sandbox abgelehnt",
        },
      },
      tools: {
        operationSeparator: ": ",
        activateComputerUse: {
          complete: "Computersteuerung aktiviert",
          error: "Computersteuerung konnte nicht aktiviert werden",
          running: "Computersteuerung wird aktiviert",
          awaiting:
            "Wartet auf Ihre Auswahl, bevor die Computersteuerung aktiviert wird",
          denied: "Computersteuerung nicht aktiviert",
        },
        activatePineOps: {
          complete: "Pine-Vorgänge aktiviert",
          error: "Pine-Vorgänge konnten nicht aktiviert werden",
          running: "Pine-Vorgänge werden aktiviert",
        },
        questionnaire: {
          complete: "Antworten auf {count} Fragen erhalten",
          error: "Die Fragen konnten nicht vorbereitet werden",
          running: "Einige Fragen werden vorbereitet",
        },
        presentFile: {
          complete: "Präsentiert: ",
          error: "Präsentation fehlgeschlagen: ",
          running: "Präsentiert: ",
        },
        submitArtifact: {
          complete: "{count} Dateien eingereicht: ",
          completeOne: "Datei eingereicht: ",
          error: "Einreichen fehlgeschlagen: ",
          partial: "{count} von {total} Dateien eingereicht: ",
          partialOne: "1 von {total} Dateien eingereicht: ",
          running: "{count} Dateien werden eingereicht: ",
          runningOne: "Datei wird eingereicht: ",
        },
        workbench: {
          state: {
            complete: "Status des Arbeitsbereichs geprüft",
            error: "Status des Arbeitsbereichs konnte nicht geprüft werden",
            running: "Status des Arbeitsbereichs wird geprüft",
          },
          open: {
            complete: "{panel} im Arbeitsbereich angezeigt",
            error: "{panel} konnte im Arbeitsbereich nicht angezeigt werden",
            running: "{panel} wird im Arbeitsbereich angezeigt",
          },
          closeCard: {
            complete: "Karte {panel} geschlossen",
            error: "Karte {panel} konnte nicht geschlossen werden",
            running: "Karte {panel} wird geschlossen",
          },
          close: {
            complete: "Arbeitsbereich geschlossen",
            error: "Arbeitsbereich konnte nicht geschlossen werden",
            running: "Arbeitsbereich wird geschlossen",
          },
          arrange: {
            complete: "Arbeitsbereich angeordnet: {top} oben, {bottom} unten",
            completeSingle:
              "Arbeitsbereich so angeordnet, dass nur {panel} angezeigt wird",
            error: "Arbeitsbereich konnte nicht angeordnet werden",
            running: "Arbeitsbereich wird angeordnet",
          },
          guide: {
            complete: "Anleitung „{guide}“ geöffnet",
            error: "Anleitung „{guide}“ konnte nicht geöffnet werden",
            running: "Anleitung „{guide}“ wird geöffnet",
          },
          guideUnknown: {
            complete: "Anleitung geöffnet",
            error: "Anleitung konnte nicht geöffnet werden",
            running: "Anleitung wird geöffnet",
          },
        },
        automation: {
          activate: {
            running: "Automatisierungswerkzeuge werden geladen",
            complete: "Automatisierungswerkzeuge geladen",
            error: "Automatisierungswerkzeuge konnten nicht geladen werden",
          },
          list: {
            running: "Automatisierungen werden aufgelistet",
            complete: "Automatisierungen aufgelistet",
            error: "Automatisierungen konnten nicht aufgelistet werden",
          },
          get: {
            running: "Automatisierung wird gelesen: ",
            complete: "Automatisierung gelesen: ",
            error: "Automatisierung konnte nicht gelesen werden: ",
          },
          check: {
            running: "Automatisierung wird geprüft: ",
            complete: "Automatisierung geprüft: ",
            error: "Automatisierung konnte nicht geprüft werden: ",
          },
          create: {
            running: "Automatisierung wird erstellt: ",
            complete: "Automatisierung erstellt: ",
            error: "Automatisierung konnte nicht erstellt werden: ",
          },
          update: {
            running: "Automatisierung wird aktualisiert: ",
            complete: "Automatisierung aktualisiert: ",
            error: "Automatisierung konnte nicht aktualisiert werden: ",
          },
          pause: {
            running: "Automatisierung wird pausiert: ",
            complete: "Automatisierung pausiert: ",
            error: "Automatisierung konnte nicht pausiert werden: ",
          },
          resume: {
            running: "Automatisierung wird fortgesetzt: ",
            complete: "Automatisierung fortgesetzt: ",
            error: "Automatisierung konnte nicht fortgesetzt werden: ",
          },
          runNow: {
            running: "Automatisierung wird gestartet: ",
            complete: "Automatisierung gestartet: ",
            error: "Automatisierung konnte nicht gestartet werden: ",
          },
          delete: {
            running: "Automatisierung wird gelöscht: ",
            complete: "Automatisierung gelöscht: ",
            error: "Automatisierung konnte nicht gelöscht werden: ",
          },
          report: {
            running: "Ergebnis des Laufs wird gemeldet",
            complete: "Neue Ergebnisse gemeldet: ",
            nothing: "Nichts Neues gemeldet: ",
            error: "Ergebnis des Laufs konnte nicht gemeldet werden",
          },
        },
        model: {
          list: {
            running: "Verfügbare Modelle werden abgefragt",
            complete: "Verfügbare Modelle abgefragt",
            error: "Modelle konnten nicht aufgelistet werden",
          },
        },
        datetime: {
          running: "Datum und Uhrzeit werden abgefragt",
          complete: "Datum und Uhrzeit abgefragt",
          error: "Datum und Uhrzeit konnten nicht abgefragt werden",
        },
        orchestrator: {
          overview: {
            running: "Pine wird überblickt",
            complete: "Pine überblickt",
            error: "Pine konnte nicht überblickt werden",
          },
          dispatch: {
            running: "Wird übergeben",
            complete: "Übergeben",
            error: "Konnte nicht übergeben werden",
          },
          digest: {
            running: "Stand der Sitzung wird abgefragt",
            complete: "Stand der Sitzung abgefragt",
            error: "Stand der Sitzung konnte nicht abgefragt werden",
          },
          watch: {
            running: "Sitzungsbeobachtung wird eingestellt",
            complete: "Sitzungsbeobachtung eingestellt",
            error: "Sitzungsbeobachtung konnte nicht eingestellt werden",
          },
          settings: {
            running: "Einstellungen werden gelesen",
            complete: "Einstellungen gelesen",
            error: "Einstellungen konnten nicht gelesen werden",
          },
          file: {
            running: "Sendet eine Datei an WeChat",
            complete: "Datei an WeChat gesendet",
            error: "Datei nicht gesendet",
          },
          quiet: {
            running: "Entscheidet, sich noch nicht zu melden",
            complete: "Meldet sich später",
            error: "Muss zuerst antworten",
          },
        },
        liveContext: {
          read: {
            running: "Live-Kontext-Transkript wird gelesen",
            complete: "Live-Kontext-Transkript gelesen",
            error: "Live-Kontext-Transkript konnte nicht gelesen werden",
          },
          start: {
            running: "Live-Kontext wird gestartet",
            complete: "Live-Kontext gestartet",
            error: "Live-Kontext wurde nicht gestartet",
          },
          pause: {
            running: "Live-Kontext wird pausiert",
            complete: "Live-Kontext pausiert",
            error: "Live-Kontext konnte nicht pausiert werden",
          },
          resume: {
            running: "Live-Kontext wird fortgesetzt",
            complete: "Live-Kontext fortgesetzt",
            error: "Live-Kontext konnte nicht fortgesetzt werden",
          },
          stop: {
            running: "Live-Kontext wird beendet",
            complete: "Live-Kontext beendet",
            error: "Live-Kontext konnte nicht beendet werden",
          },
        },
        memory: {
          list: {
            running: "Liste Notizen im Gedächtnis auf",
            complete: "Notizen im Gedächtnis aufgelistet",
            error: "Notizen im Gedächtnis konnten nicht aufgelistet werden",
          },
          read: {
            running: "Lese Notiz: ",
            complete: "Notiz gelesen: ",
            error: "Notiz konnte nicht gelesen werden: ",
          },
          save: {
            running: "Speichere Notiz: ",
            complete: "Notiz gespeichert: ",
            error: "Notiz konnte nicht gespeichert werden: ",
          },
          remove: {
            running: "Entferne Notiz: ",
            complete: "Notiz entfernt: ",
            error: "Notiz konnte nicht entfernt werden: ",
          },
        },
        mcpConfig: {
          activate: {
            running: "Lade MCP-Konfigurationswerkzeuge",
            complete: "MCP-Konfigurationswerkzeuge geladen",
            error: "MCP-Konfigurationswerkzeuge konnten nicht geladen werden",
          },
          list: {
            running: "Liste MCP-Server auf",
            complete: "MCP-Server aufgelistet",
            error: "MCP-Server konnten nicht aufgelistet werden",
          },
          create: {
            running: "Füge MCP-Server hinzu: ",
            complete: "MCP-Server hinzugefügt: ",
            error: "MCP-Server konnte nicht hinzugefügt werden: ",
          },
          update: {
            running: "Aktualisiere MCP-Server ",
            complete: "MCP-Server aktualisiert: ",
            error: "MCP-Server konnte nicht aktualisiert werden: ",
          },
          enable: {
            running: "Aktiviere MCP-Server ",
            complete: "MCP-Server aktiviert: ",
            error: "MCP-Server konnte nicht aktiviert werden: ",
          },
          disable: {
            running: "Deaktiviere MCP-Server ",
            complete: "MCP-Server deaktiviert: ",
            error: "MCP-Server konnte nicht deaktiviert werden: ",
          },
          remove: {
            running: "Entferne MCP-Server ",
            complete: "MCP-Server entfernt: ",
            error: "MCP-Server konnte nicht entfernt werden: ",
          },
        },
        project: {
          folderAccess: {
            complete: "Zugriff erhalten: ",
            error: "Kein Zugriff: ",
            running: "Zugriff wird angefragt: ",
            unchanged: "Zugriff geprüft: ",
          },
          list: {
            complete: "Projekte aufgelistet",
            error: "Projekte konnten nicht aufgelistet werden",
            running: "Projekte werden aufgelistet",
          },
          teleport: {
            complete: "Zu Projekt gewechselt: ",
            declined: "Nicht zu Projekt gewechselt: ",
            error: "Wechsel zu Projekt fehlgeschlagen: ",
            running: "Wechsel zu Projekt wird angefragt: ",
          },
          create: {
            running: "Erstelle Projekt ",
            complete: "Projekt erstellt: ",
            declined: "Projekt nicht erstellt: ",
            error: "Projekt konnte nicht erstellt werden: ",
          },
          update: {
            running: "Bearbeite Projekt ",
            complete: "Projekt bearbeitet: ",
            declined: "Projekt nicht bearbeitet: ",
            error: "Projekt konnte nicht bearbeitet werden: ",
          },
          delete: {
            running: "Lösche Projekt ",
            complete: "Projekt gelöscht: ",
            declined: "Projekt nicht gelöscht: ",
            error: "Projekt konnte nicht gelöscht werden: ",
          },
        },
        session: {
          search: {
            running: "Durchsuche Sitzungen nach ",
            complete: "Sitzungen durchsucht nach ",
            error: "Sitzungen konnten nicht durchsucht werden: ",
          },
          recent: {
            running: "Liste letzte Sitzungen auf",
            complete: "Letzte Sitzungen aufgelistet",
            error: "Sitzungen konnten nicht aufgelistet werden",
          },
          new: {
            running: "Starte eine Sitzung",
            complete: "Sitzung gestartet in ",
            declined: "Keine Sitzung gestartet",
            error: "Sitzung konnte nicht gestartet werden",
            model: " mit {model}",
          },
          tree: {
            running: "Lese Sitzungsordner von ",
            complete: "Sitzungsordner gelesen: ",
            error: "Sitzungsordner konnten nicht gelesen werden: ",
          },
          organize: {
            running: "Ordne Sitzungen in ",
            complete: "Sitzungen geordnet: ",
            declined: "Sitzungen nicht geordnet: ",
            error: "Sitzungen konnten nicht geordnet werden: ",
          },
          rename: {
            running: "Benenne Sitzung um in ",
            complete: "Sitzung umbenannt in ",
            kept: "Sitzungstitel beibehalten",
            error: "Sitzung konnte nicht umbenannt werden",
          },
          relatives: {
            running: "Liste verwandte Sitzungen auf",
            complete: "Verwandte Sitzungen aufgelistet",
            error: "Verwandte Sitzungen konnten nicht aufgelistet werden",
          },
          read: {
            running: "Lese Sitzung ",
            complete: "Sitzung gelesen: ",
            error: "Sitzung konnte nicht gelesen werden: ",
          },
          send: {
            running: "Sende Nachricht an Sitzung ",
            complete: "Nachricht gesendet an Sitzung ",
            error: "Nachricht an Sitzung fehlgeschlagen: ",
          },
          stop: {
            running: "Stoppe Sitzung ",
            complete: "Sitzung gestoppt: ",
            idle: "Nichts zu stoppen in Sitzung ",
            declined: "Sitzung nicht gestoppt: ",
            error: "Sitzung konnte nicht gestoppt werden: ",
          },
          delete: {
            running: "Lösche eine Sitzung",
            complete: "Sitzung gelöscht: ",
            declined: "Sitzung nicht gelöscht",
            error: "Sitzung konnte nicht gelöscht werden",
          },
        },
        background: {
          run: {
            running: "Hintergrundprozess wird gestartet: ",
            complete: "Hintergrundprozess gestartet: ",
            error: "Hintergrundprozess konnte nicht gestartet werden: ",
          },
          status: {
            running: "Hintergrundprozesse werden geprüft",
            complete: "Hintergrundprozesse geprüft",
            error: "Hintergrundprozesse konnten nicht geprüft werden",
          },
          logs: {
            running: "Ausgabe wird gelesen: ",
            complete: "Ausgabe gelesen: ",
            error: "Ausgabe konnte nicht gelesen werden: ",
          },
          kill: {
            running: "Wird beendet: ",
            complete: "Beendet: ",
            error: "Konnte nicht beendet werden: ",
          },
        },
        todo: {
          create: {
            running: "Aufgabe wird hinzugefügt: ",
            complete: "Aufgabe hinzugefügt: ",
          },
          start: {
            running: "Aufgabe wird gestartet: ",
            complete: "Aufgabe gestartet: ",
          },
          complete: {
            running: "Aufgabe wird abgeschlossen: ",
            complete: "Aufgabe abgeschlossen: ",
          },
          reopen: {
            running: "Wird auf „Offen“ zurückgesetzt: ",
            complete: "Auf „Offen“ zurückgesetzt: ",
          },
          update: {
            running: "Aufgabe wird aktualisiert: ",
            complete: "Aufgabe aktualisiert: ",
          },
          delete: {
            running: "Aufgabe wird gelöscht: ",
            complete: "Aufgabe gelöscht: ",
          },
          get: {
            running: "Aufgabe wird gelesen: ",
            complete: "Aufgabe gelesen: ",
          },
          list: {
            running: "Aufgaben werden gelesen",
            complete: "Aufgaben gelesen",
          },
          clear: {
            running: "Aufgaben werden geleert",
            complete: "Aufgaben geleert",
          },
          error: "Aufgabenänderung abgelehnt: ",
        },
        reviewing: "{tool} wird geprüft: ",
        writeLines: "({count} Zeilen)",
        denied: "{tool} abgelehnt: ",
        awaitingApproval:
          "Wartet auf Ihre Freigabe für diesen Vorgang ({tool}): ",
        skillScopes: {
          global: "global",
          project: "Projekt",
        },
        skillOperations: {
          activateAuthoring: {
            label: "Skill-Erstellung aktivieren",
            complete: "Skill-Erstellung aktiviert",
            running: "Skill-Erstellung wird aktiviert",
            error: "Skill-Erstellung konnte nicht aktiviert werden",
          },
          invoke: {
            label: "einen Skill aufrufen",
            complete: "Skill aufgerufen",
            running: "Skill wird aufgerufen",
            error: "Skill konnte nicht aufgerufen werden",
          },
          listResources: {
            label: "Skill-Ressourcen auflisten",
            complete: "Skill-Ressourcen aufgelistet",
            running: "Skill-Ressourcen werden aufgelistet",
            error: "Skill-Ressourcen konnten nicht aufgelistet werden",
          },
          readResource: {
            label: "eine Skill-Ressource lesen",
            complete: "Skill-Ressource gelesen",
            running: "Skill-Ressource wird gelesen",
            error: "Skill-Ressource konnte nicht gelesen werden",
          },
          create: {
            label: "einen Skill erstellen",
            complete: "Skill ({scope}) erstellt",
            running: "Skill ({scope}) wird erstellt",
            error: "Skill ({scope}) konnte nicht erstellt werden",
          },
          edit: {
            label: "einen Skill bearbeiten",
            complete: "Skill ({scope}) bearbeitet",
            running: "Skill ({scope}) wird bearbeitet",
            error: "Skill ({scope}) konnte nicht bearbeitet werden",
          },
          remove: {
            label: "einen Skill entfernen",
            complete: "Skill ({scope}) entfernt",
            running: "Skill ({scope}) wird entfernt",
            error: "Skill ({scope}) konnte nicht entfernt werden",
          },
        },
        mediaOperations: {
          activateMediaGeneration: {
            label: "Medienerzeugung aktivieren",
            complete: "Medienerzeugung aktiviert",
            running: "Medienerzeugung wird aktiviert",
            error: "Medienerzeugung konnte nicht aktiviert werden",
          },
          generateImage: {
            label: "ein Bild erzeugen",
            complete: "Bild erzeugt",
            running: "Bild wird erzeugt",
            error: "Bild konnte nicht erzeugt werden",
          },
          generateVideo: {
            saved: "Video gespeichert",
            pending: "Video eingereiht",
            inProgress: "Videoerzeugung läuft",
            label: "ein Video erzeugen",
            complete: "Videoerzeugung übermittelt",
            running: "Video wird erzeugt",
            error: "Video konnte nicht erzeugt werden",
          },
          listVideoModels: {
            label: "Videomodelle ansehen",
            complete: "Videomodelle angesehen",
            running: "Videomodelle werden angesehen",
            error: "Videomodelle konnten nicht angesehen werden",
          },
          getVideoGeneration: {
            saved: "Video gespeichert",
            pending: "Video eingereiht",
            inProgress: "Videoerzeugung läuft",
            label: "Videoerzeugung prüfen",
            complete: "Videoerzeugung geprüft",
            running: "Videoerzeugung wird geprüft",
            error: "Videoerzeugung konnte nicht geprüft werden",
          },
        },
        bash: {
          complete: { before: "Ausgeführt: ", after: "" },
          error: { before: "Ausführung fehlgeschlagen: ", after: "" },
          running: { before: "Wird ausgeführt: ", after: "" },
        },
        browser: {
          complete: { before: "Browseraktion verwendet: ", after: "" },
          error: { before: "Browseraktion fehlgeschlagen: ", after: "" },
          running: { before: "Browseraktion wird verwendet: ", after: "" },
        },
        computer: {
          complete: { before: "Computeraktion verwendet: ", after: "" },
          error: { before: "Computeraktion fehlgeschlagen: ", after: "" },
          running: { before: "Computeraktion wird verwendet: ", after: "" },
        },
        computerOperations: {
          screen: "den Bildschirm",
          requestPermissions: {
            label: "Systemberechtigungen anfordern",
            complete: "Systemberechtigungen angefordert",
            running: "Systemberechtigungen werden angefordert",
            error: "Systemberechtigungen konnten nicht angefordert werden",
          },
          installExtension: {
            label: "die Browsererweiterung installieren",
            complete: "Browsererweiterung installiert",
            running: "Browsererweiterung wird installiert",
            error: "Browsererweiterung konnte nicht installiert werden",
          },
          listApps: {
            label: "geöffnete Apps ansehen",
            complete: "Geöffnete Apps angesehen",
            running: "Geöffnete Apps werden angesehen",
            error: "Geöffnete Apps konnten nicht angesehen werden",
          },
          getAppState: {
            label: "App-Status ansehen",
            complete: "Status der App {app} angesehen",
            completeNoApp: "App-Status angesehen",
            running: "Status der App {app} wird angesehen",
            runningNoApp: "App-Status wird angesehen",
            error: "Status der App {app} konnte nicht angesehen werden",
            errorNoApp: "App-Status konnte nicht angesehen werden",
          },
          click: {
            label: "auf ein Oberflächenelement klicken",
            complete: "In der Oberfläche auf {target} geklickt",
            completeNoTarget: "In die Oberfläche geklickt",
            running: "In der Oberfläche wird auf {target} geklickt",
            runningNoTarget: "In die Oberfläche wird geklickt",
            error:
              "In der Oberfläche konnte nicht auf {target} geklickt werden",
            errorNoTarget: "In die Oberfläche konnte nicht geklickt werden",
          },
          typeText: {
            label: "Text eingeben",
            complete: "Text eingegeben",
            running: "Text wird eingegeben",
            error: "Text konnte nicht eingegeben werden",
          },
          pressKey: {
            label: "eine Taste drücken",
            complete: "Taste gedrückt",
            running: "Taste wird gedrückt",
            error: "Taste konnte nicht gedrückt werden",
          },
          scroll: {
            label: "die Oberfläche scrollen",
            complete: "Oberfläche gescrollt",
            running: "Oberfläche wird gescrollt",
            error: "Oberfläche konnte nicht gescrollt werden",
          },
          activateApp: {
            label: "zu einer App wechseln",
            complete: "Zu {app} gewechselt",
            completeNoApp: "Zu einer App gewechselt",
            running: "Wechsel zu {app}",
            runningNoApp: "Wechsel zu einer App",
            error: "Wechsel zu {app} fehlgeschlagen",
            errorNoApp: "Wechsel zu einer App fehlgeschlagen",
          },
          screenshot: {
            label: "den Bildschirm aufnehmen",
            complete: "Screenshot von {app} aufgenommen und geprüft",
            completeNoApp: "Screenshot aufgenommen und geprüft",
            running: "Screenshot von {app} wird aufgenommen und geprüft",
            runningNoApp: "Screenshot wird aufgenommen und geprüft",
            error: "Screenshot von {app} konnte nicht aufgenommen werden",
            errorNoApp:
              "Screenshot konnte nicht aufgenommen und geprüft werden",
          },
          listDisplays: {
            label: "Displays ansehen",
            complete: "Displays angesehen",
            running: "Displays werden angesehen",
            error: "Displays konnten nicht angesehen werden",
          },
          rightClick: {
            label: "ein Oberflächenelement per Rechtsklick öffnen",
            complete: "Rechtsklick auf ein Oberflächenelement ausgeführt",
            running: "Rechtsklick auf ein Oberflächenelement wird ausgeführt",
            error: "Rechtsklick auf das Oberflächenelement fehlgeschlagen",
          },
          drag: {
            label: "ein Oberflächenelement ziehen",
            complete: "Oberflächenelement gezogen",
            running: "Oberflächenelement wird gezogen",
            error: "Oberflächenelement konnte nicht gezogen werden",
          },
          setValue: {
            label: "einen Feldwert setzen",
            complete: "Feldwert gesetzt",
            running: "Feldwert wird gesetzt",
            error: "Feldwert konnte nicht gesetzt werden",
          },
          browserOpenTab: {
            label: "einen Browser-Tab öffnen",
            complete: "Browser-Tab geöffnet",
            running: "Browser-Tab wird geöffnet",
            error: "Browser-Tab konnte nicht geöffnet werden",
          },
          browserListTabs: {
            label: "Browser-Tabs ansehen",
            complete: "Browser-Tabs angesehen",
            running: "Browser-Tabs werden angesehen",
            error: "Browser-Tabs konnten nicht angesehen werden",
          },
          browserUseTab: {
            label: "einen Browser-Tab verwenden",
            complete: "Browser-Tab verwendet",
            running: "Browser-Tab wird verwendet",
            error: "Browser-Tab konnte nicht verwendet werden",
          },
          browserReleaseTab: {
            label: "einen Browser-Tab freigeben",
            complete: "Browser-Tab freigegeben",
            running: "Browser-Tab wird freigegeben",
            error: "Browser-Tab konnte nicht freigegeben werden",
          },
          browserSelectTab: {
            label: "Browser-Tabs wechseln",
            complete: "Browser-Tab gewechselt",
            running: "Browser-Tab wird gewechselt",
            error: "Browser-Tab konnte nicht gewechselt werden",
          },
          browserCloseTab: {
            label: "einen Browser-Tab schließen",
            complete: "Browser-Tab geschlossen",
            running: "Browser-Tab wird geschlossen",
            error: "Browser-Tab konnte nicht geschlossen werden",
          },
          browserSnapshot: {
            label: "die Webseite ansehen",
            complete: "Webseite {target} angesehen",
            completeNoTarget: "Webseite angesehen",
            running: "Webseite {target} wird angesehen",
            runningNoTarget: "Webseite wird angesehen",
            error: "Webseite {target} konnte nicht angesehen werden",
            errorNoTarget: "Webseite konnte nicht angesehen werden",
          },
          browserClick: {
            label: "auf ein Webseitenelement klicken",
            complete: "Auf ein Webseitenelement geklickt",
            running: "Auf ein Webseitenelement wird geklickt",
            error: "Auf das Webseitenelement konnte nicht geklickt werden",
          },
          browserType: {
            label: "in die Webseite eingeben",
            complete: "In die Webseite eingegeben",
            running: "In die Webseite wird eingegeben",
            error: "In die Webseite konnte nicht eingegeben werden",
          },
          browserPressKey: {
            label: "eine Taste auf der Webseite drücken",
            complete: "Taste auf der Webseite gedrückt",
            running: "Taste auf der Webseite wird gedrückt",
            error: "Taste auf der Webseite konnte nicht gedrückt werden",
          },
          browserCloseAllTabs: {
            label: "alle Browser-Tabs schließen",
            complete: "Alle Browser-Tabs geschlossen",
            running: "Alle Browser-Tabs werden geschlossen",
            error: "Nicht alle Browser-Tabs konnten geschlossen werden",
          },
          browserNavigate: {
            label: "zu einer Webseite navigieren",
            complete: "Zu einer Webseite navigiert",
            running: "Navigation zu einer Webseite",
            error: "Navigation zur Webseite fehlgeschlagen",
          },
          zoom: {
            label: "die Oberfläche zoomen",
            complete: "Oberfläche gezoomt",
            running: "Oberfläche wird gezoomt",
            error: "Oberfläche konnte nicht gezoomt werden",
          },
          hover: {
            label: "mit dem Zeiger über ein Element fahren",
            complete: "Mit dem Zeiger über ein Element gefahren",
            running: "Zeiger wird über ein Element bewegt",
            error: "Zeiger konnte nicht über das Element bewegt werden",
          },
          wait: {
            label: "auf die Oberfläche warten",
            complete: "Auf die Oberfläche gewartet",
            running: "Wartet auf die Oberfläche",
            error: "Warten auf die Oberfläche fehlgeschlagen",
          },
          selectText: {
            label: "Text auswählen",
            complete: "Text ausgewählt",
            running: "Text wird ausgewählt",
            error: "Text konnte nicht ausgewählt werden",
          },
        },
        edit: {
          complete: { before: "Bearbeitet: ", after: "" },
          error: { before: "Bearbeiten fehlgeschlagen: ", after: "" },
          running: { before: "Wird bearbeitet: ", after: "" },
        },
        generic: {
          complete: { before: "Verwendet: ", after: "" },
          error: { before: "Fehlgeschlagen: ", after: "" },
          running: { before: "Wird verwendet: ", after: "" },
        },
        mcp: {
          complete: "MCP ausgeführt ({operation})",
          error: "MCP fehlgeschlagen ({operation})",
          running: "MCP wird ausgeführt ({operation})",
          operations: {
            call: "Werkzeugaufruf",
            search: "Werkzeugsuche",
            connect: "Serververbindung",
            describe: "Werkzeugabfrage",
            instructions: "Anweisungsabfrage",
            action: "Aktion",
            script: "Skript",
            status: "Statusprüfung",
          },
        },
        read: {
          complete: { before: "Gelesen: ", after: "" },
          error: { before: "Lesen fehlgeschlagen: ", after: "" },
          running: { before: "Wird gelesen: ", after: "" },
        },
        readMedia: {
          frames: "{count} Bilder",
          audio: {
            label: "Audio lesen",
            complete: { before: "Audio gelesen: ", after: "" },
            error: { before: "Audio konnte nicht gelesen werden: ", after: "" },
            running: { before: "Audio wird gelesen: ", after: "" },
          },
          video: {
            label: "Video lesen",
            complete: { before: "Video gelesen: ", after: "" },
            error: { before: "Video konnte nicht gelesen werden: ", after: "" },
            running: { before: "Video wird gelesen: ", after: "" },
          },
          file: {
            label: "Medien lesen",
            complete: { before: "Medien gelesen: ", after: "" },
            error: {
              before: "Medien konnten nicht gelesen werden: ",
              after: "",
            },
            running: { before: "Medien werden gelesen: ", after: "" },
          },
        },
        fileSearch: {
          find: {
            running: { before: "Suche Dateien für: ", after: "" },
            complete: { before: "Dateien gefunden für: ", after: "" },
            error: { before: "Dateisuche fehlgeschlagen: ", after: "" },
          },
          grep: {
            running: { before: "Durchsuche Inhalte nach: ", after: "" },
            complete: { before: "Inhalte durchsucht nach: ", after: "" },
            error: { before: "Inhaltssuche fehlgeschlagen: ", after: "" },
          },
          found: " · {count} gefunden",
          none: " · nichts gefunden",
        },
        search: {
          complete: { before: "Gesucht nach: ", after: "" },
          error: { before: "Suche fehlgeschlagen: ", after: "" },
          running: { before: "Suche nach: ", after: "" },
        },
        recall: {
          complete: { before: "Verlauf durchsucht nach: ", after: "" },
          error: { before: "Verlaufssuche fehlgeschlagen: ", after: "" },
          running: { before: "Verlauf wird durchsucht nach: ", after: "" },
        },
        recallTargets: {
          recent: "neueste Einträge",
          touched: "geänderte Dateien",
        },
        fetch: {
          complete: { before: "Abgerufen: ", after: "" },
          error: { before: "Abruf fehlgeschlagen: ", after: "" },
          running: { before: "Wird abgerufen: ", after: "" },
        },
        write: {
          complete: { before: "Geschrieben: ", after: "" },
          error: { before: "Schreiben fehlgeschlagen: ", after: "" },
          running: { before: "Wird geschrieben: ", after: "" },
        },
      },
    },
    files: {
      open: "Öffnen",
      reveal: "Im Dateimanager anzeigen",
      copyPath: "Pfad kopieren",
      newFolder: "Neuer Ordner",
      rename: "Umbenennen",
      trash: "In den Papierkorb verschieben",
      refresh: "Aktualisieren",
      name: "Name",
      nameDescription: "Geben Sie einen Datei- oder Ordnernamen ein.",
      trashDescription: "„{name}“ in den System-Papierkorb verschieben?",
      operationFailed: "Dateivorgang fehlgeschlagen",
      loading: "Wird geladen",
      emptyTitle: "Keine zugänglichen Ordner",
      emptyDescription:
        "Fügen Sie in den Projekteinstellungen einen Ordner hinzu.",
    },
  },
  assistant: {
    name: "Dirigent",
    emptyTitle: "Was steht an?",
    emptyDescription:
      "Der Dirigent gibt die Arbeit an eine Sitzung im passenden Projekt, behält den Fortschritt im Blick und meldet sich hier, sobald sie fertig ist oder du entscheiden musst.",
    placeholder:
      "Gib die Aufgabe ab, wie du sie einem Kollegen erklären würdest…",
    targetDescription: "Übergibt die Arbeit an das passende Projekt",
    clear: {
      action: "Unterhaltung leeren",
      title: "Unterhaltung des Dirigenten leeren?",
      description:
        "Die Nachrichten werden gelöscht, und deine nächste Nachricht beginnt eine neue Unterhaltung. Sitzungen, die er übergeben hat, bleiben bestehen, berichten aber nicht mehr hierher. Seine Notizen unter „Gedächtnis“ bleiben erhalten.",
      confirm: "Leeren",
    },
    source: {
      desktop: "Vom Desktop",
      wechat: "Aus WeChat",
    },
    typing: "Schreibt…",
    thinking: "Denkt nach",
  },
  quickComposer: {
    permission: {
      screen: "Pine das Erfassen des Fensters der aktuellen App erlauben",
      accessibility:
        "Pine das Lesen von Fenstertitel und ausgewähltem Text der aktuellen App erlauben",
      both: "Pine das Erfassen der aktuellen App und das Lesen ihres ausgewählten Texts erlauben",
    },
    openSettings: "Einstellungen öffnen",
  },
  agentDefaults: {
    title: "Neue Standardeinstellungen verfügbar",
    description:
      "Aldine hat die Standardeinstellungen von Pine aktualisiert. Diese hast du selbst geändert, deshalb gilt weiterhin deine Wahl. Übernimmst du die neuen Standards, folgen sie auch späteren Aktualisierungen.",
    now: "Jetzt:",
    new: "Neu:",
    on: "Ein",
    off: "Aus",
    keep: "Meine behalten",
    use: "Neue übernehmen",
    failed: "Deine Antwort konnte nicht gespeichert werden",
  },
  octavoLineup: {
    title: "Änderungen bei Octavo",
    description:
      "Diese Modelle oder Standardeinstellungen haben sich geändert. Alles, was Octavo folgt, ist bereits umgestellt.",
    descriptionModels: "Die Auswahl an Modellen von Octavo hat sich geändert.",
    chat: "Chatmodell",
    models: "Verfügbare Modelle",
    removed: "Entfernt:",
    added: "Neu:",
    gone: "Eingestellt",
    kept: "Du verwendest weiterhin {model}",
    keptFor: "{work}: Du verwendest weiterhin {model}",
  },
  deviceLinks: {
    retry: "Erneut versuchen",
    menu: { usage: "Tarif und Nutzung", devices: "Ihre Geräte" },
    settings: {
      description:
        "Öffnen Sie Pine auf Ihren anderen Geräten, die mit demselben Aldine Account angemeldet sind – ohne Code.",
      show: "Geräte anzeigen",
    },
    dialog: {
      title: "Ihre Geräte",
      description:
        "Geräte, die mit Ihrem Aldine Account angemeldet sind. Öffnen Sie eines, um dessen Pine hier in einem Fenster zu nutzen.",
      signInTitle: "Melden Sie sich an, um Ihre Geräte zu sehen",
      signInDescription:
        "Melden Sie sich in Pine auf jedem Gerät mit demselben Aldine Account an, um sie hier zu finden.",
      failed:
        "Ihre Geräte konnten nicht geladen werden. Prüfen Sie die Verbindung und versuchen Sie es erneut.",
      notListed:
        "Dieser Computer wurde aus Ihren Geräten entfernt. Um ihn wieder hinzuzufügen, melden Sie sich erneut an oder schalten Sie hier „Fernsteuerung über Aldine“ ein.",
      empty:
        "Noch keine anderen Geräte. Melden Sie sich auf einem anderen Gerät in Pine mit demselben Aldine Account an und aktivieren Sie „Fernsteuerung über Aldine“.",
    },
    device: {
      thisDevice: "Dieses Gerät",
      lastSeenAt: "Zuletzt online am {date}",
      remoteOff: "Fernsteuerung ist dort deaktiviert",
      browser: "Browser",
      open: "Öffnen",
      remove: "Entfernen",
      removeTitle: "„{name}“ entfernen?",
      removeDescription:
        "Es wird von Ihren Geräten getrennt und verschwindet aus der Liste. Um es zurückzuholen, melden Sie sich dort in Pine erneut beim Aldine Account an oder schalten Sie „Fernsteuerung über Aldine“ dort ein.",
    },
    request: {
      title: "„{name}“ die Nutzung dieses Pine erlauben?",
      description:
        "Dieses Gerät ist mit demselben Aldine Account angemeldet. Danach kann es in diesem Pine alles tun, was Sie können. Erlauben Sie es nur, wenn es Ihres ist und denselben Code zeigt:",
      allow: "Erlauben",
      deny: "Nicht erlauben",
    },
    window: {
      waking: {
        title: "Pine Cloud wird gestartet",
        description:
          "Sie ruht, solange niemand sie verwendet. Das kann einen Moment dauern.",
      },
      connecting: {
        title: "Verbindung wird hergestellt",
        description: "Dieses Gerät wird gesucht.",
      },
      confirming: {
        title: "Erlauben Sie es auf dem anderen Gerät",
        description:
          "Pine fragt dort, ob dieser Computer erlaubt werden soll. Prüfen Sie, ob derselbe Code angezeigt wird.",
      },
      problems: {
        network: {
          title: "Keine Verbindung",
          description:
            "Prüfen Sie die Internetverbindung dieses Computers. Pine versucht es weiter.",
        },
        offline: {
          title: "Pine läuft dort nicht",
          description:
            "Öffnen Sie Pine auf dem Gerät und lassen Sie es nicht in den Ruhezustand gehen. Dieses Fenster verbindet sich, sobald es erreichbar ist.",
        },
        "remote-off": {
          title: "Fernsteuerung ist dort deaktiviert",
          description:
            "Aktivieren Sie in Pine auf dem Gerät unter Einstellungen › Fernsteuerung „Fernsteuerung über Aldine“.",
        },
        busy: {
          title: "Das andere Gerät bearbeitet gerade eine Anfrage",
          description:
            "Es fragt bereits nach einem anderen Gerät oder hat zu viele Anfragen erhalten. Beantworten Sie dort die Anfrage oder versuchen Sie es in einigen Minuten erneut.",
        },
        declined: {
          title: "Nicht erlaubt",
          description:
            "Die Anfrage wurde auf dem anderen Gerät abgelehnt oder nicht beantwortet.",
        },
        unavailable: {
          title: "Browserzugriff ist dort deaktiviert",
          description:
            "Aktivieren Sie in Pine auf dem Gerät unter Einstellungen › Fernsteuerung den „Browserzugriff“.",
        },
        outdated: {
          title: "Pine ist dort veraltet",
          description:
            "Aktualisieren Sie Pine auf dem Gerät und verbinden Sie sich dann erneut.",
        },
        "signed-out": {
          title: "Dort abgemeldet",
          description:
            "Melden Sie sich in Pine auf dem Gerät mit demselben Aldine Account an.",
        },
        "not-signed-in": {
          title: "Nicht angemeldet",
          description:
            "Melden Sie sich in Pine auf diesem Computer beim Aldine Account an und versuchen Sie es erneut.",
        },
        removed: {
          title: "Dieses Gerät wurde entfernt",
          description:
            "Dieses Gerät oder dieser Computer gehört nicht mehr zu Ihrem Konto. Melden Sie sich in Pine auf dem entfernten Gerät erneut an oder schalten Sie dort „Fernsteuerung über Aldine“ ein.",
        },
        "not-allowed": {
          title: "Pine Cloud ist nicht verfügbar",
          description: "Dieses Konto kann Pine Cloud nicht verwenden.",
        },
        "used-up": {
          title: "Octavo-Kontingent aufgebraucht",
          description:
            "Pine Cloud hat Ihre Arbeit gespeichert und wurde angehalten. Sie können sie wieder verwenden, sobald sich Ihr Kontingent erneuert.",
        },
        "not-started": {
          title: "Pine Cloud konnte nicht gestartet werden",
          description:
            "Ihre Arbeit ist gespeichert. Versuchen Sie es gleich noch einmal.",
        },
        failed: {
          title: "Verbindung fehlgeschlagen",
          description:
            "Die beiden Geräte konnten einander nicht erreichen. Pine versucht es weiter.",
        },
      },
    },
    errors: {
      open: "Dieses Gerät kann nicht geöffnet werden",
      remove: "Dieses Gerät kann nicht entfernt werden",
      answer: "Die Anfrage kann nicht beantwortet werden",
    },
  },
  users: {
    title: "Wer verwendet Pine?",
    add: "Benutzer hinzufügen",
    remember: "Meine Auswahl auf diesem Computer merken",
    fallbackName: "Ich",
    name: "Name",
    avatar: "Avatar",
    initial: "Initiale",
    color: "Farbe",
    colors: {
      green: "Grün",
      blue: "Blau",
      violet: "Violett",
      rose: "Rosé",
      amber: "Bernstein",
      teal: "Petrol",
      orange: "Orange",
      slate: "Schiefer",
    },
    addTitle: "Benutzer hinzufügen",
    addDescription:
      "Er beginnt mit eigenen Unterhaltungen, Projekten und Erinnerungen.",
    editTitle: "Benutzer bearbeiten",
    copyConnections: "Meine Modellverbindungen kopieren",
    copyConnectionsHint:
      "Gibt ihm eine eigene Kopie deiner API-Schlüssel, Anmeldungen und Modellauswahl. Sonst wird nichts kopiert.",
    create: "Hinzufügen",
    save: "Sichern",
    errors: {
      "duplicate-name": "Ein anderer Benutzer hat bereits diesen Namen.",
      damaged:
        "Pine kann seine Benutzerliste nicht lesen und ändert sie deshalb nicht.",
      "trash-failed":
        "Der Ordner des Benutzers konnte nicht in den Papierkorb gelegt werden; es wurde nichts gelöscht.",
      protected: "Dieser Benutzer kann nicht gelöscht werden.",
      generic: "Die Änderung konnte nicht gesichert werden.",
    },
    settings: {
      description:
        "Alle, die diesen Computer teilen, können ihr eigenes Pine haben – mit eigenen Unterhaltungen, Projekten, Erinnerungen und Modellverbindungen.",
      notSecure:
        "Benutzer haben keine Passwörter. Wer dieses Benutzerkonto des Computers verwenden kann, kann jeden Benutzer öffnen. Das hält Dinge getrennt, aber nicht privat.",
      current: "Aktuell",
      switch: "Zu diesem Benutzer wechseln",
      delete: "Benutzer löschen",
      deleteTitle: "{name} löschen?",
      deleteDescription:
        "Unterhaltungen, Projekte, Erinnerungen und Modellverbindungen werden in den Papierkorb gelegt. Dateien in den Projektordnern bleiben unberührt.",
      askAtLaunch: "Beim Öffnen fragen, wer Pine verwendet",
      askAtLaunchHint:
        "Ausgeschaltet öffnet Pine mit dem zuletzt verwendeten Benutzer.",
      background:
        "Nur bei der Person, die Pine gerade verwendet, laufen Automationen und WeChat-Fernsteuerung. Die der anderen holen beim nächsten Öffnen von Pine auf.",
      actions: "Aktionen für {name}",
    },
    switcher: {
      label: "Benutzer wechseln",
      manage: "Benutzer verwalten …",
      current: "Pine wird als {name} verwendet",
    },
  },
  webSignIn: {
    title: "Bei Pine anmelden",
    description: "Geben Sie Ihr Fernsteuerungs-Passwort ein.",
    password: "Passwort",
    submit: "Weiter",
    signingIn: "Anmeldung läuft…",
    "wrong-password": "Dieses Passwort ist falsch.",
    locked: "Zu viele Versuche. Versuchen Sie es in {seconds} s erneut.",
    unavailable: "Pine ist nicht erreichbar. Prüfen Sie, ob es noch läuft.",
  },
  errors: {
    assistantOpen: {
      title: "Dirigent kann nicht geöffnet werden",
      description: "Bitte versuche es später erneut.",
    },
    skills: {
      title: "Skills konnten nicht aktualisiert werden",
      description:
        "Prüfen Sie den Skill-Namen und das Frontmatter der SKILL.md und versuchen Sie es erneut",
    },
    customModel: {
      title: "Eigenes Modell konnte nicht hinzugefügt werden",
      description:
        "Prüfen Sie Endpunkt und Modelleinstellungen und versuchen Sie es erneut",
    },
    customProvider: {
      title: "Eigener Anbieter konnte nicht aktualisiert werden",
      description:
        "Prüfen Sie den Endpunkt des Anbieters und versuchen Sie es erneut",
    },
    customDelete: {
      title: "Eigene Konfiguration konnte nicht gelöscht werden",
      description:
        "Der eigene Anbieter oder das eigene Modell wurde nicht gelöscht. Versuchen Sie es erneut",
    },
    modelMetadata: {
      title: "Modellmetadaten konnten nicht automatisch ausgefüllt werden",
      description:
        "Prüfen Sie die Modell-ID oder geben Sie die vollständige Anbieter-/Modell-ID ein und versuchen Sie es erneut",
    },
    contextCompaction: {
      title: "Kontext konnte nicht verdichtet werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    autoApprovalSettings: {
      title:
        "Einstellungen zur automatischen Freigabe konnten nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    contextCompactionStrategy: {
      title:
        "Strategie zur Kontextverdichtung konnte nicht aktualisiert werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    contextCompactionRoute: {
      title: "Methode der Kontextverdichtung konnte nicht aktualisiert werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    remoteControl: {
      loadTitle: "Fernsteuerungseinstellungen konnten nicht geladen werden",
      saveTitle: "Browserzugriff konnte nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
      portInUse:
        "Port {port} wird bereits verwendet. Wählen Sie einen anderen Port.",
      passwordTitle: "Zugriffspasswort konnte nicht gespeichert werden",
      signOutTitle: "Browser konnten nicht abgemeldet werden",
    },
    relayRemote: {
      loadTitle: "Fernsteuerungseinstellungen konnten nicht geladen werden",
      saveTitle: "Fernsteuerung konnte nicht aktualisiert werden",
      pairTitle: "Kopplungscode konnte nicht erstellt werden",
      deviceTitle: "Dieses Gerät konnte nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    piProviders: {
      loadTitle: "Pi-Anbieter konnten nicht geladen werden",
      saveTitle: "Pi-Anbieter konnten nicht aktualisiert werden",
      description: "Bitte versuche es später erneut.",
    },
    desktopSwitches: {
      loadTitle: "Diese Einstellung konnte nicht geladen werden",
      saveTitle: "Diese Einstellung konnte nicht aktualisiert werden",
      description: "Bitte versuche es später erneut.",
    },
    remoteKeepAwake: {
      loadTitle: "Die Wachhalte-Einstellung kann nicht geladen werden",
      saveTitle: "Die Wachhalte-Einstellung kann nicht aktualisiert werden",
      description: "Bitte versuche es später erneut.",
    },
    wechatRemote: {
      loadTitle: "WeChat-Einstellungen können nicht geladen werden",
      saveTitle: "WeChat-Einstellungen können nicht aktualisiert werden",
      connectTitle: "WeChat kann nicht verbunden werden",
      codeTitle: "Der Code kann nicht gesendet werden",
      disconnectTitle: "WeChat kann nicht getrennt werden",
      description: "Bitte versuche es später erneut.",
    },
    quickComposer: {
      title:
        "Einstellungen der Schnelleingabe konnten nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    runInBackground: {
      title: "Hintergrundeinstellung konnte nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    approximateLocation: {
      title:
        "Einstellungen zum ungefähren Standort konnten nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    quickComposerShortcutTaken: {
      title: "Tastenkürzel nicht verfügbar",
      description:
        "Eine andere App verwendet bereits {shortcut}. Beenden Sie diese App oder ändern Sie ihr Tastenkürzel und versuchen Sie es erneut.",
    },
    completionSignal: {
      title:
        "Einstellungen des Abschlusssignals konnten nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    attentionNotifications: {
      title:
        "Benachrichtigungseinstellungen für Freigaben und Fragen konnten nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    diagnosticLogging: {
      title:
        "Einstellungen der Diagnoseprotokollierung konnten nicht aktualisiert werden",
      description: "Bitte versuchen Sie es später erneut.",
    },
    defaultModel: {
      title: "Standardmodell kann nicht aktualisiert werden",
      description: "Prüfe den Modellanbieter und versuche es erneut",
    },
    utilityModel: {
      title: "Hilfsmodell konnte nicht aktualisiert werden",
      description: "Prüfen Sie den Modellanbieter und versuchen Sie es erneut",
    },
    approvalModel: {
      title: "Freigabemodell konnte nicht aktualisiert werden",
      description: "Prüfen Sie den Modellanbieter und versuchen Sie es erneut",
    },
    promptRewriteModel: {
      title: "Modell für Prompt-Optimierung konnte nicht geändert werden",
      description: "Prüfe den Modellanbieter und versuche es erneut",
    },
    liveTranslationModel: {
      title: "Modell für Live-Übersetzung konnte nicht geändert werden",
      description: "Prüfe den Modellanbieter und versuche es erneut",
    },
    imageModel: {
      title: "Bildmodell konnte nicht aktualisiert werden",
      description:
        "Prüfen Sie die Anmeldung beim Anbieter und versuchen Sie es erneut",
    },
    videoModel: {
      title: "Videomodell konnte nicht aktualisiert werden",
      description:
        "Prüfen Sie die Anmeldung beim Anbieter und versuchen Sie es erneut",
    },
    providerDisconnect: {
      title: "Anbieter konnte nicht getrennt werden",
      description:
        "Die Zugangsdaten wurden nicht gelöscht. Versuchen Sie es gleich noch einmal",
    },
    webService: {
      title: "Einstellungen der Websuche konnten nicht gespeichert werden",
      description:
        "Prüfen Sie, ob der sichere Anmeldedatenspeicher des Systems verfügbar ist, und versuchen Sie es erneut",
    },
    userProfile: {
      title: "Benutzerprofil konnte nicht gespeichert werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    modelCatalogRefresh: {
      title: "Modellkataloge konnten nicht aktualisiert werden",
      description:
        "Prüfen Sie Ihre Netzwerkverbindung und versuchen Sie es erneut",
    },
    projectList: {
      title: "Projekte konnten nicht geladen werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    projectClose: {
      title: "Projekt konnte nicht geschlossen werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    projectCreate: {
      title: "Projekt konnte nicht erstellt werden",
      description: "Prüfen Sie Namen und Ordner und versuchen Sie es erneut",
    },
    projectUpdate: {
      title: "Projekt konnte nicht aktualisiert werden",
      description: "Prüfen Sie, ob die ausgewählten Ordner zugänglich sind",
    },
    projectOpen: {
      title: "Projekt konnte nicht geöffnet werden",
      description:
        "Der Standardordner wurde möglicherweise verschoben oder ist nicht mehr verfügbar",
    },
    projectDelete: {
      title: "Projekt konnte nicht gelöscht werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    sessionSearch: {
      title: "Sitzungen konnten nicht durchsucht werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    sessionResume: {
      title: "Sitzung konnte nicht geöffnet werden",
      description: "Die Sitzung wurde möglicherweise verschoben oder gelöscht",
    },
    sessionHistory: {
      title: "Frühere Nachrichten konnten nicht geladen werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    sessionPrompt: {
      title: "Nachricht konnte nicht gesendet werden",
      description:
        "Prüfen Sie Modelleinstellungen und Authentifizierung und versuchen Sie es erneut",
    },
    sessionAbort: {
      title: "Antwort konnte nicht gestoppt werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    sessionDelete: {
      title: "Unterhaltung konnte nicht gelöscht werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    sessionRename: {
      title: "Unterhaltung konnte nicht umbenannt werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    sessionFork: {
      title: "Die Unterhaltung konnte nicht dupliziert werden",
      description: "Es wurde keine Kopie erstellt. Versuche es erneut.",
    },
    sessionPin: {
      title: "Anheftung konnte nicht geändert werden",
      description: "Versuchen Sie es gleich noch einmal",
    },
    projectFiles: {
      title: "Dateien konnten nicht gelesen werden",
      description: "Prüfen Sie, ob der Projektordner zugänglich ist",
    },
  },
  automations: {
    editor: {
      create: "Definition schreiben",
      edit: "Definition bearbeiten",
      newTitle: "Neue Automatisierung",
      editTitle: "„{name}“ bearbeiten",
      description:
        "Schreibe die Definition der Automatisierung als JSON. Speichern hier gilt als deine Freigabe.",
      definition: "Definition",
      definitionHelp:
        "Dasselbe Format, das Pine beim Schreiben von Automatisierungen nutzt. „Prüfen“ zeigt vor dem Speichern, was sie tun wird.",
      invalidJson: "Die Definition muss ein JSON-Objekt sein.",
      check: "Prüfen",
      save: "Speichern",
      saved: "Automatisierung gespeichert",
      dryRun: "Ergebnis des Probelaufs",
    },
    title: "Automationen",
    description:
      "Arbeit, die Pine selbst erledigt, wenn eine Uhrzeit, eine Dateiänderung oder eine Website-Aktualisierung es verlangt. Bitte Pine in einem Gespräch, eine einzurichten.",
    backgroundNotice:
      "Automationen laufen nur, solange Pine geöffnet ist. Aktiviere in den Einstellungen die Ausführung im Hintergrund, damit sie nach dem Schließen des Fensters weiterlaufen.",
    started: "Ausführung gestartet",
    enabled: "Aktiviert",
    runNow: "Jetzt ausführen",
    instructions: "Anweisungen",
    orchestrator: "Dirigent informieren",
    orchestratorDescription:
      "Nach jedem Lauf erfährt der Dirigent das Ergebnis und meldet sich, wenn es wichtig ist.",
    refresh: "Aktualisieren",
    showNothingRuns: "Ausführungen ohne Neues anzeigen",
    markAllRead: "Alle als gelesen markieren",
    unread: "Ungelesen",
    noRuns: "Noch keine Aktivität",
    empty: "Noch keine Automationen",
    emptyHint:
      "Beschreibe in einem Gespräch, was erledigt werden soll, zum Beispiel „fasse werktags um 9 Uhr neue Dateien in Reports zusammen“.",
    next: "nächste {time}",
    deleteTitle: "Diese Automation löschen?",
    deleteDescription:
      "„{name}“ und der Ausführungsverlauf werden gelöscht. Erstellte Dateien bleiben erhalten.",
    tabs: {
      activity: "Aktivität",
      automations: "Automationen",
      secrets: "Geheimnisse",
    },
    status: {
      running: "Läuft",
      findings: "Etwas gefunden",
      nothing: "Nichts Neues",
      failed: "Fehlgeschlagen",
      interrupted: "Unterbrochen",
      skipped: "Übersprungen",
    },
    state: {
      active: "An",
      disabled: "Aus",
      paused: "Pausiert",
    },
    trigger: {
      schedule: "Zeitplan",
      folder: "Ordneränderung",
      system: "Systemereignis",
      script: "Website- oder Feed-Prüfung",
      manual: "Manuell",
      batch: "Mehrere Auslöser",
    },
    pause: {
      failures: "Nach {count} fehlgeschlagenen Ausführungen in Folge pausiert.",
      "script-failures":
        "Pausiert, weil die Prüfung {count}-mal in Folge fehlschlug.",
      permission: "Pausiert: Das Projekt erlaubt sie nicht mehr ({detail}).",
      secret: "Pausiert: Geheimnis {secret} wurde gelöscht.",
    },
    run: {
      noSession:
        "Dieser Lauf hat keine Unterhaltung: Er wurde beendet, bevor der Agent startete.",
    },
    secrets: {
      description:
        "Werte, die Automationen verwenden können, etwa API-Tokens. Sie werden auf diesem Computer verschlüsselt, nur an Automationen weitergegeben, die sie nennen, und in allem, was der Agent liest, ausgeblendet.",
      noValue: "Kein Wert",
      usedBy: "verwendet von {names}",
      setValue: "Wert festlegen",
      name: "Name",
      descriptionLabel: "Beschreibung",
      value: "Wert",
      short:
        "Werte mit weniger als {count} Zeichen lassen sich in Ergebnissen nicht zuverlässig ausblenden.",
      add: "Geheimnis hinzufügen",
      desktopOnly:
        "Geheimnisse lassen sich nur in Pine auf diesem Computer ändern.",
    },
    approval: {
      title: {
        create: "Neue Automation",
        update: "Automation ändern",
        enable: "Automation einschalten",
        delete: "Automation löschen",
      },
      description:
        "Vom Agenten in {project} angefragt. Sie läuft unbeaufsichtigt innerhalb der folgenden Berechtigungen.",
      explanationNote:
        "Zusammenfassung des Freigabemodells. Maßgeblich sind die Details darunter.",
      showScript: "Prüfskript anzeigen",
      hideScript: "Prüfskript ausblenden",
      reject: "Ablehnen",
      approve: {
        create: "Freigeben",
        update: "Änderung freigeben",
        enable: "Einschalten",
        delete: "Löschen",
      },
      viaWeChat: "Aus WeChat angefordert",
      desktopOnly: "Gib dies in Pine auf dem Computer frei, der sie ausführt.",
    },
    warnings: {
      "script-read-and-network":
        "Ihr Prüfskript kann deine Dateien lesen und ins Internet.",
      "secret-network": "Sie sendet ein gespeichertes Geheimnis ins Internet.",
      "folder-overlaps-write":
        "Sie schreibt in den Ordner, den sie beobachtet.",
      "after-external-content":
        "Der Agent hat dies vorgeschlagen, nachdem er Web- oder Tool-Inhalte gelesen hat.",
      "privileged-tools":
        "Sie kann eine Shell außerhalb der Sandbox nutzen (jeder Aufruf wird geprüft).",
      networkExecution: "Ihre Befehle können {hosts} erreichen.",
      mcpOutsideSandbox:
        "Seine MCP-Server ({servers}) laufen außerhalb der Sandbox mit eigenem Zugriff auf Dateien und das Internet; nur die aufgeführten Tools können aufgerufen werden.",
    },
    facts: {
      missing: "fehlt",
      localTime: "Ortszeit",
      schedule: "{rule} ({zone})",
      folder: "{events} in {folder}, passend zu {include}",
      change: {
        added: "Hinzugefügt",
        changed: "Geändert",
        removed: "Entfernt",
      },
      system: {
        resume: "Beim Aufwachen des Computers",
        unlock: "Beim Entsperren des Bildschirms",
        "app-start": "Beim Start von Pine",
        idle: "Nach {minutes} Minuten Inaktivität",
      },
      window: "zwischen {from} und {to}",
      oncePer: {
        day: "einmal täglich",
        week: "einmal pro Woche",
      },
      script: "Prüft alle {every}, kontaktiert {hosts}",
      none: "keine",
      manual: "Nur bei manuellem Start",
      triggers: "Läuft",
      read: "Liest",
      write: "Schreibt",
      network: "Internet",
      tools: "Werkzeuge",
      secrets: "Geheimnisse",
      skills: "Skills",
      outputs: "Ergebnisse in",
      limits: "Grenzen",
      limitValues:
        "höchstens {runs} Ausführungen pro Tag, je {minutes} Minuten",
      changed: "geändert",
      mcp: "MCP",
      model: "Modell",
      thinking: "Denkstufe {level}",
      defaultModel: "Ihr Standardmodell",
    },
  },
  onboarding: {
    welcome: "Willkommen",
    steps: {
      model: "Modell",
      octavo: "Octavo",
      you: "Über Sie",
      work: "Arbeitsweise",
      start: "Loslegen",
    },
    skip: "Überspringen",
    model: {
      title: "Modell verbinden",
      description:
        "Pine arbeitet mit den KI-Modellen Ihrer Wahl. Nehmen Sie den Weg, der Ihnen passt; den anderen können Sie jederzeit hinzufügen.",
      accountTitle: "Aldine Account",
      accountDescription:
        "Melden Sie sich an, um die Modelle und die Websuche von Octavo ohne Schlüssel zu nutzen.",
      signedInAs: "Angemeldet als {name}. Die Modelle von Octavo sind bereit.",
      modelsPending:
        "Sie sind angemeldet. Die Modelle von Octavo sind noch nicht angekommen.",
      loadModels: "Modelle laden",
      ownTitle: "Eigenes Abo oder eigener API-Schlüssel",
      ownDescription:
        "Melden Sie sich mit einem vorhandenen Abo an, etwa ChatGPT, oder geben Sie den API-Schlüssel eines Modellanbieters ein.",
      connectedTo: "Verbunden mit {providers}.",
      ownAction: "Verbinden",
      noneChosen: "Noch keines ausgewählt",
    },
    octavo: {
      applying: "Octavos optimierte Konfiguration wird übernommen",
      title: "Octavos optimierte Konfiguration ist aktiv",
      description:
        "Da Sie angemeldet sind, nutzt Pine für diese Aufgaben jetzt die folgenden Octavo-Modelle. Sie können jedes später unter Einstellungen › Modelle ändern.",
      useOwn: "Später eigene Einstellungen nutzen",
      retry: "Erneut versuchen",
      undoFailed: "Frühere Einstellungen nicht vollständig wiederhergestellt",
    },
    you: {
      title: "Wie soll Pine mit Ihnen sprechen?",
      description:
        "Pine berücksichtigt das, wenn es mit Ihnen spricht und arbeitet. Sie können es später unter Einstellungen › Benutzerprofil ändern.",
    },
    work: {
      title: "Arbeitsweise von Pine wählen",
      description:
        "Beginnen Sie mit dem, was Ihnen zusagt. Alles lässt sich später ändern.",
      approvalLabel: "Wann Pine Sie vorher fragt",
      recommended: "Empfohlen",
      approvalNote:
        "Gilt für die Unterhaltung, die Sie jetzt beginnen. Spätere starten mit „Automatisch genehmigen“; unter dem Textfeld können Sie jederzeit wechseln.",
    },
    start: {
      title: "Unterhaltung beginnen",
      description:
        "Wählen Sie einen Ausgangspunkt und sagen Sie Pine, was Sie vorhaben.",
      projectTitle: "Projekt erstellen",
      projectDescription: "Pine arbeitet in den Ordnern, die Sie wählen.",
      projectAction: "Erstellen",
      chatTitle: "Ohne Ordner beginnen",
      chatDescription:
        "Stellen Sie gleich eine Frage oder übergeben Sie eine Aufgabe. Einen Ordner können Sie später wählen.",
      chatAction: "Loslegen",
    },
    confirm: {
      modelTitle: "Modelle prüfen",
      modelDescription:
        "Pine ist bereits mit einem Modell verbunden. Behalten Sie es bei oder fügen Sie einen weiteren Weg hinzu.",
      youTitle: "Prüfen, wie Pine mit Ihnen spricht",
      youDescription:
        "Das ist Ihre aktuelle Auswahl. Sie können sie hier oder später in den Einstellungen ändern.",
    },
    hint: {
      text: "Verbinden Sie ein Modell, um mit Pine zu sprechen.",
      action: "Modell verbinden",
    },
    reopen: {
      title: "Pine einrichten",
      description:
        "Modell verbinden, Arbeitsweise wählen und eine Unterhaltung beginnen.",
    },
  },
  help: {
    previous: "Zurück",
    next: "Weiter",
    done: "Fertig",
    stepOf: "Schritt {current} von {total}",
    goToStep: "Zu Schritt {step}",
    tip: "Tipp",
    caution: "Hinweis",
    approvalModesGuide: "So funktionieren die Freigabemodi",
    contextWindowGuide: "So funktioniert der Kontext",
    modelsGuide: "So funktionieren Modelle",
    reasoningEffortGuide: "So funktioniert der Denkaufwand",
    projectFoldersGuide: "So funktioniert der Ordnerzugriff",
    learnWhy: "Warum?",
    whyBlocked: "Warum wurde das blockiert?",
    automationsGuide: "So funktionieren Automatisierungen",
    skillsGuide: "So funktionieren Skills",
    mcpGuide: "So funktionieren MCP-Server",
    memoryGuide: "So funktioniert das Gedächtnis",
    hintShowGuide: "Anleitung ansehen",
    hintDismiss: "Verstanden",
    hints: {
      approvalCard: "Erste Freigabe? Sehen Sie, wann Pine nachfragt und warum.",
      compaction:
        "Pine hat den Kontext gerade verdichtet: Ältere Nachrichten wurden zusammengefasst, der vollständige Verlauf bleibt erhalten.",
      artifacts:
        "Hier landen die Dateien, die Pine liefert. Sie lassen sich gruppieren, behalten ihre Versionen und lassen sich direkt herausziehen.",
      subSessions:
        "Untersitzungen arbeiten parallel und melden sich bei ihrer übergeordneten Sitzung, wenn sie fertig sind.",
      automationRun:
        "Dies ist ein Automatisierungslauf: Pine hat diese Arbeit selbst erledigt.",
      memorySaved:
        "Pine hat eine Notiz gespeichert, die es in späteren Unterhaltungen nutzen kann.",
      stopped:
        "Gestoppt. Bisherige Änderungen bleiben erhalten; sagen Sie einfach, wie es weitergeht.",
      steering:
        "Pine liest das nach dem aktuellen Schritt. Nochmals Enter sendet es jetzt.",
      skillUsed: "Pine hat einen Skill verwendet und folgt seinen Anweisungen.",
      mcpUsed:
        "Pine hat über einen MCP-Server ein externes Werkzeug verwendet.",
    },
    firstUseHints: "Einmalige Hinweise",
    firstUseHintsDescription:
      "Ein kurzer Tipp, wenn Ihnen eine Funktion zum ersten Mal begegnet.",
    firstUseHintsReset: "Erneut anzeigen",
    guides: "Anleitungen",
    guidesDescription:
      "Kurze, bebilderte Anleitungen dazu, was Pine kann und wie Sie am meisten herausholen.",
    groups: {
      start: "Erste Schritte",
      work: "Mit Pine arbeiten",
      extend: "Pine erweitern",
      settings: "Einstellungen erklärt",
    },
  },
} as const;
