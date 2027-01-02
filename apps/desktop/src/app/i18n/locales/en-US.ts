export default {
  common: {
    manageWithPine: "Manage with Pine",
    back: "Back",
    downloadFile: "Download file",
    cancel: "Cancel",
    close: "Close",
    delete: "Delete",
    edit: "Edit",
    done: "Done",
    help: "Help",
    save: "Save",
    saving: "Saving",
  },
  intelligentUi: {
    sendUnavailable: "This answer can't send messages here.",
    carousel: {
      previous: "Previous",
      next: "Next",
    },
    image: {
      unsupported:
        "Image path isn't supported: use an absolute path, ~/…, a path in the project folder or a web address",
      denied: "This file is outside the project's folders",
      missing: "Image file not found",
      failed: "The image couldn't be loaded",
    },
    datePicker: {
      placeholder: "Pick a date",
    },
    timer: {
      start: "Start",
      pause: "Pause",
      reset: "Reset",
    },
    flashcard: {
      flip: "Click to flip",
      showFront: "Show the front",
      showBack: "Show the back",
    },
    rules: {
      required: "Required",
      email: "Enter a valid email address",
      url: "Enter a valid URL",
      numeric: "Enter a number",
      min: "Must be at least {arg}",
      max: "Must be at most {arg}",
      minLength: "Use at least {arg} characters",
      maxLength: "Use at most {arg} characters",
      pattern: "Doesn’t match the expected format",
    },
  },
  markdown: {
    copyCode: "Copy code",
    copyCodeFailed: "Couldn’t copy the code",
    imageLoadFailed: "Image failed to load",
    externalLinkTitle: "Open external link?",
    externalLinkDescription:
      "After you confirm, this URL will open in your default browser:",
    openExternalLink: "Open link",
    externalLinkOpenFailed: "Could not open the link in your browser.",
    fileLinkOpenFailed:
      "Couldn’t open this file. It may be outside the project’s folders.",
    imageViewer: {
      open: "View {name} larger",
      untitled: "Image",
      description:
        "Enlarged image. Use the toolbar or ⌘ or Ctrl + scroll to zoom, the arrow keys to switch images, and Esc or a click outside the image to close.",
      close: "Close image",
      controls: "Image controls",
      previous: "Previous image",
      next: "Next image",
      position: "{index} / {count}",
      fit: "Fit to window",
    },
    table: {
      rows: "{total} rows",
      export: "Export",
      exportCsv: "CSV (.csv)",
      exportExcel: "Excel (.xlsx)",
      exportJpg: "Image (.jpg)",
      exportSuccess: "Table exported",
      exportFailedTitle: "Couldn’t export the table",
      exportFailedDescription: "Try again, or save it to a different location.",
      exportTooLarge:
        "This table is too large for one image. Export it as CSV or Excel instead.",
      search: "Search rows",
      matches: "{count} of {total} rows",
      sortBy: "Sort by {column}",
      noMatches: "No rows match your search.",
    },
  },
  sync: {
    indicator: {
      conflict: "Files in conflict: {count}",
      full: "Cloud storage is full",
      locked: "Unlock to sync",
      settings: "Choose which settings to use",
      syncing: "Syncing",
    },
    problem: {
      "key-untrusted": "Sync needs you",
      "cloud-deleted": "Cloud copy was deleted",
      "many-deletions": "Confirm file deletions",
      "folder-missing": "Project folder not found",
      failed: "Sync ran into a problem",
      "needs-plan": "Your plan doesn't sync projects",
    },
    problemDetail: {
      "key-untrusted":
        "The account's key is not the one this device knows. Pine uploads nothing until you confirm.",
      "cloud-deleted":
        "It was deleted on another device. The files on this device are all still here. You can stop syncing, then turn it on again.",
      "many-deletions":
        "Many files would be deleted at once, so Pine stopped. Go on if you meant to delete them, or bring the files back if you did not.",
      "folder-missing":
        "The folder may have been moved or renamed, or its disk is not connected. Sync goes on once it is back; the files in the cloud are safe.",
      failed: "Pine keeps trying by itself. Your files are not affected.",
      "needs-plan":
        "New changes aren't uploaded. What is already in the cloud can still be downloaded and removed.",
    },
    cloud: {
      projects:
        "Every project you sync can be opened here. Its files are downloaded the first time.",
      here: "Downloaded",
      download: "Download",
      notHere: "Not downloaded yet",
      openTitle: 'Open "{name}" and download its files',
      unlockNotice:
        "Once you unlock it, the service that runs Pine Cloud can read your projects and settings.",
      privateOn:
        "Private mode is on and this machine is unlocked, so the service that runs Pine Cloud can read your projects and settings. Private mode is managed on your own devices.",
      privateOff: "Private mode can be turned on on one of your own devices.",
      downloading: "Downloading the project's files.",
      downloadingAmount: "Downloading the project's files: {done} of {total}.",
      checking: "Getting the project's latest files.",
      startsAfter: "Your message starts once they are here.",
      messageProblem: {
        asleep:
          "Pine Cloud went to sleep before your message started. Send it again.",
        locked:
          "Pine Cloud is locked. Unlock it in Settings › Sync, then send the message again.",
        files:
          "The project's files could not be downloaded. Send the message again to try once more.",
      },
    },
    requestProblem: {
      "no-key":
        "The account has no encryption key yet. Turn on sync on one of your own devices first.",
      "key-untrusted": "Confirm the account's key in Settings › Sync first.",
      unfinished:
        "What is in the cloud is still being encrypted again. Try again once that is done.",
      "signed-out": "Sign in to your Aldine Account first.",
      offline:
        "The sync service can't be reached. Check your connection and try again.",
      locked: "Unlock this device in Settings › Sync first.",
      full: "There isn't enough cloud storage. Delete some projects from the cloud and try again.",
      "not-allowed": "Sync isn't available for this account yet.",
      "wrong-code": "That code is not right. Check it and try again.",
      failed: "That didn't work. Try again in a moment.",
      "needs-plan":
        "Your Octavo plan doesn't include project and conversation sync.",
      "plan-to-move":
        "Your plan keeps no projects, so those in the cloud can't move to a new key. Delete them from the cloud or upgrade your plan first.",
    },
    details: {
      settingsDescription:
        "Your account's settings differ from this device's. Syncing starts once you pick one of them.",
      settingsDecline: "Don't sync",
      settingsChoose: "Choose",
      review: "Review",
      title: "Sync",
      description: "What needs you, and what is syncing now.",
      quiet: "Everything is in sync",
      openSettings: "Sync settings",
      settingsProblem: "Settings did not sync",
      moreRoom: "The {plan} plan has more room.",
      fullDescription:
        "New changes are not uploaded for now; the files on this device are not affected. To go on, delete projects from the cloud or stop syncing large files.",
      manage: "Manage",
      progress: "{done} of {total}",
    },
    phase: {
      idle: "In sync",
      scanning: "Checking files",
      syncing: "Syncing",
      waiting: "Syncs once the agent pauses",
      newKeyHere: "Changing to the new key, then syncs",
      newKeyElsewhere: "Another device is changing the key; syncs after that",
      paused: "Paused",
      offline: "Offline, goes on once connected",
      locked: "Locked",
      full: "Cloud storage is full",
      error: "Sync ran into a problem",
    },
    project: {
      makeCloud: "Make Cloud Project",
      manageCloud: "Manage Cloud Sync",
      label: "Cloud sync",
      off: "Use this project's files on your other devices too.",
      setUp: "Set up sync",
      setUpTitle: 'Sync "{name}"',
      setUpDescription:
        "See what will be uploaded before you start. Files are encrypted on this device, then uploaded to your account.",
      setUpSyncedDescription:
        "See what will be uploaded before you start. The project’s conversations are uploaded too and use cloud storage, so your other devices can show them. Everything is encrypted on this device first.",
      upload: "To upload",
      stays: "Stays on this device",
      amount: "Files: {count} · {size}",
      allSynced: "Every file is synced",
      skippedTitle: "Files that are not synced",
      skippedDescription: "Turn on a switch to sync that item too.",
      syncItem: 'Sync "{name}"',
      more: "{count} more",
      notEnough:
        "Only {size} is left in the cloud, which is not enough for all files.",
      start: "Start syncing",
      tryAgain: "Try again",
      manageTitle: 'Sync of "{name}"',
      manageDescription:
        "Devices signed in to the same account can add this project in Settings › Sync.",
      elsewhere: "Only on other devices",
      elsewhereOn: 'Only on "{device}"',
      stop: "Stop syncing",
      stopTitle: 'Stop syncing "{name}"?',
      stopDescription:
        "The files on this device stay. Keep the cloud copy and your other devices go on syncing, or delete it too and every device stops.",
      stopOnly: "Stop, keep the cloud copy",
      stopAndDelete: "Stop and delete the cloud copy",
      allowDeletions: "Go on deleting",
      restoreFiles: "Bring files back",
      planTitle: "Project and conversation sync",
    },
    reason: {
      rebuildable: "Can be made again: dependencies, caches and build results",
      temporary: "System and temporary files",
      secret: "May hold passwords or keys",
      large: "Very large files",
      project: "The project itself marks these as not worth keeping",
      chosen: "You chose not to sync these",
      unsupported: "Links and special files, which can't be synced",
      unreadable: "Can't be read right now; Pine tries again",
      always: "You chose to sync these",
    },
    conflict: {
      title: "Files in conflict",
      both: 'This device and "{device}" both changed it. Both versions are in the folder.',
      deletedHere: 'You deleted it on this device, but "{device}" changed it.',
      deletedThere: '"{device}" deleted it, but you changed it on this device.',
      otherDevice: "another device",
      merge: "Let the agent merge",
      merging: "The agent is merging this file in a new conversation",
      keepThis: "Keep this device's",
      keepOther: "Keep the other one",
      keepBoth: "Keep both",
      keepFile: "Keep the file",
      deleteFile: "Delete the file",
    },
    files: {
      synced: "Synced",
      notSynced: "Not synced",
      conflict: "In conflict",
      always: "Always sync",
      never: "Don't sync",
    },
  },
  updater: {
    available: "New Pine version available",
    title: "Update Pine?",
    description:
      "Pine {version} is available. Review the changes before updating.",
    download: "Download update",
    downloading: "Downloading update",
    background: "Download in background",
    preparing: "Preparing update",
    ready: "The update is ready. Pine will restart to finish installing it.",
    readyShort: "Update ready to install",
    restart: "Restart and install",
    installing: "Starting installer",
    later: "Later",
    failed: "The update could not be installed.",
    keptDownload:
      "What was already downloaded is kept, so trying again continues from there.",
    downloadFailed: "The update could not be downloaded.",
    updatedTitle: "Pine is now version {version}",
    updatedDescription: "Here is what changed with this update.",
  },
  preferences: {
    remoteControl: {
      browserAccess: "Browser access",
      browserAccessDescription:
        "Use Pine from a browser. Pine must keep running.",
      browserAccessNeedsPassword: "Set an access password to turn this on.",
      browserAccessRunning: "Running at {address}.",
      password: "Access password",
      passwordSet: "Browsers sign in with this password.",
      passwordNotSet: "No password set yet.",
      setPassword: "Set password",
      changePassword: "Change password",
      passwordDialogDescription:
        "Anyone with this password can control Pine from a browser, so use one you don't use anywhere else.",
      newPassword: "New password",
      confirmPassword: "Confirm password",
      passwordTooShort: "Use at least {min} characters.",
      passwordMismatch: "The passwords don't match.",
      changePasswordSignsOut: "Changing it signs out every browser.",
      passwordSaved: "Access password saved",
      requirePassword: "Require password",
      requirePasswordDescription:
        "Browsers must enter the access password before using Pine.",
      requirePasswordOff:
        "Off. Anyone who can reach this address controls Pine without signing in.",
      disablePasswordTitle: "Turn off the password?",
      disablePasswordDescription:
        "Only do this when something in front of Pine, such as Cloudflare Access, already signs people in.",
      disablePasswordRiskControl:
        "Anyone who reaches Pine's address can read your projects, run agents, and run commands on this computer.",
      disablePasswordRiskLocal:
        "Any program or user on this computer can open 127.0.0.1 and do the same.",
      disablePasswordRiskLan:
        "With LAN access on, any device on the same network can do the same.",
      disablePasswordAction: "Turn off password",
      rememberFor: "Stay signed in",
      rememberForDescription:
        "How long a browser stays signed in after entering the password.",
      remember: {
        session: "Until the browser closes",
        "1d": "1 day",
        "7d": "7 days",
        "30d": "30 days",
      },
      lan: "Allow LAN access",
      lanDescription:
        "Other devices on your network can open Pine. Traffic is unencrypted HTTP, so only use networks you trust.",
      lanWithoutPassword:
        "The password is off: once this is on, any device on the same network can control Pine and run commands on this computer without signing in.",
      publicOrigin: "Public address",
      publicOriginDescription:
        "If a reverse proxy or tunnel such as Cloudflare Tunnel serves Pine, enter its address.",
      invalidPublicOrigin:
        "Enter an address like https://pine.example.com, without a path.",
      port: "Port",
      portDescription: "After changing it, open the access link again.",
      invalidPort: "Use a port from {min} to {max}.",
      accessLink: "Access link",
      accessLinkDescription: "Open Pine at 127.0.0.1 on this computer.",
      copyLink: "Copy link",
      linkCopied: "Access link copied",
      open: "Open in browser",
      signOut: "Signed-in browsers",
      signOutDescription: "Each browser must enter the password again.",
      signOutAction: "Sign out all",
      signedOut: "All browsers signed out",
    },
    relayRemote: {
      title: "Remote control via {brand}",
      description:
        "Pair any device by QR code or link. No port forwarding; end-to-end encrypted.",
      needsWebAccess:
        "Other devices connect through browser access. Turn on Browser access below first.",
      accountTitle: "Sign in to Aldine Account to use this",
      accountDescription:
        "Remote control via Aldine needs an Aldine Account. You don't need a plan.",
      accountPausedDescription:
        "Remote control via Aldine needs an Aldine Account. You don't need a plan. It turns back on by itself once you sign in, with your devices still paired.",
      takenOutTitle: "This computer was removed from your devices",
      takenOutDescription:
        "Remote control was turned off, and devices that could connect must be allowed again. Turn it on to add this computer back.",
      outdatedTitle: "Remote control is paused",
      outdatedDescription:
        "Pine {version} on this computer is behind the remote control page ({page}), so other devices can't connect via Aldine for now. It turns back on by itself once you update Pine.",
      updatePine: "Update Pine",
      pair: "Pair a device",
      pairTitle: "Pair a device",
      pairDescription:
        "Scan the code with the device's camera, or open the pairing link in its browser. This computer will ask you to confirm.",
      pairBrowserHint:
        "Prefer your system's native QR scanner (usually the Camera app) and native browser for Remote Control. If Pine Remote is on your Home Screen, use Scan pairing code inside that app to save the computer there.",
      pairExpires: "The code and link expire in {time}.",
      pairExpired: "The code has expired.",
      pairAgain: "New code",
      fingerprint: "This computer's fingerprint: {fingerprint}",
      pairLink: "Pairing link",
      copyPairLink: "Copy pairing link",
      pairLinkCopied: "Pairing link copied",
      devices: "Paired devices",
      noDevices: "No devices are paired yet.",
      online: "Online",
      pairedAt: "Paired {date}",
      lastSeenAt: "Last connected {date}",
      rename: "Rename",
      renameTitle: "Rename device",
      deviceName: "Name",
      remove: "Remove",
      removeTitle: "Remove “{name}”?",
      removeDescription:
        "This device disconnects now and must pair again to reconnect.",
    },
    octavo: {
      keyGroup: "Key",
      keyUnnamed: "Octavo key",
      keyUnused:
        "Pine no longer uses this key. It is still saved on this computer.",
      removeKey: "Remove key",
      removeKeyTitle: "Remove the saved Octavo key?",
      removeKeyDescription:
        "The key is deleted from this computer. This cannot be undone.",
      moveToAccount: {
        title: "Octavo now works with an Aldine Account",
        description:
          "Pine no longer connects to Octavo with a key, so the key you saved is not used anymore. Sign in to an Aldine Account to keep using Octavo's models.",
        details:
          "Your conversations are all still here. Those that used the key go on with another model, so check the model menu first. The old key stays on this computer until you remove it in Settings › Octavo.",
      },
      usedOfProjected: "{used} used, {projected} projected by now",
      resetsOn: "Resets {date}",
      every: "every {period}",
      window: "Limit window: {period}",
      modelsGroup: "Available models",
      noModels:
        "No models yet. Refresh the model catalog in Settings › Models to check again.",
      refresh: "Refresh",
      updatedAt: "Updated {time}",
    },
    aldineAccount: {
      provider: "Octavo (Aldine Account)",
      notSignedIn: "Not signed in",
      signingInShort: "Signing in…",
      signInQuestion: "Sign in to Aldine Account?",
      signInQuestionDescription:
        "Pine opens your browser to sign in. After that you can use Octavo's models and web search without a key.",
      usedShort: "{percent} used",
      creditsShort: "Using credits",
      usageCard: {
        projected: "Projected by now",
        reset: "Next reset",
      },
      name: "Aldine Account",
      description:
        "Sign in to use Octavo's models and web search with a plan. No key is needed.",
      signIn: "Sign in",
      signingIn: "Finish signing in in your browser.",
      signInOnComputer: "Sign in on the computer that runs Pine.",
      signOut: "Sign out",
      signedOutOffline: "Signed out on this computer",
      signedOutOfflineDescription:
        "Aldine Account could not be reached to end the sign-in there. You can end it on the account page.",
      manageAccount: "Manage account",
      plan: "Plan",
      choose: "Choose {plan}",
      upgrade: "Upgrade to {plan}",
      switchTo: "Switch to {plan}",
      stayOn: "Stay on {plan}",
      resume: "Resume subscription",
      currentPlan: "Current plan",
      startsOn: "From {date}",
      perMonth: "{price} / month",
      fullPrice: "Regular price {price}",
      firstMonthOnly: "First month only, then {price}",
      firstMonthsOnly: "First {count} months only, then {price}",
      basicUsage: "Basic weekly usage",
      timesFree: "{count}x the usage of Free",
      valueNote:
        "At the chat models' official prices, a paid plan used in full on conversations gives you far more inference than you pay for the plan.",
      priceNote:
        "Paid plans renew every month and can be cancelled at any time. The currency and any tax depend on your country and are shown before you pay.",
      changesOn: "Changes to {plan} on {date}.",
      updating: "Your plan is being updated. This can take a minute.",
      pay: "Pay {amount}",
      chargedNow:
        "{amount} is charged now to your saved payment method, any tax included.",
      notCharged: "Nothing is charged now.",
      effect: {
        upgrade:
          "This is the difference for the rest of the month. This week's allowance grows for the days left and still resets on the same day. From next week on, you have all of {plan}'s.",
        switchTo:
          "You keep {current} until the next renewal. From then on, your plan is {plan}.",
        stayOn:
          "The change to {next} is cancelled, and your plan goes on renewing as {plan}.",
        resume:
          "Your subscription resumes and renews automatically again, as {plan} from {date}.",
      },
      manageSubscription: "Manage subscription",
      renewsOn: "Renews on {date}.",
      endsOn: "Ends on {date}. Your plan is Free after that.",
      pastDue:
        "The last payment failed. Update the payment method to keep your plan.",
      restorePaid:
        "Your paid plan is not active right now. Manage the subscription to get it back.",
      paused: "The subscription is paused.",
      month: "Monthly allowance",
      week: "Weekly allowance",
      used: "{percent} used",
      limitReached: "Nothing is left of this allowance.",
      credits: "Usage Credits",
      creditsLeft: "Credits left",
      creditsLeftCount: "Credits left: {count}",
      creditsExpiring: "Next to expire: {count} on {date}",
      creditsNote:
        "Bought once, with no subscription. They are used after your allowance is used up, and each purchase expires after a year. The currency and any tax depend on your country and are shown when you pay.",
      creditPack: "{count} credits",
      buy: "Buy",
      buyPack: "Buy {count} credits",
      creditsInUse: "Using credits now.",
      testModels: "Test models",
      oneTimeLimit: "One-time limit, never resets",
      testModelsDescription:
        "Models that are being tried out and are open to your account. Each has a limit of its own and uses neither your plan nor Usage Credits.",
      breakdown: "What it was used for",
      usageKind: {
        chat: "Conversations",
        image: "Images",
        video: "Videos",
        decisions: "Decisions",
        search: "Web search",
        extract: "Reading web pages",
        transcription: "Live transcription",
        other: "Other",
      },
      pageDone: "You are signed in",
      pageDoneDescription: "You can close this page and return to Pine.",
      pageFailed: "Not signed in",
      pageFailedDescription: "Return to Pine and sign in again.",
      trial: {
        badge: "Trial",
        active:
          "Trial until {date}. Your plan is Free after that, and nothing is charged.",
        available:
          "You have {days} days of {plan} to try. They begin with your first message to Octavo, until {date} at the latest.",
        review:
          "Your trial has to be confirmed first. There is nothing you need to do.",
        allowanceEnds: "Ends with the trial on {date}",
        endsNow:
          "Your trial ends as soon as you subscribe, and the days left are not added. The subscription is paid at once.",
        isLost:
          "Your trial has not begun yet. Once you subscribe, it can no longer be used. The subscription is paid at once.",
        continue: "Continue to payment",
      },
      referrals: {
        title: "Invite friends",
        limited: "Limited time",
        fullRules: "Read the full rules",
        link: "Invitation link",
        create: "Create invitation link",
        copy: "Copy link",
        copied: "Invitation link copied",
        linkOff: "This link does not work right now, so do not share it yet.",
        stopped:
          "New invitations aren’t being accepted right now. What your friends began and what you earned goes on.",
        given: "Credits received",
        pending: "Credits to come",
        places: "Rewards left for friends' use",
        placesReset: "All of them return on {date}.",
        noPlaces: "Your link still works, and friends still get their trial.",
        friend: "Friend {number}",
        showAll: "Show all ({count})",
        privacy:
          "Friends are shown only as numbers. You do not see their names, email addresses or accounts.",
        state: {
          joined: "Signed up, trial not begun",
          expired: "The trial was not begun in time",
          trial: "Trying Octavo",
          missed: "Did not use Octavo on enough days",
          used: "Has used Octavo",
          paid: "Has subscribed",
          done: "Completed",
          refunded: "The payment was refunded",
          review: "Being checked",
        },
        step: { used: "Use", paid: "Subscription" },
        reward: {
          granted: "{credits} received, valid until {date}",
          grantedNoDate: "{credits} received",
          pending: "{credits} expected on {date}",
          pendingNoDate: "{credits} to come",
          review: "{credits} being checked",
          none: {
            no_place: "No credits, as the limit was reached",
            paused: "No credits, as they were paused",
            declined: "No credits for this",
            refunded: "No credits, as the payment was refunded",
          },
        },
      },
      problem: {
        timeout: "The sign-in was not finished in time. Try again.",
        denied: "The sign-in was declined in the browser.",
        unreachable:
          "Aldine Account or Octavo could not be reached. Check your internet connection and try again.",
        "invalid-response":
          "The answer could not be trusted, so Pine did not use it. Try again later.",
        "signed-out": "The sign-in has ended. Sign in again.",
        "no-secure-storage":
          "This system has no secure place to keep the sign-in, so Pine cannot sign in.",
        blocked: "Octavo has stopped access for this account.",
        "plan-closed":
          "Free is not open to new accounts right now. You can start with a paid plan or Usage Credits.",
        "no-access":
          "This sign-in does not cover Octavo. Sign out, then sign in again.",
        "already-subscribed":
          "This account already has a subscription. Manage it to change the plan.",
        "payment-failed":
          "The payment was declined, and your plan has not changed. Replace the payment method in Manage subscription, then try again.",
        "plan-change-unavailable":
          "The plan cannot be changed right now. Try again later, or see Manage subscription.",
        "plan-change-unknown":
          "No answer came, so Pine cannot tell whether the change went through. Check your plan here before you try again.",
        "referrals-closed":
          "Friends cannot be invited from this account right now.",
        failed: "Something went wrong. Try again.",
      },
      requestProblem: {
        signed_out:
          "The sign-in to Aldine Account has ended. Sign in again in Settings › Octavo.",
        account_unreachable:
          "Aldine Account could not be reached. Check your internet connection and try again.",
        invalid_token:
          "Octavo did not accept this sign-in. Sign in to Aldine Account again in Settings › Octavo.",
        insufficient_scope:
          "This sign-in does not cover Octavo. Sign out of Aldine Account in Settings › Octavo, then sign in again.",
        account_blocked: "Octavo has stopped access for this Aldine Account.",
        plan_closed:
          "Octavo Free is not open to new accounts right now. You can start with a paid plan or Usage Credits in Settings › Octavo.",
        invalid_request: "Octavo could not accept this request.",
        context_length_exceeded:
          "This conversation is too long for the model. Compact it or choose a model with a larger context window.",
        model_not_found:
          "Octavo does not offer this model to your Aldine Account. Choose another model.",
        already_subscribed:
          "This Aldine Account already has a paid Octavo plan.",
        usage_limit_reached: "Your Octavo allowance is used up.",
        model_limit_reached:
          "This test model's own limit is used up. Other models still work.",
        rate_limited: "Octavo is busy right now. Try again in a moment.",
        upstream_error:
          "The model provider returned an error to Octavo. Try again.",
        unavailable: "Octavo is unavailable right now. Try again shortly.",
        model_needs_plan:
          "This model needs Octavo {plan} or a larger plan. Change plans in Settings › Octavo, or choose another model.",
      },
      viewPlans: "View plans",
    },
    piProviders: {
      group: "Pi providers (CC Switch)",
      groupInMenu: "Pi providers",
      title: "Use providers from Pi",
      description:
        "Adds the providers in Pi's models.json, as set up in Pi or CC Switch. Pine only reads the file and follows changes; edit those providers in Pi or CC Switch.",
      file: "Pi models file",
      count: "{count} providers added",
      off: "Off. Turn it on to add these providers.",
      notFound:
        "No models.json here yet. Pine adds its providers when the file appears.",
      skipped: "Skipped {key}: {reason}",
      reveal: "Show in folder",
      choose: "Choose folder…",
      useDefault: "Use default folder",
      reason: {
        commandValue:
          "its key or a header runs a command, which Pine never does",
        noModels: "it lists no models",
        missingBaseUrl: "it has no base URL",
        missingApi: "its API type is missing or not supported",
        conflict: "Pine already has a provider with this ID",
        invalid: "its settings are not valid",
      },
      error: {
        tooLarge: "models.json is larger than 1 MB, so Pine did not read it.",
        invalidJson: "models.json is not valid JSON.",
        unreadable: "Pine could not read models.json.",
      },
    },
    remoteKeepAwake: {
      title: "Keep the computer awake while remote control is on",
      description:
        "Applies while Browser access is on or WeChat is receiving tasks. A closed lid still puts the computer to sleep.",
      idle: "No remote control is on right now, so the computer sleeps as usual.",
    },
    wechatRemote: {
      title: "WeChat",
      description: "Send Pine tasks from WeChat via ClawBot.",
      notConnected: "No WeChat account is connected.",
      connect: "Connect WeChat",
      connectTitle: "Connect WeChat",
      phaseStarting: "Getting a code…",
      phaseQr: "Scan the code with WeChat on your phone.",
      phaseScanned: "Scanned. Confirm on your phone.",
      phaseVerifyCode:
        "Enter the verification code shown in WeChat on your phone.",
      phaseConfirming: "Confirming…",
      verifyCode: "Verification code",
      verifyRetry: "That code was not accepted. Try again.",
      submit: "Submit",
      pairingInstructions:
        "In WeChat, send any message (a single dot is enough) to the bot. It replies with a 6-digit code. Enter it here.",
      pairingCode: "6-digit code",
      pairingWaiting: "Waiting for your message in WeChat…",
      pairingSent: "The code was sent to WeChat.",
      attemptsLeft: "Attempts left: {count}",
      expires: "Expires in {time}.",
      expired: "The code has expired.",
      tryAgain: "Try again",
      account: "WeChat account {digest}",
      connectedAt: "Connected {date}",
      statusOnline: "Online",
      statusConnecting: "Connecting",
      statusRetrying: "Retrying",
      statusReauth: "Scan again needed",
      statusPaused: "Paused",
      receive: "Receive tasks from WeChat",
      receiveDescription:
        "While this is off, Pine ignores messages from WeChat. Only this computer can turn it back on.",
      scanAgain: "Scan again",
      disconnect: "Disconnect",
      disconnectTitle: "Disconnect WeChat?",
      disconnectDescription:
        "Sessions that only WeChat holds will stop, and the WeChat permission settings return to their defaults.",
      defaultProject: "Default project",
      defaultProjectDescription: "Where a new session from WeChat starts.",
      plainTarget: "Plain messages go to",
      plainTargetDescription:
        "Where a WeChat message that is not a dot command goes. The Orchestrator can start sessions in any project and report back; .u and .home switch from WeChat.",
      plainTargetAssistant: "Orchestrator",
      plainTargetSession: "Current session",
      ceiling: "Highest approval mode",
      ceilingDescription:
        "Sessions driven from WeChat never run with less supervision than this.",
      yoloWarning:
        "With YOLO, anyone who gets into your WeChat account controls this computer.",
      defaultMode: "Default approval mode",
      defaultModeDescription: "The mode of sessions started from WeChat.",
      allowHighRisk: "Allow approving high-risk actions from WeChat",
      allowHighRiskDescription:
        "Native execution outside the sandbox and destructive commands. Off: they can only be approved on this computer.",
      allowFiles: "Allow sending files to WeChat",
      allowFilesDescription:
        "Only the session’s artifacts (files the agent submitted), up to 100 MB each. Files pass through Tencent's servers.",
      notes: "Good to know",
      noteRunning:
        "Works only while Pine is running and the computer is awake.",
      noteTencent: "Messages pass through Tencent's servers.",
      noteReadScope:
        "The connected account can read session titles, search results and replies of every project.",
      noteNetwork: "A proxy or an overseas network exit may be blocked.",
      noteOneComputer: "One WeChat account connects to one computer.",
      noteHelp:
        'In WeChat, send .help (or .?) to see the commands. Plain text goes where "Plain messages go to" says; reply 批准 12 or .y 12 to approve card 12.',
      noteStale:
        "Tasks that reach Pine more than 10 minutes after you sent them wait until you confirm them in WeChat.",
      serverGuide: "Run Pine on a server",
      serverGuideDescription:
        "Keep WeChat remote available on an always-on machine.",
      serverGuideAction: "View docs",
      error: {
        encryptionUnavailable:
          "This computer cannot store the WeChat credentials securely, so WeChat cannot be connected.",
        bindingExpired: "The code expired before it was confirmed. Try again.",
        bindingBlocked: "Tencent refused the connection. Try again later.",
        pairingFailed:
          "The pairing code was not confirmed. Connect again to start over.",
        bindingFailed: "WeChat could not be connected. Try again.",
        accountMismatch:
          "A different WeChat account scanned the code. Disconnect first to connect another account.",
        network:
          "Tencent's servers cannot be reached. Check the network or proxy.",
        settingsReset:
          "WeChat settings could not be read and were reset. WeChat remote is paused.",
      },
    },
    memory: {
      title: "Remember across sessions",
      description:
        "Pine saves notes about your preferences, decisions, and what it has learned, and brings them into later sessions. Notes stay on this device. Manage them in the sidebar under {link}.",
      descriptionLink: "More › Memory",
      empty: "Ask Pine to remember something and it will appear here.",
      managerTitle: "Memory",
      managerDescription:
        "Notes Pine keeps across sessions. You can review, correct and delete them here even while Remember across sessions is off in Settings › Agent; Pine only reads and saves them while it is on.",
      editNamed: "Edit {name}",
      scopeProject: "This project",
      emptyTitle: "No memories",
      refresh: "Refresh memories",
      scopeGlobal: "All projects",
      unverified: "Unverified",
      actions: "Actions for {name}",
      editTitle: "Edit memory",
      summaryLabel: "Summary",
      detailsLabel: "Details",
      verifiedLabel: "Verified",
      verifiedDescription:
        "Pine treats unverified memories as leads to confirm, not as facts.",
      deleteTitle: "Delete the memory “{name}”?",
      deleteDescription:
        "Pine will no longer see it in later sessions. This cannot be undone.",
      loadFailed: "Could not load memories",
      saveFailed: "Could not save the memory",
      deleteFailed: "Could not delete the memory",
    },
    toolGroups: {
      description:
        "Choose what Pine can do. Everything is on by default; a change applies from your next message.",
      loadFailed: "Could not load the tool settings",
      saveFailed: "Could not save the tool setting",
      shell: {
        title: "Shell commands",
        description:
          "Run terminal commands, including approved ones outside the project sandbox and long-running background tasks.",
      },
      web: {
        title: "Web search",
        description: "Search the web and read pages.",
        using: "Using {service}.",
        keyMissing: "Add an API key to use it.",
      },
      computerUse: {
        title: "Computer use",
        description:
          "See your screen and operate apps and browser tabs when a task needs it.",
      },
      media: {
        title: "Image and video generation",
        description:
          "Create images and videos with the models chosen under {link}.",
      },
      workbench: {
        title: "Artifacts and workbench",
        description:
          "Save results as artifacts, preview files, and arrange the workbench beside the conversation.",
      },
      liveContext: {
        title: "Live Context",
        description:
          "See the live transcript of what is being said, and start listening when you ask.",
      },
      sessions: {
        title: "Sessions",
        description:
          "Search, read, and organize your sessions, and start, message, and stop sub-sessions.",
      },
      projects: {
        title: "Projects",
        description:
          "List your projects, and create, edit, or delete them with your approval.",
      },
      skills: {
        title: "Skills",
        description:
          "Use your skills, and create or edit them in a conversation.",
      },
      automations: {
        title: "Automations",
        description:
          "Create, edit, and run scheduled automations in a conversation.",
      },
      mcp: {
        title: "MCP servers",
        description:
          "Use tools from connected MCP servers, and set up servers in a conversation.",
      },
    },
    projectManagement: {
      title: "Projects",
      description:
        "Manage every project and the data Pine keeps for it in its data directory. Project folders themselves are never changed.",
      create: "New Project",
      edit: "Edit",
      actions: "Actions for {name}",
      loading: "Measuring usage…",
      sessions: "Sessions {size}",
      attachments: "Attachments {size}",
      temporary: "Temporary files {size}",
      cache: "Search cache {size}",
      clearTemporary: "Clear temporary files",
      clearAttachments: "Clear attachments…",
      cleared: "Cleared {size}",
      clearFailed: "Could not clear the data",
      loadFailed: "Could not measure data usage",
      clearAttachmentsTitle: "Clear attachments of “{name}”?",
      clearAttachmentsDescription:
        "Pasted images and long text ({size}) will be deleted. Earlier messages that reference them can no longer preview those attachments.",
      clearAttachmentsAction: "Clear Attachments",
    },
    title: "Pine Settings",
    description:
      "Manage how Pine looks, which models it uses, and how it works with you.",
    open: "Open Pine settings",
    sections: {
      general: "General",
      appearance: "Appearance",
      models: "Models",
      octavo: "Octavo",
      sync: "Sync",
      agent: "Agent",
      personalization: "User profile",
      projects: "Projects",
      remote: "Remote control",
      users: "Multiple users",
      about: "About",
    },
    sync: {
      favoriteModels: "Favorite models",
      thinkingLevels: "Reasoning effort of each model",
      signInTitle: "Sign in to sync",
      signInDescription:
        "Your settings and projects follow your Aldine Account and stay the same on every device.",
      settings: "Sync settings",
      settingsDescription:
        "Appearance, language, user profile, model choices and agent switches follow your account. API keys, the microphone, the proxy and folder locations stay on this device.",
      lastSynced: "Last synced: {time}",
      syncNow: "Sync now",
      choiceTitle: "Which settings should Pine use?",
      choiceDescription:
        "Your account already has settings, and {count} differ from this device. The ones you don't pick are replaced.",
      choiceChanged: "The account's settings last changed {time}",
      useAccount: "Use the account's",
      useDevice: "Use this device's",
      cloud: "Projects in the cloud",
      cloudDescription:
        "Add a synced project to this device, or delete its copy in the cloud. To sync a project of this device, edit that project.",
      cloudEmpty: "There are no projects in the cloud yet.",
      cloudDetail: "{size} · updated {time}",
      onThisDevice: "On this device",
      addToDevice: "Add to this device",
      added: 'Added "{name}". Its files are downloading.',
      deleteCloud: "Delete cloud copy",
      deleteCloudTitle: 'Delete the cloud copy of "{name}"?',
      deleteCloudDescription:
        "Every device stops syncing this project. The files on your devices stay.",
      usage: "Cloud storage",
      usageAmount: "{used} of {limit} used",
      private: "Private mode",
      privateOff:
        "Everything is encrypted before it is uploaded. For now Aldine keeps the key for you, so signing in on a new device is enough. In private mode, only you can open your data.",
      privateOn: "On. Only the ways below open your data; Aldine cannot.",
      privateTurnOn: "Turn on",
      privateNeedsSync:
        "Turn on settings sync or sync a project first to use private mode.",
      privateNeedsSettings: "Turn on settings sync first to use private mode.",
      privateOnComputer:
        "Private mode and unlocking are only available on the computer that runs Pine.",
      wizardTitle: "Turn on private mode",
      wizardIntro:
        "Pine makes a new key that only you hold, then encrypts what is in the cloud again and uploads it. With a lot of data this takes a while.",
      wizardLoss:
        "If you lose the recovery code and every unlocked device, nobody can open what is in the cloud again, not even Aldine.",
      wizardCloudRun:
        "When a project runs in the cloud, that cloud machine is given the key, because it cannot work without it.",
      wizardContinue: "Continue",
      codeTitle: "Save your recovery code",
      codeDescription:
        "Keep it in a password manager or write it down. It is shown only this once.",
      copyCode: "Copy recovery code",
      copied: "Copied",
      codeSaved: "I saved it",
      confirmTitle: "Enter your recovery code",
      confirmDescription:
        "Enter it once from where you saved it, so you know you can find it later.",
      recoveryCode: "Recovery code",
      reencrypting: "Encrypting and uploading again…",
      privateDone: "Private mode is on",
      locks: "Ways to unlock",
      lockAdded: "Added {time}",
      thisDevice: "This device",
      keyTitle: "Sync stopped and needs you",
      keyMissing:
        "This device used private mode, but the sync service now says that your account has no key.",
      keyMissingMeaning:
        "Go on if you cleared the sync data of your account. If you did not, do not go on yet: what is in the cloud may have been deleted, or something is wrong with the sync service.",
      keyExposed:
        "Your account used private mode, and now has a key that Aldine can open too.",
      keyExposedMeaning:
        "Go on if you started sync over on another device. If you did not, do not go on yet: someone may have signed in to your account, or something is wrong with the sync service.",
      keySafe:
        "Pine uploads nothing until you confirm. The files and settings on this device are all still here.",
      keyMine: "I did this…",
      keyCheckAgain: "Check again",
      keyConfirmTitle: "Are you sure you did this?",
      keyMissingConfirm:
        "This device stops syncing its settings and every project; the files stay. You can turn sync on again later, and Aldine will then keep the key. Turn private mode on after that if only you should be able to open your data.",
      keyMissingConfirmSettings:
        "This device stops syncing its settings, and keeps the ones it has. You can turn sync on again later, and Aldine will then keep the key. Turn private mode on after that if only you should be able to open your data.",
      keyExposedConfirm:
        "This device goes on syncing, and Aldine can open what it uploads from now on. Turn private mode on again if only you should be able to open your data.",
      keyMissingAction: "Stop syncing",
      keyExposedAction: "Go on syncing",
      keyMissingDone: "Sync has stopped. You can turn it on again.",
      keyExposedDone: "Confirmed",
      removeDevice: "Remove device",
      removeDeviceIntro:
        "Pine makes a new key that the removed device does not get, then encrypts what is in the cloud again and uploads it. With a lot of data this takes a while. Your other devices stay unlocked.",
      removeDeviceCode:
        "Your current recovery code stops working. The next step gives you a new one.",
      removeDevicePasskeys: "Passkeys you added stop working too.",
      removeDeviceKeeps:
        "The removed device keeps the files it has downloaded and stays signed in to your account.",
      removeDeviceKeepsSettings:
        "The removed device keeps the settings it has and stays signed in to your account.",
      removeDeviceDone: 'Removed "{name}"',
      removeLockTitle: 'Remove "{name}"?',
      removeLockDescription:
        "It can no longer unlock your data. A device that is already unlocked does not lock at once.",
      remove: "Remove",
      lockedTitle: "This device is locked",
      lockedDescription:
        "Your account uses private mode. Enter the recovery code, or approve this device on one that is unlocked, to go on syncing.",
      unlock: "Unlock",
      unlocked: "Unlocked",
      wrongCode: "That recovery code is not right. Check it and try again.",
      askDevice: "Ask another device",
      waitingTitle: "Enter this code on another device",
      waitingDescription:
        "Open Settings › Sync on an unlocked device; this device's request appears there. It is valid for 15 minutes.",
      passkeyAdd: "Add passkey",
      passkeyAddDescription:
        "A passkey can unlock a new device too. Pine opens a page in your browser; enter the code it shows here, under its request.",
      passkeyUnlock: "Unlock with a passkey",
      passkeyWaitingTitle: "Enter this code in your browser",
      passkeyWaitingDescription:
        "The page that opened asks for this code and your passkey. You can also enter it on an unlocked device, under Settings › Sync. It is valid for 15 minutes.",
      refused: "The other device refused the request.",
      requestTitle: '"{name}" asks to be unlocked',
      requestDescription:
        "Enter the code that device shows. Refuse if it is not your own device.",
      requestCode: "Code on that device",
      requestWrongCode:
        "That code does not match. Check what the other device shows.",
      approve: "Approve",
      refuse: "Refuse",
    },
    about: {
      version: "Version {version}",
      by: "By {brand}",
      tagline:
        "An AI agent workspace built to give everyone more possibilities.",
      automaticUpdates: "Download updates automatically",
      automaticUpdatesDescription:
        "New versions download in the background. You decide when to restart into them.",
      downloadFailed: "Pine {version} could not be downloaded.",
      downloadFailedRetrying:
        "Pine {version} could not be downloaded. Pine will try again by itself.",
      checkForUpdates: "Check for updates",
      checking: "Checking…",
      upToDate: "Pine is up to date.",
      checkFailed: "Couldn't check for updates. Try again later.",
      links: "Links",
      docs: "Documentation",
      source: "Source code",
      releaseNotes: "Release notes",
      feedback: "Report an issue",
      license: "License",
      pineLicense: "GNU Affero General Public License v3.0 or later",
      openSource: "Open-source software",
      openSourceDescription:
        "Pine is built with the open-source software below. Select an entry to open its project page in your browser.",
      search: "Search by name or license",
      noResults: "Nothing matches your search.",
      referenced: "Adapted and bundled projects",
      referencedDescription:
        "Code Pine adapted, and components, fonts and models it ships without installing them as packages.",
      packages: "Packages ({count})",
      kinds: {
        code: "Adapted code",
        components: "UI components",
        font: "Font",
        native: "Native library",
        model: "Speech model",
      },
      loadFailed: "The open-source list could not be loaded.",
    },
    groups: {
      language: "Interface",
      notifications: "Notifications",
      system: "System",
      theme: "Theme",
      reading: "Reading",
      defaultModel: "Default model",
      modelCatalog: "Model catalog",
      modelRoles: "Specialized models",
      harness: "Behavior",
      tools: "Tools",
    },
    sectionsLabel: "Settings sections",
    search: {
      label: "Search settings",
      clear: "Clear search",
      empty: "No matching settings",
    },
    language: "Language",
    currency: "Currency",
    currencyAuto: "Follow system ({currency})",
    currencyDescription:
      "Used to show conversation cost and cost limits, converted at the European Central Bank's daily rate. Shows US dollars when rates are unavailable.",
    transcriptMode: "Transcript style",
    transcriptModeDescription:
      "Standard folds the agent's work before each answer into a live summary; Verbose shows every step as it happens",
    transcriptModeStandard: "Standard",
    transcriptModeVerbose: "Verbose",
    showCost: "Show cost",
    showCostDescription:
      "Show the conversation's cost next to context usage at the bottom left of the text box",
    swipeGestures: "Swipe gestures",
    swipeGesturesDescription:
      "Swipe sideways in a conversation, or scroll over the Model or approval mode control, to change the model or approval mode. When off, they change only from their menus.",
    appearance: "Color mode",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    defaultColorTheme: "Pine default color theme",
    defaultColorThemeDescription:
      "Used as the default theme; project accent colors take precedence.",
    networkProxy: {
      title: "Proxy",
      open: "Set up",
      dialogTitle: "Proxy settings",
      description:
        "How Pine's own requests, such as models, web search, remote MCP servers and updates, connect. Commands the agent runs and local MCP servers are not affected.",
      modeSystem: "Follow system",
      modeSystemDescription:
        "Uses the proxy from the system settings and follows its changes",
      modeManual: "Set manually",
      modeManualDescription: "Always uses the address you enter",
      modeNone: "Don't use a proxy",
      modeNoneDescription: "Always connects directly",
      address: "Proxy address",
      addressDescription: "An HTTP or HTTPS proxy, such as 127.0.0.1:7890",
      addressInvalid: "Enter an address such as http://127.0.0.1:7890",
      addressProtocol:
        "Only HTTP and HTTPS proxies are supported. Many proxy apps also offer an HTTP port.",
      addressCredentials:
        "Proxies that need a user name and password are not supported",
      bypass: "Connect directly to",
      bypassDescription:
        "Separate hosts with commas; their subdomains are included. This computer (localhost) is always reached directly.",
      bypassInvalid: "Not a valid host: {hosts}",
      loadFailed: "Unable to load the proxy settings",
      saveFailed: "Unable to save the proxy settings",
    },
    octavoInModelMenu: {
      title: "Always show Octavo in the model menu",
      description:
        "The model menu always lists Octavo's models, after your favorites. When off, it lists them only while you have no favorites.",
    },
    connectionReports: {
      group: "Preferences",
      title: "Share anonymous analytics data",
      description:
        "At most once a day, tells Octavo which of its addresses this computer could reach and how fast, so Octavo can pick addresses that work better. No account or conversation data is sent. Octavo reads your province and carrier from the connection and does not store your IP address. Connections through a proxy are not counted.",
      loadFailed: "Unable to load the analytics data setting",
      saveFailed: "Unable to save the analytics data setting",
    },
    quickComposer: "Quick composer",
    quickComposerDescription:
      "Press {shortcut} in any app to start a new conversation from a floating composer.",
    quickComposerCapture: {
      title: "Quick composer captures the app in front",
      description:
        "Opening the quick composer takes a screenshot of the window you were in and reads the text selected there, to send along with your message.",
    },
    dictationDevice: {
      title: "Dictation microphone",
      description:
        "If it isn’t connected, dictation uses the system’s microphone.",
      system: "Follow system",
      systemNamed: "Follow system ({name})",
      notConnected: "{name} (not connected)",
      loadFailed: "Couldn’t list the microphones",
    },
    runInBackground: "Keep running in the background",
    runInBackgroundDescriptionMac:
      "Closing the last window keeps Pine in the menu bar, so Remote Control and the quick composer stay available. Quit from the menu bar icon.",
    runInBackgroundDescriptionWindows:
      "Closing the last window keeps Pine in the notification area, so Remote Control and the quick composer stay available. Quit from the tray icon.",
    keepAwakeWhileWorking: {
      title: "Keep the computer awake while an agent works",
      description:
        "Work isn't cut off when you step away. The display can still turn off, and closing the lid still puts the computer to sleep.",
    },
    approximateLocation: "Share approximate location with AI",
    approximateLocationDescription:
      "Gets this computer's public IP address from Cloudflare and estimates your city on this device with the GeoIP database built into Pine (IP Geolocation by DB-IP). Only the city, region, and country reach the AI. A VPN or proxy can make the location inaccurate.",
    completionSignal: "Signal when work is done",
    completionSignalOff: "Off",
    completionSignalNotification: "Notification",
    completionSignalNotificationSound: "Notification and sound",
    attentionNotifications: "Notify for approvals and questions",
    attentionNotificationsDescription:
      "While Pine is in the background, show a system notification when a tool call needs approval or Pine asks you a question. Approval notifications have Approve and Deny buttons.",
    diagnosticLogging: "Diagnostic logging",
    diagnosticLoggingHelp: "About diagnostic logging",
    diagnosticLoggingDescription:
      "Record local errors and sleep recovery events to help troubleshoot issues. Keeps the two most recent logs, up to about 2 MB in total. Conversation text is excluded and logs are never uploaded automatically. Turning this off stops recording and keeps existing logs.",
    contextCompactionStrategy: "Context compaction strategy",
    contextCompactionStrategyHelp: "About context compaction strategy",
    contextCompactionStrategyDescription:
      "Recommended settings compact at 80% context usage, capped at 400K tokens.",
    contextCompactionPassive: "Passive compaction",
    contextCompactionRecommended: "Use recommended settings",
    contextCompactionRoute: "Context compaction method",
    contextCompactionRouteHelp: "About context compaction methods",
    contextCompactionRouteDescription:
      "Model asks the current model to write the summary. Semantic algorithm makes no model call: it extracts goals, file changes, commits, and a brief transcript from the conversation, so compaction is faster and uses no tokens.",
    contextCompactionRouteModel: "Model",
    contextCompactionRouteSemantic: "Semantic algorithm (Beta)",
    fontSize: "Font size",
    fontSizeDescription:
      "Scales text, controls and spacing across Pine, in every open window",
    fontSizeDefault: "{size}% (default)",
    fontSizeOption: "{size}%",
    monetFont: "Monet font family",
    monetFontDescription:
      "Show replies, session titles and headings in a serif reading font.",
    invertDocuments: "Invert documents in dark mode",
    invertDocumentsDescription:
      "Open PDFs, presentations and other documents with inverted pages in dark mode",
    composerGlow: "Working glow",
    composerGlowDescription:
      "Show a light running along the text box’s border while the agent works",
    helpGuides: "Guide buttons",
    helpGuidesDescription:
      "Show buttons that open illustrated guides, such as in the approval mode menu and Context usage",
    setupAssistant: "Setup assistant",
    setupAssistantDescription:
      "Go through connecting a model, how Pine talks with you and how it works again",
    setupAssistantRun: "Run again",
    replySuggestions: "Reply suggestions",
    replySuggestionsDescription:
      "After the agent answers, suggest a next message in the text box; press Tab to use it. Uses the prompt optimization model.",
    replySuggestionStyle: "Match my prompt style",
    replySuggestionStyleDescription:
      "Write reply suggestions the way you write. Sends a batch of your recent short messages from all projects to the prompt optimization model as a reference, refreshed regularly.",
    startupAnimation: "Startup animation",
    startupAnimationDescription:
      "Play the logo animation when Pine opens. When off, the window simply fades in",
    sidebarVibrancy: "Native sidebar material",
    sidebarVibrancyDescription:
      "Render the sidebar with the native macOS sidebar material",
    modelCatalogRefresh: "Model catalogs",
    modelCatalogRefreshDescription:
      "Fetch the latest model lists for configured providers.",
    modelCatalogRefreshAction: "Refresh now",
    modelCatalogRefreshing: "Refreshing…",
    modelCatalogRefreshed: "Model catalogs refreshed",
    autoApprovalStrategy: "Automatic approval path",
    autoApprovalModel: "Model review",
    autoApprovalDecisions: "Decision model (Beta)",
    autoApprovalModelDescription:
      "Auto Approve and Autonomous Work use the title generation and review model for every review.",
    autoApprovalDecisionsDescription:
      "Decisions screens first: allow proceeds directly, and needs_user opens a confirmation card. Denied calls or unavailable screening go to the title generation and review model for the final decision and rationale. Autonomous Work does not ask the user.",
    decisionsModel: "Decisions screening model",
    selectDecisionsModel: "Choose model",
    autoApprovalHelp: "About automatic approval paths",
    decisionsSignedOut:
      "Sign in to your Aldine Account to use this Octavo model; model review is used until then.",
    decisionsCredentialMissing:
      "OpenRouter is not configured. Add a credential in {link}; model review is used until then.",
    utilityModel: "Title generation model",
    approvalModel: "Approval model",
    promptRewriteModel: "Prompt optimization model",
    liveTranslationModel: "Live translation model",
    defaultModelUnset: "Not specified",
    defaultModelUnsetDescription:
      "New sessions start on the model you last picked for a new session",
    defaultModelSetDescription: "Every new session starts on this model",
    clearDefaultModel: "Clear",
    selectUtilityModel: "Choose model",
    noUtilityModelSelected: "No model selected",
    automaticModel: {
      title: "Follows title generation",
      session: "Follows new sessions",
      octavo: "Recommended by Octavo",
      default: "Default",
    },
    imageModel: "Image generation model",
    selectImageModel: "Choose model",
    noImageModelSelected: "Default model",
    imageModelUnconfigured:
      "Add an OpenRouter API key or sign in to OpenAI Codex under {link} to start making images.",
    imageModelChatGpt:
      "GPT Image on your ChatGPT plan. Pictures draw on the plan's Codex usage, and the route is ChatGPT's own rather than a public API, so a later update may adjust it.",
    videoModel: "Video generation model",
    selectVideoModel: "Choose model",
    noVideoModelSelected: "No model selected",
    videoModelUnconfigured:
      "OpenRouter is not configured yet. Use {link} to add its API key.",
    webService: {
      addKey: "Add key",
      change: "Change",
      dialogTitle: "Set up web search",
      service: "Service",
      apiKey: "API key",
      enterKey: "Enter your {service} API key",
      keepKey: "Key added; leave empty to keep it",
      keySource: "Get a key from {site}.",
      signInForOctavo:
        "Sign in to Aldine Account in Settings › Octavo to use Octavo by Aldine.",
      octavoAllowance:
        "Searches count towards your plan's allowance, like conversations. No key is needed.",
    },
    userProfileAddressLabel: "Name and pronouns",
    userProfileNicknamePlaceholder: "What should Pine call you?",
    userProfileAddressDescription:
      "Pine uses this name when it fits, and the pronouns when it refers to you in the third person, such as in documents or messages it writes for you.",
    userProfilePronounsLabel: "Pronouns",
    userProfilePronounsUnspecified: "Not specified",
    userProfilePronounsHe: "he/him",
    userProfilePronounsShe: "she/her",
    userProfilePronounsThey: "they/them",
    userProfilePronounsCustom: "Custom",
    userProfilePronounsCustomLabel: "Custom pronouns",
    userProfilePronounsCustomPlaceholder: "Enter your pronouns",
    userProfileStyleLabel: "Communication style",
    userProfileStyleCalm: "Calm & professional",
    userProfileStyleNeutral: "Neutral",
    userProfileStyleWarm: "Warm & friendly",
    userProfileStyleCalmDescription:
      "Use concise, direct language centered on efficiency and precise meaning, with a serious, academic, collaborative tone.",
    userProfileStyleNeutralDescription:
      "A balanced, natural tone, neither formal nor effusive: direct and honest, without flattery or hype.",
    userProfileStyleWarmDescription:
      "Speak like a helpful good friend: be warm and enthusiastic, and offer emotional support when it is useful.",
    userProfileTechLabel: "Technical background",
    userProfileTechGeneral: "General user",
    userProfileTechProfessional: "Professional user",
    userProfileTechGeneralDescription:
      "Avoid unnecessary jargon, explain the work in clear goal-oriented language, help choose the wisest option, and offer simple alternatives when something breaks.",
    userProfileTechProfessionalDescription:
      "Skip over-explaining, communicate complex technical details directly, and offer sophisticated solutions for a user willing to tinker while choosing the most constructive path.",
    userProfileWorkStyleLabel: "Work style",
    userProfileWorkStyleCollaborate: "Collaborate",
    userProfileWorkStyleTakeover: "Full takeover",
    userProfileWorkStyleCollaborateDescription:
      "Pine assumes you have the file open beside the chat, points to sections, paragraphs or line numbers instead of repeating them, keeps you in the loop, and asks before key decisions.",
    userProfileWorkStyleTakeoverDescription:
      "Pine drives the task itself and quotes or summarizes the parts of a file it discusses, so you can follow its conclusions and changes without opening the file.",
    interactiveAnswers: "Interactive answers",
    interactiveAnswersDescription:
      "Allow Pine to include interactive checklists, calculators, tables, and charts in replies when useful.",
    interimAnswers: "Interim answers",
    interimAnswersDescription:
      "Let Pine share a preliminary answer from what it already knows, or each part as soon as it is solved, before it finishes searching or working.",
    userProfileDetailsLabel: "Other personal details",
    userProfileDetailsPlaceholder:
      "For example: your work, interests, preferences, or current goals",
    userProfileDetailsDescription:
      "These details help Pine understand you better.",
    userProfileInstructionsLabel: "Custom instructions",
    userProfileInstructionsPlaceholder:
      "Enter additional ways you want Pine to work…",
    userProfileInstructionsDescription:
      "System-level personalization; safety and approval rules still apply.",
  },
  models: {
    current: "Current model",
    favorites: "Favorites",
    loading: "Loading models",
    recent: "Recently used",
    reasoning: "Reasoning effort",
    reasoningFaster: "Faster",
    reasoningSmarter: "Smarter",
    picker: {
      title: "Choose a model",
      description: "Search configured models or add a provider",
      searchPlaceholder: "Search providers and models…",
      empty: "No matching models",
      manageServiceOrModel: "Manage providers and models",
      addCustomModel: "Add custom model",
      addFavorite: "Favorite {model}",
      backToModels: "Back to models",
      browse: "Browse all models…",
      contextWindow: "Context window: {tokens}",
      decisionsTitle: "Choose a Decisions model",
      decisionsDescription:
        "Choose the model that screens tool calls before the approval model.",
      decisionsSearchPlaceholder: "Search Decisions models",
      decisionsEmpty: "No matching Decisions models",
      imageTitle: "Choose an image model",
      imageDescription:
        "Pick the default model for image generation. GPT Image runs on your ChatGPT plan.",
      imageSearchPlaceholder: "Search image models…",
      imageEmpty: "No matching image models",
      chatGptImageHint: "Newest model on your ChatGPT plan · uses Codex usage",
      chatGptImageSignIn: "Sign in to OpenAI Codex to use it",
      videoTitle: "Choose a video model",
      videoDescription:
        "Search the video models and pick the default for video generation.",
      videoSearchPlaceholder: "Search video models…",
      retainsData: "The provider keeps prompts and results for a time",
      videoEmpty: "No matching video models",
      removeFavorite: "Remove {model} from favorites",
      vision: "Vision",
      editCustomModel: "Edit custom model",
      deleteCustomModel: "Delete custom model",
      deleteCustomModelTitle: "Delete {model}?",
      deleteCustomModelDescription:
        "This removes the custom model from the local models.json file.",
    },
    custom: {
      title: "Add model",
      description: "Create a provider or add a model to one you already use.",
      providerMode: "Provider",
      newProvider: "Custom provider",
      existingProvider: "Existing provider",
      provider: "Existing provider",
      selectProvider: "Choose a provider",
      existingProviderDescription:
        "Uses this provider's existing endpoint and credentials.",
      providerName: "Provider name",
      providerNamePlaceholder: "My local provider",
      providerId: "Provider ID",
      providerIdInvalid:
        "Enter a valid provider ID using lowercase letters, numbers, dots, hyphens, or underscores.",
      baseUrl: "Base URL",
      api: "API format",
      apiKey: "API key or value reference",
      apiKeyPlaceholder: "API key, $ENV_VAR, or a local placeholder",
      apiKeyDescription:
        "Saved locally in models.json. You can use $ENV_VAR instead of storing a secret; keyless local servers accept any placeholder.",
      modelName: "Model name (optional)",
      modelNamePlaceholder: "Shown in Pine",
      modelId: "Model ID",
      contextWindow: "Context window",
      maxTokens: "Maximum output tokens",
      thinkingLevels: "Supported reasoning levels",
      thinkingLevelsDescription:
        "Choose every level accepted by this model. Leave only Off selected for a non-reasoning model.",
      vision: "Image input",
      visionDescription: "The model accepts text and images.",
      tryAutoFill: "Try autofill",
      autoFillDescription:
        "Looks up the entered model ID in models.dev and fills its display name, context and output limits, image support, and known reasoning capability. Review the values before saving.",
      save: "Add model",
      editTitle: "Edit custom model",
      editDescription:
        "Update this model's settings without changing its provider.",
      editProviderDescription:
        "The provider cannot be changed after a model is created.",
      editSave: "Save model",
    },
    octavoSetup: {
      name: "Octavo's optimized setup",
      summary:
        "Use Octavo's recommended models for chats, titles, approvals, images and more.",
      title: "Use Octavo's optimized setup?",
      description:
        "Pine will use the Octavo models below for this work, in place of the ones you have now. You can change each one later in Settings › Models.",
      later: "Not now",
      apply: "Use setup",
      applied: "Pine now uses Octavo's setup",
      failed: "Couldn't apply the whole setup",
      failedDescription:
        "Some models may already have changed. Try again, or check them in Settings › Models.",
    },
    tiers: {
      default: "Default",
      light: "Light",
      flagship: "Flagship",
      test: "Test",
    },
    thinkingLevels: {
      off: "Off",
      minimal: "Minimal",
      low: "Low",
      medium: "Medium",
      high: "High",
      xhigh: "Extra high",
      max: "Maximum",
    },
    thinkingLevelWarnings: {
      max: "May bring additional gains, but greatly increases task cost and time.",
      off: "Modern models achieve their best performance in Pine with reasoning enabled. We do not recommend disabling reasoning for any model.",
    },
  },
  providers: {
    pi: {
      label: "Pi",
      title: "From Pi's models.json (Pi or CC Switch)",
    },
    connected: "Connected",
    custom: {
      label: "Custom",
      edit: "Edit custom provider",
      delete: "Delete custom provider",
      editTitle: "Edit custom provider",
      editDescription:
        "Update the endpoint and credentials used by this provider.",
      idDescription:
        "The provider ID is used by saved model selections and cannot be changed.",
      apiKeyPlaceholder: "Leave blank to keep the current value",
      apiKeyDescription:
        "Leave this blank to keep the current key or value reference.",
      save: "Save provider",
      deleteTitle: "Delete {provider}?",
      deleteDescription:
        "This removes the provider and all of its custom models from the local models.json file.",
      invalidDescription:
        "Enter a provider name and a valid HTTP or HTTPS URL.",
    },
    disconnect: "Disconnect {provider}",
    disconnectConfirm: "Delete credentials and disconnect",
    disconnectDescription:
      "This deletes the {provider} credentials saved by Pine and makes its models temporarily unavailable. You can reconnect at any time.",
    disconnectTitle: "Disconnect {provider}?",
    modelCount: "{count} models",
    picker: {
      title: "Choose a provider",
      description: "Search Pi's built-in provider catalog",
      searchPlaceholder: "Search providers…",
      empty: "No matching providers",
      all: "Providers",
    },
    commandCode: {
      sign_in: "Sign in with browser",
      api_key: "API key",
      finish_in_browser:
        "Finish signing in to Command Code in your browser. Pine connects by itself.",
      paste_instead: "Or paste a Command Code API key",
      enter_key: "Enter Command Code API key",
      sign_in_timed_out: "The Command Code sign-in took too long. Try again.",
      invalid_key:
        "Command Code did not accept this API key. Check the key, then connect Command Code again.",
      plan_without_api:
        "Your Command Code plan does not include API access, which Pine needs. The Go plan has none; choose a plan with Provider API access in Command Code, then try again.",
      model_not_in_plan:
        "Your Command Code plan does not include this model. Choose another model, or change your plan in Command Code.",
      access_denied:
        "Command Code refused this request. Check in Command Code what your plan and API key allow.",
    },
    auth: {
      title: "Connect {provider}",
      method: "Authentication method",
      openBrowser: "Open browser",
      deviceCode: "Enter this code in the browser:",
      chooseOption: "Choose an option",
      manualCodeDescription: "Paste the authorization code from your browser.",
      connected: "Provider connected.",
      waiting: "Waiting for the provider…",
      continue: "Continue",
    },
  },
  environments: {
    title: "Environment",
    approvalMode: "Approval mode",
    thisDevice: "This device",
    short: { thisDevice: "Local", cloud: "Cloud" },
    cloud: "Pine Cloud",
    anotherDevice: "another device",
    available: "Available",
    checking: "Checking…",
    moveTo: "Move to…",
    moveDescription: "Continue this conversation on another device.",
    moveFailed: "Couldn’t move the conversation",
    opening: "Opening on {device}…",
    openFailed: "Couldn’t open on {device}",
    attachmentsLeft: "Some attachments stayed on this device",
    draftHeld:
      "Pick another device before you type, or clear the text and attachments first.",
    syncFailed:
      "Couldn’t sync the project. Check your connection and try again.",
    cancelFailed: "Couldn’t cancel the move",
    tooLate: "{device} already has the conversation.",
    wakesWhenUsed: "Asleep. Wakes when you use it",
    cloudState: {
      asleep: "Asleep",
      waking: "Waking up…",
      "used-up": "Allowance used up",
      "not-started": "Didn’t start",
      locked: "Needs permission",
    },
    unlock: {
      title: "Allow Pine Cloud to open",
      description:
        "Your account is in private mode. Once allowed, the service that runs Pine Cloud can read your synced projects and settings.",
      allow: "Allow",
      failed: "Pine Cloud couldn’t be allowed",
    },
    unavailable: {
      locked: "Needs your permission first",
      "used-up": "Allowance used up",
      "not-paired": "Connect to it once first",
      offline: "Offline",
      "no-workspace": "This project isn’t on that device",
      browser: "Use the Pine app on your computer to choose it",
    },
    blockers: {
      "key-untrusted":
        "The account’s key changed. Confirm it before anything syncs.",
      "no-sync": "Sync this project with the cloud first.",
      "no-project": "Conversations in No Project can’t move.",
      "not-synced": "The project’s files aren’t fully synced yet.",
      running: "Wait for the current response to finish.",
      "sub-session": "A sub-session moves with the conversation it belongs to.",
      assistant: "The Orchestrator stays on this device.",
    },
    fixes: {
      "confirm-key": "Review",
      "set-up": "Set up",
      sync: "Sync now",
      stop: "Stop",
      plans: "View plans",
    },
    problems: {
      locked:
        "Allow Pine Cloud to open your account first, in this menu or in Settings › Sync.",
      "used-up":
        "Your Octavo allowance is used up, so Pine Cloud can’t run. Try again once it renews.",
      "not-started": "Pine Cloud couldn’t start. Try again in a moment.",
      "cloud-offline":
        "Pine Cloud can’t be reached. Check your connection and try again.",
      "cloud-no-workspace":
        "Pine Cloud doesn’t have this project yet. Try again once it’s synced.",
      "not-paired":
        "Start a new conversation on {device} once first, so it can let this device in.",
      "key-untrusted":
        "The account’s key changed. Confirm it in Settings › Sync on your devices, then try again.",
      "no-sync": "Sync this project with the cloud first.",
      "not-synced":
        "The project’s files couldn’t be fully synced. Try again once they are.",
      running: "Wait for the current response to finish.",
      "sub-session": "A sub-session moves with the conversation it belongs to.",
      assistant: "The Orchestrator stays on this device.",
      offline:
        "{device} can’t be reached. Make sure it’s online with Pine open.",
      "no-workspace": "Add this project to {device} first.",
      browser: "Use the Pine app on your computer for this.",
      full: "Your cloud storage is full. Free up some space and try again.",
      failed:
        "Something went wrong. The conversation is still here; try again later.",
      cancelled: "The move was canceled.",
      "needs-plan":
        "Your Octavo plan doesn't include moving conversations between devices.",
    },
    kept: {
      title: "A conversation went on in two places",
      description:
        "What was only on {device} is now a conversation of its own.",
    },
    tasks: {
      title: "End background processes?",
      description:
        "This conversation still has background processes running. They can’t move along and will end.",
      confirm: "End and move",
    },
    deviceTab: {
      usedUp:
        "Your Octavo allowance is used up, so Pine Cloud stopped. Your work is saved.",
      notStarted: "Pine Cloud couldn’t start.",
      waking: "Waking Pine Cloud…",
      locked: "Pine Cloud can’t open your synced projects yet.",
      syncSettings: "Sync settings",
      reconnecting: "Reconnecting to {device}…",
      lost: "Can’t reach {device}. What’s on this page is kept.",
      silent: "Pine there didn’t answer. Check the connection and try again.",
      draftFailed:
        "The draft couldn’t be sent there. It’s still here; try again later.",
      tooOldTitle: "Pine on {device} is out of date",
      tooOldDescription:
        "Update Pine there to use its conversations in this window, or open it in its own window.",
      openWindow: "Open in its own window",
      continueHere: "Continue on this device",
      back: "Back to conversation",
    },
    card: {
      moving: "Moving to {device}",
      preparing: "Preparing the conversation…",
      uploading: "Uploading… {percent}%",
      waiting: "Waiting for {device}",
      waitingDescription:
        "The conversation is uploaded. It continues there once that device picks it up.",
      away: "This conversation continues on {device}",
      awayDescription:
        "You can read it here. Move it back to continue on this device.",
      returning: "Moving back to this device",
      returningDescription: "{device} is uploading the conversation.",
      cancel: "Cancel move",
      moveBack: "Move back",
      open: "Open",
    },
    /** While conversations sync between the devices by themselves. */
    synced: {
      away: "This conversation is on {device}",
      awayDescription:
        "It updates here by itself. Choose “Continue here” to go on with it on this device.",
      running: "{device} is working on this conversation",
      runningDescription: "You can continue it here once it stops.",
      interrupted: "{device} went away while it was working",
      interruptedDescription:
        "The last part may be missing here. You can continue anyway, or wait until that device is back.",
      returning: "Moving to this device",
      returningDescription: "Getting the latest messages…",
      continueHere: "Continue here",
      open: "Open on {device}",
      tasks:
        "This conversation still has background processes running. They stay on the device they run on and will end.",
      endTasks: "End and continue",
      failed: "Couldn’t continue it here",
      problems: {
        cancelled: "The conversation was just moved or deleted.",
        offline:
          "The cloud can’t be reached. Check your connection and try again.",
        running: "{device} is working on it. Try again once it stops.",
        "not-synced":
          "The latest files or messages aren’t in the cloud yet. Try again in a moment.",
      },
    },
  },
  projects: {
    title: "Projects",
    temporaryWorkspace: "No Project",
    temporaryWorkspaceDescription: "Quick work that belongs to no project",
    deleteAction: "Delete Project",
    sortByRecent: "Sort by most recent",
    welcomeTitle: "Let's get things done",
    description:
      "Organize sessions and choose exactly which folders AI can access.",
    createAction: "New Project",
    createDescription: "Choose folders that AI can access",
    createTitle: "New Project",
    editTitle: "Edit Project",
    index: {
      title: "Index “{name}”?",
      description:
        "Pine explores the project's folders in a new session and learns what is in them, so later sessions understand the project better. The prompt is put in the input box for you to add to and send.",
      confirm: "Index project",
      later: "Not now",
      prompt:
        "Index this project: get to know what is here, so that later sessions start out knowing what I am working on and I do not have to explain it again.\n\n- Look through the documents, spreadsheets and other materials in the project folders to learn what I am doing, what I need to deliver and how far it has got. If there are many files, start with the folder structure and the few that tell the most.\n- Note the background the work relies on: what the materials are for, which versions are current and which are drafts or outdated, the people, organizations and terms that come up often, and the formats, style and conventions in use.\n- When memory is available, keep this as a few project notes. Leave passwords, ID numbers, bank account numbers and other sensitive information out of them.\n- This is for reading and note-taking only: do not change any file.\n- Finish with a few sentences on how you understand the project, and ask me about whatever the files do not show. If there is little in the folders yet, ask what I plan to do here.",
      extraLine: "Extra instructions: [[optional, ignored if left as is]]",
    },
    openAction: "Open",
    emptyTitle: "No projects yet",
    emptyDescription:
      "Create a Project and select the folders AI may access for its tasks.",
    folderCount: "{count} folders",
    unavailable: "Unavailable",
    lastOpened: "Last opened: {date}",
    projectActions: "Actions for {name}",
    deleteTitle: "Delete Project?",
    deleteDescription:
      "This deletes Pine metadata and sessions for “{name}”. Your added files are never deleted.",
    searchLabel: "Search projects",
    searchPlaceholder: "Search projects…",
    access: {
      metadata: "File metadata",
      file: "File",
      text: "Text",
      lines: "{count} lines",
      sendToTab: "Send to tab…",
      noSessionTabs: "No session tabs open",
      sendFailed: "Could not attach file to session",
      readOnly: "Read only",
      readWrite: "Read and write",
    },
    editor: {
      dialogDescription:
        "Set the project name and the folders its sessions can access.",
      nameLabel: "Project name",
      namePlaceholder: "My new project",
      iconLabel: "Project icon",
      colorThemeLabel: "Project accent color",
      colorThemes: {
        default: "Pine Default",
        neutral: "Neutral",
        olive: "Olive",
        red: "Red",
        rose: "Rose",
        orange: "Orange",
        green: "Green",
        blue: "Blue",
        yellow: "Yellow",
        violet: "Violet",
      },
      defaultFolderLabel: "Default folder",
      chooseDefaultFolder: "Choose default folder",
      changeDefaultFolder: "Change",
      contextFoldersLabel: "Additional context folders (optional)",
      addContextFolders: "Add folders",
      overlappingFoldersSkipped:
        "Skipped folders that are already in the project or that contain or sit inside one of its folders",
      foldersOverlap:
        "A project's folders can't repeat or sit inside one another. Remove the overlapping folder and try again",
      removeFolder: "Remove folder",
      folderName: "Display name",
      folderPath: "Path",
      accessLabel: "Access",
      actionsLabel: "Actions",
      folderAccess: "Access for {name}",
      hostFolder: {
        title: "Folder on the Pine computer",
        description:
          "The browser can't browse the computer running Pine. Enter the folder's full path.",
        placeholder: "/Users/you/Projects/app",
        hint: "Use an absolute path, such as /Users/you/Projects/app.",
        absoluteRequired: "Enter an absolute path.",
        confirm: "Add",
      },
    },
  },
  skills: {
    title: "Skills",
    description:
      "Manage global and project instructions. Global switches apply only to this project.",
    scope: { global: "Global", project: "Project" },
    piPackageReadOnly:
      "Provided by an installed Pi package. Edit the package source to change this Skill.",
    globalEnabledLabel: "Use {name} in this project",
    new: "New Skill",
    create: "Create",
    empty: "No Skills in this space",
    untitled: "Untitled Skill",
    draftBadge: "Draft",
    emptyDescription:
      "A Skill is a reusable set of instructions. The agent calls it on its own when a task matches its description.",
    nameLabel: "Name",
    namePlaceholder: "release-notes",
    nameHint:
      "Can't be changed later. Typing is converted to lowercase letters, digits and hyphens.",
    nameErrors: {
      required: "Enter a name",
      invalid:
        "Use only lowercase letters, digits and hyphens, and don't end with a hyphen",
      tooLong: "Names can be at most {max} characters",
    },
    descriptionLabel: "When to use",
    descriptionPlaceholder:
      "For example: Use when writing release notes. Groups user-facing changes in the project's CHANGELOG format.",
    descriptionHint: "The agent uses this to decide when to call the Skill.",
    descriptionErrors: {
      required: "Describe what this Skill does and when to use it",
      tooLong: "Descriptions can be at most {max} characters",
    },
    instructionsLabel: "Instructions",
    instructionsHint:
      "Markdown is supported. The agent reads all of it when the Skill is called.",
    contentPlaceholder:
      "Write the steps, rules and examples the agent should follow for this task",
    templatesLabel: "Start from:",
    templates: {
      workflow: {
        label: "Workflow",
        content:
          "## Goal\n\n- \n\n## Steps\n\n1. \n2. \n3. \n\n## Done when\n\n- \n",
      },
      checklist: {
        label: "Checklist",
        content:
          "## Applies to\n\n- \n\n## Always\n\n- \n\n## Avoid\n\n- \n\n## Examples\n\n\n",
      },
      reference: {
        label: "Reference",
        content:
          "## Background\n\n\n\n## Key concepts\n\n- \n\n## Common questions\n\n- \n",
      },
    },
    optional: "Optional",
    licenseLabel: "License",
    licenseNone: "None",
    licenseCustom: "Other…",
    licenseCustomPlaceholder: "License name or file, e.g. LICENSE.txt",
    compatibilityLabel: "Environment requirements",
    compatibilityPlaceholder: "For example: Requires git and Node.js 20+",
    compatibilityHint:
      "Command-line tools, systems or network access this Skill depends on.",
    compatibilityTooLong: "At most {max} characters",
    allowedToolsLabel: "Pre-approved tools",
    allowedToolsHint:
      "Tells the agent it may use these tools right away when the Skill is called. Pine's permissions and approvals still apply.",
    allowedToolsCustomPlaceholder: "Another tool name, press Enter to add",
    allowedToolsAdd: "Add",
    removeTool: "Remove {name}",
    toolGroups: {
      inspect: "Inspect",
      modify: "Modify",
      run: "Run",
      web: "Web",
    },
    tools: {
      read: "Read a file",
      find: "Find files by name",
      grep: "Search file contents",
      edit: "Edit existing files",
      write: "Create or overwrite files",
      shell: "Run shell commands",
      webSearch: "Search the web",
      webFetch: "Open a URL",
    },
    unsaved: "Unsaved changes",
    resourcesLabel: "Bundled resources:",
    deleteTitle: "Delete Skill?",
    deleteDescription:
      'Are you sure you want to delete "{name}"? This cannot be undone.',
  },
  usage: {
    title: "Usage",
    description: "What every model used, and what it cost.",
    range: "Time range",
    ranges: {
      "7": "7 days",
      "30": "30 days",
      "90": "90 days",
      all: "All time",
    },
    source: "Source",
    sources: { all: "All models", octavo: "Octavo" },
    octavoUnavailable:
      "Octavo cannot show its records right now. Try again later.",
    octavoNote:
      "What your account used with Octavo, on every computer. Requests made here are also in All models. Costs follow each model's list price and are not a bill; web search and reading pages have none.",
    octavoSince:
      "Octavo keeps records since {date}; earlier use is not included.",
    groupBy: "Group by",
    dimensions: { model: "Model", kind: "Purpose", project: "Project" },
    measure: "Measure",
    cost: "Cost",
    tokens: "Tokens",
    requests: "Requests",
    cached: "{percent} of input from cache",
    requestCount: "{count} requests",
    tokenCount: "{count} tokens",
    chartByDay: "Usage by day",
    chartByMonth: "Usage by month",
    rest: "Others",
    outsideProjects: "Not tied to a project",
    showAll: "Show all {count}",
    showLess: "Show less",
    empty: "No usage in this period",
    emptyDescription: "Pick a longer time range, or start a conversation.",
    loadFailed: "Usage could not be loaded",
    retry: "Retry",
    note: "Counted from the conversations Pine keeps, so deleted ones are not included. Costs follow each model's list price or what the service states; they are not a bill, and models used through a subscription are not charged this way. “–” means the model is free or its price is unknown. Titles, approval reviews, prompt optimization, live translation and image generation are counted only since this page was added to Pine.",
    kinds: {
      chat: "Conversations",
      sideChat: "Side chats",
      compaction: "Context compaction",
      cache: "Keeping the cache",
      title: "Titles",
      approval: "Approval reviews",
      prompt: "Prompt optimization and reply suggestions",
      translation: "Live translation",
      image: "Image generation",
      video: "Video generation",
      other: "Other",
    },
  },
  sessions: {
    moreSidebarMenu: "More",
    searchTitle: "Search sessions",
    searchDescription:
      "Search titles and conversation content in every Project",
    searchPlaceholder: "Search session content",
    searchAction: "Search sessions",
    attachTitle: "Add conversation",
    attachDescription: "Search for a conversation to attach as a JSONL file",
    searching: "Searching",
    newSession: "New session",
    showMore: "Show more",
    newProjectSession: "New session in {project}",
    current: "Current",
    noSessions: "No sessions yet",
    fromWeChat: "From WeChat",
    fromAssistant: "From Orchestrator",
    dispatchedByAssistant: "Dispatched by the Orchestrator",
    usedFromWeChat: "Used from WeChat",
    awaitingApproval: "Waiting for your approval",
    awaitingAnswer: "Waiting for your answer",
    statusRunning: "Running",
    statusUnread: "Unread",
    showSubSessions: "Show sub-sessions ({count})",
    hideSubSessions: "Hide sub-sessions ({count})",
    onDevice: "On {device}",
    deleteEverywhere:
      "It will be deleted in the cloud and on your other devices too.",
    deleteOnlyHere:
      "It is only removed from this device and stays on {device}.",
    deleteSubSessions: "Sub-sessions deleted with it: {count}.",
    noResults: "No matching sessions",
    groupTitle: "Session folders",
    createGroupAction: "New folder",
    newProjectGroup: "New folder in {project}",
    createGroupTitle: "Create folder",
    createGroupDescription:
      "Keep related conversations of the project together.",
    renameGroupAction: "Rename folder",
    renameGroupTitle: "Rename folder",
    renameGroupDescription: "Enter a new name for this folder.",
    deleteGroupAction: "Delete folder",
    deleteGroupTitle: "Delete folder?",
    deleteGroupDescription:
      'The folder "{name}" will be deleted. Its conversations move back to the project and are kept.',
    groupNameLabel: "Folder name",
    groupNamePlaceholder: "e.g. Product planning",
    emptyGroup: "No conversations in this folder",
    pinned: "Pinned",
    pinAction: "Pin conversation",
    unpinAction: "Unpin conversation",
    moveToGroupAction: "Move to folder",
    removeFromGroupAction: "Remove from folder",
    renameAction: "Rename conversation",
    findAction: "Search conversation",
    forkAction: "Fork conversation",
    forkName: "{name} (copy)",
    exportAction: "Export conversation",
    exportSuccess: "Conversation exported",
    exportFailedTitle: "Could not export conversation",
    exportFailedDescription:
      "Choose a writable Markdown file location and try again.",
    renameTitle: "Rename conversation",
    renameDescription: "Enter a new name for this conversation.",
    nameLabel: "Conversation name",
    deleteAction: "Delete conversation",
    deleteTitle: "Delete conversation?",
    deleteDescription:
      "\u201c{name}\u201d and its messages will be permanently deleted.",
  },
  mcp: {
    title: "MCP servers",
    description:
      "Connect external tools through the MCP adapter. Changes apply to the current session.",
    project: "Project",
    global: "All projects",
    name: "Server name",
    definition: "Server configuration (JSON)",
    definitionHelp:
      "Use command and args for a local server, or url for a remote server. Other adapter options can be added here.",
    configured: "Configured",
    status: {
      connected: "Connected",
      disabled: "Disabled",
      needsAuth: "Needs authorization",
      failed: "Connection failed",
      cached: "Cached",
      notConnected: "Not connected",
    },
    enabled: "Enable server",
    empty: "No servers configured",
    emptyDescription: "Add a server to make its tools available to the agent.",
    add: "Add server",
    edit: "Edit",
    editTitle: "Edit MCP server",
    remove: "Remove",
    cancel: "Cancel",
    save: "Save",
    refresh: "Refresh status",
    saved: "MCP server saved",
    removed: "MCP server removed",
    invalidName:
      "Use letters, numbers, dots, underscores, or hyphens for the server name.",
    invalidDefinition: "Enter a JSON object with a command or URL.",
    duplicateName: "A server with this name already exists in this scope.",
    removeTitle: "Remove MCP server?",
    removeDescription: "Remove {name} from this configuration?",
  },
  project: {
    cacheLoss: {
      switched: "Switched to {model}. ",
      cost: "Changing models partway through a long conversation can make the next message much slower and much more expensive, and the model may perform less consistently.",
      allowance:
        "Changing models partway through a long conversation can make the next message much slower and use up far more of your allowance, and the model may perform less consistently.",
      switchBack: "Switch back",
      confirmTitle: "Switch to {model}?",
      confirmAction: "Switch",
    },
    octavoTrial: {
      available:
        "You have {days} days of Octavo {plan} to try. They begin with your first message. After that your plan is Free, and nothing is charged.",
      started:
        "Your {plan} trial has begun and ends on {date}. After that your plan is Free, and nothing is charged.",
      ending:
        "Your {plan} trial ends on {date}. You have used {used} of its allowance. On Free, the weekly allowance is smaller, less can run at once, and only Free's models are included. Nothing is charged.",
    },
    octavoUsage: {
      fast: "You're using your Octavo allowance faster than it renews: {used} is used already.",
      low: "Only {left} of your Octavo allowance is left.",
      "used-up": "Your Octavo allowance is used up.",
      subscribe: "Subscribe",
      buyCredits: "Buy credits",
      testModel: {
        fast: "You're using {model}'s weekly limit faster than it renews: {used} is used already.",
        low: "Only {left} of {model}'s limit is left.",
        "used-up": "{model}'s limit is used up. Other models still work.",
      },
    },
    sideChat: {
      title: "Side chat",
      followUpTitle: "Follow-up",
      notSaved: "Not saved",
      delete: "Delete follow-up",
      close: "Close side chat",
      readOnlyHint:
        "Ask about this conversation. A side chat can read files and search the web, but can't change anything.",
      placeholder: "Ask a question",
      stop: "Stop",
      send: "Send",
      sendFailed: "Couldn't send the question",
      deleteFailed: "Couldn't delete the follow-up",
      deleteTitle: "Delete this follow-up?",
      deleteDescription:
        "The follow-up and its answers will be deleted permanently, and the passage will no longer be highlighted.",
      deleteConfirm: "Delete",
      openFailed: "Couldn't open the side chat",
      needsConversation: "Send a message before following up",
      waitForMessage: "Wait for the reply to finish",
      overlaps: "This text is already part of a follow-up",
      discardTitle: "Close side chat?",
      discardDescription:
        "This side chat isn't saved. Closing it discards its questions and answers.",
      discard: "Close and discard",
      discardTabTitle: "Close this tab?",
      discardTabDescription:
        "This conversation has a side chat that isn't saved. Closing the tab deletes its questions and answers permanently.",
      discardTab: "Close tab",
    },
    choices: { listLabel: "Your choices" },
    quote: {
      label: "Quote",
      listLabel: "Quoted passages",
      remove: "Remove quote",
      comment: "Comment",
    },
    selection: {
      label: "Selected text",
      quote: "Quote",
      followUp: "Follow up",
    },
    closeProject: "Close project",
    workbench: {
      toggle: "Toggle workbench",
      switchPanel: "Switch panel",
      resize: "Resize workbench",
      resizeCards: "Resize cards",
      addCard: "Add card",
      closeCard: "Close card",
      beta: "Beta",
      panels: {
        artifacts: "Artifacts",
        tasks: "Background processes",
        preview: "Preview",
        files: "Files",
        "side-chat": "Side chat",
        "live-context": "Live context",
      },
      liveContext: {
        start: "Start",
        resume: "Resume",
        continue: "Continue",
        pause: "Pause",
        stop: "Stop",
        sources: "Sources",
        language: "Language",
        options: "Capture options",
        source: {
          mic: "Microphone",
          system: "System audio",
        },
        speaker: {
          mic: "Me",
          system: "Others",
        },
        state: {
          preparing: "Preparing…",
          downloading: "Downloading speech model…",
          listening: "Listening",
          connecting: "Connecting…",
          paused: "Paused",
          stopping: "Stopping…",
        },
        engine: {
          label: "Transcribe with",
          octavo: "Octavo",
          octavoNote: "Tells speakers apart and recognizes the language",
          device: "On this Mac",
          deviceNote: "Free, and works offline",
          signIn: "Sign in to use Octavo",
          fallbackLanguage: "Language if this Mac takes over",
        },
        fallback: {
          title: "This Mac is transcribing now",
          usage_limit:
            "Your Octavo usage is used up. Speakers aren't told apart for now.",
          usage_limit_until:
            "Your Octavo usage is used up until {time}. Speakers aren't told apart for now.",
          plan_closed:
            "Your plan doesn't include Octavo at the moment. Speakers aren't told apart for now.",
          account:
            "Octavo isn't available for your account. Speakers aren't told apart for now.",
          signed_out:
            "You're signed out of Aldine Account. Speakers aren't told apart for now.",
          unreachable:
            "Octavo can't be reached. Pine keeps trying and goes back to it by itself.",
          unavailable:
            "Octavo can't transcribe right now. Speakers aren't told apart for now.",
        },
        speakers: {
          numbered: "Speaker {n}",
          rename: "Rename",
          mergeInto: "Merge into",
          chipHint: "Click to rename or merge",
          resetName: "Use “{name}”",
          manage: "Speakers",
          title: "Speakers",
          nameOf: "Name for {name}",
          segments: "{n} segment | {n} segments",
          mergeLabel: "Merge {name} into",
          unknown: "Not sure who this is yet",
          echo: "Echo of system audio",
        },
        elsewhere: "Another conversation is capturing live context.",
        empty: {
          octavo:
            "Transcribes a meeting or class for this conversation and tells speakers apart. The audio goes to Octavo to be transcribed and is never saved.",
          device:
            "Transcribes a meeting or class on this Mac, for this conversation. Audio is never saved.",
        },
        systemSilent: {
          title: "No system audio yet",
          description:
            "If something is playing, allow Pine under System Settings › Privacy & Security › Screen & System Audio Recording.",
        },
        languageMismatch: {
          title: "Sounds like {language}",
          description:
            "Live context is listening for {current}. Switching keeps the transcript and goes on in {language}.",
          action: "Switch to {language}",
        },
        transcript: "Transcript",
        waiting: "Listening for the first words…",
        waitingPaused: "Paused. Resume to keep transcribing.",
        menu: "Live context actions",
        delete: {
          action: "Delete live context",
          title: "Delete this live context?",
          description:
            "This conversation's transcript and speaker names will be permanently deleted. This can't be undone.",
          stopsCapture: "The capture stops first.",
          confirm: "Delete",
          failed: "Couldn't delete the live context",
        },
        level: "Input level",
        levelBoth:
          "Input level: microphone in the text colour, system audio in grey",
        noSession: "Open a conversation to capture live context into it.",
        showElsewhere: "Show",
        openSettings: "Open System Settings",
        translation: {
          toggle: "Translate into {language}",
          into: "Translate into",
          sameLanguage:
            "The speech is already in {language}, so nothing will be translated.",
          pending: "Translating",
          error: {
            no_model: {
              title: "No model to translate with",
              description:
                "Choose a live translation model in Settings › Models, then turn translation on again. Transcription goes on.",
            },
            failed: {
              title: "Translation isn’t working right now",
              description: "Pine keeps trying. Transcription goes on.",
            },
          },
        },
        dismiss: "Dismiss",
        error: {
          permission: {
            mic: {
              title: "Microphone access is off",
              description:
                "Allow Pine under System Settings › Privacy & Security › Microphone, then start again.",
            },
            system: {
              title: "System audio access is off",
              description:
                "Allow Pine under System Settings › Privacy & Security › Screen & System Audio Recording, then start again.",
            },
          },
          unsupported_locale: "This language can't be transcribed on this Mac",
          assets_failed: "Couldn't download the speech model",
          generic: "Live context ran into a problem",
        },
        loadFailed: "Couldn't load the transcript",
        actionFailed: "Live context didn't respond",
        unavailable: {
          platform: "Live context needs macOS 26 or later.",
          "helper-missing": "This build of Pine doesn't include live context.",
        },
      },
      artifacts: {
        empty:
          "Files Pine submits as results of this conversation appear here.",
        openFailed: "Couldn’t open this file",
        preview: "Preview in workbench",
        versions: {
          menu: "Version history",
          currentFile: "Current file",
          openFailed: "Couldn’t open this version",
          viewing: "Version from {time}",
          backToCurrent: "Back to current file",
          count: "{count} versions kept",
          loadFailed: "Couldn’t load the version history",
          empty:
            "No versions were kept for this file. Versions are kept from the next time Pine submits it.",
          current: "Current",
          backup: "Before restore",
          pruned: "Removed to save space",
          tooLarge: "Too large to keep",
          failed: "Not kept",
          compare: "Compare with current",
          compareFailed: "Couldn’t compare this version",
          identical: "This version is the same as the current file.",
          binary: "This file can’t be compared as text.",
          missing: "The file no longer exists at this path.",
          diffTooLarge: "This file is too large to compare.",
          modified: "The file has changed since it was last submitted.",
          readOnly:
            "Only files in a read-write project folder can be restored.",
          restore: "Restore",
          restoreTitle: "Restore this version?",
          restoreDescription:
            "{name} will be replaced with the version from {time}. The current file is kept in the history, so you can undo this.",
          restored: "Version restored",
          restoreFailed: "Couldn’t restore this version",
          saveAs: "Save as…",
          saveFailed: "Couldn’t save this version",
          saved: "Saved a copy of this version",
        },
      },
      preview: {
        empty: "Pick a file from Artifacts to preview it here.",
        failed: "Couldn’t load this file",
        unsupported: "This file can’t be previewed",
        openInTab: "Open in tab",
      },
    },
    todos: {
      heading: "Todos",
      progress: "{completed}/{total}",
      blockedBy: "after {ids}",
      statuses: {
        pending: "Pending",
        in_progress: "In progress",
        completed: "Completed",
        deleted: "Deleted",
      },
      dialog: {
        title: "All todos",
        summaryCompleted: "{completed}/{total} completed",
        summaryInProgress: "{count} in progress",
        summaryPending: "{count} pending",
        emptyTitle: "No todos yet",
        emptyDescription: "Ask the agent to add some!",
      },
    },
    backgroundTasks: {
      heading: "Background processes",
      running: "{count} running",
      empty: "No background processes",
      stop: "Stop",
      native: "Native permissions",
      sandboxed: "Project sandbox",
      exitCode: "exit {code}",
      stopped: "Stopped {name}",
      stopFailed: "Couldn’t stop the process",
      statuses: {
        running: "Running",
        completed: "Completed",
        failed: "Failed",
        killed: "Stopped",
      },
      dialog: {
        description: "{status} · {id}",
        duration: "Duration",
        started: "Started",
        ended: "Ended",
        permissions: "Permissions",
        timeout: "Timeout",
        timeoutValue: "{seconds}s",
        exitCode: "Exit code",
        command: "Command",
        details: "Description",
        outputFile: "Output file",
        error: "Error",
        output: "Output",
        noOutput: "No output yet",
        outputTail: "Showing the last {shown} of {total}",
        outputFailed: "Couldn’t read the output",
        copyPath: "Copy path",
        pathCopied: "Output path copied",
        copyFailed: "Couldn’t copy the path",
        gone: "This process is no longer available.",
      },
    },
    preferences: "Project settings",
    manageProjects: "Manage projects",
    version: "Version {version}",
    skills: "Skills",
    preview: {
      file: "File",
      text: "Text",
      lines: "{count} lines",
      pages: "{count} pages",
      sendToTab: "Send to tab…",
      sendSelectionToTab: "Send selection to tab…",
      rendered: "Rendered",
      invertColors: "Invert colors",
      zoom: "Zoom",
      zoomValue: "Zoom: {value}%",
      openDefault: "Open with default application",
      openDefaultFailed: "Could not open file with the default application",
      selectedContent: "Selected content",
      newSession: "Create session",
      noSessionTabs: "No session tabs open",
      sendFailed: "Could not attach file to session",
      failedTitle: "Unable to preview file",
      failedDescription:
        "The file may have moved, been deleted, or use an unsupported encoding or media format.",
      retry: "Retry",
      unsupportedTitle: "Preview unavailable",
      unsupportedDescription:
        "Text and code, images, audio and video, PDF, Office documents, archives, email, e-books, CAD drawings, 3D models, and more are supported.",
      tooLarge: "Text files larger than 2 MB cannot be previewed yet.",
      documentTooLarge: "Files larger than 1 GB cannot be previewed yet.",
      documentControls: "Document controls",
      search: "Search document",
      searchPrevious: "Previous match",
      searchNext: "Next match",
      searchCount: "{current}/{total}",
      previousPage: "Previous page",
      nextPage: "Next page",
      page: "Page",
      fitWidth: "Fit width",
      play: "Play",
      pause: "Pause",
      seek: "Playback position",
      mute: "Mute",
      unmute: "Unmute",
      media: {
        controls: "Player controls",
        loop: "Loop",
        speed: "Playback speed",
        volume: "Volume",
        fullscreen: "Full screen",
        exitFullscreen: "Exit full screen",
        pictureInPicture: "Picture in picture",
        exitPictureInPicture: "Exit picture in picture",
        commentMoment: "Comment on this moment",
        commentSpan: "Comment on {span}",
        commentHint:
          "Shift-drag the timeline, or press I and O, to mark a span.",
        commentAt: "Comment at {time}: {comment}",
      },
      rotateLeft: "Rotate left",
      rotateRight: "Rotate right",
      tableSize: "{rows} rows · {columns} columns",
      rowNumber: "Row number",
      truncatedRows: "Showing the first {count} rows",
      table: "Table",
      fontSamplePlaceholder: "Type sample text",
      fontSampleCjk: "天地玄黄 宇宙洪荒 The quick brown fox",
      fontVersion: "Version {version}",
      fontGlyphs: "{count} glyphs",
      copyColor: "Copy {color}",
      colorCopied: "Copied {color}",
      colorCopyFailed: "Couldn't copy the color",
      paletteEmpty: "The palette has no colors",
      layers: "Layers",
      showAllLayers: "Show all layers",
      hideAllLayers: "Hide all layers",
      pianoRoll: "Piano roll",
      midiTempo: "{bpm} BPM",
      midiTracks: "{count} tracks",
      midiNotes: "{count} notes",
      midiTrack: "Track",
      midiInstrument: "Instrument",
      midiChannel: "Channel",
      midiNoteCount: "Notes",
      psdUntitledLayer: "Untitled layer",
      midiUntitled: "Track {index}",
      midiPercussion: "Percussion",
      toggleTrack: "Show or hide {name}",
      archiveFilter: "Filter files",
      archiveChoose: "Choose a file to preview",
      archiveLocked: "This archive is encrypted",
      archiveWrongPassword: "The password is wrong",
      archivePassword: "Password",
      archiveUnlock: "Open",
      sheet: "Sheet",
      sheetFallback: "Sheet {index}",
      geoNoProperties: "This feature has no properties",
      modelFit: "Fit to view",
      modelDisplay: "Display options",
      modelWireframe: "Wireframe",
      modelGrid: "Grid",
      modelAxes: "Axes",
      modelRotate: "Auto-rotate",
      modelStats: "{meshes} meshes · {triangles} triangles",
      modelUnsupported:
        "IFC and Rhino 3DM need a modeling engine Pine doesn't include yet.",
      modelPoints: "{points} points",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      cadMonochrome: "Monochrome",
      cadExport: "Export as image",
      cadStats: "{entities} objects · {layers} layers",
      edaView: "Content view",
      edaStreams: "Streams {count}",
      edaStrings: "Text {count}",
      edaStream: "Stream",
      edaSize: "Bytes",
      edaText: "Text",
      edaLayer: "Layer {layer}",
      ebookContents: "Contents",
      ebookChapterFailed: "This chapter couldn't be opened.",
      worksheet: "Worksheet",
      slideshow: "Present",
      pageLabel: "Page {page}",
      typstFailed: "This Typst document doesn’t compile",
      mailView: "Message view",
      mailBody: "Message",
      mailHeaders: "Headers",
      mailFrom: "From",
      mailTo: "To",
      mailCc: "Cc",
      mailDate: "Date",
      mailEmpty: "This message has no body",
      mailNoSubject: "(No subject)",
      mailUnknownSender: "Unknown sender",
      archiveEmpty: "No files found",
      archiveEmptyDescription:
        "The archive is empty or uses a compression Pine can't read, such as Zstandard.",
      details: {
        title: "Details",
        hide: "Hide sidebar",
        type: "Type",
        size: "Size",
        modified: "Modified",
        created: "Created",
        location: "Location",
        encoding: "Encoding",
        lines: "Lines",
        dimensions: "Dimensions",
        duration: "Duration",
        pages: "Pages",
        rows: "Rows",
        columns: "Columns",
        yes: "Yes",
        no: "No",
        properties: {
          title: "Title",
          subject: "Subject",
          author: "Author",
          lastModifiedBy: "Last modified by",
          application: "Application",
          producer: "Producer",
          keywords: "Keywords",
          documentCreated: "Document created",
          documentModified: "Document modified",
          published: "Published",
          publisher: "Publisher",
          identifier: "Identifier",
          language: "Language",
          version: "Format version",
          words: "Words",
          characters: "Characters",
          paragraphs: "Paragraphs",
          slides: "Slides",
          sheets: "Sheets",
          chapters: "Chapters",
          tables: "Tables",
          layers: "Layers",
          colorMode: "Color mode",
          bitDepth: "Bit depth",
          resolution: "Resolution",
          frames: "Frames",
          camera: "Camera",
          taken: "Taken",
          codec: "Codec",
          frameRate: "Frame rate",
          sampleRate: "Sample rate",
          channels: "Channels",
          bitrate: "Bitrate",
          artist: "Artist",
          album: "Album",
          from: "From",
          to: "To",
          cc: "Cc",
          sent: "Sent",
          attachments: "Attachments",
          delimiter: "Delimiter",
          lineEndings: "Line endings",
          syntax: "Syntax",
          entries: "Entries",
          topics: "Topics",
          encrypted: "Encrypted",
          fontFamily: "Font family",
          fontStyle: "Style",
          glyphs: "Glyphs",
          features: "Features",
          geometry: "Geometry",
          vertices: "Vertices",
          meshes: "Meshes",
          materials: "Materials",
          tracks: "Tracks",
          tempo: "Tempo",
          timeSignature: "Time signature",
          colors: "Colors",
          units: "Units",
          entities: "Entities",
          uncompressedSize: "Uncompressed size",
          comment: "Comment",
        },
      },
      annotations: {
        comment: "Comment",
        placeholder: "Add a comment…",
        cancel: "Cancel",
        title: "Comments",
        empty: "No comments yet",
        emptyDescription: "Comments you add in the preview appear here.",
        send: "Send {count} comment | Send {count} comments",
        clearAll: "Clear all",
        clearTitle: "Clear all comments?",
        clearDescription:
          "This removes {count} comment on this file. | This removes {count} comments on this file.",
        clearConfirm: "Clear",
        edit: "Edit",
        delete: "Delete",
        save: "Save",
        orphaned: "Original text changed",
        fileChanged: "File changed",
        line: "Line {line}",
        lines: "Lines {start}–{end}",
        sourceView: "Source view",
        renderedView: "Rendered view",
        page: "Page {number}",
        slide: "Slide {number}",
        area: "Area",
        regionPercent:
          "Area at {x}% from the left, {y}% from the top, {width}% wide, {height}% high",
        regionOfSize: "{area} (whole: {width} × {height} {unit})",
        emptyArea: "Box what should change and add a comment.",
        emptyAreaOrText:
          "Box what should change, or select text, and add a comment.",
        commentOnArea: "Comment on area",
        drawHint: "Drag to box an area",
        limit: "A file can hold up to {max} comments.",
      },
    },
    contentTabs: {
      emptyTitle: "No tabs open",
      emptyDescription:
        "Select a file in the sidebar to preview it, or start a new session.",
      newSession: "New session",
      addTab: "Add session tab",
      moreActions: "More actions",
      closeTab: "Close {name}",
      switchTab: "Switch tab",
      switchComputer: "Switch computer",
      tabListLabel: "Open content",
      shortcuts: {
        newTab: "New tab",
        closeTab: "Close tab",
        newWindow: "New window",
        toggleSidebar: "Toggle left sidebar",
      },
    },
    composer: {
      sendTo: "Send to {name}",
      sendToLabel: "Choose the project for this session",
      chooseProjectLabel: "Projects",
      chooseProjectPlaceholder: "Type a project name…",
      chooseProjectHint: "choose",
      skipProjectHint: "close",
      noProjectMatches: "No matching projects",
      commands: {
        label: "Commands",
        mode: "Approval mode",
        run: "run",
        complete: "complete",
        noOptions: "No matching options",
        needsConversation: "available after the first message",
        whileRunning: "available once the response ends",
        notRunning: "no response is running",
        noEffort: "not adjustable for this model",
        text: {
          compact: "what the summary should focus on",
          rename: "the new name",
          side: "a question to ask right away",
          new: "the first message of the new session",
          search: "what to search for",
          orchestrator: "a message for the Orchestrator",
        },
        groups: {
          session: "Session",
          message: "Message",
          pine: "Pine",
        },
      },
      label: "Session message",
      placeholder: "Describe a task or clarify what you need…",
      draftPlaceholder: "Describe a task, or type {'@'} to choose a project",
      steeringPlaceholder: "Add requirements or change direction…",
      optimizePrompt: "Optimize prompt",
      optimizingPrompt: "Optimizing…",
      optimizePromptFailed: "Couldn't optimize the prompt",
      optimizePromptFailedDescription:
        "Check the prompt optimization model in Settings › Models, then try again.",
      undoPromptOptimization: "Undo optimization",
      acceptReplySuggestion: "Press Tab or → to use the suggestion",
      useReplySuggestion: "Use suggestion",
      addAttachment: "Add attachment",
      addFile: "Add file",
      addFolder: "Add folder",
      addSession: "Conversation",
      addProject: "Project",
      projectAttachment: "Project",
      attachProjectTitle: "Add a project",
      attachProjectDescription:
        "The agent can work in its folders too, with the same access as in that project.",
      noOtherProjects: "There is no other project to add.",
      folderAttachment: "Folder",
      sessionAttachment: "Conversation",
      untitledSessionAttachment: "Untitled conversation",
      attachmentLines: "Lines {startLine}–{endLine}",
      openAttachment: "Open attachment {name}",
      attachmentOpenFailed:
        "Could not open the attachment with the system default application",
      removeAttachment: "Remove attachment {name}",
      contextSelection: "Selected “{text}”",
      authoring: {
        skill: "Creating a skill with Pine",
        automation: "Creating an automation with Pine",
        mcp: "Managing MCP servers with Pine",
        remove: "Start an ordinary conversation instead",
      },
      folderGrants: {
        label: "Folders open to this conversation",
        revoke: "Take back access to {path}",
        revokeFailed: "Could not take the folder back",
      },
      contextCapturing: "Capturing the app you were in…",
      contextRemove: "to remove",
      contextRemoveButton: "Remove context",
      attachmentPickerFailed: "Could not open or inspect the selected items",
      attachmentDropFailed: "Could not inspect the dropped attachments",
      attachmentPasteFailed: "Could not save the pasted text, image, or file",
      sessionAttachmentFailed: "Could not attach the selected conversation",
      dropAttachmentsTitle: "Drop to add attachments",
      dropAttachmentsDescription:
        "You can add multiple files or folders at once",
      send: "Send message",
      steer: "Steer response",
      stop: "Stop response",
      sendWithoutScrolling: "Send without scrolling to the bottom",
      sendInBackground: "Send in the background",
      dictate: "Dictate",
      stopDictation: "Stop dictation",
      dictationPreparing: "Getting ready to listen…",
      dictationListening: "Listening…",
      dictationFinishing: "Writing the last words…",
      dictationFailed: "Couldn’t transcribe what you said",
      steerWithoutScrolling: "Steer without scrolling to the bottom",
      withdrawSteering: "Withdraw staged message",
      withdrawSteeringFailed: "Could not withdraw the staged message",
      withdrawSteeringLabel: "Withdraw",
      titleSuggestion: "Rename this session to “{title}”?",
      titleSuggestionHint:
        "You named this session yourself, so Pine asks before changing its title.",
      titleSuggestionAccept: "Rename",
      titleSuggestionDismiss: "Not now",
      titleSuggestionNever: "Don't suggest again",
      titleSuggestionFailed: "Could not update the session title",
      sendSteeringNow: "Send staged message now",
      sendSteeringNowLabel: "Send now",
      sendSteeringNowFailed: "Could not send the staged message",
      sendAllSteeringNowFailed: "Could not send the staged messages",
      model: "Model",
      selectModel: "Choose model",
      reasoningEffort: "Reasoning effort",
      approval: {
        askForPermissionLabel: "Let Me Review",
        askForPermission:
          "Ask for confirmation for unauthorized operations outside the workspace.",
        agentDecidesLabel: "Auto Approve",
        agentDecides: "Balance autonomy and control; ask selectively.",
        autonomousLabel: "Autonomous Work",
        autonomous: "Maximize autonomy and never stop to ask.",
        yoloLabel: "YOLO",
        yolo: "Remove all permission constraints. Not recommended.",
        yoloConfirmTitle: "Enable “YOLO”?",
        yoloConfirmDescription:
          "Even though modern language models have improved significantly, their output can still be unpredictable. Enabling this option means you accept responsibility for irreversible data loss and other potential risks.",
        yoloConfirmAction: "Enable",
        yoloDontShowAgain: "Don’t show again",
        yoloHint:
          "YOLO is on. It lifts every permission limit, which can lead to irreversible data loss.",
      },
      contextUsage: {
        label: "Context usage",
        usedTokens: "Tokens used",
        contextWindow: "Context window",
        utilization: "Utilization",
        cost: "Conversation cost",
        cacheHitRate: "Cache hit rate",
        responseSpeed: "Response speed",
        peak: "Peak",
        peakDescription: "DeepSeek charges double at this time of day.",
        cacheExpired: "Cache expired",
        cacheExpiredIdle:
          "This conversation has been idle for a while, so the model has to process all of it again. The next message can be slower and use more of your allowance.",
        cacheExpiredSwitchedAllowance:
          "The new model has to process the whole conversation first. The next message can be slower and use more of your allowance.",
        cacheExpiredSwitchedCost:
          "The new model has to process the whole conversation first. The next message can be slower and cost more.",
        cacheExpiredLevelAllowance:
          "The reasoning effort changed, so the model may have to process the whole conversation again. The next message can be slower and use more of your allowance.",
        cacheExpiredLevelCost:
          "The reasoning effort changed, so the model may have to process the whole conversation again. The next message can be slower and cost more.",
        unknown: "Unknown",
        compactNow: "Compact context now",
        compacting: "Compacting…",
        costLimit: "Session cost limit",
        limitReachedTitle: "Cost limit reached",
        limitReachedDescription:
          "This session spent {cost}, reaching its {limit} limit, and was stopped.",
        limitReachedPrompt:
          "This session has reached its cost limit. Raise or clear the limit to continue.",
      },
    },
    approvalReasons: {
      failures: {
        noApprovalModel: "No approval model is configured.",
        noResponse: "The reviewer returned no response.",
        noRuling: "The reviewer did not submit a ruling.",
        malformedRulings: "The reviewer's rulings were malformed.",
        rulingCountMismatch:
          "The reviewer did not return one ruling per tool call.",
        streamFailed: "The reviewer stream failed.",
        omittedCall: "The reviewer left this tool call out of its rulings.",
      },
      autoReviewUnavailable: "Auto-review unavailable: {detail}",
      autoReviewerDenied: "The auto-reviewer denied this call.",
      escalationLimit:
        "Too many escalations in this turn; the agent must revise the action and its rationale before retrying.",
      authorizationUnclear:
        "The rationale does not yet establish authorization for this call; the agent must explain the exact need and scope before retrying.",
    },
    approvalRequest: {
      autoApprovalFailed: "Automatic approval failed",
      autoApprovalFallback:
        "Automatic approval failed. Please review manually.",
      title: "Approval required",
      triggerPreExecution:
        "Pine requests confirmation before running this operation.",
      triggerSandboxDenied:
        "This operation was blocked by the sandbox. Approving re-runs it outside the sandbox.",
      triggerAuthorizeDenied:
        "This operation accesses a path outside the folders shared with Pine. Approving proceeds regardless of folder grants.",
      triggerDestructivePattern:
        "This operation matches a destructive-command heuristic. Please review it before execution.",
      triggerPrivilegedExecution:
        "This operation requests native execution outside Pine's project sandbox.",
      triggerLongContextActivation:
        "Pine wants to enable new tools. Please confirm before it does.",
      explanationLoading: "The approval model is describing this operation…",
      risks: "Risks",
      details: "Technical details",
      explainedBy: "Explained by the approval model",
      explanationCaveat:
        "This is the approval model's reading of the request. What actually runs is the original parameters under Technical details.",
      detailsReason: "Why Pine asked",
      detailsDescription: "Agent's description",
      detailsParameters: "Original parameters",
      mcp: {
        titleAdd: "Pine wants to add the MCP server “{name}”.",
        titleUpdate: "Pine wants to change the MCP server “{name}”.",
        titleRename:
          "Pine wants to change the MCP server “{previousName}” and rename it “{name}”.",
        titleEnable: "Pine wants to turn the MCP server “{name}” back on.",
        intro:
          "Once approved, the agent can use the tools it provides, starting with the next message.",
        runs: "Runs on this computer",
        runsNote: "With your permissions, outside Pine's sandbox.",
        connects: "Connects to",
        scope: "Available in",
        scopeGlobal: "All projects",
        scopeProject: "This project only",
        credentials: "Credentials it receives",
        credentialsNote: "Values are hidden.",
        definition: "Server definition",
      },
      liveContext: {
        title: "Pine wants to start live context in this conversation.",
        intro: {
          octavo:
            "It sends what it hears to Octavo to be transcribed, and the agent can read the transcript. Audio is never saved.",
          device:
            "It transcribes what it hears on this Mac, and the agent can read the transcript. Audio is never saved.",
        },
        note: "You can pause or stop it at any time from the Live context card.",
      },
      folderAccess: {
        title:
          "Pine asks to open folders outside the project for this conversation.",
        note: "This applies to this conversation only. The folders then show above the text box, where you can take each one back.",
        include: "Open {path}",
        access: "Access to {path}",
        allow: "Allow in this conversation",
        addToProject: "Add to project",
        addFailed: "The folders were not added to the project",
        addFailedDescription:
          "Another conversation of the project may be working, or a folder overlaps one the project already has. You can still allow them in this conversation.",
      },
      detailsReviewerNotes: "Reviewer notes",
      approve: "Approve",
      reject: "Reject",
      activateNow: "Activate now",
      compactFirst: "Compress, then continue",
      abortActivation: "Stop",
      activationTools: {
        activate_computer_use:
          "Computer use: lets Pine see your screen and operate your apps.",
        activate_skill_authoring:
          "Skill authoring: lets Pine create and edit Skills.",
        activate_automation_authoring:
          "Automation authoring: lets Pine create and edit automations.",
        activate_mcp_authoring:
          "MCP management: lets Pine add, change and remove MCP servers.",
        activate_media_generation:
          "Media generation: lets Pine generate images and videos.",
      },
      activationWhy:
        "This model cannot take new tools in the middle of a conversation. Enabling them changes the start of the request, so the roughly {tokens} of context the provider has cached becomes unusable.",
      activationNowEffect:
        "Activate now: this turn reprocesses the whole context at full price, so the reply is slower and costs more. Caching works normally again afterwards.",
      activationCompactEffect:
        "Compress, then continue: the conversation is summarized first, then the tools are enabled. Compression reuses the cached context, so it usually costs far less than reprocessing, and later turns are shorter and cheaper. Early details may be left out of the summary.",
      guide: "Reject with guidance",
    },
    questionnaireRequest: {
      progress: "Question {current} of {total}",
      customAnswer: "Type something…",
      required: "Choose an answer to continue.",
      previous: "Previous",
      next: "Next",
      cancel: "Cancel",
      submit: "Submit",
    },
    transcript: {
      search: {
        placeholder: "Search in conversation",
        results: "Search results",
        noResults: "No matches found",
        loading: "Searching earlier messages",
        you: "You",
        pine: "Pine",
      },
      deleteMessage: "Delete message",
      confirmDeleteMessage: "Confirm delete",
      deleteMessageFailed: "Couldn’t delete the message",
      copyMessage: "Copy message",
      copyMessageFailed: "Couldn’t copy the message",
      editMessage: "Edit message",
      retry: "Retry",
      retryFailed: "Couldn’t retry",
      editMessageFailed: "Couldn’t resend the edited message",
      editMessageLabel: "Edited message",
      sendEditedMessage: "Send",
      error: "Error",
      stopped: "Stopped",
      busyError: {
        retrying: "The model service is busy. Retrying…",
        retryingCount:
          "The model service is busy. Retrying (attempt {attempt} of {max})…",
      },
      networkError: {
        retrying: "Network problem. Retrying…",
        retryingCount:
          "Network problem. Retrying (attempt {attempt} of {max})…",
        failed:
          "The connection was lost, so this reply could not be finished. Check your network and try again.",
        failedAfterRetries:
          "The connection was lost and did not come back after {retries} retries. Check your network and try again.",
      },
      queuedSubSession: {
        status: "This sub-session is waiting for its turn.",
        hint: "Your Octavo plan already runs as many sub-sessions as it can at once. This one starts on its own when another finishes.",
      },
      queuedRequest: {
        status: "This reply is waiting for its turn.",
        hint: "Your Octavo plan already runs as many requests as it can at once. This one continues on its own when another finishes.",
      },
      awaitingResponse: {
        status: "Pine is still waiting for the model provider to respond.",
        hint: "If this message stays for more than a few tens of seconds, check your network connection and the model provider’s availability.",
      },
      emptyDescription: "Ask a question, hand off a task, or chase a spark",
      emptyTitle: "Dare the impossible",
      loadHistory: "Load earlier messages",
      loadingHistory: "Loading",
      scrollToBottom: "Scroll to bottom",
      outline: "Conversation outline",
      outlineAttachments: "[Attachment]",
      outlineInteractive: "[Interactive content]",
      outlineEmpty: "Your turns will appear here after you send a message.",
      thinking: "Reasoning",
      thinkingActive: "Thinking ({duration})",
      thinkingComplete: "Thought for {duration}",
      thinkingCompleteWithoutDuration: "Thought",
      workBlock: {
        failed: "Failed",
        steps: "Took {count} steps",
        thinking: "Thinking",
        writing: "Writing",
        preparing: "Preparing a tool call",
        working: "Working",
        done: "Worked",
        thinkingDialogDescription: "The model's full reasoning for this step",
      },
      thinkingDuration: {
        minutes: "{minutes}m {seconds}s",
        seconds: "{value}s",
      },
      sessionNotice: {
        finished: "Sub-session {name} finished",
        failed: "Sub-session {name} failed",
        awaitingApproval: "Sub-session {name} is waiting for your approval",
        stopped: "You stopped sub-session {name}",
        untitled: "Untitled",
      },
      relay: {
        startedBy: "Started by {name}",
        from: "From {name}",
      },
      backgroundTask: {
        completed: "Background process {name} completed",
        failed: "Background process {name} failed",
        killed: "Background process {name} was stopped",
        running: "Background process {name} is running",
      },
      compaction: {
        running: "Compacting context",
        complete: "Context compacted",
        error: "Context compaction failed",
        aborted: "Context compaction canceled",
      },
      toolSteps: {
        bash: {
          active: "Running {count} commands",
          complete: "Ran {count} commands",
        },
        browser: {
          active: "Using {count} browser actions",
          complete: "Used {count} browser actions",
        },
        computer: {
          active: "Using {count} computer actions",
          complete: "Used {count} computer actions",
        },
        edit: {
          active: "Editing {count} files",
          complete: "Edited {count} files",
        },
        generic: {
          active: "Using {count} tools",
          complete: "Used {count} tools",
        },
        read: {
          active: "Reading {count} files",
          complete: "Read {count} files",
        },
        readMedia: {
          active: "Reading {count} media files",
          complete: "Read {count} media files",
        },
        fileSearch: {
          active: "Searching files {count} times",
          complete: "Searched files {count} times",
        },
        search: {
          active: "Searching {count} times",
          complete: "Searched {count} times",
        },
        recall: {
          active: "Searching history {count} times",
          complete: "Searched history {count} times",
        },
        fetch: {
          active: "Fetching {count} web pages",
          complete: "Fetched {count} web pages",
        },
        media: {
          active: "Generating {count} images",
          complete: "Generated {count} images",
        },
        mcp: {
          active: "Running {count} MCP operations",
          complete: "Ran {count} MCP operations",
        },
        presentFile: {
          active: "Presenting {count} files",
          complete: "Presented {count} files",
        },
        submitArtifact: {
          active: "Submitting artifacts {count} times",
          complete: "Submitted artifacts {count} times",
        },
        workbenchState: {
          active: "Checking workbench state",
          complete: "Checked workbench state",
        },
        workbench: {
          active: "Arranging the workbench",
          complete: "Arranged the workbench",
        },
        automation: {
          active: "Running {count} automation actions",
          complete: "Ran {count} automation actions",
        },
        model: {
          active: "Looking up models {count} times",
          complete: "Looked up models {count} times",
        },
        datetime: {
          active: "Checking the time {count} times",
          complete: "Checked the time {count} times",
        },
        orchestrator: {
          active: "Using Pine {count} times",
          complete: "Used Pine {count} times",
        },
        liveContext: {
          active: "Using live context {count} times",
          complete: "Used live context {count} times",
        },
        memory: {
          active: "Using memory {count} times",
          complete: "Used memory {count} times",
        },
        mcpConfig: {
          active: "Configuring MCP servers {count} times",
          complete: "Configured MCP servers {count} times",
        },
        project: {
          active: "Running {count} project actions",
          complete: "Ran {count} project actions",
        },
        session: {
          active: "Running {count} session actions",
          complete: "Ran {count} session actions",
        },
        background: {
          active: "Managing {count} background processes",
          complete: "Managed {count} background processes",
        },
        todo: {
          active: "Updating todos {count} times",
          complete: "Updated todos {count} times",
        },
        write: {
          active: "Writing {count} files",
          complete: "Wrote {count} files",
        },
        skill: {
          active: "Processing {count} Skills",
          complete: "Processed {count} Skills",
        },
      },
      automationRun: {
        started: "Automation run",
      },
      toolKinds: {
        bash: "command execution",
        browser: "browser action",
        computer: "computer action",
        edit: "edit",
        generic: "tool",
        media: "image generation",
        mcp: "MCP operation",
        read: "read",
        readMedia: "reading media",
        search: "search",
        fileSearch: "file search",
        recall: "history search",
        fetch: "web fetch",
        presentFile: "present file",
        submitArtifact: "submit artifacts",
        workbench: "workbench change",
        workbenchState: "workbench state",
        automation: "automation action",
        model: "model lookup",
        datetime: "date and time",
        orchestrator: "Orchestrator action",
        liveContext: "live context",
        mcpConfig: "MCP configuration",
        memory: "memory",
        project: "project action",
        session: "session action",
        background: "background process",
        todo: "todos",
        skill: "Skill",
        write: "write",
      },
      toolParams: {
        invalidUrl: "invalid URL",
        searchDomainTypeSuffix: "{value}",
        searchTypes: {
          web: "web",
          news: "news",
          researchPaper: "research papers",
        },
        searchRecency: "last {value}",
        searchRecencyUnits: {
          days: "{count}d",
          hours: "{count}h",
          minutes: "{count}m",
        },
        searchIncludedDomain: "site {value}",
        searchMoreSites: "{count} more sites",
        searchPage: "page {value}",
        fetchMoreUrls: "and {count} more web pages",
        fetchHighlights: "highlights: {value}",
      },
      toolDetails: {
        reviewHistory: "Review history",
        noReviewModel: "Approval model unavailable",
        reviewKinds: {
          decisions: "Decisions screening",
          model: "Approval model",
        },
        reviewOutcomes: {
          allow: "Allowed",
          deny: "Denied",
          needs_user: "User confirmation required",
          fallback: "Sent for model review",
          error: "Review failed",
        },
        reviewReasons: {
          decisionsAllow:
            "Decisions screening classified this action as authorized and permitted.",
          decisionsNeedsUser:
            "Decisions screening requests your confirmation of this action's authority and risks.",
          decisionsModelReview: "Decisions requested detailed model review.",
          decisionsNoAnswer:
            "Decisions returned no valid answer for this tool call.",
          decisionsNoApiKey:
            "No OpenRouter API key is available for Decisions screening.",
        },
        title: "Tool call details",
        description: "Inspect this tool call's status, parameters, and result.",
        status: "Execution status",
        approval: "Approval status",
        tool: "Tool",
        callId: "Call ID",
        duration: "Duration",
        durationMilliseconds: "{value} ms",
        durationSeconds: "{value} s",
        submittedFiles: "Submitted files",
        parameters: "LLM parameters",
        result: "Tool result",
        rejectionReason: "Rejection reason",
        noParameters: "No parameters",
        noResult: "No result yet",
        editHunk: "Edit {count}",
        webPage: "Page",
        webSnippet: "Snippet",
        question: "Question",
        answer: "Answer",
        file: "File",
        line: "Line",
        match: "Match",
        moreResults:
          "More results are available; the agent can continue from where this stopped.",
        format: "Format",
        kind: "Kind",
        imageResult: "Image result",
        multipleChoice: "Multiple choice",
        embeddedImage: "Embedded image",
        statuses: {
          pending: "Pending",
          running: "Running",
          complete: "Completed",
          error: "Failed",
          reviewing: "Automatic approval in progress",
          awaitingApproval: "Awaiting user approval",
          autoApprovalDenied: "Automatic approval denied",
          userApprovalDenied: "Denied by user",
          stopped: "Stopped",
          sandboxDenied: "Denied by sandbox",
        },
        approvals: {
          awaitingApproval: "Awaiting user approval",
          autoApproved: "Automatically approved",
          autoDenied: "Automatically denied",
          userApproved: "Approved by user",
          userDenied: "Denied by user",
          sandboxDenied: "Denied by sandbox",
        },
      },
      tools: {
        operationSeparator: ": ",
        activateComputerUse: {
          complete: "Activated Computer Use",
          error: "Couldn’t activate Computer Use",
          running: "Activating Computer Use",
          awaiting: "Waiting for your choice before activating Computer Use",
          denied: "Computer Use not activated",
        },
        activatePineOps: {
          complete: "Activated Pine operations",
          error: "Couldn’t activate Pine operations",
          running: "Activating Pine operations",
        },
        questionnaire: {
          complete: "Received answers to {count} questions",
          error: "Couldn’t prepare the questions",
          running: "Preparing some questions",
        },
        presentFile: {
          complete: "Presented ",
          error: "Couldn’t present ",
          running: "Presenting ",
        },
        submitArtifact: {
          complete: "Submitted {count} files ",
          completeOne: "Submitted ",
          error: "Couldn’t submit ",
          partial: "Submitted {count} of {total} files ",
          partialOne: "Submitted 1 of {total} files ",
          running: "Submitting {count} files ",
          runningOne: "Submitting ",
        },
        workbench: {
          state: {
            complete: "Checked workbench state",
            error: "Couldn’t check workbench state",
            running: "Checking workbench state",
          },
          open: {
            complete: "Showed {panel} in the workbench",
            error: "Couldn’t show {panel} in the workbench",
            running: "Showing {panel} in the workbench",
          },
          closeCard: {
            complete: "Closed the {panel} card",
            error: "Couldn’t close the {panel} card",
            running: "Closing the {panel} card",
          },
          close: {
            complete: "Closed the workbench",
            error: "Couldn’t close the workbench",
            running: "Closing the workbench",
          },
          arrange: {
            complete: "Arranged the workbench: {top} above {bottom}",
            completeSingle: "Arranged the workbench to show only {panel}",
            error: "Couldn’t arrange the workbench",
            running: "Arranging the workbench",
          },
          guide: {
            complete: "Opened the “{guide}” guide",
            error: "Couldn’t open the “{guide}” guide",
            running: "Opening the “{guide}” guide",
          },
          guideUnknown: {
            complete: "Opened a guide",
            error: "Couldn’t open a guide",
            running: "Opening a guide",
          },
        },
        automation: {
          activate: {
            running: "Loading automation tools",
            complete: "Loaded automation tools",
            error: "Couldn’t load automation tools",
          },
          list: {
            running: "Listing automations",
            complete: "Listed automations",
            error: "Couldn’t list automations",
          },
          get: {
            running: "Reading automation ",
            complete: "Read automation ",
            error: "Couldn’t read automation ",
          },
          check: {
            running: "Checking automation ",
            complete: "Checked automation ",
            error: "Couldn’t check automation ",
          },
          create: {
            running: "Creating automation ",
            complete: "Created automation ",
            error: "Couldn’t create automation ",
          },
          update: {
            running: "Updating automation ",
            complete: "Updated automation ",
            error: "Couldn’t update automation ",
          },
          pause: {
            running: "Pausing automation ",
            complete: "Paused automation ",
            error: "Couldn’t pause automation ",
          },
          resume: {
            running: "Resuming automation ",
            complete: "Resumed automation ",
            error: "Couldn’t resume automation ",
          },
          runNow: {
            running: "Starting automation ",
            complete: "Started automation ",
            error: "Couldn’t start automation ",
          },
          delete: {
            running: "Deleting automation ",
            complete: "Deleted automation ",
            error: "Couldn’t delete automation ",
          },
          report: {
            running: "Reporting the run’s result",
            complete: "Reported findings: ",
            nothing: "Reported nothing new: ",
            error: "Couldn’t report the run’s result",
          },
        },
        model: {
          list: {
            running: "Listing models",
            complete: "Listed available models",
            error: "Couldn’t list models",
          },
        },
        datetime: {
          running: "Checking the date and time",
          complete: "Checked the date and time",
          error: "Couldn’t get the date and time",
        },
        orchestrator: {
          overview: {
            running: "Looking over Pine",
            complete: "Looked over Pine",
            error: "Couldn’t look over Pine",
          },
          dispatch: {
            running: "Dispatching",
            complete: "Dispatched",
            error: "Couldn’t dispatch",
          },
          digest: {
            running: "Catching up on a session",
            complete: "Caught up on a session",
            error: "Couldn’t catch up on the session",
          },
          watch: {
            running: "Setting a session to follow",
            complete: "Set which session it follows",
            error: "Couldn’t set which session it follows",
          },
          settings: {
            running: "Reading settings",
            complete: "Read settings",
            error: "Couldn’t read settings",
          },
          file: {
            running: "Sending a file to WeChat",
            complete: "Sent a file to WeChat",
            error: "Couldn’t send the file",
          },
          quiet: {
            running: "Deciding to hold off",
            complete: "Held off for now",
            error: "Needs to reply first",
          },
        },
        liveContext: {
          read: {
            running: "Reading the live context transcript",
            complete: "Read the live context transcript",
            error: "Couldn’t read the live context transcript",
          },
          start: {
            running: "Starting live context",
            complete: "Started live context",
            error: "Live context didn’t start",
          },
          pause: {
            running: "Pausing live context",
            complete: "Paused live context",
            error: "Couldn’t pause live context",
          },
          resume: {
            running: "Resuming live context",
            complete: "Resumed live context",
            error: "Couldn’t resume live context",
          },
          stop: {
            running: "Stopping live context",
            complete: "Stopped live context",
            error: "Couldn’t stop live context",
          },
        },
        memory: {
          list: {
            running: "Listing memories",
            complete: "Listed memories",
            error: "Couldn’t list memories",
          },
          read: {
            running: "Reading memory ",
            complete: "Read memory ",
            error: "Couldn’t read memory ",
          },
          save: {
            running: "Saving memory ",
            complete: "Saved memory ",
            error: "Couldn’t save memory ",
          },
          remove: {
            running: "Removing memory ",
            complete: "Removed memory ",
            error: "Couldn’t remove memory ",
          },
        },
        mcpConfig: {
          activate: {
            running: "Loading MCP configuration tools",
            complete: "Loaded MCP configuration tools",
            error: "Couldn’t load MCP configuration tools",
          },
          list: {
            running: "Listing MCP servers",
            complete: "Listed MCP servers",
            error: "Couldn’t list MCP servers",
          },
          create: {
            running: "Adding MCP server ",
            complete: "Added MCP server ",
            error: "Couldn’t add MCP server ",
          },
          update: {
            running: "Updating MCP server ",
            complete: "Updated MCP server ",
            error: "Couldn’t update MCP server ",
          },
          enable: {
            running: "Enabling MCP server ",
            complete: "Enabled MCP server ",
            error: "Couldn’t enable MCP server ",
          },
          disable: {
            running: "Disabling MCP server ",
            complete: "Disabled MCP server ",
            error: "Couldn’t disable MCP server ",
          },
          remove: {
            running: "Removing MCP server ",
            complete: "Removed MCP server ",
            error: "Couldn’t remove MCP server ",
          },
        },
        project: {
          folderAccess: {
            complete: "Got access to ",
            error: "No access to ",
            running: "Asking for access to ",
            unchanged: "Checked access to ",
          },
          list: {
            complete: "Listed projects",
            error: "Couldn’t list projects",
            running: "Listing projects",
          },
          teleport: {
            complete: "Moved to project ",
            declined: "Didn’t move to project ",
            error: "Couldn’t move to project ",
            running: "Asking to move to project ",
          },
          create: {
            running: "Creating project ",
            complete: "Created project ",
            declined: "Didn’t create project ",
            error: "Couldn’t create project ",
          },
          update: {
            running: "Editing project ",
            complete: "Edited project ",
            declined: "Didn’t edit project ",
            error: "Couldn’t edit project ",
          },
          delete: {
            running: "Deleting project ",
            complete: "Deleted project ",
            declined: "Didn’t delete project ",
            error: "Couldn’t delete project ",
          },
        },
        session: {
          search: {
            running: "Searching sessions for ",
            complete: "Searched sessions for ",
            error: "Couldn’t search sessions for ",
          },
          recent: {
            running: "Listing recent sessions",
            complete: "Listed recent sessions",
            error: "Couldn’t list sessions",
          },
          new: {
            running: "Starting a session",
            complete: "Started a session in ",
            declined: "Didn’t start a session",
            error: "Couldn’t start a session",
            model: " on {model}",
          },
          tree: {
            running: "Reading session folders of ",
            complete: "Read session folders of ",
            error: "Couldn’t read session folders of ",
          },
          organize: {
            running: "Organizing sessions in ",
            complete: "Organized sessions in ",
            declined: "Didn’t organize sessions in ",
            error: "Couldn’t organize sessions in ",
          },
          rename: {
            running: "Retitling session to ",
            complete: "Retitled session to ",
            kept: "Kept the session title",
            error: "Couldn’t retitle the session",
          },
          relatives: {
            running: "Listing related sessions",
            complete: "Listed related sessions",
            error: "Couldn’t list related sessions",
          },
          read: {
            running: "Reading session ",
            complete: "Read session ",
            error: "Couldn’t read session ",
          },
          send: {
            running: "Messaging session ",
            complete: "Messaged session ",
            error: "Couldn’t message session ",
          },
          stop: {
            running: "Stopping session ",
            complete: "Stopped session ",
            idle: "Nothing to stop in session ",
            declined: "Didn’t stop session ",
            error: "Couldn’t stop session ",
          },
          delete: {
            running: "Deleting a session",
            complete: "Deleted session ",
            declined: "Didn’t delete the session",
            error: "Couldn’t delete the session",
          },
        },
        background: {
          run: {
            running: "Starting background process ",
            complete: "Started background process ",
            error: "Couldn’t start background process ",
          },
          status: {
            running: "Checking background processes",
            complete: "Checked background processes",
            error: "Couldn’t check background processes",
          },
          logs: {
            running: "Reading output of ",
            complete: "Read output of ",
            error: "Couldn’t read output of ",
          },
          kill: {
            running: "Stopping ",
            complete: "Stopped ",
            error: "Couldn’t stop ",
          },
        },
        todo: {
          create: { running: "Adding todo ", complete: "Added todo " },
          start: { running: "Starting todo ", complete: "Started todo " },
          complete: {
            running: "Completing todo ",
            complete: "Completed todo ",
          },
          reopen: {
            running: "Moving back to pending ",
            complete: "Moved back to pending ",
          },
          update: { running: "Updating todo ", complete: "Updated todo " },
          delete: { running: "Deleting todo ", complete: "Deleted todo " },
          get: { running: "Reading todo ", complete: "Read todo " },
          list: { running: "Reading todos", complete: "Read todos" },
          clear: { running: "Clearing todos", complete: "Cleared todos" },
          error: "Todo change rejected: ",
        },
        reviewing: "Reviewing {tool}: ",
        writeLines: "({count} lines)",
        denied: "Denied {tool}: ",
        awaitingApproval: "Awaiting your approval for this {tool}: ",
        skillScopes: {
          global: "global",
          project: "project",
        },
        skillOperations: {
          activateAuthoring: {
            label: "enable Skill authoring",
            complete: "Enabled Skill authoring",
            running: "Enabling Skill authoring",
            error: "Couldn’t enable Skill authoring",
          },
          invoke: {
            label: "invoke a Skill",
            complete: "Invoked Skill",
            running: "Invoking Skill",
            error: "Couldn’t invoke Skill",
          },
          listResources: {
            label: "list Skill resources",
            complete: "Listed Skill resources",
            running: "Listing Skill resources",
            error: "Couldn’t list Skill resources",
          },
          readResource: {
            label: "read a Skill resource",
            complete: "Read Skill resource",
            running: "Reading Skill resource",
            error: "Couldn’t read Skill resource",
          },
          create: {
            label: "create a Skill",
            complete: "Created a {scope} Skill",
            running: "Creating a {scope} Skill",
            error: "Couldn’t create a {scope} Skill",
          },
          edit: {
            label: "edit a Skill",
            complete: "Edited a {scope} Skill",
            running: "Editing a {scope} Skill",
            error: "Couldn’t edit a {scope} Skill",
          },
          remove: {
            label: "remove a Skill",
            complete: "Removed a {scope} Skill",
            running: "Removing a {scope} Skill",
            error: "Couldn’t remove a {scope} Skill",
          },
        },
        mediaOperations: {
          activateMediaGeneration: {
            label: "enable media generation",
            complete: "Enabled media generation",
            running: "Enabling media generation",
            error: "Couldn’t enable media generation",
          },
          generateImage: {
            label: "generate an image",
            complete: "Generated an image",
            running: "Generating an image",
            error: "Couldn’t generate the image",
          },
          generateVideo: {
            saved: "Saved video",
            pending: "Video queued",
            inProgress: "Video generation in progress",
            label: "generate a video",
            complete: "Submitted video generation",
            running: "Generating a video",
            error: "Couldn’t generate the video",
          },
          listVideoModels: {
            label: "inspect video models",
            complete: "Inspected video models",
            running: "Inspecting video models",
            error: "Couldn’t inspect video models",
          },
          getVideoGeneration: {
            saved: "Saved video",
            pending: "Video queued",
            inProgress: "Video generation in progress",
            label: "check video generation",
            complete: "Checked video generation",
            running: "Checking video generation",
            error: "Couldn’t check video generation",
          },
        },
        bash: {
          complete: { before: "Ran ", after: "" },
          error: { before: "Failed to run ", after: "" },
          running: { before: "Running ", after: "" },
        },
        browser: {
          complete: { before: "Used browser action ", after: "" },
          error: { before: "Browser action failed: ", after: "" },
          running: { before: "Using browser action ", after: "" },
        },
        computer: {
          complete: { before: "Used computer action ", after: "" },
          error: { before: "Computer action failed: ", after: "" },
          running: { before: "Using computer action ", after: "" },
        },
        computerOperations: {
          screen: "the screen",
          requestPermissions: {
            label: "request system permissions",
            complete: "Requested system permissions",
            running: "Requesting system permissions",
            error: "Couldn’t request system permissions",
          },
          installExtension: {
            label: "install the browser extension",
            complete: "Installed the browser extension",
            running: "Installing the browser extension",
            error: "Couldn’t install the browser extension",
          },
          listApps: {
            label: "view open apps",
            complete: "Viewed open apps",
            running: "Viewing open apps",
            error: "Couldn’t view open apps",
          },
          getAppState: {
            label: "view app state",
            complete: "Viewed {app} app state",
            completeNoApp: "Viewed app state",
            running: "Viewing {app} app state",
            runningNoApp: "Viewing app state",
            error: "Couldn’t view {app} app state",
            errorNoApp: "Couldn’t view app state",
          },
          click: {
            label: "click an interface element",
            complete: "Clicked {target} on the interface",
            completeNoTarget: "Clicked the interface",
            running: "Clicking {target} on the interface",
            runningNoTarget: "Clicking the interface",
            error: "Couldn’t click {target} on the interface",
            errorNoTarget: "Couldn’t click the interface",
          },
          typeText: {
            label: "type text",
            complete: "Typed text",
            running: "Typing text",
            error: "Couldn’t type text",
          },
          pressKey: {
            label: "press a key",
            complete: "Pressed a key",
            running: "Pressing a key",
            error: "Couldn’t press the key",
          },
          scroll: {
            label: "scroll the interface",
            complete: "Scrolled the interface",
            running: "Scrolling the interface",
            error: "Couldn’t scroll the interface",
          },
          activateApp: {
            label: "switch to an app",
            complete: "Switched to {app}",
            completeNoApp: "Switched to an app",
            running: "Switching to {app}",
            runningNoApp: "Switching to an app",
            error: "Couldn’t switch to {app}",
            errorNoApp: "Couldn’t switch to an app",
          },
          screenshot: {
            label: "capture the screen",
            complete: "Gave {app} a screenshot and reviewed it",
            completeNoApp: "Captured a screenshot and reviewed it",
            running: "Taking a screenshot of {app} and reviewing it",
            runningNoApp: "Taking a screenshot and reviewing it",
            error: "Couldn’t take a screenshot of {app}",
            errorNoApp: "Couldn’t capture and review a screenshot",
          },
          listDisplays: {
            label: "view displays",
            complete: "Viewed displays",
            running: "Viewing displays",
            error: "Couldn’t view displays",
          },
          rightClick: {
            label: "right-click an interface element",
            complete: "Right-clicked an interface element",
            running: "Right-clicking an interface element",
            error: "Couldn’t right-click the interface element",
          },
          drag: {
            label: "drag an interface element",
            complete: "Dragged an interface element",
            running: "Dragging an interface element",
            error: "Couldn’t drag the interface element",
          },
          setValue: {
            label: "set a field value",
            complete: "Set a field value",
            running: "Setting a field value",
            error: "Couldn’t set the field value",
          },
          browserOpenTab: {
            label: "open a browser tab",
            complete: "Opened a browser tab",
            running: "Opening a browser tab",
            error: "Couldn’t open the browser tab",
          },
          browserListTabs: {
            label: "view browser tabs",
            complete: "Viewed browser tabs",
            running: "Viewing browser tabs",
            error: "Couldn’t view browser tabs",
          },
          browserUseTab: {
            label: "use a browser tab",
            complete: "Used a browser tab",
            running: "Using a browser tab",
            error: "Couldn’t use the browser tab",
          },
          browserReleaseTab: {
            label: "release a browser tab",
            complete: "Released a browser tab",
            running: "Releasing a browser tab",
            error: "Couldn’t release the browser tab",
          },
          browserSelectTab: {
            label: "switch browser tabs",
            complete: "Switched browser tabs",
            running: "Switching browser tabs",
            error: "Couldn’t switch browser tabs",
          },
          browserCloseTab: {
            label: "close a browser tab",
            complete: "Closed a browser tab",
            running: "Closing a browser tab",
            error: "Couldn’t close the browser tab",
          },
          browserSnapshot: {
            label: "view the webpage",
            complete: "Viewed webpage {target}",
            completeNoTarget: "Viewed the webpage",
            running: "Viewing webpage {target}",
            runningNoTarget: "Viewing the webpage",
            error: "Couldn’t view webpage {target}",
            errorNoTarget: "Couldn’t view the webpage",
          },
          browserClick: {
            label: "click a webpage element",
            complete: "Clicked a webpage element",
            running: "Clicking a webpage element",
            error: "Couldn’t click the webpage element",
          },
          browserType: {
            label: "type in the webpage",
            complete: "Typed in the webpage",
            running: "Typing in the webpage",
            error: "Couldn’t type in the webpage",
          },
          browserPressKey: {
            label: "press a key in the webpage",
            complete: "Pressed a key in the webpage",
            running: "Pressing a key in the webpage",
            error: "Couldn’t press the webpage key",
          },
          browserCloseAllTabs: {
            label: "close all browser tabs",
            complete: "Closed all browser tabs",
            running: "Closing all browser tabs",
            error: "Couldn’t close all browser tabs",
          },
          browserNavigate: {
            label: "navigate to a webpage",
            complete: "Navigated to a webpage",
            running: "Navigating to a webpage",
            error: "Couldn’t navigate to the webpage",
          },
          zoom: {
            label: "zoom the interface",
            complete: "Zoomed the interface",
            running: "Zooming the interface",
            error: "Couldn’t zoom the interface",
          },
          hover: {
            label: "hover over an element",
            complete: "Hovered over an element",
            running: "Hovering over an element",
            error: "Couldn’t hover over the element",
          },
          wait: {
            label: "wait for the interface",
            complete: "Waited for the interface",
            running: "Waiting for the interface",
            error: "Couldn’t wait for the interface",
          },
          selectText: {
            label: "select text",
            complete: "Selected text",
            running: "Selecting text",
            error: "Couldn’t select text",
          },
        },
        edit: {
          complete: { before: "Edited ", after: "" },
          error: { before: "Couldn’t edit ", after: "" },
          running: { before: "Editing ", after: "" },
        },
        generic: {
          complete: { before: "Used ", after: "" },
          error: { before: "", after: " failed" },
          running: { before: "Using ", after: "" },
        },
        mcp: {
          complete: "Ran MCP {operation}",
          error: "MCP {operation} failed",
          running: "Running MCP {operation}",
          operations: {
            call: "tool call",
            search: "tool search",
            connect: "server connection",
            describe: "tool lookup",
            instructions: "instructions lookup",
            action: "action",
            script: "script",
            status: "status check",
          },
        },
        read: {
          complete: { before: "Read ", after: "" },
          error: { before: "Couldn’t read ", after: "" },
          running: { before: "Reading ", after: "" },
        },
        readMedia: {
          frames: "{count} frames",
          audio: {
            label: "read audio",
            complete: { before: "Read audio ", after: "" },
            error: { before: "Couldn’t read audio ", after: "" },
            running: { before: "Reading audio ", after: "" },
          },
          video: {
            label: "read a video",
            complete: { before: "Read video ", after: "" },
            error: { before: "Couldn’t read video ", after: "" },
            running: { before: "Reading video ", after: "" },
          },
          file: {
            label: "read media",
            complete: { before: "Read media ", after: "" },
            error: { before: "Couldn’t read media ", after: "" },
            running: { before: "Reading media ", after: "" },
          },
        },
        fileSearch: {
          find: {
            running: { before: "Finding files for ", after: "" },
            complete: { before: "Found files for ", after: "" },
            error: { before: "Couldn’t find files for ", after: "" },
          },
          grep: {
            running: { before: "Searching code for ", after: "" },
            complete: { before: "Searched code for ", after: "" },
            error: { before: "Couldn’t search code for ", after: "" },
          },
          found: " · {count} found",
          none: " · nothing found",
        },
        search: {
          complete: { before: "Searched for ", after: "" },
          error: { before: "Couldn’t search for ", after: "" },
          running: { before: "Searching for ", after: "" },
        },
        recall: {
          complete: { before: "Searched history for ", after: "" },
          error: { before: "Couldn’t search history for ", after: "" },
          running: { before: "Searching history for ", after: "" },
        },
        recallTargets: {
          recent: "recent entries",
          touched: "touched files",
        },
        fetch: {
          complete: { before: "Fetched ", after: "" },
          error: { before: "Couldn’t fetch ", after: "" },
          running: { before: "Fetching ", after: "" },
        },
        write: {
          complete: { before: "Wrote ", after: "" },
          error: { before: "Couldn’t write ", after: "" },
          running: { before: "Writing ", after: "" },
        },
      },
    },
    files: {
      open: "Open",
      reveal: "Show in file manager",
      copyPath: "Copy path",
      newFolder: "New folder",
      rename: "Rename",
      trash: "Move to Trash",
      refresh: "Refresh",
      name: "Name",
      nameDescription: "Enter a file or folder name.",
      trashDescription: "Move “{name}” to the system Trash?",
      operationFailed: "File operation failed",
      loading: "Loading",
      emptyTitle: "No accessible folders",
      emptyDescription: "Add a folder in Project settings.",
    },
  },
  assistant: {
    name: "Orchestrator",
    emptyTitle: "What needs doing?",
    emptyDescription:
      "The Orchestrator hands the work to a session in the right project, follows up, and comes back here when it’s done or needs your call.",
    placeholder: "Hand off a task the way you’d brief a colleague…",
    targetDescription: "Hands the work to the right project",
    clear: {
      action: "Clear conversation",
      title: "Clear the Orchestrator's conversation?",
      description:
        "Its messages are cleared, and your next message starts a new conversation. Sessions it dispatched stay where they are but no longer report here. Its notes in Memory are kept.",
      confirm: "Clear",
    },
    source: {
      desktop: "From desktop",
      wechat: "From WeChat",
    },
    typing: "Typing…",
    thinking: "Thinking",
  },
  quickComposer: {
    permission: {
      screen: "Let Pine capture the window of the app you're in",
      accessibility:
        "Let Pine read the window title and selected text of the app you're in",
      both: "Let Pine capture the app you're in and read its selected text",
    },
    openSettings: "Open Settings",
  },
  agentDefaults: {
    title: "New default settings available",
    description:
      "Aldine updated Pine's default settings. You changed these yourself, so they are still as you set them. If you use the new defaults, they also follow later updates.",
    now: "Now:",
    new: "New:",
    on: "On",
    off: "Off",
    keep: "Keep mine",
    use: "Use new defaults",
    failed: "Couldn't save your answer",
  },
  octavoLineup: {
    title: "Changes in Octavo",
    description:
      "These models or default settings have changed. Whatever follows Octavo has already switched.",
    descriptionModels: "The models Octavo offers have changed.",
    chat: "Chat model",
    models: "Available models",
    removed: "Removed:",
    added: "Added:",
    gone: "Retired",
    kept: "You still use {model}",
    keptFor: "{work}: you still use {model}",
  },
  deviceLinks: {
    retry: "Try again",
    menu: { usage: "Plan and usage", devices: "Your devices" },
    settings: {
      description:
        "Open Pine on your other devices signed in to the same Aldine Account, without a code.",
      show: "Show devices",
    },
    dialog: {
      title: "Your devices",
      description:
        "Devices signed in to your Aldine Account. Open one to use its Pine in a window here.",
      signInTitle: "Sign in to see your devices",
      signInDescription:
        "Sign in to the same Aldine Account in Pine on each device to find them here.",
      failed:
        "Your devices could not be loaded. Check your connection and try again.",
      notListed:
        "This computer was removed from your devices. To add it back, sign in again, or turn Remote control via Aldine on here.",
      empty:
        "No other devices yet. On another device, sign in to the same Aldine Account in Pine and turn on Remote control via Aldine.",
    },
    device: {
      thisDevice: "This device",
      lastSeenAt: "Last seen {date}",
      remoteOff: "Remote control is off there",
      browser: "Browser",
      open: "Open",
      remove: "Remove",
      removeTitle: "Remove “{name}”?",
      removeDescription:
        "It is disconnected from your devices and leaves the list. To bring it back, sign in to Aldine Account again in Pine on it, or turn Remote control via Aldine on there.",
    },
    request: {
      title: "Allow “{name}” to use this Pine?",
      description:
        "This device is signed in to the same Aldine Account. Once allowed, it can do everything you can in this Pine. Allow it only if it is yours and shows this code:",
      allow: "Allow",
      deny: "Don't allow",
    },
    window: {
      waking: {
        title: "Waking Pine Cloud",
        description: "It sleeps while nobody uses it. This can take a moment.",
      },
      connecting: {
        title: "Connecting",
        description: "Finding the way to this device.",
      },
      confirming: {
        title: "Allow it on the other device",
        description:
          "Pine there asks whether to allow this computer. Check that it shows the same code.",
      },
      problems: {
        network: {
          title: "No connection",
          description:
            "Check this computer's internet connection. Pine keeps trying.",
        },
        offline: {
          title: "Pine isn't running there",
          description:
            "Open Pine on that device and keep it awake. This window connects once it can be reached.",
        },
        "remote-off": {
          title: "Remote control is off there",
          description:
            "In Pine on that device, turn on Remote control via Aldine in Settings › Remote control.",
        },
        busy: {
          title: "The other device is busy with a request",
          description:
            "It is already asking about another device, or was asked too often. Answer the request there, or try again in a few minutes.",
        },
        declined: {
          title: "Not allowed",
          description:
            "The request was declined on the other device, or nobody answered it.",
        },
        unavailable: {
          title: "Browser access is off there",
          description:
            "In Pine on that device, turn on Browser access in Settings › Remote control.",
        },
        outdated: {
          title: "Pine is out of date there",
          description: "Update Pine on that device, then connect again.",
        },
        "signed-out": {
          title: "Signed out there",
          description:
            "Sign in to the same Aldine Account in Pine on that device.",
        },
        "not-signed-in": {
          title: "Not signed in",
          description:
            "Sign in to Aldine Account in Pine on this computer, then try again.",
        },
        removed: {
          title: "This device was removed",
          description:
            "This device or this computer is no longer in your account. In Pine on the one that was removed, sign in again, or turn Remote control via Aldine on.",
        },
        "not-allowed": {
          title: "Pine Cloud isn't available",
          description: "This account can't use Pine Cloud.",
        },
        "used-up": {
          title: "Octavo allowance used up",
          description:
            "Pine Cloud saved your work and stopped. You can use it again once your allowance renews.",
        },
        "not-started": {
          title: "Pine Cloud couldn't start",
          description: "Your work is saved. Try again in a moment.",
        },
        failed: {
          title: "Couldn't connect",
          description:
            "The two devices couldn't reach each other. Pine keeps trying.",
        },
      },
    },
    errors: {
      open: "Unable to open this device",
      remove: "Unable to remove this device",
      answer: "Unable to answer the request",
    },
  },
  users: {
    title: "Who's using Pine?",
    add: "Add user",
    remember: "Remember my choice on this computer",
    fallbackName: "Me",
    name: "Name",
    avatar: "Avatar",
    initial: "Initial",
    color: "Color",
    colors: {
      green: "Green",
      blue: "Blue",
      violet: "Violet",
      rose: "Rose",
      amber: "Amber",
      teal: "Teal",
      orange: "Orange",
      slate: "Slate",
    },
    addTitle: "Add a user",
    addDescription:
      "They start with their own conversations, projects and memory.",
    editTitle: "Edit user",
    copyConnections: "Copy my model connections",
    copyConnectionsHint:
      "Gives them their own copy of your API keys, sign-ins and model choices. Nothing else is copied.",
    create: "Add user",
    save: "Save",
    errors: {
      "duplicate-name": "Another user already has this name.",
      damaged: "Pine can't read its list of users, so it won't change it.",
      "trash-failed":
        "The user's folder couldn't be moved to the Trash, so nothing was deleted.",
      protected: "This user can't be deleted.",
      generic: "The change couldn't be saved.",
    },
    settings: {
      description:
        "Each person who shares this computer can have their own Pine, with their own conversations, projects, memory and model connections.",
      notSecure:
        "Users have no passwords. Anyone who can use this computer account can open any user, so this keeps things apart, not private.",
      current: "Current",
      switch: "Switch to this user",
      delete: "Delete user",
      deleteTitle: "Delete {name}?",
      deleteDescription:
        "Their conversations, projects, memory and model connections move to the Trash. Files in their project folders are not touched.",
      askAtLaunch: "Ask who's using Pine when it opens",
      askAtLaunchHint: "When off, Pine opens as whoever used it last.",
      background:
        "Only the person using Pine has their automations and WeChat remote running. Everyone else's catch up the next time they open Pine.",
      actions: "Actions for {name}",
    },
    switcher: {
      label: "Switch user",
      manage: "Manage users…",
      current: "Using Pine as {name}",
    },
  },
  webSignIn: {
    title: "Sign in to Pine",
    description: "Enter your Remote Control password.",
    password: "Password",
    submit: "Continue",
    signingIn: "Signing in…",
    "wrong-password": "That password is incorrect.",
    locked: "Too many attempts. Try again in {seconds} s.",
    unavailable: "Pine could not be reached. Check that it is still running.",
  },
  errors: {
    assistantOpen: {
      title: "Unable to open the Orchestrator",
      description: "Please try again later.",
    },
    skills: {
      title: "Unable to update Skills",
      description:
        "Check the Skill name and SKILL.md frontmatter, then try again",
    },
    customModel: {
      title: "Unable to add custom model",
      description: "Check the endpoint and model settings, then try again",
    },
    customProvider: {
      title: "Unable to update custom provider",
      description: "Check the provider endpoint and try again",
    },
    customDelete: {
      title: "Unable to delete custom configuration",
      description: "The custom provider or model was not deleted. Try again",
    },
    modelMetadata: {
      title: "Unable to autofill model metadata",
      description:
        "Check the model ID or enter its full provider/model ID, then try again",
    },
    contextCompaction: {
      title: "Unable to compact context",
      description: "Try again in a moment",
    },
    autoApprovalSettings: {
      title: "Unable to update automatic approval settings",
      description: "Please try again later.",
    },
    contextCompactionStrategy: {
      title: "Unable to update context compaction strategy",
      description: "Try again in a moment",
    },
    contextCompactionRoute: {
      title: "Unable to update context compaction method",
      description: "Try again in a moment",
    },
    remoteControl: {
      loadTitle: "Unable to load remote control settings",
      saveTitle: "Unable to update browser access",
      description: "Please try again later.",
      portInUse: "Port {port} is already in use. Choose another port.",
      passwordTitle: "Unable to save the access password",
      signOutTitle: "Unable to sign out browsers",
    },
    relayRemote: {
      loadTitle: "Unable to load remote control settings",
      saveTitle: "Unable to update remote control",
      pairTitle: "Unable to create a pairing code",
      deviceTitle: "Unable to update this device",
      description: "Please try again later.",
    },
    piProviders: {
      loadTitle: "Unable to load Pi providers",
      saveTitle: "Unable to update Pi providers",
      description: "Please try again later.",
    },
    desktopSwitches: {
      loadTitle: "Unable to load this setting",
      saveTitle: "Unable to update this setting",
      description: "Please try again later.",
    },
    remoteKeepAwake: {
      loadTitle: "Unable to load the keep-awake setting",
      saveTitle: "Unable to update the keep-awake setting",
      description: "Please try again later.",
    },
    wechatRemote: {
      loadTitle: "Unable to load WeChat settings",
      saveTitle: "Unable to update WeChat settings",
      connectTitle: "Unable to connect WeChat",
      codeTitle: "Unable to submit the code",
      disconnectTitle: "Unable to disconnect WeChat",
      description: "Please try again later.",
    },
    quickComposer: {
      title: "Unable to update quick composer settings",
      description: "Please try again later.",
    },
    runInBackground: {
      title: "Unable to update background settings",
      description: "Please try again later.",
    },
    approximateLocation: {
      title: "Unable to update approximate location settings",
      description: "Please try again later.",
    },
    quickComposerShortcutTaken: {
      title: "Shortcut unavailable",
      description:
        "Another app is already using {shortcut}. Quit that app or change its shortcut, then try again.",
    },
    completionSignal: {
      title: "Unable to update completion signal settings",
      description: "Please try again later.",
    },
    attentionNotifications: {
      title: "Unable to update approval and question notification settings",
      description: "Please try again later.",
    },
    diagnosticLogging: {
      title: "Unable to update diagnostic logging settings",
      description: "Please try again later.",
    },
    defaultModel: {
      title: "Unable to update default model",
      description: "Check the model provider and try again",
    },
    utilityModel: {
      title: "Unable to update utility model",
      description: "Check the model provider and try again",
    },
    approvalModel: {
      title: "Unable to update approval model",
      description: "Check the model provider and try again",
    },
    promptRewriteModel: {
      title: "Unable to update prompt optimization model",
      description: "Check the model provider and try again",
    },
    liveTranslationModel: {
      title: "Unable to update live translation model",
      description: "Check the model provider and try again",
    },
    imageModel: {
      title: "Unable to update image model",
      description: "Check the provider sign-in and try again",
    },
    videoModel: {
      title: "Unable to update video model",
      description: "Check the provider sign-in and try again",
    },
    providerDisconnect: {
      title: "Unable to disconnect provider",
      description: "Credentials were not deleted. Try again in a moment",
    },
    webService: {
      title: "Unable to save web search settings",
      description:
        "Check that the system secure credential store is available, then try again",
    },
    userProfile: {
      title: "Unable to save user profile",
      description: "Try again in a moment",
    },
    modelCatalogRefresh: {
      title: "Unable to refresh model catalogs",
      description: "Check your network connection and try again",
    },
    projectList: {
      title: "Unable to load Projects",
      description: "Try again in a moment",
    },
    projectClose: {
      title: "Unable to close Project",
      description: "Try again in a moment",
    },
    projectCreate: {
      title: "Unable to create Project",
      description: "Check the name and folders, then try again",
    },
    projectUpdate: {
      title: "Unable to update Project",
      description: "Check that the selected folders are accessible",
    },
    projectOpen: {
      title: "Unable to open Project",
      description: "The default folder may have moved or become unavailable",
    },
    projectDelete: {
      title: "Unable to delete Project",
      description: "Try again in a moment",
    },
    sessionSearch: {
      title: "Unable to search sessions",
      description: "Try again in a moment",
    },
    sessionResume: {
      title: "Unable to open session",
      description: "The session may have been moved or deleted",
    },
    sessionHistory: {
      title: "Unable to load earlier messages",
      description: "Try again in a moment",
    },
    sessionPrompt: {
      title: "Unable to send message",
      description: "Check model settings and authentication, then try again",
    },
    sessionAbort: {
      title: "Unable to stop response",
      description: "Try again in a moment",
    },
    sessionDelete: {
      title: "Unable to delete conversation",
      description: "Try again in a moment",
    },
    sessionRename: {
      title: "Unable to rename conversation",
      description: "Try again in a moment",
    },
    sessionFork: {
      title: "Unable to fork the conversation",
      description: "No copy was made. Try again.",
    },
    sessionPin: {
      title: "Unable to change the pin",
      description: "Try again in a moment",
    },
    projectFiles: {
      title: "Unable to read files",
      description: "Check that the Project folder is accessible",
    },
  },
  automations: {
    editor: {
      create: "Write a definition",
      edit: "Edit definition",
      newTitle: "New automation",
      editTitle: "Edit “{name}”",
      description:
        "Write the automation's definition as JSON. Saving it here is your approval.",
      definition: "Definition",
      definitionHelp:
        "The same format Pine uses when it writes automations. Check shows what it will do before you save.",
      invalidJson: "The definition must be a JSON object.",
      check: "Check",
      save: "Save",
      saved: "Automation saved",
      dryRun: "Dry run result",
    },
    title: "Automations",
    description:
      "Work Pine does on its own when a time, a file change or a website update calls for it. Ask Pine in a conversation to set one up.",
    backgroundNotice:
      "Automations only run while Pine is open. Turn on running in the background in Preferences to keep them going after you close the window.",
    started: "Run started",
    enabled: "Enabled",
    runNow: "Run now",
    instructions: "Instructions",
    orchestrator: "Tell the Orchestrator",
    orchestratorDescription:
      "After each run, the Orchestrator hears how it went and lets you know when it matters.",
    refresh: "Refresh",
    showNothingRuns: "Show runs with nothing new",
    markAllRead: "Mark all as read",
    unread: "Unread",
    noRuns: "No activity yet",
    empty: "No automations yet",
    emptyHint:
      "Describe what you want done in a conversation, for example “every weekday at 9, summarize new files in Reports”.",
    next: "next {time}",
    deleteTitle: "Delete this automation?",
    deleteDescription:
      "“{name}” and its run history will be deleted. Files it created stay where they are.",
    tabs: {
      activity: "Activity",
      automations: "Automations",
      secrets: "Secrets",
    },
    status: {
      running: "Running",
      findings: "Found something",
      nothing: "Nothing new",
      failed: "Failed",
      interrupted: "Interrupted",
      skipped: "Skipped",
    },
    state: {
      active: "On",
      disabled: "Off",
      paused: "Paused",
    },
    trigger: {
      schedule: "Schedule",
      folder: "Folder change",
      system: "System event",
      script: "Website or feed check",
      manual: "Manual",
      batch: "Several triggers",
    },
    pause: {
      failures: "Paused after {count} failed runs in a row.",
      "script-failures":
        "Paused after the check failed {count} times in a row.",
      permission: "Paused: the project no longer allows it ({detail}).",
      secret: "Paused: secret {secret} was deleted.",
    },
    run: {
      noSession:
        "This run has no conversation: it stopped before the agent started.",
    },
    secrets: {
      description:
        "Values automations can use, such as API tokens. They are encrypted on this computer, given only to the automations that name them, and hidden from what the agent reads.",
      noValue: "No value",
      usedBy: "used by {names}",
      setValue: "Set value",
      name: "Name",
      descriptionLabel: "Description",
      value: "Value",
      short:
        "Values shorter than {count} characters can’t be hidden reliably in results.",
      add: "Add secret",
      desktopOnly: "Secrets can only be changed in Pine on this computer.",
    },
    approval: {
      title: {
        create: "New automation",
        update: "Change automation",
        enable: "Turn on automation",
        delete: "Delete automation",
      },
      description:
        "Requested by the agent in {project}. It runs unattended within the permissions below.",
      explanationNote:
        "Summary written by the approval model. The details below are what counts.",
      showScript: "Show check script",
      hideScript: "Hide check script",
      reject: "Reject",
      approve: {
        create: "Approve",
        update: "Approve change",
        enable: "Turn on",
        delete: "Delete",
      },
      viaWeChat: "Requested from WeChat",
      desktopOnly: "Approve this in Pine on the computer that runs it.",
    },
    warnings: {
      "script-read-and-network":
        "Its check script can read your files and reach the internet.",
      "secret-network": "It sends a saved secret to the internet.",
      "folder-overlaps-write": "It writes to the folder it watches.",
      "after-external-content":
        "The agent proposed this after reading web or tool content.",
      "privileged-tools":
        "It may use a shell outside the sandbox (each call is reviewed).",
      networkExecution: "Commands it runs can reach {hosts}.",
      mcpOutsideSandbox:
        "Its MCP servers ({servers}) run outside the sandbox with their own access to files and the internet; only the listed tools can be called.",
    },
    facts: {
      missing: "missing",
      localTime: "local time",
      schedule: "{rule} ({zone})",
      folder: "{events} in {folder} matching {include}",
      change: {
        added: "Added",
        changed: "Changed",
        removed: "Removed",
      },
      system: {
        resume: "When the computer wakes",
        unlock: "When the screen is unlocked",
        "app-start": "When Pine starts",
        idle: "After {minutes} minutes idle",
      },
      window: "between {from} and {to}",
      oncePer: {
        day: "once a day",
        week: "once a week",
      },
      script: "Checks every {every}, contacting {hosts}",
      none: "none",
      manual: "Only when started by hand",
      triggers: "Runs",
      read: "Reads",
      write: "Writes",
      network: "Internet",
      tools: "Tools",
      secrets: "Secrets",
      skills: "Skills",
      outputs: "Results go to",
      limits: "Limits",
      limitValues: "at most {runs} runs a day, {minutes} minutes each",
      changed: "changed",
      mcp: "MCP",
      model: "Model",
      thinking: "thinking {level}",
      defaultModel: "your default model",
    },
  },
  onboarding: {
    welcome: "Welcome",
    steps: {
      model: "Model",
      octavo: "Octavo",
      you: "About you",
      work: "How Pine works",
      start: "Start",
    },
    skip: "Skip",
    model: {
      title: "Connect a model",
      description:
        "Pine works with the AI models you choose. Take whichever way suits you; you can add the other any time.",
      accountTitle: "Aldine Account",
      accountDescription:
        "Sign in to use Octavo's models and web search without a key.",
      signedInAs: "Signed in as {name}. Octavo's models are ready.",
      modelsPending: "You are signed in. Octavo's models have not arrived yet.",
      loadModels: "Load models",
      ownTitle: "My own subscription or API key",
      ownDescription:
        "Sign in with a subscription you already have, such as ChatGPT, or enter an API key from a model provider.",
      connectedTo: "Connected to {providers}.",
      ownAction: "Connect",
      noneChosen: "None chosen yet",
    },
    octavo: {
      applying: "Applying Octavo's optimized setup",
      title: "Octavo's optimized setup is on",
      description:
        "You're signed in, so Pine now uses the Octavo models below for this work. You can change each one later in Settings › Models.",
      useOwn: "I'll use my own settings later",
      retry: "Try again",
      undoFailed: "Couldn't bring back every earlier setting",
    },
    you: {
      title: "How should Pine talk with you?",
      description:
        "Pine keeps this in mind when it talks and works with you. You can change it later in Settings › User profile.",
    },
    work: {
      title: "Choose how Pine works",
      description:
        "Start with what sounds right. You can change all of it later.",
      approvalLabel: "When Pine asks you first",
      recommended: "Recommended",
      approvalNote:
        "This applies to the conversation you start now. Later ones begin with Auto Approve, and you can switch any time below the text box.",
    },
    start: {
      title: "Start a conversation",
      description: "Pick a place to begin, then tell Pine what you want done.",
      projectTitle: "Create a project",
      projectDescription: "Let Pine work in the folders you choose.",
      projectAction: "Create",
      chatTitle: "Start without a folder",
      chatDescription:
        "Ask a question or hand over a task right away. You can choose a folder later.",
      chatAction: "Start",
    },
    confirm: {
      modelTitle: "Check your models",
      modelDescription:
        "Pine is already connected to a model. Keep it as it is, or add another way.",
      youTitle: "Check how Pine talks with you",
      youDescription:
        "These are your current choices. You can change them here, or later in Settings.",
    },
    hint: {
      text: "Connect a model to start talking with Pine.",
      action: "Connect a model",
    },
    reopen: {
      title: "Set up Pine",
      description:
        "Connect a model, choose how Pine works and start a conversation.",
    },
  },
  help: {
    previous: "Previous",
    next: "Next",
    done: "Done",
    stepOf: "Step {current} of {total}",
    goToStep: "Go to step {step}",
    tip: "Tip",
    caution: "Note",
    approvalModesGuide: "How approval modes work",
    contextWindowGuide: "How context works",
    modelsGuide: "How models work",
    reasoningEffortGuide: "How reasoning effort works",
    projectFoldersGuide: "How folder access works",
    learnWhy: "Learn why",
    whyBlocked: "Why was this blocked?",
    automationsGuide: "How automations work",
    skillsGuide: "How Skills work",
    mcpGuide: "How MCP servers work",
    memoryGuide: "How memory works",
    hintShowGuide: "Show me",
    hintDismiss: "Got it",
    hints: {
      approvalCard: "First approval? See when Pine asks you, and why.",
      compaction:
        "Pine just compacted the context: earlier messages became a summary, and the full history is still kept.",
      artifacts:
        "Files Pine delivers land here. They can be grouped, keep their versions and drag straight out.",
      subSessions:
        "Sub-sessions work in parallel and tell their parent when they're done.",
      automationRun:
        "This is an automation run: Pine did this work on its own.",
      memorySaved: "Pine saved a note it can use in later conversations.",
      stopped: "Stopped. Changes so far are kept; just say what's next.",
      steering:
        "Pine picks this up after its current step, or press Enter again to send it now.",
      skillUsed: "Pine used a Skill and follows its instructions.",
      mcpUsed: "Pine used an outside tool through an MCP server.",
    },
    firstUseHints: "One-time tips",
    firstUseHintsDescription: "A short tip the first time you meet a feature.",
    firstUseHintsReset: "Show again",
    guides: "Guides",
    guidesDescription:
      "Short illustrated guides to what Pine can do and how to get the most from it.",
    groups: {
      start: "Getting started",
      work: "Working with Pine",
      extend: "Extending Pine",
      settings: "Settings explained",
    },
  },
} as const;
