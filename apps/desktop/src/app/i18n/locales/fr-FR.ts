export default {
  common: {
    manageWithPine: "Gérer avec Pine",
    back: "Retour",
    downloadFile: "Télécharger le fichier",
    cancel: "Annuler",
    close: "Fermer",
    delete: "Supprimer",
    edit: "Modifier",
    done: "Terminé",
    help: "Aide",
    save: "Enregistrer",
    saving: "Enregistrement",
  },
  intelligentUi: {
    sendUnavailable: "Cette réponse ne peut pas envoyer de messages ici.",
    carousel: {
      previous: "Précédent",
      next: "Suivant",
    },
    image: {
      unsupported:
        "Ce chemin d’image n’est pas pris en charge : utilisez un chemin absolu, ~/…, un chemin dans le dossier du projet ou une adresse web",
      denied: "Ce fichier est en dehors des dossiers du projet",
      missing: "Fichier image introuvable",
      failed: "Impossible de charger l’image",
    },
    datePicker: {
      placeholder: "Choisir une date",
    },
    timer: {
      start: "Démarrer",
      pause: "Pause",
      reset: "Réinitialiser",
    },
    flashcard: {
      flip: "Cliquez pour retourner",
      showFront: "Afficher le recto",
      showBack: "Afficher le verso",
    },
    rules: {
      required: "Obligatoire",
      email: "Saisissez une adresse e-mail valide",
      url: "Saisissez une URL valide",
      numeric: "Saisissez un nombre",
      min: "Doit être au moins {arg}",
      max: "Doit être au plus {arg}",
      minLength: "Au moins {arg} caractères",
      maxLength: "Au plus {arg} caractères",
      pattern: "Ne correspond pas au format attendu",
    },
  },
  markdown: {
    copyCode: "Copier le code",
    copyCodeFailed: "Impossible de copier le code",
    imageLoadFailed: "Échec du chargement de l'image",
    externalLinkTitle: "Ouvrir le lien externe ?",
    externalLinkDescription:
      "Après confirmation, cette URL s'ouvrira dans votre navigateur par défaut :",
    openExternalLink: "Ouvrir le lien",
    externalLinkOpenFailed:
      "Impossible d'ouvrir le lien dans votre navigateur.",
    fileLinkOpenFailed:
      "Impossible d’ouvrir ce fichier. Il se trouve peut-être en dehors des dossiers du projet.",
    imageViewer: {
      open: "Agrandir {name}",
      untitled: "Image",
      description:
        "Image agrandie. Utilisez la barre d’outils ou ⌘ ou Ctrl + défilement pour zoomer, les touches fléchées pour changer d’image, et Échap ou un clic en dehors de l’image pour fermer.",
      close: "Fermer l’image",
      controls: "Commandes de l’image",
      previous: "Image précédente",
      next: "Image suivante",
      position: "{index} / {count}",
      fit: "Ajuster à la fenêtre",
    },
    table: {
      rows: "{total} lignes",
      export: "Exporter",
      exportCsv: "CSV (.csv)",
      exportExcel: "Excel (.xlsx)",
      exportJpg: "Image (.jpg)",
      exportSuccess: "Tableau exporté",
      exportFailedTitle: "Impossible d’exporter le tableau",
      exportFailedDescription:
        "Réessayez ou enregistrez-le à un autre emplacement.",
      exportTooLarge:
        "Le tableau est trop grand pour une seule image. Exportez-le en CSV ou Excel.",
      search: "Rechercher des lignes",
      matches: "{count} lignes sur {total}",
      sortBy: "Trier par {column}",
      noMatches: "Aucune ligne ne correspond à votre recherche.",
    },
  },
  sync: {
    indicator: {
      conflict: "Fichiers en conflit : {count}",
      full: "Espace cloud plein",
      locked: "Déverrouillez pour synchroniser",
      settings: "Choisir les réglages à utiliser",
      syncing: "Synchronisation",
    },
    problem: {
      "key-untrusted": "Confirmez la clé",
      "cloud-deleted": "La copie du cloud a été supprimée",
      "many-deletions": "Suppression à confirmer",
      "folder-missing": "Dossier du projet introuvable",
      failed: "Problème de synchronisation",
      "needs-plan": "Votre forfait ne synchronise pas les projets",
    },
    problemDetail: {
      "key-untrusted":
        "La clé du compte n’est pas celle que cet appareil connaît. Pine n’envoie rien avant votre confirmation.",
      "cloud-deleted":
        "Elle a été supprimée sur un autre appareil. Les fichiers de cet appareil sont toujours là. Vous pouvez arrêter la synchronisation, puis la réactiver.",
      "many-deletions":
        "De nombreux fichiers allaient être supprimés d’un coup, Pine s’est donc arrêté. Continuez si c’était voulu, sinon récupérez les fichiers.",
      "folder-missing":
        "Le dossier a peut-être été déplacé ou renommé, ou son disque n’est pas connecté. La synchronisation reprendra à son retour ; les fichiers du cloud sont intacts.",
      failed:
        "Pine réessaie automatiquement. Vos fichiers ne sont pas affectés.",
      "needs-plan":
        "Les nouvelles modifications ne sont pas envoyées. Ce qui est déjà dans le cloud peut toujours être téléchargé et supprimé.",
    },
    cloud: {
      projects:
        "Tous les projets que vous synchronisez peuvent être ouverts ici. Leurs fichiers se téléchargent la première fois.",
      here: "Téléchargé",
      download: "Télécharger",
      notHere: "Pas encore téléchargé",
      openTitle: "Ouvrir « {name} » et télécharger ses fichiers",
      unlockNotice:
        "Une fois déverrouillé, le service qui exécute Pine Cloud peut lire vos projets et vos réglages.",
      privateOn:
        "Le mode privé est activé et cette machine est déverrouillée : le service qui exécute Pine Cloud peut donc lire vos projets et vos réglages. Le mode privé se gère sur vos propres appareils.",
      privateOff: "Le mode privé peut être activé sur l’un de vos appareils.",
      downloading: "Téléchargement des fichiers du projet.",
      downloadingAmount:
        "Téléchargement des fichiers du projet : {done} sur {total}.",
      checking: "Récupération des derniers fichiers du projet.",
      startsAfter: "Votre message démarrera dès qu’ils seront là.",
      messageProblem: {
        asleep:
          "Pine Cloud s’est mis en veille avant de traiter votre message. Renvoyez-le.",
        locked:
          "Pine Cloud est verrouillé. Déverrouillez-le dans Réglages › Synchronisation, puis renvoyez le message.",
        files:
          "Les fichiers du projet n’ont pas pu être téléchargés. Renvoyez le message pour réessayer.",
      },
    },
    requestProblem: {
      "no-key":
        "Le compte n’a pas encore de clé de chiffrement. Activez d’abord la synchronisation sur l’un de vos appareils.",
      "key-untrusted":
        "Confirmez d’abord la clé du compte dans Réglages › Synchronisation.",
      unfinished:
        "Le contenu du cloud est encore en cours de rechiffrement. Réessayez ensuite.",
      "signed-out": "Connectez-vous d’abord à Aldine Account.",
      offline:
        "Le service de synchronisation est injoignable. Vérifiez votre connexion et réessayez.",
      locked:
        "Déverrouillez d’abord cet appareil dans Réglages › Synchronisation.",
      full: "L’espace cloud est insuffisant. Supprimez des projets du cloud et réessayez.",
      "not-allowed":
        "La synchronisation n’est pas encore disponible pour ce compte.",
      "wrong-code": "Ce code est incorrect. Vérifiez-le et réessayez.",
      failed: "Cela n’a pas fonctionné. Réessayez dans un instant.",
      "needs-plan":
        "Votre forfait Octavo n’inclut pas la synchronisation des projets et des conversations.",
      "plan-to-move":
        "Votre forfait ne conserve aucun projet : ceux du cloud ne peuvent pas passer à une nouvelle clé. Supprimez-les d’abord du cloud ou passez à un forfait supérieur.",
    },
    details: {
      settingsDescription:
        "Les réglages de votre compte diffèrent de ceux de cet appareil. La synchronisation commence une fois votre choix fait.",
      settingsDecline: "Ne pas synchroniser",
      settingsChoose: "Choisir",
      review: "Examiner",
      title: "Synchronisation",
      description: "Ce qui demande votre attention et ce qui se synchronise.",
      quiet: "Tout est synchronisé",
      openSettings: "Réglages de synchronisation",
      settingsProblem: "Les réglages n’ont pas été synchronisés",
      moreRoom: "Le forfait {plan} offre plus d’espace.",
      fullDescription:
        "Les nouvelles modifications ne sont pas envoyées pour l’instant ; les fichiers de cet appareil ne sont pas affectés. Pour continuer, supprimez des projets du cloud ou cessez de synchroniser les gros fichiers.",
      manage: "Gérer",
      progress: "{done} sur {total}",
    },
    phase: {
      idle: "Synchronisé",
      scanning: "Vérification des fichiers",
      syncing: "Synchronisation",
      waiting: "Synchronisation dès que l’agent fait une pause",
      newKeyHere: "Passage à la nouvelle clé, puis synchronisation",
      newKeyElsewhere:
        "Un autre appareil change la clé ; synchronisation ensuite",
      paused: "En pause",
      offline: "Hors ligne, reprise à la connexion",
      locked: "Verrouillé",
      full: "Espace cloud plein",
      error: "Problème de synchronisation",
    },
    project: {
      makeCloud: "Convertir en projet cloud",
      manageCloud: "Gérer la synchronisation cloud",
      label: "Synchronisation cloud",
      off: "Utilisez aussi les fichiers de ce projet sur vos autres appareils.",
      setUp: "Configurer",
      setUpTitle: "Synchroniser « {name} »",
      setUpDescription:
        "Voyez ce qui sera envoyé avant de commencer. Les fichiers sont chiffrés sur cet appareil, puis envoyés sur votre compte.",
      setUpSyncedDescription:
        "Voyez ce qui sera envoyé avant de commencer. Les conversations du projet sont aussi envoyées et occupent de l’espace dans le cloud, pour que vos autres appareils les affichent. Tout est d’abord chiffré sur cet appareil.",
      upload: "À envoyer",
      stays: "Reste sur cet appareil",
      amount: "Fichiers : {count} · {size}",
      allSynced: "Tous les fichiers sont synchronisés",
      skippedTitle: "Fichiers non synchronisés",
      skippedDescription:
        "Activez un interrupteur pour synchroniser aussi cet élément.",
      syncItem: "Synchroniser « {name} »",
      more: "{count} de plus",
      notEnough:
        "Il ne reste que {size} dans le cloud, pas assez pour tous les fichiers.",
      start: "Démarrer",
      tryAgain: "Réessayer",
      manageTitle: "Synchronisation de « {name} »",
      manageDescription:
        "Les appareils connectés au même compte peuvent ajouter ce projet dans Réglages › Synchronisation.",
      elsewhere: "Seulement sur d’autres appareils",
      elsewhereOn: "Seulement sur « {device} »",
      stop: "Arrêter la synchronisation",
      stopTitle: "Arrêter de synchroniser « {name} » ?",
      stopDescription:
        "Les fichiers de cet appareil restent. Gardez la copie du cloud et vos autres appareils continuent, ou supprimez-la aussi et tous s’arrêtent.",
      stopOnly: "Arrêter, garder la copie",
      stopAndDelete: "Arrêter et supprimer la copie",
      allowDeletions: "Poursuivre la suppression",
      restoreFiles: "Récupérer les fichiers",
      planTitle: "Synchronisation des projets et des conversations",
    },
    reason: {
      rebuildable:
        "Peuvent être recréés : dépendances, caches et résultats de build",
      temporary: "Fichiers système et temporaires",
      secret: "Peuvent contenir des mots de passe ou des clés",
      large: "Fichiers très volumineux",
      project: "Le projet indique lui-même qu’il est inutile de les garder",
      chosen: "Vous avez choisi de ne pas les synchroniser",
      unsupported: "Liens et fichiers spéciaux, impossibles à synchroniser",
      unreadable: "Illisibles pour l’instant ; Pine réessaiera",
      always: "Vous avez choisi de les synchroniser",
    },
    conflict: {
      title: "Fichiers en conflit",
      both: "Cet appareil et « {device} » l’ont tous deux modifié. Les deux versions sont dans le dossier.",
      deletedHere:
        "Vous l’avez supprimé sur cet appareil, mais « {device} » l’a modifié.",
      deletedThere:
        "« {device} » l’a supprimé, mais vous l’avez modifié sur cet appareil.",
      otherDevice: "un autre appareil",
      merge: "Laisser l’agent fusionner",
      merging: "L’agent fusionne ce fichier dans une nouvelle conversation",
      keepThis: "Garder celle de cet appareil",
      keepOther: "Garder l’autre",
      keepBoth: "Garder les deux",
      keepFile: "Garder le fichier",
      deleteFile: "Supprimer le fichier",
    },
    files: {
      synced: "Synchronisé",
      notSynced: "Non synchronisé",
      conflict: "En conflit",
      always: "Toujours synchroniser",
      never: "Ne pas synchroniser",
    },
  },
  updater: {
    available: "Une nouvelle version de Pine est disponible",
    title: "Mettre à jour Pine ?",
    description:
      "Pine {version} est disponible. Consultez les changements avant de mettre à jour.",
    download: "Télécharger la mise à jour",
    downloading: "Téléchargement de la mise à jour",
    background: "Télécharger en arrière-plan",
    preparing: "Préparation de la mise à jour",
    ready:
      "La mise à jour est prête. Pine va redémarrer pour terminer l'installation.",
    readyShort: "Mise à jour prête",
    restart: "Redémarrer et installer",
    installing: "Lancement de l'installateur",
    later: "Plus tard",
    failed: "Impossible d'installer la mise à jour.",
    keptDownload:
      "La partie déjà téléchargée est conservée ; un nouvel essai reprendra là où il s'est arrêté.",
    downloadFailed: "Impossible de télécharger la mise à jour.",
    updatedTitle: "Pine est passé à la version {version}",
    updatedDescription: "Voici ce que cette mise à jour a changé.",
  },
  preferences: {
    remoteControl: {
      browserAccess: "Accès par navigateur",
      browserAccessDescription:
        "Utilisez Pine depuis un navigateur. Pine doit rester en cours d'exécution.",
      browserAccessNeedsPassword:
        "Définissez un mot de passe d'accès pour l'activer.",
      browserAccessRunning: "En cours d'exécution sur {address}.",
      password: "Mot de passe d'accès",
      passwordSet: "Les navigateurs se connectent avec ce mot de passe.",
      passwordNotSet: "Aucun mot de passe défini pour le moment.",
      setPassword: "Définir le mot de passe",
      changePassword: "Changer le mot de passe",
      passwordDialogDescription:
        "Toute personne connaissant ce mot de passe peut contrôler Pine depuis un navigateur ; utilisez-en un que vous n'employez nulle part ailleurs.",
      newPassword: "Nouveau mot de passe",
      confirmPassword: "Confirmer le mot de passe",
      passwordTooShort: "Utilisez au moins {min} caractères.",
      passwordMismatch: "Les mots de passe ne correspondent pas.",
      changePasswordSignsOut: "Le modifier déconnecte tous les navigateurs.",
      passwordSaved: "Mot de passe d'accès enregistré",
      requirePassword: "Exiger un mot de passe",
      requirePasswordDescription:
        "Les navigateurs doivent saisir le mot de passe d'accès avant d'utiliser Pine.",
      requirePasswordOff:
        "Désactivé. Toute personne pouvant joindre cette adresse contrôle Pine sans se connecter.",
      disablePasswordTitle: "Désactiver le mot de passe ?",
      disablePasswordDescription:
        "Ne le faites que si un élément placé devant Pine, comme Cloudflare Access, authentifie déjà les utilisateurs.",
      disablePasswordRiskControl:
        "Toute personne atteignant l'adresse de Pine peut lire vos projets, lancer des agents et exécuter des commandes sur cet ordinateur.",
      disablePasswordRiskLocal:
        "Tout programme ou utilisateur de cet ordinateur peut ouvrir 127.0.0.1 et faire de même.",
      disablePasswordRiskLan:
        "Avec l'accès LAN activé, tout appareil du même réseau peut faire de même.",
      disablePasswordAction: "Désactiver le mot de passe",
      rememberFor: "Rester connecté",
      rememberForDescription:
        "Durée pendant laquelle un navigateur reste connecté après la saisie du mot de passe.",
      remember: {
        session: "Jusqu'à la fermeture du navigateur",
        "1d": "1 jour",
        "7d": "7 jours",
        "30d": "30 jours",
      },
      lan: "Autoriser l'accès LAN",
      lanDescription:
        "Les autres appareils de votre réseau peuvent ouvrir Pine. Le trafic est en HTTP non chiffré : n'utilisez que des réseaux de confiance.",
      lanWithoutPassword:
        "Le mot de passe est désactivé : une fois cette option activée, n'importe quel appareil du même réseau pourra contrôler Pine et exécuter des commandes sur cet ordinateur sans se connecter.",
      publicOrigin: "Adresse publique",
      publicOriginDescription:
        "Si un proxy inverse ou un tunnel tel que Cloudflare Tunnel sert Pine, saisissez son adresse.",
      invalidPublicOrigin:
        "Saisissez une adresse comme https://pine.example.com, sans chemin.",
      port: "Port",
      portDescription: "Après l'avoir modifié, rouvrez le lien d'accès.",
      invalidPort: "Utilisez un port compris entre {min} et {max}.",
      accessLink: "Lien d'accès",
      accessLinkDescription: "Ouvre Pine sur 127.0.0.1 depuis cet ordinateur.",
      copyLink: "Copier le lien",
      linkCopied: "Lien d'accès copié",
      open: "Ouvrir dans le navigateur",
      signOut: "Navigateurs connectés",
      signOutDescription: "Chaque navigateur devra ressaisir le mot de passe.",
      signOutAction: "Tout déconnecter",
      signedOut: "Tous les navigateurs ont été déconnectés",
    },
    relayRemote: {
      title: "Contrôle à distance via {brand}",
      description:
        "Associez n'importe quel appareil par code QR ou par lien. Sans redirection de ports, chiffré de bout en bout.",
      needsWebAccess:
        "Les autres appareils se connectent via l'accès par navigateur. Activez d'abord « Accès par navigateur » ci-dessous.",
      accountTitle: "Connectez-vous à Aldine Account pour l'utiliser",
      accountDescription:
        "Le contrôle à distance via Aldine nécessite un compte Aldine Account. Aucun forfait n'est nécessaire.",
      accountPausedDescription:
        "Le contrôle à distance via Aldine nécessite un compte Aldine Account. Aucun forfait n'est nécessaire. Il se réactivera automatiquement après la connexion et vos appareils resteront associés.",
      takenOutTitle: "Cet ordinateur a été retiré de vos appareils",
      takenOutDescription:
        "Le contrôle à distance a été désactivé, et les appareils qui pouvaient se connecter doivent être autorisés de nouveau. Activez-le pour ajouter de nouveau cet ordinateur.",
      outdatedTitle: "Le contrôle à distance est en pause",
      outdatedDescription:
        "Pine {version} sur cet ordinateur est en retard sur la page de contrôle à distance ({page}) ; les autres appareils ne peuvent donc pas se connecter via Aldine pour le moment. Il se réactivera automatiquement après la mise à jour de Pine.",
      updatePine: "Mettre à jour Pine",
      pair: "Associer un appareil",
      pairTitle: "Associer un appareil",
      pairDescription:
        "Scannez le code avec l'appareil photo de l'appareil, ou ouvrez le lien d'association dans son navigateur. Cet ordinateur vous demandera de confirmer.",
      pairBrowserHint:
        "Utilisez de préférence le scanner QR du système (généralement l’appareil photo) et le navigateur natif. Si Pine Remote est sur votre écran d’accueil, scannez depuis cette app pour y enregistrer l’ordinateur.",
      pairExpires: "Le code et le lien expirent dans {time}.",
      pairExpired: "Le code a expiré.",
      pairAgain: "Nouveau code",
      fingerprint: "Empreinte de cet ordinateur : {fingerprint}",
      pairLink: "Lien d'association",
      copyPairLink: "Copier le lien d'association",
      pairLinkCopied: "Lien d'association copié",
      devices: "Appareils associés",
      noDevices: "Aucun appareil n'est encore associé.",
      online: "En ligne",
      pairedAt: "Associé le {date}",
      lastSeenAt: "Dernière connexion {date}",
      rename: "Renommer",
      renameTitle: "Renommer l'appareil",
      deviceName: "Nom",
      remove: "Retirer",
      removeTitle: "Retirer « {name} » ?",
      removeDescription:
        "Cet appareil est déconnecté immédiatement et devra être de nouveau associé pour se reconnecter.",
    },
    octavo: {
      keyGroup: "Clé",
      keyUnnamed: "Clé Octavo",
      keyUnused:
        "Pine n’utilise plus cette clé. Elle est toujours enregistrée sur cet ordinateur.",
      removeKey: "Supprimer la clé",
      removeKeyTitle: "Supprimer la clé Octavo enregistrée ?",
      removeKeyDescription:
        "La clé sera supprimée de cet ordinateur. Cette action est irréversible.",
      moveToAccount: {
        title: "Octavo s’utilise désormais avec un Aldine Account",
        description:
          "Pine ne se connecte plus à Octavo avec une clé : celle que vous aviez enregistrée n’est plus utilisée. Connectez-vous à Aldine Account pour continuer à utiliser les modèles d’Octavo.",
        details:
          "Vos conversations sont toujours là. Celles qui utilisaient la clé continuent avec un autre modèle : vérifiez-le d’abord dans le menu des modèles. L’ancienne clé reste sur cet ordinateur jusqu’à ce que vous la supprimiez dans Réglages › Octavo.",
      },
      usedOfProjected: "{used} utilisés, {projected} prévus à ce stade",
      resetsOn: "Réinit. : {date}",
      every: "tous les {period}",
      window: "Fenêtre : {period}",
      modelsGroup: "Modèles disponibles",
      noModels:
        "Aucun modèle pour l’instant. Actualisez le catalogue dans Réglages › Modèles.",
      refresh: "Actualiser",
      updatedAt: "Mis à jour à {time}",
    },
    aldineAccount: {
      provider: "Octavo (Aldine Account)",
      notSignedIn: "Non connecté",
      signingInShort: "Connexion…",
      signInQuestion: "Se connecter à Aldine Account ?",
      signInQuestionDescription:
        "Pine ouvre votre navigateur pour la connexion. Vous pourrez ensuite utiliser les modèles et la recherche web d’Octavo sans clé.",
      usedShort: "{percent} utilisés",
      creditsShort: "Sur crédits",
      usageCard: {
        projected: "Prévu à ce stade",
        reset: "Prochaine réinit.",
      },
      name: "Aldine Account",
      description:
        "Connectez-vous pour utiliser les modèles et la recherche web d’Octavo avec un forfait. Aucune clé n’est nécessaire.",
      signIn: "Se connecter",
      signingIn: "Terminez la connexion dans votre navigateur.",
      signInOnComputer: "Connectez-vous sur l’ordinateur qui exécute Pine.",
      signOut: "Se déconnecter",
      signedOutOffline: "Déconnecté sur cet ordinateur",
      signedOutOfflineDescription:
        "Aldine Account était injoignable : la connexion y reste ouverte. Vous pouvez y mettre fin sur la page du compte.",
      manageAccount: "Gérer le compte",
      plan: "Forfait",
      choose: "Choisir {plan}",
      upgrade: "Passer à {plan}",
      switchTo: "Revenir à {plan}",
      stayOn: "Rester sur {plan}",
      resume: "Reprendre l’abonnement",
      currentPlan: "Forfait actuel",
      startsOn: "À partir du {date}",
      perMonth: "{price} / mois",
      fullPrice: "Prix normal : {price}",
      firstMonthOnly: "Le premier mois seulement, puis {price}",
      firstMonthsOnly: "Les {count} premiers mois seulement, puis {price}",
      basicUsage: "Utilisation hebdomadaire de base",
      timesFree: "{count} fois l’utilisation de Free",
      valueNote:
        "Aux prix officiels des modèles de chat, un forfait payant utilisé en entier pour des conversations vaut bien plus que son prix.",
      priceNote:
        "Les forfaits payants se renouvellent chaque mois et sont résiliables à tout moment. La devise et les taxes dépendent de votre pays et sont indiquées au moment du paiement.",
      changesOn: "Passage à {plan} le {date}.",
      updating:
        "Votre forfait est en cours de mise à jour. Cela peut prendre une minute.",
      pay: "Payer {amount}",
      chargedNow:
        "{amount} sont débités maintenant sur votre moyen de paiement enregistré, taxes comprises.",
      notCharged: "Rien n’est débité maintenant.",
      effect: {
        upgrade:
          "C’est la différence pour le reste du mois. Le quota de cette semaine augmente pour les jours restants et se réinitialise toujours à la même date. Dès la semaine prochaine, vous disposez de tout le quota de {plan}.",
        switchTo:
          "Vous gardez {current} jusqu’au prochain renouvellement. Votre forfait sera ensuite {plan}.",
        stayOn:
          "Le passage à {next} est annulé et votre forfait continue de se renouveler en {plan}.",
        resume:
          "Votre abonnement reprend et se renouvelle à nouveau automatiquement, en {plan} à partir du {date}.",
      },
      manageSubscription: "Gérer l’abonnement",
      renewsOn: "Renouvellement le {date}.",
      endsOn: "Se termine le {date}. Votre forfait sera ensuite Free.",
      pastDue:
        "Le dernier paiement a échoué. Mettez à jour le moyen de paiement pour conserver votre forfait.",
      restorePaid:
        "Votre forfait payant n’est pas actif pour le moment. Rétablissez-le dans « Gérer l’abonnement ».",
      paused: "L’abonnement est suspendu.",
      month: "Quota mensuel",
      week: "Quota hebdomadaire",
      used: "{percent} utilisés",
      limitReached: "Ce quota est épuisé.",
      credits: "Crédits d’utilisation",
      creditsLeft: "Crédits restants",
      creditsLeftCount: "Crédits restants : {count}",
      creditsExpiring: "Prochaine expiration : {count} le {date}",
      creditsNote:
        "Achat unique, sans abonnement. Ils sont utilisés une fois votre quota épuisé et expirent un an après l’achat. La devise et les taxes dépendent de votre pays et sont indiquées au moment du paiement.",
      creditPack: "{count} crédits",
      buy: "Acheter",
      buyPack: "Acheter {count} crédits",
      creditsInUse: "Crédits en cours d’utilisation.",
      testModels: "Modèles de test",
      oneTimeLimit: "Limite unique, sans réinitialisation",
      testModelsDescription:
        "Modèles à l’essai, ouverts à votre compte. Chacun a sa propre limite et n’utilise ni votre forfait ni vos crédits.",
      breakdown: "Répartition de l’utilisation",
      usageKind: {
        chat: "Conversations",
        image: "Images",
        video: "Vidéos",
        decisions: "Decisions",
        search: "Recherche web",
        extract: "Lecture de pages web",
        transcription: "Transcription en direct",
        other: "Autres",
      },
      pageDone: "Vous êtes connecté",
      pageDoneDescription: "Vous pouvez fermer cette page et revenir à Pine.",
      pageFailed: "Connexion non effectuée",
      pageFailedDescription: "Revenez à Pine et connectez-vous à nouveau.",
      trial: {
        badge: "Essai",
        active:
          "Essai jusqu’au {date}. Votre forfait sera ensuite Free, sans aucun prélèvement.",
        available:
          "Vous pouvez essayer {plan} pendant {days} jours. L’essai commence avec votre premier message à Octavo, au plus tard le {date}.",
        review:
          "Votre essai doit d’abord être confirmé. Vous n’avez rien à faire.",
        allowanceEnds: "Se termine avec l’essai le {date}",
        endsNow:
          "Votre essai se termine dès que vous vous abonnez, et les jours restants ne sont pas ajoutés. L’abonnement est payé immédiatement.",
        isLost:
          "Votre essai n’a pas encore commencé. Une fois abonné, vous ne pourrez plus l’utiliser. L’abonnement est payé immédiatement.",
        continue: "Continuer vers le paiement",
      },
      referrals: {
        title: "Inviter des amis",
        limited: "Durée limitée",
        fullRules: "Lire toutes les règles",
        link: "Lien d’invitation",
        create: "Créer un lien d’invitation",
        copy: "Copier le lien",
        copied: "Lien d’invitation copié",
        linkOff:
          "Ce lien ne fonctionne pas pour le moment. Ne le partagez pas pour l’instant.",
        stopped:
          "Les nouvelles invitations ne sont pas acceptées pour le moment. Les essais commencés par vos amis et ce que vous avez gagné restent acquis.",
        given: "Crédits reçus",
        pending: "Crédits à venir",
        places: "Récompenses d’utilisation restantes",
        placesReset: "Toutes seront à nouveau disponibles le {date}.",
        noPlaces:
          "Votre lien fonctionne toujours, et vos amis reçoivent toujours leur essai.",
        friend: "Ami {number}",
        showAll: "Tout afficher ({count})",
        privacy:
          "Vos amis apparaissent uniquement sous forme de numéros. Vous ne voyez ni leur nom, ni leur adresse, ni leur compte.",
        state: {
          joined: "Inscrit, essai non commencé",
          expired: "Essai non commencé à temps",
          trial: "Essaie Octavo",
          missed: "N’a pas utilisé Octavo assez de jours",
          used: "A utilisé Octavo",
          paid: "S’est abonné",
          done: "Terminé",
          refunded: "Le paiement a été remboursé",
          review: "En cours de vérification",
        },
        step: { used: "Utilisation", paid: "Abonnement" },
        reward: {
          granted: "{credits} reçus, valables jusqu’au {date}",
          grantedNoDate: "{credits} reçus",
          pending: "{credits} prévus le {date}",
          pendingNoDate: "{credits} à venir",
          review: "{credits} en cours de vérification",
          none: {
            no_place: "Aucun crédit : la limite était atteinte",
            paused: "Aucun crédit : ils étaient suspendus",
            declined: "Aucun crédit pour cela",
            refunded: "Aucun crédit : le paiement a été remboursé",
          },
        },
      },
      problem: {
        timeout: "La connexion n’a pas été terminée à temps. Réessayez.",
        denied: "La connexion a été refusée dans le navigateur.",
        unreachable:
          "Aldine Account ou Octavo est injoignable. Vérifiez votre connexion Internet et réessayez.",
        "invalid-response":
          "La réponse n’était pas fiable, Pine ne l’a donc pas utilisée. Réessayez plus tard.",
        "signed-out": "La connexion a expiré. Connectez-vous à nouveau.",
        "no-secure-storage":
          "Ce système n’a pas d’emplacement sécurisé pour conserver la connexion ; Pine ne peut donc pas vous connecter.",
        blocked: "Octavo a suspendu l’accès de ce compte.",
        "plan-closed":
          "Free n’est pas ouvert aux nouveaux comptes pour le moment. Vous pouvez commencer avec un forfait payant ou des crédits d’utilisation.",
        "no-access":
          "Cette connexion n’inclut pas Octavo. Déconnectez-vous, puis reconnectez-vous.",
        "already-subscribed":
          "Ce compte a déjà un abonnement. Changez de forfait dans « Gérer l’abonnement ».",
        "payment-failed":
          "Le paiement a été refusé et votre forfait n’a pas changé. Remplacez le moyen de paiement dans « Gérer l’abonnement », puis réessayez.",
        "plan-change-unavailable":
          "Le forfait ne peut pas être modifié pour le moment. Réessayez plus tard ou consultez « Gérer l’abonnement ».",
        "plan-change-unknown":
          "Aucune réponse n’est arrivée : Pine ne sait pas si le changement a été effectué. Vérifiez votre forfait ici avant de réessayer.",
        "referrals-closed":
          "Ce compte ne permet pas d’inviter des amis pour le moment.",
        failed: "Un problème est survenu. Réessayez.",
      },
      requestProblem: {
        signed_out:
          "La connexion à Aldine Account a expiré. Reconnectez-vous dans Réglages › Octavo.",
        account_unreachable:
          "Aldine Account est injoignable. Vérifiez votre connexion Internet et réessayez.",
        invalid_token:
          "Octavo n’a pas accepté cette connexion. Reconnectez-vous à Aldine Account dans Réglages › Octavo.",
        insufficient_scope:
          "Cette connexion n’inclut pas Octavo. Déconnectez-vous d’Aldine Account dans Réglages › Octavo, puis reconnectez-vous.",
        account_blocked: "Octavo a suspendu l’accès de cet Aldine Account.",
        plan_closed:
          "Octavo Free n’est pas ouvert aux nouveaux comptes pour le moment. Vous pouvez commencer avec un forfait payant ou des crédits d’utilisation dans Réglages › Octavo.",
        invalid_request: "Octavo n’a pas pu accepter cette requête.",
        context_length_exceeded:
          "Cette conversation est trop longue pour le modèle. Compactez le contexte ou choisissez un modèle avec une fenêtre de contexte plus grande.",
        model_not_found:
          "Octavo ne propose pas ce modèle à votre Aldine Account. Choisissez un autre modèle.",
        already_subscribed:
          "Cet Aldine Account a déjà un forfait Octavo payant.",
        usage_limit_reached: "Votre quota Octavo est épuisé.",
        model_limit_reached:
          "La limite de ce modèle de test est épuisée. Les autres modèles restent utilisables.",
        rate_limited:
          "Octavo est très sollicité pour le moment. Réessayez dans un instant.",
        upstream_error:
          "Le fournisseur du modèle a renvoyé une erreur à Octavo. Réessayez.",
        unavailable:
          "Octavo est indisponible pour le moment. Réessayez bientôt.",
        model_needs_plan:
          "Ce modèle nécessite Octavo {plan} ou un forfait supérieur. Changez de forfait dans « Réglages › Octavo » ou choisissez un autre modèle.",
      },
      viewPlans: "Voir les forfaits",
    },
    piProviders: {
      group: "Fournisseurs Pi (CC Switch)",
      groupInMenu: "Fournisseurs Pi",
      title: "Utiliser les fournisseurs de Pi",
      description:
        "Ajoute les fournisseurs du fichier models.json de Pi, configurés dans Pi ou CC Switch. Pine se contente de lire le fichier et d’en suivre les modifications ; modifiez ces fournisseurs dans Pi ou CC Switch.",
      file: "Fichier de modèles de Pi",
      count: "{count} fournisseurs ajoutés",
      off: "Désactivé. Activez-le pour ajouter ces fournisseurs.",
      notFound:
        "Aucun models.json ici pour l’instant. Pine ajoutera ses fournisseurs dès que le fichier apparaîtra.",
      skipped: "{key} ignoré : {reason}",
      reveal: "Afficher dans le dossier",
      choose: "Choisir un dossier…",
      useDefault: "Utiliser le dossier par défaut",
      reason: {
        commandValue:
          "sa clé ou un en-tête exécute une commande, ce que Pine ne fait jamais",
        noModels: "il ne contient aucun modèle",
        missingBaseUrl: "il n’a pas d’URL de base",
        missingApi: "son type d’API est absent ou non pris en charge",
        conflict: "Pine a déjà un fournisseur avec cet identifiant",
        invalid: "ses réglages ne sont pas valides",
      },
      error: {
        tooLarge: "models.json dépasse 1 Mo, Pine ne l’a donc pas lu.",
        invalidJson: "models.json n’est pas un JSON valide.",
        unreadable: "Pine n’a pas pu lire models.json.",
      },
    },
    remoteKeepAwake: {
      title:
        "Garder l’ordinateur éveillé tant que le contrôle à distance est activé",
      description:
        "S’applique tant que l’accès par navigateur est activé ou que WeChat reçoit des tâches. Fermer le capot met quand même l’ordinateur en veille.",
      idle: "Aucun contrôle à distance n’est activé pour l’instant : l’ordinateur se met en veille normalement.",
    },
    wechatRemote: {
      title: "WeChat",
      description: "Tâches pour Pine depuis WeChat via ClawBot.",
      notConnected: "Aucun compte WeChat n’est connecté.",
      connect: "Connecter WeChat",
      connectTitle: "Connecter WeChat",
      phaseStarting: "Obtention d’un code…",
      phaseQr: "Scannez le code avec WeChat sur votre téléphone.",
      phaseScanned: "Scanné. Confirmez sur votre téléphone.",
      phaseVerifyCode:
        "Saisissez le code de vérification affiché dans WeChat sur votre téléphone.",
      phaseConfirming: "Confirmation…",
      verifyCode: "Code de vérification",
      verifyRetry: "Ce code n’a pas été accepté. Réessayez.",
      submit: "Envoyer",
      pairingInstructions:
        "Dans WeChat, envoyez un message quelconque au bot (un simple point suffit). Il répond avec un code à 6 chiffres. Saisissez-le ici.",
      pairingCode: "Code à 6 chiffres",
      pairingWaiting: "En attente de votre message dans WeChat…",
      pairingSent: "Le code a été envoyé dans WeChat.",
      attemptsLeft: "Essais restants : {count}",
      expires: "Expire dans {time}.",
      expired: "Le code a expiré.",
      tryAgain: "Réessayer",
      account: "Compte WeChat {digest}",
      connectedAt: "Connecté le {date}",
      statusOnline: "En ligne",
      statusConnecting: "Connexion",
      statusRetrying: "Nouvelle tentative",
      statusReauth: "Nouveau scan requis",
      statusPaused: "En pause",
      receive: "Recevoir des tâches depuis WeChat",
      receiveDescription:
        "Tant que c’est désactivé, Pine ignore les messages de WeChat. Seul cet ordinateur peut le réactiver.",
      scanAgain: "Scanner à nouveau",
      disconnect: "Déconnecter",
      disconnectTitle: "Déconnecter WeChat ?",
      disconnectDescription:
        "Les sessions que seul WeChat détient s’arrêtent, et les autorisations de WeChat reviennent à leurs valeurs par défaut.",
      defaultProject: "Projet par défaut",
      defaultProjectDescription:
        "Où démarre une nouvelle session depuis WeChat.",
      plainTarget: "Les messages ordinaires vont à",
      plainTargetDescription:
        "Où va un message WeChat qui n'est pas une commande à point. Le chef d'orchestre peut lancer des sessions dans n'importe quel projet et en rendre compte ; dans WeChat, .u et .home changent la destination.",
      plainTargetAssistant: "Chef d’orchestre",
      plainTargetSession: "Session actuelle",
      ceiling: "Mode d’approbation maximal",
      ceilingDescription:
        "Les sessions pilotées depuis WeChat ne tournent jamais avec moins de supervision que celui-ci.",
      yoloWarning:
        "Avec YOLO, toute personne qui accède à votre compte WeChat contrôle cet ordinateur.",
      defaultMode: "Mode d’approbation par défaut",
      defaultModeDescription: "Le mode des sessions démarrées depuis WeChat.",
      allowHighRisk: "Autoriser l’approbation d’actions à risque depuis WeChat",
      allowHighRiskDescription:
        "Exécution native hors du bac à sable et commandes destructrices. Désactivé : elles ne peuvent être approuvées que sur cet ordinateur.",
      allowFiles: "Autoriser l’envoi de fichiers vers WeChat",
      allowFilesDescription:
        "Uniquement les artefacts de la session (fichiers remis par l’agent), jusqu’à 100 Mo chacun. Les fichiers transitent par les serveurs de Tencent.",
      notes: "Bon à savoir",
      noteRunning:
        "Fonctionne uniquement quand Pine est ouvert et que l’ordinateur est éveillé.",
      noteTencent: "Les messages transitent par les serveurs de Tencent.",
      noteReadScope:
        "Le compte connecté peut lire les titres de session, les résultats de recherche et les réponses de tous les projets.",
      noteNetwork:
        "Un proxy ou une sortie réseau à l’étranger peut être bloqué.",
      noteOneComputer: "Un compte WeChat se connecte à un seul ordinateur.",
      noteHelp:
        "Dans WeChat, envoyez .help (ou .?) pour voir les commandes. Un texte simple va là où l'indique « Les messages ordinaires vont à » ; répondez 批准 12 ou .y 12 pour approuver la carte 12.",
      noteStale:
        "Les tâches qui arrivent dans Pine plus de 10 minutes après leur envoi attendent que vous les confirmiez dans WeChat.",
      serverGuide: "Exécuter Pine sur un serveur",
      serverGuideDescription:
        "Garde l’accès à distance WeChat disponible sur une machine toujours allumée.",
      serverGuideAction: "Voir la documentation",
      error: {
        encryptionUnavailable:
          "Cet ordinateur ne peut pas stocker les identifiants WeChat de façon sécurisée, WeChat ne peut donc pas être connecté.",
        bindingExpired: "Le code a expiré avant d’être confirmé. Réessayez.",
        bindingBlocked: "Tencent a refusé la connexion. Réessayez plus tard.",
        pairingFailed:
          "Le code d’association n’a pas été confirmé. Reconnectez pour recommencer.",
        bindingFailed: "Impossible de connecter WeChat. Réessayez.",
        accountMismatch:
          "Un autre compte WeChat a scanné le code. Déconnectez d’abord pour connecter un autre compte.",
        network:
          "Les serveurs de Tencent sont injoignables. Vérifiez le réseau ou le proxy.",
        settingsReset:
          "Les réglages WeChat n’ont pas pu être lus et ont été réinitialisés. Le contrôle depuis WeChat est en pause.",
      },
    },
    memory: {
      title: "Mémoriser d’une session à l’autre",
      description:
        "Pine enregistre des notes sur vos préférences, vos décisions et ce qu’il a appris, et les reprend dans les sessions suivantes. Les notes restent sur cet appareil. Gérez-les dans la barre latérale, sous {link}.",
      descriptionLink: "Plus › Mémoire",
      empty: "Demandez à Pine de retenir quelque chose et il apparaîtra ici.",
      managerTitle: "Mémoire",
      managerDescription:
        "Notes que Pine conserve d’une session à l’autre. Vous pouvez les consulter, les corriger et les supprimer ici même lorsque la mémoire est désactivée dans Réglages › Agent ; Pine ne les lit et ne les enregistre que lorsqu’elle est activée.",
      editNamed: "Modifier {name}",
      scopeProject: "Ce projet",
      emptyTitle: "Aucun souvenir",
      refresh: "Actualiser les souvenirs",
      scopeGlobal: "Tous les projets",
      unverified: "Non vérifié",
      actions: "Actions pour {name}",
      editTitle: "Modifier le souvenir",
      summaryLabel: "Résumé",
      detailsLabel: "Détails",
      verifiedLabel: "Vérifié",
      verifiedDescription:
        "Pine traite les souvenirs non vérifiés comme des pistes à confirmer, pas comme des faits.",
      deleteTitle: "Supprimer le souvenir « {name} » ?",
      deleteDescription:
        "Pine ne le verra plus dans les sessions suivantes. Cette action est irréversible.",
      loadFailed: "Impossible de charger les souvenirs",
      saveFailed: "Impossible d’enregistrer le souvenir",
      deleteFailed: "Impossible de supprimer le souvenir",
    },
    toolGroups: {
      description:
        "Choisissez ce que Pine peut faire. Tout est activé par défaut ; un changement s’applique dès votre prochain message.",
      loadFailed: "Impossible de charger les réglages des outils",
      saveFailed: "Impossible d’enregistrer le réglage de l’outil",
      shell: {
        title: "Commandes shell",
        description:
          "Exécuter des commandes de terminal, y compris celles approuvées hors du bac à sable du projet et les tâches de fond longues.",
      },
      web: {
        title: "Recherche web",
        description: "Chercher sur le web et lire des pages.",
        using: "Service utilisé : {service}.",
        keyMissing: "Ajoutez une clé API pour l’utiliser.",
      },
      computerUse: {
        title: "Contrôle de l’ordinateur",
        description:
          "Voir votre écran et utiliser vos applications et onglets de navigateur quand une tâche l’exige.",
      },
      media: {
        title: "Génération d’images et de vidéos",
        description:
          "Créer des images et des vidéos avec les modèles choisis dans {link}.",
      },
      workbench: {
        title: "Artefacts et espace de travail",
        description:
          "Enregistrer les résultats comme artefacts, prévisualiser des fichiers et organiser l’espace de travail à côté de la conversation.",
      },
      liveContext: {
        title: "Contexte en direct",
        description:
          "Voir la transcription en direct de ce qui se dit, et commencer l’écoute à votre demande.",
      },
      sessions: {
        title: "Sessions",
        description:
          "Rechercher, lire et organiser vos sessions, lancer des sous-sessions, leur écrire et les arrêter.",
      },
      projects: {
        title: "Projets",
        description:
          "Lister vos projets, et les créer, modifier ou supprimer avec votre accord.",
      },
      skills: {
        title: "Skills",
        description:
          "Utiliser vos skills, et les créer ou les modifier dans une conversation.",
      },
      automations: {
        title: "Automatisations",
        description:
          "Créer, modifier et lancer des automatisations planifiées dans une conversation.",
      },
      mcp: {
        title: "Serveurs MCP",
        description:
          "Utiliser les outils des serveurs MCP connectés, et configurer des serveurs dans une conversation.",
      },
    },
    projectManagement: {
      title: "Projets",
      description:
        "Gérez tous les projets et les données que Pine conserve pour chacun dans son répertoire de données. Les dossiers des projets ne sont jamais modifiés.",
      create: "Nouveau projet",
      edit: "Modifier",
      actions: "Actions pour {name}",
      loading: "Mesure de l'utilisation…",
      sessions: "Sessions {size}",
      attachments: "Pièces jointes {size}",
      temporary: "Fichiers temporaires {size}",
      cache: "Cache de recherche {size}",
      clearTemporary: "Effacer les fichiers temporaires",
      clearAttachments: "Effacer les pièces jointes…",
      cleared: "{size} libérés",
      clearFailed: "Impossible d'effacer les données",
      loadFailed: "Impossible de mesurer l'utilisation des données",
      clearAttachmentsTitle: "Effacer les pièces jointes de « {name} » ?",
      clearAttachmentsDescription:
        "Les images collées et les textes longs ({size}) seront supprimés. Les anciens messages qui y font référence ne pourront plus afficher ces pièces jointes.",
      clearAttachmentsAction: "Effacer les pièces jointes",
    },
    title: "Réglages de Pine",
    description:
      "Gérez l'apparence de Pine, les modèles qu'il utilise et sa façon de travailler avec vous.",
    open: "Ouvrir les réglages de Pine",
    sections: {
      general: "Général",
      appearance: "Apparence",
      models: "Modèles",
      octavo: "Octavo",
      sync: "Synchronisation",
      agent: "Agent",
      personalization: "Profil utilisateur",
      projects: "Projets",
      remote: "Contrôle à distance",
      users: "Plusieurs utilisateurs",
      about: "À propos",
    },
    sync: {
      favoriteModels: "Modèles favoris",
      thinkingLevels: "Effort de raisonnement de chaque modèle",
      signInTitle: "Connectez-vous pour synchroniser",
      signInDescription:
        "Vos réglages et projets suivent votre Aldine Account et restent identiques sur chaque appareil.",
      settings: "Synchroniser les réglages",
      settingsDescription:
        "L’apparence, la langue, le profil, les modèles choisis et les options de l’agent suivent votre compte. Les clés API, le micro, le proxy et l’emplacement des dossiers restent sur cet appareil.",
      lastSynced: "Dernière synchronisation : {time}",
      syncNow: "Synchroniser maintenant",
      choiceTitle: "Quels réglages utiliser ?",
      choiceDescription:
        "Votre compte contient déjà des réglages, dont {count} diffèrent de cet appareil. Ceux que vous ne choisissez pas seront remplacés.",
      choiceChanged: "Dernière modification des réglages du compte : {time}",
      useAccount: "Utiliser ceux du compte",
      useDevice: "Utiliser ceux de cet appareil",
      cloud: "Projets dans le cloud",
      cloudDescription:
        "Ajoutez un projet synchronisé à cet appareil ou supprimez sa copie dans le cloud. Pour synchroniser un projet de cet appareil, modifiez ce projet.",
      cloudEmpty: "Aucun projet dans le cloud pour l’instant.",
      cloudDetail: "{size} · mis à jour : {time}",
      onThisDevice: "Sur cet appareil",
      addToDevice: "Ajouter à cet appareil",
      added: "« {name} » ajouté. Ses fichiers se téléchargent.",
      deleteCloud: "Supprimer la copie du cloud",
      deleteCloudTitle: "Supprimer la copie cloud de « {name} » ?",
      deleteCloudDescription:
        "Tous les appareils arrêtent de synchroniser ce projet. Les fichiers restent sur vos appareils.",
      usage: "Espace cloud",
      usageAmount: "{used} utilisés sur {limit}",
      private: "Mode privé",
      privateOff:
        "Tout est chiffré avant l’envoi. Pour l’instant, Aldine garde la clé pour vous : il suffit de vous connecter sur un nouvel appareil. En mode privé, vous seul pouvez ouvrir vos données.",
      privateOn:
        "Activé. Seules les méthodes ci-dessous ouvrent vos données ; Aldine ne le peut pas.",
      privateTurnOn: "Activer",
      privateNeedsSync:
        "Pour utiliser le mode privé, activez d’abord la synchronisation des réglages ou d’un projet.",
      privateNeedsSettings:
        "Pour utiliser le mode privé, activez d’abord la synchronisation des réglages.",
      privateOnComputer:
        "Le mode privé et le déverrouillage ne sont disponibles que sur l’ordinateur qui exécute Pine.",
      wizardTitle: "Activer le mode privé",
      wizardIntro:
        "Pine crée une nouvelle clé que vous seul détenez, puis chiffre à nouveau le contenu du cloud et l’envoie. Avec beaucoup de données, cela prend du temps.",
      wizardLoss:
        "Si vous perdez le code de récupération et tous les appareils déverrouillés, plus personne ne pourra ouvrir le contenu du cloud, pas même Aldine.",
      wizardCloudRun:
        "Lorsqu’un projet s’exécute dans le cloud, cette machine reçoit la clé, car elle ne peut pas travailler sans elle.",
      wizardContinue: "Continuer",
      codeTitle: "Enregistrez votre code de récupération",
      codeDescription:
        "Conservez-le dans un gestionnaire de mots de passe ou notez-le. Il ne s’affiche qu’une fois.",
      copyCode: "Copier le code de récupération",
      copied: "Copié",
      codeSaved: "Je l’ai enregistré",
      confirmTitle: "Saisissez votre code de récupération",
      confirmDescription:
        "Saisissez-le une fois depuis l’endroit où vous l’avez enregistré, pour être sûr de le retrouver.",
      recoveryCode: "Code de récupération",
      reencrypting: "Nouveau chiffrement et envoi…",
      privateDone: "Le mode privé est activé",
      locks: "Moyens de déverrouillage",
      lockAdded: "Ajouté : {time}",
      thisDevice: "Cet appareil",
      keyTitle: "Synchronisation arrêtée : votre confirmation est requise",
      keyMissing:
        "Cet appareil utilisait le mode privé, mais le service de synchronisation indique maintenant que votre compte n’a pas de clé.",
      keyMissingMeaning:
        "Continuez si vous avez vous-même effacé les données de synchronisation de votre compte. Sinon, ne continuez pas encore : le contenu du cloud a peut-être été supprimé, ou le service rencontre un problème.",
      keyExposed:
        "Votre compte utilisait le mode privé et possède maintenant une clé qu’Aldine peut aussi ouvrir.",
      keyExposedMeaning:
        "Continuez si vous avez recommencé la synchronisation sur un autre appareil. Sinon, ne continuez pas encore : quelqu’un s’est peut-être connecté à votre compte, ou le service rencontre un problème.",
      keySafe:
        "Pine n’envoie rien avant votre confirmation. Les fichiers et réglages de cet appareil sont toujours là.",
      keyMine: "C’était moi…",
      keyCheckAgain: "Vérifier à nouveau",
      keyConfirmTitle: "Était-ce bien vous ?",
      keyMissingConfirm:
        "Cet appareil cessera de synchroniser ses réglages et tous les projets ; les fichiers restent. Vous pourrez réactiver la synchronisation, et Aldine conservera alors la clé. Activez ensuite le mode privé si vous seul devez pouvoir ouvrir vos données.",
      keyMissingConfirmSettings:
        "Cet appareil cessera de synchroniser ses réglages et gardera ceux qu’il a. Vous pourrez réactiver la synchronisation, et Aldine conservera alors la clé. Activez ensuite le mode privé si vous seul devez pouvoir ouvrir vos données.",
      keyExposedConfirm:
        "Cet appareil continuera la synchronisation, et Aldine pourra ouvrir ce qu’il enverra désormais. Réactivez le mode privé si vous seul devez pouvoir ouvrir vos données.",
      keyMissingAction: "Arrêter la synchronisation",
      keyExposedAction: "Continuer la synchronisation",
      keyMissingDone:
        "La synchronisation est arrêtée. Vous pouvez la réactiver.",
      keyExposedDone: "Confirmé",
      removeDevice: "Retirer l’appareil",
      removeDeviceIntro:
        "Pine crée une nouvelle clé que l’appareil retiré ne reçoit pas, puis chiffre à nouveau le contenu du cloud et l’envoie. Avec beaucoup de données, cela prend un moment. Vos autres appareils restent déverrouillés.",
      removeDeviceCode:
        "Votre code de récupération actuel ne fonctionnera plus. L’étape suivante vous en donne un nouveau.",
      removeDevicePasskeys:
        "Les clés d’accès que vous avez ajoutées ne fonctionneront plus non plus.",
      removeDeviceKeeps:
        "L’appareil retiré garde les fichiers déjà téléchargés et reste connecté à votre compte.",
      removeDeviceKeepsSettings:
        "L’appareil retiré garde les réglages qu’il a déjà et reste connecté à votre compte.",
      removeDeviceDone: "« {name} » a été retiré",
      removeLockTitle: "Retirer « {name} » ?",
      removeLockDescription:
        "Il ne pourra plus déverrouiller vos données. Un appareil déjà déverrouillé ne se verrouille pas aussitôt.",
      remove: "Retirer",
      lockedTitle: "Cet appareil est verrouillé",
      lockedDescription:
        "Votre compte est en mode privé. Saisissez le code de récupération ou approuvez cet appareil depuis un appareil déverrouillé pour continuer.",
      unlock: "Déverrouiller",
      unlocked: "Déverrouillé",
      wrongCode:
        "Ce code de récupération est incorrect. Vérifiez-le et réessayez.",
      askDevice: "Demander à un autre appareil",
      waitingTitle: "Saisissez ce code sur un autre appareil",
      waitingDescription:
        "Ouvrez Réglages › Synchronisation sur un appareil déverrouillé ; la demande y apparaît. Elle est valable 15 minutes.",
      passkeyAdd: "Ajouter une clé d’accès",
      passkeyAddDescription:
        "Une clé d’accès peut aussi déverrouiller un nouvel appareil. Pine ouvre une page dans votre navigateur ; saisissez ici, dans sa demande, le code qu’elle affiche.",
      passkeyUnlock: "Déverrouiller avec une clé d’accès",
      passkeyWaitingTitle: "Saisissez ce code dans votre navigateur",
      passkeyWaitingDescription:
        "La page ouverte demande ce code et votre clé d’accès. Vous pouvez aussi le saisir sur un appareil déverrouillé, dans Réglages › Synchronisation. Il est valable 15 minutes.",
      refused: "L’autre appareil a refusé la demande.",
      requestTitle: "« {name} » demande à être déverrouillé",
      requestDescription:
        "Saisissez le code affiché par cet appareil. Refusez s’il ne vous appartient pas.",
      requestCode: "Code de cet appareil",
      requestWrongCode:
        "Le code ne correspond pas. Vérifiez ce qu’affiche l’autre appareil.",
      approve: "Approuver",
      refuse: "Refuser",
    },
    about: {
      version: "Version {version}",
      by: "Par {brand}",
      tagline:
        "Un espace de travail d’agents IA conçu pour offrir plus de possibilités à chacun.",
      automaticUpdates: "Télécharger les mises à jour automatiquement",
      automaticUpdatesDescription:
        "Les nouvelles versions se téléchargent en arrière-plan. Vous choisissez quand redémarrer.",
      downloadFailed: "Impossible de télécharger Pine {version}.",
      downloadFailedRetrying:
        "Impossible de télécharger Pine {version}. Pine réessaiera automatiquement.",
      checkForUpdates: "Rechercher des mises à jour",
      checking: "Vérification…",
      upToDate: "Pine est à jour.",
      checkFailed:
        "Impossible de rechercher des mises à jour. Réessayez plus tard.",
      links: "Liens",
      docs: "Documentation",
      source: "Code source",
      releaseNotes: "Notes de version",
      feedback: "Signaler un problème",
      license: "Licence",
      pineLicense: "Licence publique générale GNU Affero v3.0 ou ultérieure",
      openSource: "Logiciels open source",
      openSourceDescription:
        "Pine s’appuie sur les logiciels open source ci-dessous. Sélectionnez une entrée pour ouvrir sa page dans le navigateur.",
      search: "Rechercher par nom ou licence",
      noResults: "Aucun résultat.",
      referenced: "Projets adaptés et intégrés",
      referencedDescription:
        "Le code que Pine a adapté, ainsi que les composants, polices et modèles qu’il intègre sans les installer comme paquets.",
      packages: "Paquets ({count})",
      kinds: {
        code: "Code adapté",
        components: "Composants d’interface",
        font: "Police",
        native: "Bibliothèque native",
        model: "Modèle vocal",
      },
      loadFailed: "Impossible de charger la liste des logiciels open source.",
    },
    groups: {
      language: "Interface",
      notifications: "Notifications",
      system: "Système",
      theme: "Thème",
      reading: "Lecture",
      defaultModel: "Modèle par défaut",
      modelCatalog: "Catalogue de modèles",
      modelRoles: "Modèles spécialisés",
      harness: "Comportement",
      tools: "Outils",
    },
    sectionsLabel: "Sections des réglages",
    search: {
      label: "Rechercher un réglage",
      clear: "Effacer la recherche",
      empty: "Aucun réglage correspondant",
    },
    language: "Langue",
    currency: "Devise",
    currencyAuto: "Suivre le système ({currency})",
    currencyDescription:
      "Sert à afficher le coût des conversations et les limites de coût, converti au taux quotidien de la BCE. Affiche des dollars américains si les taux sont indisponibles.",
    transcriptMode: "Style de la conversation",
    transcriptModeDescription:
      "Standard regroupe le travail de l'agent avant chaque réponse dans un résumé en direct ; Détaillé affiche chaque étape au fur et à mesure",
    transcriptModeStandard: "Standard",
    transcriptModeVerbose: "Détaillé",
    showCost: "Afficher le coût",
    showCostDescription:
      "Affiche le coût de la conversation à côté de l’utilisation du contexte, en bas à gauche de la zone de texte",
    swipeGestures: "Gestes de balayage",
    swipeGesturesDescription:
      "Balayer latéralement dans une conversation, ou faire défiler sur le bouton du modèle ou du mode d’approbation, permet d’en changer. Si l’option est désactivée, le changement se fait uniquement depuis les menus.",
    appearance: "Mode de couleur",
    themeSystem: "Système",
    themeLight: "Clair",
    themeDark: "Sombre",
    defaultColorTheme: "Thème de couleur par défaut de Pine",
    defaultColorThemeDescription:
      "Utilisé comme thème par défaut ; les couleurs d'accent des projets sont prioritaires.",
    networkProxy: {
      title: "Proxy",
      open: "Configurer",
      dialogTitle: "Réglages du proxy",
      description:
        "Mode de connexion des requêtes de Pine (modèles, recherche web, serveurs MCP distants, mises à jour, etc.). Les commandes exécutées par l’agent et les serveurs MCP locaux ne sont pas concernés.",
      modeSystem: "Suivre le système",
      modeSystemDescription:
        "Utilise le proxy des réglages système et suit ses changements",
      modeManual: "Saisir manuellement",
      modeManualDescription: "Utilise toujours l’adresse saisie",
      modeNone: "Ne pas utiliser de proxy",
      modeNoneDescription: "Se connecte toujours directement",
      address: "Adresse du proxy",
      addressDescription: "Un proxy HTTP ou HTTPS, par exemple 127.0.0.1:7890",
      addressInvalid: "Saisissez une adresse comme http://127.0.0.1:7890",
      addressProtocol:
        "Seuls les proxys HTTP et HTTPS sont pris en charge. De nombreuses applications de proxy proposent aussi un port HTTP.",
      addressCredentials:
        "Les proxys exigeant un nom d’utilisateur et un mot de passe ne sont pas pris en charge",
      bypass: "Connexion directe à",
      bypassDescription:
        "Séparez les hôtes par des virgules ; leurs sous-domaines sont inclus. Cet ordinateur (localhost) est toujours joint directement.",
      bypassInvalid: "Hôte non valide : {hosts}",
      loadFailed: "Impossible de charger les réglages du proxy",
      saveFailed: "Impossible d’enregistrer les réglages du proxy",
    },
    octavoInModelMenu: {
      title: "Toujours afficher Octavo dans le menu des modèles",
      description:
        "Le menu des modèles présente toujours les modèles d’Octavo, après vos favoris. Une fois désactivé, il ne les présente que si vous n’avez aucun favori.",
    },
    connectionReports: {
      group: "Préférences",
      title: "Partager des données d’analyse anonymes",
      description:
        "Une fois par jour au maximum, indique à Octavo lesquelles de ses adresses cet ordinateur a pu joindre et à quelle vitesse, pour l’aider à choisir des adresses qui fonctionnent mieux. Aucune donnée de compte ou de conversation n’est envoyée. Octavo déduit de la connexion votre province ou région et votre opérateur, et n’enregistre pas l’adresse IP. Les connexions passant par un proxy ne sont pas comptées.",
      loadFailed: "Impossible de charger le réglage des données d’analyse",
      saveFailed: "Impossible d’enregistrer le réglage des données d’analyse",
    },
    quickComposer: "Zone de saisie rapide",
    quickComposerDescription:
      "Appuyez sur {shortcut} dans n'importe quelle application pour démarrer une conversation depuis une zone de saisie flottante.",
    quickComposerCapture: {
      title: "La saisie rapide capture l’application en cours",
      description:
        "À l’ouverture de la saisie rapide, la fenêtre que vous utilisiez est capturée et le texte sélectionné y est lu, pour être envoyés avec votre message.",
    },
    dictationDevice: {
      title: "Micro de la dictée",
      description:
        "S’il n’est pas connecté, la dictée utilise le micro du système.",
      system: "Suivre le système",
      systemNamed: "Suivre le système ({name})",
      notConnected: "{name} (non connecté)",
      loadFailed: "Impossible de lister les micros",
    },
    runInBackground: "Continuer en arrière-plan",
    runInBackgroundDescriptionMac:
      "Fermer la dernière fenêtre laisse Pine dans la barre des menus : le contrôle à distance et le compositeur rapide restent disponibles. Quittez depuis l’icône de la barre des menus.",
    runInBackgroundDescriptionWindows:
      "Fermer la dernière fenêtre laisse Pine dans la zone de notification : le contrôle à distance et le compositeur rapide restent disponibles. Quittez depuis l’icône de la zone de notification.",
    keepAwakeWhileWorking: {
      title: "Garder l’ordinateur éveillé pendant qu’un agent travaille",
      description:
        "Le travail n’est pas interrompu quand vous vous absentez. L’écran peut toujours s’éteindre, et fermer le capot met quand même l’ordinateur en veille.",
    },
    approximateLocation: "Partager la position approximative avec l'IA",
    approximateLocationDescription:
      "Récupère l'adresse IP publique de cet ordinateur auprès de Cloudflare et estime votre ville sur cet appareil grâce à la base GeoIP intégrée à Pine (IP Geolocation by DB-IP). Seuls la ville, la région et le pays parviennent à l'IA. Un VPN ou un proxy peut rendre la position inexacte.",
    completionSignal: "Signaler la fin du travail",
    completionSignalOff: "Désactivé",
    completionSignalNotification: "Notification",
    completionSignalNotificationSound: "Notification et son",
    attentionNotifications: "Notifier les approbations et les questions",
    attentionNotificationsDescription:
      "Lorsque Pine est en arrière-plan, affiche une notification système quand un appel d'outil nécessite une approbation ou que Pine vous pose une question. Les notifications d'approbation proposent les boutons Approuver et Refuser.",
    diagnosticLogging: "Journalisation de diagnostic",
    diagnosticLoggingHelp: "À propos de la journalisation de diagnostic",
    diagnosticLoggingDescription:
      "Enregistre localement les erreurs et les événements de reprise après mise en veille pour faciliter le dépannage. Conserve les deux journaux les plus récents, pour environ 2 Mo au total. Le texte des conversations est exclu et les journaux ne sont jamais envoyés automatiquement. La désactiver arrête l'enregistrement et conserve les journaux existants.",
    contextCompactionStrategy: "Stratégie de compactage du contexte",
    contextCompactionStrategyHelp:
      "À propos de la stratégie de compactage du contexte",
    contextCompactionStrategyDescription:
      "Les réglages recommandés compactent à 80 % d'utilisation du contexte, plafonnés à 400 K tokens.",
    contextCompactionPassive: "Compactage passif",
    contextCompactionRecommended: "Utiliser les réglages recommandés",
    contextCompactionRoute: "Méthode de compactage du contexte",
    contextCompactionRouteHelp:
      "À propos des méthodes de compactage du contexte",
    contextCompactionRouteDescription:
      "« Modèle » demande au modèle actuel de rédiger le résumé. « Algorithme sémantique » n'appelle aucun modèle : il extrait de la conversation les objectifs, les modifications de fichiers, les commits et une courte transcription, de sorte que le compactage est plus rapide et ne consomme aucun token.",
    contextCompactionRouteModel: "Modèle",
    contextCompactionRouteSemantic: "Algorithme sémantique (bêta)",
    fontSize: "Taille du texte",
    fontSizeDescription:
      "Ajuste le texte, les commandes et les espacements dans tout Pine, dans toutes les fenêtres ouvertes",
    fontSizeDefault: "{size} % (par défaut)",
    fontSizeOption: "{size} %",
    monetFont: "Famille de polices Monet",
    monetFontDescription:
      "Affiche les réponses, les titres de session et les intertitres dans une police de lecture à empattements.",
    invertDocuments: "Inverser les documents en mode sombre",
    invertDocumentsDescription:
      "Ouvre les PDF, les présentations et d'autres documents avec les pages inversées en mode sombre",
    composerGlow: "Halo de travail",
    composerGlowDescription:
      "Affiche une lumière qui parcourt le bord de la zone de saisie pendant que l’agent travaille",
    helpGuides: "Boutons des guides",
    helpGuidesDescription:
      "Affiche les boutons qui ouvrent les guides illustrés, par exemple dans le menu des modes d’approbation et l’utilisation du contexte",
    setupAssistant: "Assistant de configuration",
    setupAssistantDescription:
      "Reprendre la connexion d’un modèle, la façon dont Pine vous parle et sa façon de travailler",
    setupAssistantRun: "Relancer",
    replySuggestions: "Suggestions de réponse",
    replySuggestionsDescription:
      "Après la réponse de l'agent, propose un message suivant dans la zone de saisie ; appuyez sur Tab pour l'utiliser. Utilise le modèle d'optimisation des prompts.",
    replySuggestionStyle: "Imiter le style de mes prompts",
    replySuggestionStyleDescription:
      "Rédige les suggestions de réponse à votre manière. Envoie comme référence au modèle d'optimisation des prompts un lot de vos messages courts récents, tous projets confondus, renouvelé régulièrement.",
    startupAnimation: "Animation de démarrage",
    startupAnimationDescription:
      "Joue l’animation du logo à l’ouverture de Pine. Si l’option est désactivée, la fenêtre apparaît simplement en fondu",
    sidebarVibrancy: "Matériau natif de la barre latérale",
    sidebarVibrancyDescription:
      "Affiche la barre latérale avec le matériau natif de macOS",
    modelCatalogRefresh: "Catalogues de modèles",
    modelCatalogRefreshDescription:
      "Récupère les dernières listes de modèles des fournisseurs configurés.",
    modelCatalogRefreshAction: "Actualiser maintenant",
    modelCatalogRefreshing: "Actualisation…",
    modelCatalogRefreshed: "Catalogues de modèles actualisés",
    autoApprovalStrategy: "Parcours d'approbation automatique",
    autoApprovalModel: "Examen par un modèle",
    autoApprovalDecisions: "Modèle Decisions (bêta)",
    autoApprovalModelDescription:
      "« Approbation automatique » et « Travail autonome » utilisent le modèle de génération de titres et d'examen pour chaque examen.",
    autoApprovalDecisionsDescription:
      "Decisions effectue un premier tri : allow poursuit directement et needs_user ouvre une carte de confirmation. Les appels refusés ou lorsque le tri est indisponible passent au modèle de génération de titres et d'examen, qui rend la décision finale et sa justification. « Travail autonome » ne sollicite pas l'utilisateur.",
    decisionsModel: "Modèle de tri Decisions",
    selectDecisionsModel: "Choisir un modèle",
    autoApprovalHelp: "À propos des parcours d'approbation automatique",
    decisionsSignedOut:
      "Connectez-vous à votre Aldine Account pour utiliser ce modèle Octavo ; d'ici là, l'examen par un modèle est utilisé.",
    decisionsCredentialMissing:
      "OpenRouter n'est pas configuré. Ajoutez un identifiant dans {link} ; d'ici là, l'examen par un modèle est utilisé.",
    utilityModel: "Modèle de génération de titres",
    approvalModel: "Modèle d'examen des approbations",
    promptRewriteModel: "Modèle d'optimisation des prompts",
    liveTranslationModel: "Modèle de traduction en direct",
    defaultModelUnset: "Non défini",
    defaultModelUnsetDescription:
      "Les nouvelles sessions démarrent avec le dernier modèle choisi pour une nouvelle session",
    defaultModelSetDescription:
      "Chaque nouvelle session démarre avec ce modèle",
    clearDefaultModel: "Retirer",
    selectUtilityModel: "Choisir un modèle",
    noUtilityModelSelected: "Aucun modèle sélectionné",
    automaticModel: {
      title: "Suit les titres",
      session: "Suit les nouvelles sessions",
      octavo: "Recommandé",
      default: "Par défaut",
    },
    imageModel: "Modèle de génération d'images",
    selectImageModel: "Choisir un modèle",
    noImageModelSelected: "Modèle par défaut",
    imageModelUnconfigured:
      "Ajoutez une clé d'API OpenRouter ou connectez-vous à OpenAI Codex dans {link} pour créer des images.",
    imageModelChatGpt:
      "GPT Image avec votre forfait ChatGPT. Chaque image utilise une part de l'usage Codex du forfait. Elle passe par la voie propre à ChatGPT plutôt que par une API publique, et une prochaine mise à jour pourra l'ajuster.",
    videoModel: "Modèle de génération de vidéos",
    selectVideoModel: "Choisir un modèle",
    noVideoModelSelected: "Aucun modèle sélectionné",
    videoModelUnconfigured:
      "OpenRouter n'est pas encore configuré. Utilisez {link} pour ajouter sa clé d'API.",
    webService: {
      addKey: "Ajouter la clé",
      change: "Changer",
      dialogTitle: "Configurer la recherche web",
      service: "Service",
      apiKey: "Clé d'API",
      enterKey: "Saisissez votre clé d'API {service}",
      keepKey: "Clé ajoutée ; laissez vide pour la garder",
      keySource: "Obtenez une clé sur {site}.",
      signInForOctavo:
        "Connectez-vous à Aldine Account dans Réglages › Octavo pour utiliser Octavo by Aldine.",
      octavoAllowance:
        "Les recherches sont décomptées du quota de votre forfait, comme les conversations. Aucune clé n’est nécessaire.",
    },
    userProfileAddressLabel: "Nom et pronoms",
    userProfileNicknamePlaceholder: "Comment Pine doit-il vous appeler ?",
    userProfileAddressDescription:
      "Pine utilise ce nom lorsque c'est approprié, et les pronoms lorsqu'il parle de vous à la troisième personne, par exemple dans les documents ou messages qu'il rédige pour vous.",
    userProfilePronounsLabel: "Pronoms",
    userProfilePronounsUnspecified: "Non précisé",
    userProfilePronounsHe: "il/lui",
    userProfilePronounsShe: "elle",
    userProfilePronounsThey: "iel",
    userProfilePronounsCustom: "Personnalisé",
    userProfilePronounsCustomLabel: "Pronoms personnalisés",
    userProfilePronounsCustomPlaceholder: "Saisissez vos pronoms",
    userProfileStyleLabel: "Style de communication",
    userProfileStyleCalm: "Posé et professionnel",
    userProfileStyleNeutral: "Neutre",
    userProfileStyleWarm: "Chaleureux et amical",
    userProfileStyleCalmDescription:
      "Utilise un langage concis et direct, axé sur l'efficacité et la précision du sens, avec un ton sérieux, rigoureux et collaboratif.",
    userProfileStyleNeutralDescription:
      "Un ton équilibré et naturel, ni formel ni exubérant : direct et honnête, sans flatterie ni exagération.",
    userProfileStyleWarmDescription:
      "Parle comme un bon ami serviable : chaleureux et enthousiaste, avec un soutien moral quand c'est utile.",
    userProfileTechLabel: "Niveau technique",
    userProfileTechGeneral: "Utilisateur grand public",
    userProfileTechProfessional: "Utilisateur professionnel",
    userProfileTechGeneralDescription:
      "Évite le jargon inutile, explique le travail dans un langage clair et orienté objectifs, aide à choisir la meilleure option et propose des alternatives simples en cas de problème.",
    userProfileTechProfessionalDescription:
      "Évite les explications superflues, expose directement les détails techniques complexes et propose des solutions sophistiquées à un utilisateur prêt à mettre les mains dans le cambouis, en choisissant la voie la plus constructive.",
    userProfileWorkStyleLabel: "Style de travail",
    userProfileWorkStyleCollaborate: "Collaboration",
    userProfileWorkStyleTakeover: "Prise en charge complète",
    userProfileWorkStyleCollaborateDescription:
      "Pine suppose que vous avez le fichier ouvert à côté du chat, renvoie aux sections, paragraphes ou numéros de ligne au lieu de les répéter, vous tient informé et vous consulte avant les décisions importantes.",
    userProfileWorkStyleTakeoverDescription:
      "Pine mène la tâche lui-même et cite ou résume les passages du fichier dont il parle, pour que vous compreniez ses conclusions et modifications sans ouvrir le fichier.",
    interactiveAnswers: "Réponses interactives",
    interactiveAnswersDescription:
      "Autoriser Pine à inclure des listes à cocher, calculatrices, tableaux et graphiques interactifs dans ses réponses lorsque cela est utile.",
    interimAnswers: "Réponses intermédiaires",
    interimAnswersDescription:
      "Autoriser Pine à donner une réponse préliminaire à partir de ce qu'il sait déjà, ou chaque partie dès qu'elle est résolue, avant de finir ses recherches ou son travail.",
    userProfileDetailsLabel: "Autres informations personnelles",
    userProfileDetailsPlaceholder:
      "Par exemple : votre métier, vos centres d'intérêt, vos préférences ou vos objectifs actuels",
    userProfileDetailsDescription:
      "Ces informations aident Pine à mieux vous comprendre.",
    userProfileInstructionsLabel: "Instructions personnalisées",
    userProfileInstructionsPlaceholder:
      "Saisissez d'autres façons dont vous souhaitez que Pine travaille…",
    userProfileInstructionsDescription:
      "Personnalisation au niveau du système ; les règles de sécurité et d'approbation continuent de s'appliquer.",
  },
  models: {
    current: "Modèle actuel",
    favorites: "Favoris",
    loading: "Chargement des modèles",
    recent: "Utilisés récemment",
    reasoning: "Niveau de raisonnement",
    reasoningFaster: "Plus rapide",
    reasoningSmarter: "Plus intelligent",
    picker: {
      title: "Choisir un modèle",
      description:
        "Recherchez parmi les modèles configurés ou ajoutez un fournisseur",
      searchPlaceholder: "Rechercher des fournisseurs et des modèles…",
      empty: "Aucun modèle correspondant",
      manageServiceOrModel: "Gérer les fournisseurs et les modèles",
      addCustomModel: "Ajouter un modèle personnalisé",
      addFavorite: "Ajouter {model} aux favoris",
      backToModels: "Retour aux modèles",
      browse: "Parcourir tous les modèles…",
      contextWindow: "Fenêtre de contexte : {tokens}",
      decisionsTitle: "Choisir un modèle Decisions",
      decisionsDescription:
        "Choisissez le modèle qui trie les appels d'outils avant le modèle d'approbation.",
      decisionsSearchPlaceholder: "Rechercher des modèles Decisions",
      decisionsEmpty: "Aucun modèle Decisions correspondant",
      imageTitle: "Choisir un modèle d'image",
      imageDescription:
        "Choisissez le modèle utilisé par défaut pour générer des images. GPT Image utilise votre forfait ChatGPT.",
      imageSearchPlaceholder: "Rechercher des modèles d'image…",
      imageEmpty: "Aucun modèle d'image correspondant",
      chatGptImageHint:
        "Dernier modèle de votre forfait ChatGPT · utilise l'usage Codex",
      chatGptImageSignIn: "Connectez-vous à OpenAI Codex pour l'utiliser",
      videoTitle: "Choisir un modèle vidéo",
      videoDescription:
        "Recherchez parmi les modèles vidéo et choisissez celui utilisé par défaut pour générer des vidéos.",
      videoSearchPlaceholder: "Rechercher des modèles vidéo…",
      retainsData:
        "Le fournisseur conserve les prompts et les résultats un certain temps",
      videoEmpty: "Aucun modèle vidéo correspondant",
      removeFavorite: "Retirer {model} des favoris",
      vision: "Vision",
      editCustomModel: "Modifier le modèle personnalisé",
      deleteCustomModel: "Supprimer le modèle personnalisé",
      deleteCustomModelTitle: "Supprimer {model} ?",
      deleteCustomModelDescription:
        "Cela supprime le modèle personnalisé du fichier local models.json.",
    },
    custom: {
      title: "Ajouter un modèle",
      description:
        "Créez un fournisseur ou ajoutez un modèle à un fournisseur que vous utilisez déjà.",
      providerMode: "Fournisseur",
      newProvider: "Fournisseur personnalisé",
      existingProvider: "Fournisseur existant",
      provider: "Fournisseur existant",
      selectProvider: "Choisir un fournisseur",
      existingProviderDescription:
        "Utilise le point de terminaison et les identifiants existants de ce fournisseur.",
      providerName: "Nom du fournisseur",
      providerNamePlaceholder: "Mon fournisseur local",
      providerId: "ID du fournisseur",
      providerIdInvalid:
        "Saisissez un ID de fournisseur valide composé de minuscules, de chiffres, de points, de traits d'union ou de tirets bas.",
      baseUrl: "URL de base",
      api: "Format d'API",
      apiKey: "Clé d'API ou référence de valeur",
      apiKeyPlaceholder: "Clé d'API, $ENV_VAR ou un espace réservé local",
      apiKeyDescription:
        "Enregistrée localement dans models.json. Vous pouvez utiliser $ENV_VAR plutôt que de stocker un secret ; les serveurs locaux sans clé acceptent n'importe quel espace réservé.",
      modelName: "Nom du modèle (facultatif)",
      modelNamePlaceholder: "Affiché dans Pine",
      modelId: "ID du modèle",
      contextWindow: "Fenêtre de contexte",
      maxTokens: "Nombre maximal de tokens en sortie",
      thinkingLevels: "Niveaux de raisonnement pris en charge",
      thinkingLevelsDescription:
        "Choisissez tous les niveaux acceptés par ce modèle. Ne laissez que « Désactivé » pour un modèle sans raisonnement.",
      vision: "Entrée d'images",
      visionDescription: "Le modèle accepte le texte et les images.",
      tryAutoFill: "Essayer le remplissage automatique",
      autoFillDescription:
        "Recherche l'ID de modèle saisi dans models.dev et renseigne son nom affiché, ses limites de contexte et de sortie, la prise en charge des images et la capacité de raisonnement connue. Vérifiez les valeurs avant d'enregistrer.",
      save: "Ajouter le modèle",
      editTitle: "Modifier le modèle personnalisé",
      editDescription:
        "Mettez à jour les réglages de ce modèle sans changer son fournisseur.",
      editProviderDescription:
        "Le fournisseur ne peut plus être modifié une fois le modèle créé.",
      editSave: "Enregistrer le modèle",
    },
    octavoSetup: {
      name: "Configuration optimisée d’Octavo",
      summary:
        "Utilise les modèles recommandés par Octavo pour les chats, titres, approbations, images, etc.",
      title: "Utiliser la configuration optimisée d’Octavo ?",
      description:
        "Pine utilisera les modèles Octavo ci-dessous à la place de vos modèles actuels. Vous pourrez modifier chacun d’eux dans Réglages › Modèles.",
      later: "Pas maintenant",
      apply: "Utiliser",
      applied: "Pine utilise la configuration d’Octavo",
      failed: "La configuration n’a pas été entièrement appliquée",
      failedDescription:
        "Certains modèles ont peut-être déjà changé. Réessayez ou vérifiez-les dans Réglages › Modèles.",
    },
    tiers: {
      default: "Par défaut",
      light: "Léger",
      flagship: "Phare",
      test: "Test",
    },
    thinkingLevels: {
      off: "Désactivé",
      minimal: "Minimal",
      low: "Faible",
      medium: "Moyen",
      high: "Élevé",
      xhigh: "Très élevé",
      max: "Maximum",
    },
    thinkingLevelWarnings: {
      max: "Peut apporter des gains supplémentaires, mais augmente fortement le coût et la durée de la tâche.",
      off: "Les modèles récents donnent leurs meilleures performances dans Pine avec le raisonnement activé. Nous déconseillons de le désactiver, quel que soit le modèle.",
    },
  },
  providers: {
    pi: {
      label: "Pi",
      title: "Depuis le models.json de Pi (Pi ou CC Switch)",
    },
    connected: "Connecté",
    custom: {
      label: "Personnalisé",
      edit: "Modifier le fournisseur personnalisé",
      delete: "Supprimer le fournisseur personnalisé",
      editTitle: "Modifier le fournisseur personnalisé",
      editDescription:
        "Mettez à jour le point de terminaison et les identifiants utilisés par ce fournisseur.",
      idDescription:
        "L'ID du fournisseur est utilisé par les sélections de modèles enregistrées et ne peut pas être modifié.",
      apiKeyPlaceholder: "Laissez vide pour conserver la valeur actuelle",
      apiKeyDescription:
        "Laissez vide pour conserver la clé ou la référence de valeur actuelle.",
      save: "Enregistrer le fournisseur",
      deleteTitle: "Supprimer {provider} ?",
      deleteDescription:
        "Cela supprime le fournisseur et tous ses modèles personnalisés du fichier local models.json.",
      invalidDescription:
        "Saisissez un nom de fournisseur et une URL HTTP ou HTTPS valide.",
    },
    disconnect: "Déconnecter {provider}",
    disconnectConfirm: "Supprimer les identifiants et déconnecter",
    disconnectDescription:
      "Cela supprime les identifiants {provider} enregistrés par Pine et rend ses modèles temporairement indisponibles. Vous pouvez vous reconnecter à tout moment.",
    disconnectTitle: "Déconnecter {provider} ?",
    modelCount: "{count} modèles",
    picker: {
      title: "Choisir un fournisseur",
      description: "Recherchez dans le catalogue de fournisseurs intégré de Pi",
      searchPlaceholder: "Rechercher des fournisseurs…",
      empty: "Aucun fournisseur correspondant",
      all: "Fournisseurs",
    },
    commandCode: {
      sign_in: "Connexion par navigateur",
      api_key: "Clé API",
      finish_in_browser:
        "Terminez la connexion à Command Code dans votre navigateur. Pine se connecte ensuite automatiquement.",
      paste_instead: "Ou collez une clé API Command Code",
      enter_key: "Saisissez la clé API Command Code",
      sign_in_timed_out:
        "La connexion à Command Code a pris trop de temps. Réessayez.",
      invalid_key:
        "Command Code n'a pas accepté cette clé API. Vérifiez la clé, puis reconnectez Command Code.",
      plan_without_api:
        "Votre forfait Command Code n'inclut pas l'accès à l'API dont Pine a besoin. Le forfait Go n'y donne pas droit ; choisissez dans Command Code un forfait avec accès à la Provider API, puis réessayez.",
      model_not_in_plan:
        "Votre forfait Command Code n'inclut pas ce modèle. Choisissez un autre modèle ou changez de forfait dans Command Code.",
      access_denied:
        "Command Code a refusé cette requête. Vérifiez dans Command Code ce que permettent votre forfait et votre clé API.",
    },
    auth: {
      title: "Connecter {provider}",
      method: "Méthode d'authentification",
      openBrowser: "Ouvrir le navigateur",
      deviceCode: "Saisissez ce code dans le navigateur :",
      chooseOption: "Choisir une option",
      manualCodeDescription:
        "Collez le code d'autorisation affiché dans votre navigateur.",
      connected: "Fournisseur connecté.",
      waiting: "En attente du fournisseur…",
      continue: "Continuer",
    },
  },
  environments: {
    title: "Environnement",
    approvalMode: "Mode d’approbation",
    thisDevice: "Cet appareil",
    short: { thisDevice: "Local", cloud: "Cloud" },
    cloud: "Pine Cloud",
    anotherDevice: "un autre appareil",
    available: "Disponible",
    checking: "Vérification…",
    moveTo: "Déplacer vers…",
    moveDescription: "Continuer cette conversation sur un autre appareil.",
    moveFailed: "Impossible de déplacer la conversation",
    opening: "Ouverture sur {device}…",
    openFailed: "Impossible d’ouvrir sur {device}",
    attachmentsLeft: "Certaines pièces jointes sont restées sur cet appareil",
    draftHeld:
      "Choisissez un autre appareil avant d’écrire, ou effacez d’abord le texte et les pièces jointes.",
    syncFailed:
      "Impossible de synchroniser le projet. Vérifiez votre connexion et réessayez.",
    cancelFailed: "Impossible d’annuler le déplacement",
    tooLate: "{device} a déjà repris la conversation.",
    wakesWhenUsed: "En veille, se réveille à l’utilisation",
    cloudState: {
      asleep: "En veille",
      waking: "Réveil en cours…",
      "used-up": "Quota épuisé",
      "not-started": "Démarrage échoué",
      locked: "Autorisation requise",
    },
    unlock: {
      title: "Autoriser Pine Cloud à ouvrir",
      description:
        "Votre compte est en mode privé. Une fois l’autorisation donnée, le service qui fait fonctionner Pine Cloud peut lire vos projets et réglages synchronisés.",
      allow: "Autoriser",
      failed: "Impossible d’autoriser Pine Cloud",
    },
    unavailable: {
      locked: "Nécessite d’abord votre autorisation",
      "used-up": "Quota épuisé",
      "not-paired": "Connectez-vous-y d’abord une fois",
      offline: "Hors ligne",
      "no-workspace": "Ce projet n’est pas sur cet appareil-là",
      browser: "Choisissez-le dans l’application Pine de votre ordinateur",
    },
    blockers: {
      "key-untrusted":
        "La clé du compte a changé. Confirmez-la pour reprendre la synchronisation.",
      "no-sync": "Synchronisez d’abord ce projet avec le cloud.",
      "no-project":
        "Les conversations sans projet ne peuvent pas être déplacées.",
      "not-synced":
        "Les fichiers du projet ne sont pas encore tous synchronisés.",
      running: "Attendez la fin de la réponse en cours.",
      "sub-session":
        "Une sous-session se déplace avec la conversation à laquelle elle appartient.",
      assistant: "Le Chef d’orchestre reste sur cet appareil.",
    },
    fixes: {
      "confirm-key": "Vérifier",
      "set-up": "Configurer",
      sync: "Synchroniser",
      stop: "Arrêter",
      plans: "Voir les forfaits",
    },
    problems: {
      locked:
        "Autorisez d’abord Pine Cloud à ouvrir votre compte, dans ce menu ou dans Réglages › Synchronisation.",
      "used-up":
        "Votre quota Octavo est épuisé, Pine Cloud ne peut donc pas fonctionner. Réessayez une fois le quota renouvelé.",
      "not-started":
        "Pine Cloud n’a pas pu démarrer. Réessayez dans un instant.",
      "cloud-offline":
        "Pine Cloud est injoignable. Vérifiez votre connexion, puis réessayez.",
      "cloud-no-workspace":
        "Pine Cloud n’a pas encore ce projet. Réessayez une fois la synchronisation terminée.",
      "not-paired":
        "Commencez d’abord une nouvelle conversation sur {device} pour qu’il autorise cet appareil.",
      "key-untrusted":
        "La clé du compte a changé. Confirmez-la sur vos appareils dans Réglages › Synchronisation, puis réessayez.",
      "no-sync": "Synchronisez d’abord ce projet avec le cloud.",
      "not-synced":
        "Les fichiers du projet n’ont pas tous été synchronisés. Réessayez une fois la synchronisation terminée.",
      running: "Attendez la fin de la réponse en cours.",
      "sub-session":
        "Une sous-session se déplace avec la conversation à laquelle elle appartient.",
      assistant: "Le Chef d’orchestre reste sur cet appareil.",
      offline:
        "{device} est injoignable. Vérifiez qu’il est en ligne et que Pine est ouvert.",
      "no-workspace": "Ajoutez d’abord ce projet sur {device}.",
      browser: "Utilisez l’application Pine de votre ordinateur.",
      full: "Votre espace cloud est plein. Libérez de l’espace, puis réessayez.",
      failed:
        "Un problème est survenu. La conversation est toujours ici ; réessayez plus tard.",
      cancelled: "Le déplacement a été annulé.",
      "needs-plan":
        "Votre forfait Octavo n’inclut pas le déplacement de conversations entre appareils.",
    },
    kept: {
      title: "Une conversation a continué à deux endroits",
      description:
        "Ce qui n’était que sur {device} est maintenant une conversation à part.",
    },
    tasks: {
      title: "Arrêter les processus en arrière-plan ?",
      description:
        "Des processus en arrière-plan sont encore en cours dans cette conversation. Ils ne peuvent pas être déplacés et seront arrêtés.",
      confirm: "Arrêter et déplacer",
    },
    deviceTab: {
      usedUp:
        "Votre quota Octavo est épuisé, Pine Cloud s’est donc arrêté. Votre travail est enregistré.",
      notStarted: "Pine Cloud n’a pas pu démarrer.",
      waking: "Réveil de Pine Cloud…",
      locked: "Pine Cloud ne peut pas encore ouvrir vos projets synchronisés.",
      syncSettings: "Réglages de synchronisation",
      reconnecting: "Reconnexion à {device}…",
      lost: "Impossible de joindre {device}. Le contenu de cette page est conservé.",
      silent:
        "Pine n’a pas répondu sur cet appareil. Vérifiez la connexion et réessayez.",
      draftFailed:
        "Le brouillon n’a pas pu être envoyé. Il est toujours ici ; réessayez plus tard.",
      tooOldTitle: "Pine n’est pas à jour sur {device}",
      tooOldDescription:
        "Mettez Pine à jour sur cet appareil pour utiliser ses conversations dans cette fenêtre, ou ouvrez-le dans sa propre fenêtre.",
      openWindow: "Ouvrir dans sa propre fenêtre",
      continueHere: "Continuer sur cet appareil",
      back: "Retour à la conversation",
    },
    card: {
      moving: "Déplacement vers {device}",
      preparing: "Préparation de la conversation…",
      uploading: "Envoi… {percent} %",
      waiting: "En attente de {device}",
      waitingDescription:
        "La conversation est envoyée. Elle continuera là-bas dès que l’appareil l’aura reprise.",
      away: "Cette conversation continue sur {device}",
      awayDescription:
        "Vous pouvez la lire ici. Ramenez-la pour continuer sur cet appareil.",
      returning: "Retour vers cet appareil",
      returningDescription: "{device} envoie la conversation.",
      cancel: "Annuler le déplacement",
      moveBack: "Ramener ici",
      open: "Ouvrir",
    },
    /** While conversations sync between the devices by themselves. */
    synced: {
      away: "Cette conversation est sur {device}",
      awayDescription:
        "Elle se met à jour ici toute seule. Choisissez « Continuer ici » pour la poursuivre sur cet appareil.",
      running: "{device} travaille sur cette conversation",
      runningDescription: "Vous pourrez la continuer ici dès qu’elle s’arrête.",
      interrupted: "{device} s’est déconnecté en plein travail",
      interruptedDescription:
        "La fin manque peut-être ici. Continuez quand même, ou attendez le retour de cet appareil.",
      returning: "Transfert vers cet appareil",
      returningDescription: "Récupération des derniers messages…",
      continueHere: "Continuer ici",
      open: "Ouvrir sur {device}",
      tasks:
        "Des processus en arrière-plan sont encore en cours dans cette conversation. Ils ne peuvent pas la suivre et seront arrêtés.",
      endTasks: "Arrêter et continuer",
      failed: "Impossible de continuer ici",
      problems: {
        cancelled: "La conversation vient d’être déplacée ou supprimée.",
        offline:
          "Le cloud est injoignable. Vérifiez votre connexion et réessayez.",
        running: "{device} travaille dessus. Réessayez une fois l’arrêt.",
        "not-synced":
          "Les derniers fichiers ou messages ne sont pas encore dans le cloud. Réessayez dans un instant.",
      },
    },
  },
  projects: {
    title: "Projets",
    temporaryWorkspace: "Aucun projet",
    temporaryWorkspaceDescription:
      "Travail rapide qui n'appartient à aucun projet",
    deleteAction: "Supprimer le projet",
    sortByRecent: "Trier par plus récent",
    welcomeTitle: "Mettons-nous au travail",
    description:
      "Organisez vos sessions et choisissez précisément les dossiers auxquels l'IA peut accéder.",
    createAction: "Nouveau projet",
    createDescription: "Choisissez les dossiers auxquels l'IA peut accéder",
    createTitle: "Nouveau projet",
    editTitle: "Modifier le projet",
    index: {
      title: "Indexer « {name} » ?",
      description:
        "Pine explorera les dossiers du projet dans une nouvelle session pour découvrir leur contenu, afin que les sessions suivantes comprennent mieux le projet. La demande est placée dans la zone de saisie : complétez-la puis envoyez-la.",
      confirm: "Indexer le projet",
      later: "Pas maintenant",
      prompt:
        "Indexe ce projet : prends connaissance de ce qu'il contient, pour que les prochaines sessions sachent dès le départ sur quoi je travaille, sans que j'aie à le réexpliquer.\n\n- Parcours les documents, tableurs et autres éléments des dossiers du projet pour comprendre ce que je fais, ce que je dois livrer et où cela en est. S'il y a beaucoup de fichiers, commence par l'arborescence et les quelques-uns qui en disent le plus.\n- Relève le contexte dont dépend le travail : à quoi servent les documents, quelles versions sont à jour et lesquelles sont des brouillons ou périmées, les personnes, organisations et termes qui reviennent souvent, ainsi que les formats, le style et les conventions en usage.\n- Si la mémoire est disponible, conserve cela dans quelques notes de projet. N'y mets ni mots de passe, ni numéros d'identité ou de compte bancaire, ni autres données sensibles.\n- Il s'agit seulement de lire et de prendre des notes : ne modifie aucun fichier.\n- Termine par quelques phrases sur ta compréhension du projet et pose-moi les questions auxquelles les fichiers ne répondent pas. Si les dossiers ne contiennent pas encore grand-chose, demande-moi ce que je compte y faire.",
      extraLine:
        "Consignes supplémentaires : [[facultatif, ignoré si laissé tel quel]]",
    },
    openAction: "Ouvrir",
    emptyTitle: "Aucun projet pour le moment",
    emptyDescription:
      "Créez un projet et sélectionnez les dossiers auxquels l'IA peut accéder pour ses tâches.",
    folderCount: "{count} dossiers",
    unavailable: "Indisponible",
    lastOpened: "Dernière ouverture : {date}",
    projectActions: "Actions pour {name}",
    deleteTitle: "Supprimer le projet ?",
    deleteDescription:
      "Cela supprime les métadonnées Pine et les sessions de « {name} ». Les fichiers que vous avez ajoutés ne sont jamais supprimés.",
    searchLabel: "Rechercher des projets",
    searchPlaceholder: "Rechercher des projets…",
    access: {
      metadata: "Métadonnées du fichier",
      file: "Fichier",
      text: "Texte",
      lines: "{count} lignes",
      sendToTab: "Envoyer vers un onglet…",
      noSessionTabs: "Aucun onglet de session ouvert",
      sendFailed: "Impossible de joindre le fichier à la session",
      readOnly: "Lecture seule",
      readWrite: "Lecture et écriture",
    },
    editor: {
      dialogDescription:
        "Définissez le nom du projet et les dossiers auxquels ses sessions peuvent accéder.",
      nameLabel: "Nom du projet",
      namePlaceholder: "Mon nouveau projet",
      iconLabel: "Icône du projet",
      colorThemeLabel: "Couleur d'accent du projet",
      colorThemes: {
        default: "Pine par défaut",
        neutral: "Neutre",
        olive: "Olive",
        red: "Rouge",
        rose: "Rose",
        orange: "Orange",
        green: "Vert",
        blue: "Bleu",
        yellow: "Jaune",
        violet: "Violet",
      },
      defaultFolderLabel: "Dossier par défaut",
      chooseDefaultFolder: "Choisir le dossier par défaut",
      changeDefaultFolder: "Changer",
      contextFoldersLabel: "Dossiers de contexte supplémentaires (facultatif)",
      addContextFolders: "Ajouter des dossiers",
      overlappingFoldersSkipped:
        "Dossiers ignorés : déjà dans le projet, ou contenant un de ses dossiers ou situés à l'intérieur",
      foldersOverlap:
        "Les dossiers d'un projet ne peuvent pas être répétés ni imbriqués les uns dans les autres. Retirez le dossier qui se chevauche et réessayez",
      removeFolder: "Retirer le dossier",
      folderName: "Nom affiché",
      folderPath: "Chemin",
      accessLabel: "Accès",
      actionsLabel: "Actions",
      folderAccess: "Accès pour {name}",
      hostFolder: {
        title: "Dossier sur l'ordinateur de Pine",
        description:
          "Le navigateur ne peut pas parcourir l'ordinateur sur lequel Pine s'exécute. Saisissez le chemin complet du dossier.",
        placeholder: "/Users/vous/Projects/app",
        hint: "Utilisez un chemin absolu, par exemple /Users/vous/Projects/app.",
        absoluteRequired: "Saisissez un chemin absolu.",
        confirm: "Ajouter",
      },
    },
  },
  skills: {
    title: "Skills",
    description:
      "Gérez les instructions globales et celles du projet. Les interrupteurs globaux ne s'appliquent qu'à ce projet.",
    scope: { global: "Global", project: "Projet" },
    piPackageReadOnly:
      "Fourni par un paquet Pi installé. Modifiez la source du paquet pour changer cette Skill.",
    globalEnabledLabel: "Utiliser {name} dans ce projet",
    new: "Nouvelle Skill",
    create: "Créer",
    empty: "Aucune Skill dans cet espace",
    untitled: "Skill sans nom",
    draftBadge: "Brouillon",
    emptyDescription:
      "Une Skill est un ensemble d'instructions réutilisable. L'agent l'utilise de lui-même quand une tâche correspond à sa description.",
    nameLabel: "Nom",
    namePlaceholder: "release-notes",
    nameHint:
      "Non modifiable ensuite. La saisie est convertie en minuscules, chiffres et tirets.",
    nameErrors: {
      required: "Saisissez un nom",
      invalid:
        "Utilisez uniquement des minuscules, chiffres et tirets, sans tiret final",
      tooLong: "Le nom ne peut pas dépasser {max} caractères",
    },
    descriptionLabel: "Quand l'utiliser",
    descriptionPlaceholder:
      "Par exemple : À utiliser pour rédiger des notes de version. Regroupe les changements visibles au format du CHANGELOG du projet.",
    descriptionHint: "L'agent s'en sert pour décider quand utiliser la Skill.",
    descriptionErrors: {
      required: "Décrivez ce que fait cette Skill et quand l'utiliser",
      tooLong: "La description ne peut pas dépasser {max} caractères",
    },
    instructionsLabel: "Instructions",
    instructionsHint:
      "Markdown pris en charge. L'agent lit l'intégralité du contenu quand il utilise la Skill.",
    contentPlaceholder:
      "Écrivez les étapes, règles et exemples que l'agent doit suivre pour cette tâche",
    templatesLabel: "Partir de :",
    templates: {
      workflow: {
        label: "Procédure",
        content:
          "## Objectif\n\n- \n\n## Étapes\n\n1. \n2. \n3. \n\n## Terminé quand\n\n- \n",
      },
      checklist: {
        label: "Liste de règles",
        content:
          "## Champ d'application\n\n- \n\n## Toujours\n\n- \n\n## À éviter\n\n- \n\n## Exemples\n\n\n",
      },
      reference: {
        label: "Référence",
        content:
          "## Contexte\n\n\n\n## Notions clés\n\n- \n\n## Questions fréquentes\n\n- \n",
      },
    },
    optional: "Facultatif",
    licenseLabel: "Licence",
    licenseNone: "Aucune",
    licenseCustom: "Autre…",
    licenseCustomPlaceholder: "Nom ou fichier de licence, p. ex. LICENSE.txt",
    compatibilityLabel: "Environnement requis",
    compatibilityPlaceholder:
      "Par exemple : Nécessite git et Node.js 20 ou plus",
    compatibilityHint:
      "Outils en ligne de commande, systèmes ou accès réseau dont dépend cette Skill.",
    compatibilityTooLong: "{max} caractères maximum",
    allowedToolsLabel: "Outils pré-approuvés",
    allowedToolsHint:
      "Indique à l'agent qu'il peut utiliser ces outils dès que la Skill est utilisée. Les autorisations et approbations de Pine restent en vigueur.",
    allowedToolsCustomPlaceholder: "Autre outil, Entrée pour l'ajouter",
    allowedToolsAdd: "Ajouter",
    removeTool: "Retirer {name}",
    toolGroups: {
      inspect: "Consulter",
      modify: "Modifier",
      run: "Exécuter",
      web: "Web",
    },
    tools: {
      read: "Lire un fichier",
      find: "Trouver des fichiers par nom",
      grep: "Chercher dans le contenu",
      edit: "Modifier des fichiers existants",
      write: "Créer ou écraser des fichiers",
      shell: "Exécuter des commandes shell",
      webSearch: "Rechercher sur le web",
      webFetch: "Ouvrir une URL",
    },
    unsaved: "Modifications non enregistrées",
    resourcesLabel: "Ressources incluses :",
    deleteTitle: "Supprimer la Skill ?",
    deleteDescription:
      "Voulez-vous vraiment supprimer « {name} » ? Cette action est irréversible.",
  },
  usage: {
    title: "Utilisation",
    description: "Ce que chaque modèle a consommé, et à quel coût.",
    range: "Période",
    ranges: { "7": "7 jours", "30": "30 jours", "90": "90 jours", all: "Tout" },
    source: "Source",
    sources: { all: "Tous les modèles", octavo: "Octavo" },
    octavoUnavailable:
      "Octavo ne peut pas afficher ses relevés pour le moment. Réessayez plus tard.",
    octavoNote:
      "Ce que votre compte a utilisé avec Octavo, sur tous les ordinateurs. Les demandes faites ici figurent aussi dans « Tous les modèles ». Les coûts suivent le prix public de chaque modèle et ne sont pas une facture ; la recherche web et la lecture de pages n’en indiquent pas.",
    octavoSince:
      "Octavo conserve des relevés depuis le {date} ; l’utilisation antérieure n’est pas incluse.",
    groupBy: "Regrouper par",
    dimensions: { model: "Modèle", kind: "Usage", project: "Projet" },
    measure: "Mesure",
    cost: "Coût",
    tokens: "Tokens",
    requests: "Requêtes",
    cached: "{percent} de l’entrée depuis le cache",
    requestCount: "{count} requêtes",
    tokenCount: "{count} tokens",
    chartByDay: "Utilisation par jour",
    chartByMonth: "Utilisation par mois",
    rest: "Autres",
    outsideProjects: "Hors projet",
    showAll: "Tout afficher ({count})",
    showLess: "Réduire",
    empty: "Aucune utilisation sur cette période",
    emptyDescription:
      "Choisissez une période plus longue ou commencez une conversation.",
    loadFailed: "Impossible de charger l’utilisation",
    retry: "Réessayer",
    note: "Calculé à partir des conversations que Pine conserve : celles qui ont été supprimées ne comptent pas. Les coûts suivent le prix public de chaque modèle ou le montant indiqué par le service ; ce n’est pas une facture, et les modèles utilisés par abonnement ne sont pas facturés ainsi. « – » signifie que le modèle est gratuit ou que son prix est inconnu. Les titres, les examens des approbations, l’optimisation des prompts, la traduction en direct et la génération d’images sont comptés depuis l’ajout de cette page à Pine.",
    kinds: {
      chat: "Conversations",
      sideChat: "Discussions parallèles",
      compaction: "Compactage du contexte",
      cache: "Maintien du cache",
      title: "Titres",
      approval: "Examens des approbations",
      prompt: "Optimisation des prompts et suggestions de réponse",
      translation: "Traduction en direct",
      image: "Génération d’images",
      video: "Génération de vidéos",
      other: "Autre",
    },
  },
  sessions: {
    moreSidebarMenu: "Plus",
    searchTitle: "Rechercher des sessions",
    searchDescription:
      "Recherchez dans les titres et le contenu des conversations de tous les projets",
    searchPlaceholder: "Rechercher dans le contenu des sessions",
    searchAction: "Rechercher des sessions",
    attachTitle: "Ajouter une conversation",
    attachDescription:
      "Recherchez une conversation à joindre sous forme de fichier JSONL",
    searching: "Recherche en cours",
    newSession: "Nouvelle session",
    showMore: "Afficher plus",
    newProjectSession: "Nouvelle session dans {project}",
    current: "Actuelle",
    noSessions: "Aucune session pour le moment",
    fromWeChat: "Depuis WeChat",
    fromAssistant: "Du Chef d’orchestre",
    dispatchedByAssistant: "Confiée par le Chef d’orchestre",
    usedFromWeChat: "Utilisée depuis WeChat",
    awaitingApproval: "En attente de votre approbation",
    awaitingAnswer: "En attente de votre réponse",
    statusRunning: "En cours",
    statusUnread: "Non lu",
    showSubSessions: "Afficher les sous-sessions ({count})",
    hideSubSessions: "Masquer les sous-sessions ({count})",
    onDevice: "Sur {device}",
    deleteEverywhere:
      "Elle sera aussi supprimée du cloud et de vos autres appareils.",
    deleteOnlyHere:
      "Elle est seulement retirée de cet appareil et reste sur {device}.",
    deleteSubSessions: "Sous-sessions supprimées avec elle : {count}.",
    noResults: "Aucune session correspondante",
    groupTitle: "Dossiers de sessions",
    createGroupAction: "Nouveau dossier",
    newProjectGroup: "Nouveau dossier dans {project}",
    createGroupTitle: "Créer un dossier",
    createGroupDescription: "Regroupez les conversations liées du projet.",
    renameGroupAction: "Renommer le dossier",
    renameGroupTitle: "Renommer le dossier",
    renameGroupDescription: "Saisissez un nouveau nom pour ce dossier.",
    deleteGroupAction: "Supprimer le dossier",
    deleteGroupTitle: "Supprimer le dossier ?",
    deleteGroupDescription:
      "Le dossier « {name} » sera supprimé. Ses conversations retournent dans le projet et sont conservées.",
    groupNameLabel: "Nom du dossier",
    groupNamePlaceholder: "p. ex. Planification produit",
    emptyGroup: "Aucune conversation dans ce dossier",
    pinned: "Épinglées",
    pinAction: "Épingler la conversation",
    unpinAction: "Désépingler la conversation",
    moveToGroupAction: "Déplacer vers un dossier",
    removeFromGroupAction: "Retirer du dossier",
    renameAction: "Renommer la conversation",
    findAction: "Rechercher dans la conversation",
    forkAction: "Dupliquer la conversation",
    forkName: "{name} (copie)",
    exportAction: "Exporter la conversation",
    exportSuccess: "Conversation exportée",
    exportFailedTitle: "Impossible d'exporter la conversation",
    exportFailedDescription:
      "Choisissez un emplacement accessible en écriture pour le fichier Markdown, puis réessayez.",
    renameTitle: "Renommer la conversation",
    renameDescription: "Saisissez un nouveau nom pour cette conversation.",
    nameLabel: "Nom de la conversation",
    deleteAction: "Supprimer la conversation",
    deleteTitle: "Supprimer la conversation ?",
    deleteDescription:
      "« {name} » et ses messages seront supprimés définitivement.",
  },
  mcp: {
    title: "Serveurs MCP",
    description:
      "Connectez des outils externes via l'adaptateur MCP. Les modifications s'appliquent à la session en cours.",
    project: "Projet",
    global: "Tous les projets",
    name: "Nom du serveur",
    definition: "Configuration du serveur (JSON)",
    definitionHelp:
      "Utilisez command et args pour un serveur local, ou url pour un serveur distant. D'autres options de l'adaptateur peuvent être ajoutées ici.",
    configured: "Configurés",
    status: {
      connected: "Connecté",
      disabled: "Désactivé",
      needsAuth: "Autorisation requise",
      failed: "Échec de la connexion",
      cached: "En cache",
      notConnected: "Non connecté",
    },
    enabled: "Activer le serveur",
    empty: "Aucun serveur configuré",
    emptyDescription:
      "Ajoutez un serveur pour rendre ses outils disponibles à l'agent.",
    add: "Ajouter un serveur",
    edit: "Modifier",
    editTitle: "Modifier le serveur MCP",
    remove: "Retirer",
    cancel: "Annuler",
    save: "Enregistrer",
    refresh: "Actualiser l'état",
    saved: "Serveur MCP enregistré",
    removed: "Serveur MCP retiré",
    invalidName:
      "Utilisez des lettres, des chiffres, des points, des tirets bas ou des traits d'union pour le nom du serveur.",
    invalidDefinition:
      "Saisissez un objet JSON contenant une commande ou une URL.",
    duplicateName: "Un serveur portant ce nom existe déjà dans cette portée.",
    removeTitle: "Retirer le serveur MCP ?",
    removeDescription: "Retirer {name} de cette configuration ?",
  },
  project: {
    cacheLoss: {
      switched: "Passage à {model}. ",
      cost: "Changer de modèle au milieu d'une longue conversation peut rendre le prochain message bien plus lent et bien plus coûteux, et les performances du modèle peuvent être moins stables.",
      allowance:
        "Changer de modèle au milieu d'une longue conversation peut rendre le prochain message bien plus lent et bien plus gourmand en quota, et les performances du modèle peuvent être moins stables.",
      switchBack: "Revenir au précédent",
      confirmTitle: "Passer à {model} ?",
      confirmAction: "Changer",
    },
    octavoTrial: {
      available:
        "Vous pouvez essayer Octavo {plan} pendant {days} jours. L’essai commence avec votre premier message. Votre forfait sera ensuite Free, sans aucun prélèvement.",
      started:
        "Votre essai de {plan} a commencé et se termine le {date}. Votre forfait sera ensuite Free, sans aucun prélèvement.",
      ending:
        "Votre essai de {plan} se termine le {date}. Vous avez utilisé {used} de son quota. Avec Free, le quota hebdomadaire est plus petit, moins de tâches s’exécutent en même temps et seuls les modèles de Free sont inclus. Rien n’est prélevé.",
    },
    octavoUsage: {
      fast: "Vous consommez votre quota Octavo plus vite qu’il ne se renouvelle : {used} déjà utilisés.",
      low: "Il ne reste que {left} de votre quota Octavo.",
      "used-up": "Votre quota Octavo est épuisé.",
      subscribe: "S’abonner",
      buyCredits: "Acheter des crédits",
      testModel: {
        fast: "Vous consommez la limite hebdomadaire de {model} plus vite qu’elle ne se renouvelle : {used} déjà utilisés.",
        low: "Il ne reste que {left} de la limite de {model}.",
        "used-up":
          "La limite de {model} est épuisée. Les autres modèles restent utilisables.",
      },
    },
    sideChat: {
      title: "Chat latéral",
      followUpTitle: "Question de suivi",
      notSaved: "Non enregistré",
      delete: "Supprimer la question de suivi",
      close: "Fermer le chat latéral",
      readOnlyHint:
        "Posez une question sur cette conversation. Un chat latéral peut lire des fichiers et chercher sur le web, mais ne peut rien modifier.",
      placeholder: "Posez une question",
      stop: "Arrêter",
      send: "Envoyer",
      sendFailed: "Impossible d’envoyer la question",
      deleteFailed: "Impossible de supprimer la question de suivi",
      deleteTitle: "Supprimer cette question de suivi ?",
      deleteDescription:
        "La question de suivi et ses réponses seront définitivement supprimées, et le passage ne sera plus surligné.",
      deleteConfirm: "Supprimer",
      openFailed: "Impossible d’ouvrir le chat latéral",
      needsConversation: "Envoyez d’abord un message",
      waitForMessage: "Attendez la fin de la réponse",
      overlaps: "Ce texte fait déjà partie d’une question de suivi",
      discardTitle: "Fermer le chat latéral ?",
      discardDescription:
        "Ce chat latéral n’est pas enregistré. Le fermer supprime ses questions et réponses.",
      discard: "Fermer et supprimer",
      discardTabTitle: "Fermer cet onglet ?",
      discardTabDescription:
        "Cette conversation contient un chat latéral non enregistré. Fermer l’onglet supprime définitivement ses questions et réponses.",
      discardTab: "Fermer l’onglet",
    },
    choices: { listLabel: "Vos choix" },
    quote: {
      label: "Citation",
      listLabel: "Passages cités",
      remove: "Retirer la citation",
      comment: "Commentaire",
    },
    selection: {
      label: "Texte sélectionné",
      quote: "Citer",
      followUp: "Approfondir",
    },
    closeProject: "Fermer le projet",
    workbench: {
      toggle: "Afficher ou masquer l'espace de travail",
      switchPanel: "Changer de panneau",
      resize: "Redimensionner l'espace de travail",
      resizeCards: "Redimensionner les cartes",
      addCard: "Ajouter une carte",
      closeCard: "Fermer la carte",
      beta: "Bêta",
      panels: {
        artifacts: "Artefacts",
        tasks: "Processus en arrière-plan",
        preview: "Aperçu",
        files: "Fichiers",
        "side-chat": "Chat latéral",
        "live-context": "Contexte en direct",
      },
      liveContext: {
        start: "Démarrer",
        resume: "Reprendre",
        continue: "Continuer",
        pause: "Pause",
        stop: "Arrêter",
        sources: "Sources",
        language: "Langue",
        options: "Options de capture",
        source: {
          mic: "Micro",
          system: "Audio système",
        },
        speaker: {
          mic: "Moi",
          system: "Autres",
        },
        state: {
          preparing: "Préparation…",
          downloading: "Téléchargement du modèle vocal…",
          listening: "Écoute en cours",
          connecting: "Connexion…",
          paused: "En pause",
          stopping: "Arrêt…",
        },
        engine: {
          label: "Transcrire avec",
          octavo: "Octavo",
          octavoNote: "Distingue les intervenants et reconnaît la langue",
          device: "Sur ce Mac",
          deviceNote: "Gratuit, même hors ligne",
          signIn: "Se connecter pour utiliser Octavo",
          fallbackLanguage: "Langue si ce Mac prend le relais",
        },
        fallback: {
          title: "Ce Mac transcrit en ce moment",
          usage_limit:
            "Votre utilisation d’Octavo est épuisée. Les intervenants ne sont pas distingués pour l’instant.",
          usage_limit_until:
            "Votre utilisation d’Octavo est épuisée jusqu’au {time}. Les intervenants ne sont pas distingués d’ici là.",
          plan_closed:
            "Votre offre ne permet pas d’utiliser Octavo actuellement. Les intervenants ne sont pas distingués pour l’instant.",
          account:
            "Octavo n’est pas disponible pour votre compte. Les intervenants ne sont pas distingués pour l’instant.",
          signed_out:
            "Vous êtes déconnecté d’Aldine Account. Les intervenants ne sont pas distingués pour l’instant.",
          unreachable:
            "Octavo est injoignable. Pine continue d’essayer et y reviendra de lui-même.",
          unavailable:
            "Octavo ne peut pas transcrire pour le moment. Les intervenants ne sont pas distingués pour l’instant.",
        },
        speakers: {
          numbered: "Locuteur {n}",
          rename: "Renommer",
          mergeInto: "Fusionner avec",
          chipHint: "Cliquer pour renommer ou fusionner",
          resetName: "Utiliser « {name} »",
          manage: "Intervenants",
          title: "Intervenants",
          nameOf: "Nom de {name}",
          segments: "{n} segment | {n} segments",
          mergeLabel: "Fusionner {name} avec",
          unknown: "Locuteur pas encore identifié",
          echo: "Écho du son système",
        },
        elsewhere: "Une autre conversation capture déjà le contexte en direct.",
        empty: {
          octavo:
            "Transcrit une réunion ou un cours pour cette conversation et distingue les intervenants. L’audio est envoyé à Octavo pour être transcrit et n’est jamais enregistré.",
          device:
            "Transcrit une réunion ou un cours sur ce Mac, pour cette conversation. L’audio n’est jamais enregistré.",
        },
        systemSilent: {
          title: "Aucun audio système pour l’instant",
          description:
            "Si un son est en cours, autorisez Pine dans Réglages Système › Confidentialité et sécurité › Enregistrement de l’écran et de l'audio système.",
        },
        languageMismatch: {
          title: "On dirait du {language}",
          description:
            "Le contexte en direct écoute en {current}. Changer conserve la transcription et continue en {language}.",
          action: "Passer en {language}",
        },
        transcript: "Transcription",
        waiting: "En attente des premiers mots…",
        waitingPaused: "En pause. Reprenez pour continuer la transcription.",
        menu: "Actions du contexte en direct",
        delete: {
          action: "Supprimer le contexte en direct",
          title: "Supprimer ce contexte en direct ?",
          description:
            "La transcription et les noms des intervenants de cette conversation seront définitivement supprimés. Cette action est irréversible.",
          stopsCapture: "La capture s’arrête d’abord.",
          confirm: "Supprimer",
          failed: "Impossible de supprimer le contexte en direct",
        },
        level: "Niveau d’entrée",
        levelBoth:
          "Niveau d’entrée : micro dans la couleur du texte, audio système en gris",
        noSession:
          "Ouvrez une conversation pour y capturer le contexte en direct.",
        showElsewhere: "Afficher",
        openSettings: "Ouvrir Réglages Système",
        translation: {
          toggle: "Traduire en {language}",
          into: "Traduire en",
          sameLanguage:
            "La parole est déjà en {language} : rien ne sera traduit.",
          pending: "Traduction en cours",
          error: {
            no_model: {
              title: "Aucun modèle pour traduire",
              description:
                "Choisissez un modèle de traduction en direct dans Réglages › Modèles, puis réactivez la traduction. La transcription continue.",
            },
            failed: {
              title: "La traduction ne fonctionne pas pour le moment",
              description:
                "Pine continue d’essayer. La transcription continue.",
            },
          },
        },
        dismiss: "Fermer",
        error: {
          permission: {
            mic: {
              title: "L’accès au micro est désactivé",
              description:
                "Autorisez Pine dans Réglages Système › Confidentialité et sécurité › Microphone, puis recommencez.",
            },
            system: {
              title: "L’accès à l'audio système est désactivé",
              description:
                "Autorisez Pine dans Réglages Système › Confidentialité et sécurité › Enregistrement de l’écran et de l'audio système, puis recommencez.",
            },
          },
          unsupported_locale: "Ce Mac ne peut pas transcrire cette langue",
          assets_failed: "Impossible de télécharger le modèle vocal",
          generic: "Le contexte en direct a rencontré un problème",
        },
        loadFailed: "Impossible de charger la transcription",
        actionFailed: "Le contexte en direct ne répond pas",
        unavailable: {
          platform:
            "Le contexte en direct nécessite macOS 26 ou version ultérieure.",
          "helper-missing":
            "Cette version de Pine n’inclut pas le contexte en direct.",
        },
      },
      artifacts: {
        empty:
          "Les fichiers que Pine remet comme résultats de cette conversation apparaissent ici.",
        openFailed: "Impossible d'ouvrir ce fichier",
        preview: "Aperçu dans l'espace de travail",
        versions: {
          menu: "Historique des versions",
          currentFile: "Fichier actuel",
          openFailed: "Impossible d’ouvrir cette version",
          viewing: "Version du {time}",
          backToCurrent: "Revenir au fichier actuel",
          count: "{count} versions conservées",
          loadFailed: "Impossible de charger l'historique des versions",
          empty:
            "Aucune version de ce fichier n'a été conservée. Les versions sont conservées dès que Pine le remet à nouveau.",
          current: "Actuelle",
          backup: "Avant restauration",
          pruned: "Supprimée pour libérer de l'espace",
          tooLarge: "Trop volumineuse pour être conservée",
          failed: "Non conservée",
          compare: "Comparer avec le fichier actuel",
          compareFailed: "Impossible de comparer cette version",
          identical: "Cette version est identique au fichier actuel.",
          binary: "Ce fichier ne peut pas être comparé comme du texte.",
          missing: "Le fichier n'existe plus à cet emplacement.",
          diffTooLarge: "Ce fichier est trop volumineux pour être comparé.",
          modified: "Le fichier a changé depuis sa dernière remise.",
          readOnly:
            "Seuls les fichiers d'un dossier de projet en lecture-écriture peuvent être restaurés.",
          restore: "Restaurer",
          restoreTitle: "Restaurer cette version ?",
          restoreDescription:
            "{name} sera remplacé par la version du {time}. Le fichier actuel reste dans l'historique, vous pouvez donc annuler.",
          restored: "Version restaurée",
          restoreFailed: "Impossible de restaurer cette version",
          saveAs: "Enregistrer sous…",
          saveFailed: "Impossible d’enregistrer cette version",
          saved: "Copie de cette version enregistrée",
        },
      },
      preview: {
        empty: "Choisissez un fichier dans Artefacts pour l'afficher ici.",
        failed: "Impossible de charger ce fichier",
        unsupported: "Ce fichier ne peut pas être prévisualisé",
        openInTab: "Ouvrir dans un onglet",
      },
    },
    todos: {
      heading: "Tâches",
      progress: "{completed}/{total}",
      blockedBy: "après {ids}",
      statuses: {
        pending: "En attente",
        in_progress: "En cours",
        completed: "Terminée",
        deleted: "Supprimée",
      },
      dialog: {
        title: "Toutes les tâches",
        summaryCompleted: "{completed}/{total} terminées",
        summaryInProgress: "{count} en cours",
        summaryPending: "{count} en attente",
        emptyTitle: "Aucune tâche pour le moment",
        emptyDescription: "Demandez à l'agent d'en ajouter !",
      },
    },
    backgroundTasks: {
      heading: "Processus en arrière-plan",
      running: "{count} en cours d'exécution",
      empty: "Aucun processus en arrière-plan",
      stop: "Arrêter",
      native: "Autorisations natives",
      sandboxed: "Bac à sable du projet",
      exitCode: "sortie {code}",
      stopped: "{name} arrêté",
      stopFailed: "Impossible d'arrêter le processus",
      statuses: {
        running: "En cours",
        completed: "Terminé",
        failed: "Échec",
        killed: "Arrêté",
      },
      dialog: {
        description: "{status} · {id}",
        duration: "Durée",
        started: "Début",
        ended: "Fin",
        permissions: "Autorisations",
        timeout: "Délai d'expiration",
        timeoutValue: "{seconds} s",
        exitCode: "Code de sortie",
        command: "Commande",
        details: "Description",
        outputFile: "Fichier de sortie",
        error: "Erreur",
        output: "Sortie",
        noOutput: "Aucune sortie pour le moment",
        outputTail: "Affichage des {shown} dernières lignes sur {total}",
        outputFailed: "Impossible de lire la sortie",
        copyPath: "Copier le chemin",
        pathCopied: "Chemin de sortie copié",
        copyFailed: "Impossible de copier le chemin",
        gone: "Ce processus n'est plus disponible.",
      },
    },
    preferences: "Réglages du projet",
    manageProjects: "Gérer les projets",
    version: "Version {version}",
    skills: "Skills",
    preview: {
      file: "Fichier",
      text: "Texte",
      lines: "{count} lignes",
      pages: "{count} pages",
      sendToTab: "Envoyer vers un onglet…",
      sendSelectionToTab: "Envoyer la sélection vers un onglet…",
      rendered: "Rendu",
      invertColors: "Inverser les couleurs",
      zoom: "Zoom",
      zoomValue: "Zoom : {value} %",
      openDefault: "Ouvrir avec l'application par défaut",
      openDefaultFailed:
        "Impossible d'ouvrir le fichier avec l'application par défaut",
      selectedContent: "Contenu sélectionné",
      newSession: "Créer une session",
      noSessionTabs: "Aucun onglet de session ouvert",
      sendFailed: "Impossible de joindre le fichier à la session",
      failedTitle: "Impossible d'afficher l'aperçu du fichier",
      failedDescription:
        "Le fichier a peut-être été déplacé ou supprimé, ou utilise un encodage ou un format multimédia non pris en charge.",
      retry: "Réessayer",
      unsupportedTitle: "Aperçu indisponible",
      unsupportedDescription:
        "Sont pris en charge : texte et code, images, audio et vidéo, PDF, documents Office, archives, e-mails, livres numériques, plans CAO, modèles 3D, et plus encore.",
      tooLarge:
        "Les fichiers texte de plus de 2 Mo ne peuvent pas encore être prévisualisés.",
      documentTooLarge:
        "Les fichiers de plus de 1 Go ne peuvent pas encore être prévisualisés.",
      documentControls: "Commandes du document",
      search: "Rechercher dans le document",
      searchPrevious: "Occurrence précédente",
      searchNext: "Occurrence suivante",
      searchCount: "{current}/{total}",
      previousPage: "Page précédente",
      nextPage: "Page suivante",
      page: "Page",
      fitWidth: "Ajuster à la largeur",
      play: "Lire",
      pause: "Pause",
      seek: "Position de lecture",
      mute: "Couper le son",
      unmute: "Rétablir le son",
      media: {
        controls: "Commandes du lecteur",
        loop: "Lecture en boucle",
        speed: "Vitesse de lecture",
        volume: "Volume",
        fullscreen: "Plein écran",
        exitFullscreen: "Quitter le plein écran",
        pictureInPicture: "Image dans l’image",
        exitPictureInPicture: "Quitter l’image dans l’image",
        commentMoment: "Commenter ce moment",
        commentSpan: "Commenter {span}",
        commentHint:
          "Faites glisser sur la chronologie avec Maj, ou appuyez sur I et O, pour marquer un passage.",
        commentAt: "Commentaire à {time} : {comment}",
      },
      rotateLeft: "Pivoter à gauche",
      rotateRight: "Pivoter à droite",
      tableSize: "{rows} lignes · {columns} colonnes",
      rowNumber: "Numéro de ligne",
      truncatedRows: "Affichage des {count} premières lignes",
      table: "Tableau",
      fontSamplePlaceholder: "Saisissez un texte d'exemple",
      fontSampleCjk: "天地玄黄 宇宙洪荒 The quick brown fox",
      fontVersion: "Version {version}",
      fontGlyphs: "{count} glyphes",
      copyColor: "Copier {color}",
      colorCopied: "{color} copié",
      colorCopyFailed: "Impossible de copier la couleur",
      paletteEmpty: "La palette ne contient aucune couleur",
      layers: "Calques",
      showAllLayers: "Afficher tous les calques",
      hideAllLayers: "Masquer tous les calques",
      pianoRoll: "Piano roll",
      midiTempo: "{bpm} BPM",
      midiTracks: "{count} pistes",
      midiNotes: "{count} notes",
      midiTrack: "Piste",
      midiInstrument: "Instrument",
      midiChannel: "Canal",
      midiNoteCount: "Notes",
      psdUntitledLayer: "Calque sans titre",
      midiUntitled: "Piste {index}",
      midiPercussion: "Percussions",
      toggleTrack: "Afficher ou masquer {name}",
      archiveFilter: "Filtrer les fichiers",
      archiveChoose: "Choisissez un fichier à prévisualiser",
      archiveLocked: "Cette archive est chiffrée",
      archiveWrongPassword: "Le mot de passe est incorrect",
      archivePassword: "Mot de passe",
      archiveUnlock: "Ouvrir",
      sheet: "Feuille",
      sheetFallback: "Feuille {index}",
      geoNoProperties: "Cet élément n'a aucune propriété",
      modelFit: "Ajuster à la vue",
      modelDisplay: "Options d'affichage",
      modelWireframe: "Fil de fer",
      modelGrid: "Grille",
      modelAxes: "Axes",
      modelRotate: "Rotation automatique",
      modelStats: "{meshes} maillages · {triangles} triangles",
      modelUnsupported:
        "IFC et Rhino 3DM nécessitent un moteur de modélisation que Pine n'inclut pas encore.",
      modelPoints: "{points} points",
      zoomIn: "Zoom avant",
      zoomOut: "Zoom arrière",
      cadMonochrome: "Monochrome",
      cadExport: "Exporter en image",
      cadStats: "{entities} objets · {layers} calques",
      edaView: "Vue du contenu",
      edaStreams: "Flux {count}",
      edaStrings: "Texte {count}",
      edaStream: "Flux",
      edaSize: "Octets",
      edaText: "Texte",
      edaLayer: "Calque {layer}",
      ebookContents: "Sommaire",
      ebookChapterFailed: "Impossible d'ouvrir ce chapitre.",
      worksheet: "Feuille de calcul",
      slideshow: "Présenter",
      pageLabel: "Page {page}",
      typstFailed: "Ce document Typst ne se compile pas",
      mailView: "Vue du message",
      mailBody: "Message",
      mailHeaders: "En-têtes",
      mailFrom: "De",
      mailTo: "À",
      mailCc: "Cc",
      mailDate: "Date",
      mailEmpty: "Ce message n'a pas de corps",
      mailNoSubject: "(Sans objet)",
      mailUnknownSender: "Expéditeur inconnu",
      archiveEmpty: "Aucun fichier trouvé",
      archiveEmptyDescription:
        "L'archive est vide ou utilise une compression que Pine ne sait pas lire, comme Zstandard.",
      details: {
        title: "Détails",
        hide: "Masquer la barre latérale",
        type: "Type",
        size: "Taille",
        modified: "Modifié",
        created: "Créé",
        location: "Emplacement",
        encoding: "Encodage",
        lines: "Lignes",
        dimensions: "Dimensions",
        duration: "Durée",
        pages: "Pages",
        rows: "Lignes",
        columns: "Colonnes",
        yes: "Oui",
        no: "Non",
        properties: {
          title: "Titre",
          subject: "Sujet",
          author: "Auteur",
          lastModifiedBy: "Dernière modification par",
          application: "Application",
          producer: "Producteur",
          keywords: "Mots-clés",
          documentCreated: "Document créé",
          documentModified: "Document modifié",
          published: "Publié",
          publisher: "Éditeur",
          identifier: "Identifiant",
          language: "Langue",
          version: "Version du format",
          words: "Mots",
          characters: "Caractères",
          paragraphs: "Paragraphes",
          slides: "Diapositives",
          sheets: "Feuilles",
          chapters: "Chapitres",
          tables: "Tables",
          layers: "Calques",
          colorMode: "Mode colorimétrique",
          bitDepth: "Profondeur",
          resolution: "Résolution",
          frames: "Images",
          camera: "Appareil photo",
          taken: "Prise de vue",
          codec: "Codec",
          frameRate: "Fréquence d’images",
          sampleRate: "Fréquence d’échantillonnage",
          channels: "Canaux",
          bitrate: "Débit",
          artist: "Artiste",
          album: "Album",
          from: "De",
          to: "À",
          cc: "Cc",
          sent: "Envoyé",
          attachments: "Pièces jointes",
          delimiter: "Séparateur",
          lineEndings: "Fins de ligne",
          syntax: "Syntaxe",
          entries: "Entrées",
          topics: "Sujets",
          encrypted: "Chiffré",
          fontFamily: "Famille de police",
          fontStyle: "Style",
          glyphs: "Glyphes",
          features: "Entités géographiques",
          geometry: "Géométrie",
          vertices: "Sommets",
          meshes: "Maillages",
          materials: "Matériaux",
          tracks: "Pistes",
          tempo: "Tempo",
          timeSignature: "Mesure",
          colors: "Couleurs",
          units: "Unités",
          entities: "Entités",
          uncompressedSize: "Taille décompressée",
          comment: "Commentaire",
        },
      },
      annotations: {
        comment: "Commenter",
        placeholder: "Ajouter un commentaire…",
        cancel: "Annuler",
        title: "Commentaires",
        empty: "Aucun commentaire pour l’instant",
        emptyDescription:
          "Les commentaires ajoutés dans l’aperçu apparaissent ici.",
        send: "Envoyer {count} commentaire | Envoyer {count} commentaires",
        clearAll: "Tout effacer",
        clearTitle: "Effacer tous les commentaires ?",
        clearDescription:
          "Cela supprime {count} commentaire de ce fichier. | Cela supprime {count} commentaires de ce fichier.",
        clearConfirm: "Effacer",
        edit: "Modifier",
        delete: "Supprimer",
        save: "Enregistrer",
        orphaned: "Texte d’origine modifié",
        fileChanged: "Fichier modifié",
        line: "Ligne {line}",
        lines: "Lignes {start}–{end}",
        sourceView: "Vue source",
        renderedView: "Vue rendue",
        page: "Page {number}",
        slide: "Diapositive {number}",
        area: "Zone",
        regionPercent:
          "Zone : {x} % depuis la gauche, {y} % depuis le haut, {width} % de large, {height} % de haut",
        regionOfSize: "{area} (total : {width} × {height} {unit})",
        emptyArea: "Encadrez ce qui doit changer et ajoutez un commentaire.",
        emptyAreaOrText:
          "Encadrez ce qui doit changer, ou sélectionnez du texte, et ajoutez un commentaire.",
        commentOnArea: "Commenter une zone",
        drawHint: "Faites glisser pour encadrer une zone",
        limit: "Un fichier peut contenir jusqu’à {max} commentaires.",
      },
    },
    contentTabs: {
      emptyTitle: "Aucun onglet ouvert",
      emptyDescription:
        "Sélectionnez un fichier dans la barre latérale pour l'afficher, ou démarrez une nouvelle session.",
      newSession: "Nouvelle session",
      addTab: "Ajouter un onglet de session",
      moreActions: "Plus d'actions",
      closeTab: "Fermer {name}",
      switchTab: "Changer d'onglet",
      switchComputer: "Changer d'ordinateur",
      tabListLabel: "Contenu ouvert",
      shortcuts: {
        newTab: "Nouvel onglet",
        closeTab: "Fermer l'onglet",
        newWindow: "Nouvelle fenêtre",
        toggleSidebar: "Afficher ou masquer la barre latérale gauche",
      },
    },
    composer: {
      sendTo: "Envoyer à {name}",
      sendToLabel: "Choisissez le projet de cette session",
      chooseProjectLabel: "Projets",
      chooseProjectPlaceholder: "Saisissez un nom de projet…",
      chooseProjectHint: "choisir",
      skipProjectHint: "fermer",
      noProjectMatches: "Aucun projet correspondant",
      commands: {
        label: "Commandes",
        mode: "Mode d’approbation",
        run: "exécuter",
        complete: "compléter",
        noOptions: "Aucune option correspondante",
        needsConversation: "disponible après le premier message",
        whileRunning: "disponible une fois la réponse terminée",
        notRunning: "aucune réponse en cours",
        noEffort: "non réglable pour ce modèle",
        text: {
          compact: "ce que le résumé doit retenir en priorité",
          rename: "le nouveau nom",
          side: "une question à poser aussitôt",
          new: "le premier message de la nouvelle session",
          search: "ce qu’il faut rechercher",
          orchestrator: "un message pour le Chef d’orchestre",
        },
        groups: {
          session: "Session",
          message: "Message",
          pine: "Pine",
        },
      },
      label: "Message de la session",
      placeholder: "Décrivez une tâche ou précisez ce dont vous avez besoin…",
      draftPlaceholder:
        "Décrivez une tâche, ou saisissez {'@'} pour choisir un projet",
      steeringPlaceholder: "Ajoutez des exigences ou changez de direction…",
      optimizePrompt: "Optimiser le prompt",
      optimizingPrompt: "Optimisation…",
      optimizePromptFailed: "Impossible d'optimiser le prompt",
      optimizePromptFailedDescription:
        "Vérifiez le modèle d'optimisation des prompts dans Réglages › Modèles, puis réessayez.",
      undoPromptOptimization: "Annuler l'optimisation",
      acceptReplySuggestion: "Appuyez sur Tab ou → pour utiliser la suggestion",
      useReplySuggestion: "Utiliser la suggestion",
      addAttachment: "Ajouter une pièce jointe",
      addFile: "Ajouter un fichier",
      addFolder: "Ajouter un dossier",
      addSession: "Conversation",
      addProject: "Projet",
      projectAttachment: "Projet",
      attachProjectTitle: "Ajouter un projet",
      attachProjectDescription:
        "L’agent peut aussi travailler dans ses dossiers, avec le même accès que dans ce projet.",
      noOtherProjects: "Aucun autre projet à ajouter.",
      folderAttachment: "Dossier",
      sessionAttachment: "Conversation",
      untitledSessionAttachment: "Conversation sans titre",
      attachmentLines: "Lignes {startLine}–{endLine}",
      openAttachment: "Ouvrir la pièce jointe {name}",
      attachmentOpenFailed:
        "Impossible d'ouvrir la pièce jointe avec l'application par défaut du système",
      removeAttachment: "Retirer la pièce jointe {name}",
      contextSelection: "Sélection « {text} »",
      authoring: {
        skill: "Création d’une compétence avec Pine",
        automation: "Création d’une automatisation avec Pine",
        mcp: "Gestion des serveurs MCP avec Pine",
        remove: "Passer à une conversation ordinaire",
      },
      folderGrants: {
        label: "Dossiers ouverts à cette conversation",
        revoke: "Retirer l’accès à {path}",
        revokeFailed: "Impossible de retirer l’accès au dossier",
      },
      contextCapturing: "Capture de l’app que vous utilisiez…",
      contextRemove: "pour retirer",
      contextRemoveButton: "Retirer le contexte",
      attachmentPickerFailed:
        "Impossible d'ouvrir ou d'inspecter les éléments sélectionnés",
      attachmentDropFailed:
        "Impossible d'inspecter les pièces jointes déposées",
      attachmentPasteFailed:
        "Impossible d'enregistrer le texte, l'image ou le fichier collé",
      sessionAttachmentFailed:
        "Impossible de joindre la conversation sélectionnée",
      dropAttachmentsTitle: "Déposez pour ajouter des pièces jointes",
      dropAttachmentsDescription:
        "Vous pouvez ajouter plusieurs fichiers ou dossiers à la fois",
      send: "Envoyer le message",
      steer: "Réorienter la réponse",
      stop: "Arrêter la réponse",
      sendWithoutScrolling: "Envoyer sans défiler jusqu’en bas",
      sendInBackground: "Envoyer en arrière-plan",
      dictate: "Dicter",
      stopDictation: "Arrêter la dictée",
      dictationPreparing: "Préparation…",
      dictationListening: "À l’écoute…",
      dictationFinishing: "Saisie des derniers mots…",
      dictationFailed: "La dictée n’a pas abouti",
      steerWithoutScrolling: "Réorienter sans défiler jusqu’en bas",
      withdrawSteering: "Retirer le message en attente",
      withdrawSteeringFailed: "Impossible de retirer le message en attente",
      withdrawSteeringLabel: "Retirer",
      titleSuggestion: "Renommer cette session en « {title} » ?",
      titleSuggestionHint:
        "Vous avez nommé cette session vous-même : Pine demande avant d'en changer le titre.",
      titleSuggestionAccept: "Renommer",
      titleSuggestionDismiss: "Pas maintenant",
      titleSuggestionNever: "Ne plus suggérer",
      titleSuggestionFailed:
        "Impossible de mettre à jour le titre de la session",
      sendSteeringNow: "Envoyer maintenant le message en attente",
      sendSteeringNowLabel: "Envoyer maintenant",
      sendSteeringNowFailed: "Impossible d'envoyer le message en attente",
      sendAllSteeringNowFailed: "Impossible d'envoyer les messages en attente",
      model: "Modèle",
      selectModel: "Choisir un modèle",
      reasoningEffort: "Niveau de raisonnement",
      approval: {
        askForPermissionLabel: "Je vérifie",
        askForPermission:
          "Demande confirmation pour les opérations non autorisées en dehors de l'espace de travail.",
        agentDecidesLabel: "Approbation automatique",
        agentDecides:
          "Équilibre autonomie et contrôle ; demande de façon sélective.",
        autonomousLabel: "Travail autonome",
        autonomous: "Maximise l'autonomie et ne s'arrête jamais pour demander.",
        yoloLabel: "YOLO",
        yolo: "Supprime toutes les restrictions d'autorisation. Déconseillé.",
        yoloConfirmTitle: "Activer « YOLO » ?",
        yoloConfirmDescription:
          "Même si les modèles de langage actuels ont beaucoup progressé, leurs résultats peuvent rester imprévisibles. Activer cette option signifie que vous assumez la responsabilité d'une perte de données irréversible et des autres risques possibles.",
        yoloConfirmAction: "Activer",
        yoloDontShowAgain: "Ne plus afficher",
        yoloHint:
          "YOLO est activé. Ce mode lève toutes les restrictions d'autorisation, ce qui peut entraîner une perte de données irréversible.",
      },
      contextUsage: {
        label: "Utilisation du contexte",
        usedTokens: "Tokens utilisés",
        contextWindow: "Fenêtre de contexte",
        utilization: "Utilisation",
        cost: "Coût de la conversation",
        cacheHitRate: "Taux de réussite du cache",
        responseSpeed: "Vitesse de réponse",
        peak: "Pointe",
        peakDescription:
          "DeepSeek facture le double à cette heure de la journée.",
        cacheExpired: "Cache expiré",
        cacheExpiredIdle:
          "La conversation est restée inactive un moment : le modèle doit la retraiter en entier. Le prochain message peut être plus lent et consommer davantage de quota.",
        cacheExpiredSwitchedAllowance:
          "Le nouveau modèle doit d’abord traiter toute la conversation. Le prochain message peut être plus lent et consommer davantage de quota.",
        cacheExpiredSwitchedCost:
          "Le nouveau modèle doit d’abord traiter toute la conversation. Le prochain message peut être plus lent et coûter plus cher.",
        cacheExpiredLevelAllowance:
          "Le niveau de raisonnement a changé : le modèle devra peut-être retraiter toute la conversation. Le prochain message peut être plus lent et consommer davantage de quota.",
        cacheExpiredLevelCost:
          "Le niveau de raisonnement a changé : le modèle devra peut-être retraiter toute la conversation. Le prochain message peut être plus lent et coûter plus cher.",
        unknown: "Inconnu",
        compactNow: "Compacter le contexte maintenant",
        compacting: "Compactage…",
        costLimit: "Limite de coût de la session",
        limitReachedTitle: "Limite de coût atteinte",
        limitReachedDescription:
          "Cette session a dépensé {cost}, atteint sa limite de {limit} et a été arrêtée.",
        limitReachedPrompt:
          "Cette session a atteint sa limite de coût. Augmentez ou supprimez la limite pour continuer.",
      },
    },
    approvalReasons: {
      failures: {
        noApprovalModel: "Aucun modèle d’approbation n’est configuré.",
        noResponse: "Le modèle de revue n’a renvoyé aucune réponse.",
        noRuling: "Le modèle de revue n’a soumis aucune décision.",
        malformedRulings:
          "Les décisions du modèle de revue étaient mal formées.",
        rulingCountMismatch:
          "Le modèle de revue n’a pas renvoyé une décision par appel d’outil.",
        streamFailed: "Le flux du modèle de revue a échoué.",
        omittedCall:
          "Le modèle de revue a omis cet appel d’outil dans ses décisions.",
      },
      autoReviewUnavailable: "Revue automatique indisponible : {detail}",
      autoReviewerDenied: "La revue automatique a refusé cet appel.",
      escalationLimit:
        "Trop d’escalades pendant ce tour ; l’agent doit revoir l’action et sa justification avant de réessayer.",
      authorizationUnclear:
        "La justification n’établit pas encore l’autorisation de cet appel ; l’agent doit expliquer le besoin et la portée exacts avant de réessayer.",
    },
    approvalRequest: {
      autoApprovalFailed: "L'approbation automatique a échoué",
      autoApprovalFallback:
        "L'approbation automatique a échoué. Veuillez vérifier manuellement.",
      title: "Approbation requise",
      triggerPreExecution:
        "Pine demande une confirmation avant d'exécuter cette opération.",
      triggerSandboxDenied:
        "Cette opération a été bloquée par le bac à sable. L'approuver la relance en dehors du bac à sable.",
      triggerAuthorizeDenied:
        "Cette opération accède à un chemin situé en dehors des dossiers partagés avec Pine. L'approuver la fait aboutir quelles que soient les autorisations de dossier.",
      triggerDestructivePattern:
        "Cette opération correspond à une heuristique de commande destructrice. Vérifiez-la avant de l'exécuter.",
      triggerPrivilegedExecution:
        "Cette opération demande une exécution native en dehors du bac à sable du projet de Pine.",
      triggerLongContextActivation:
        "Pine veut activer de nouveaux outils. Confirmez avant de continuer.",
      explanationLoading: "Le modèle d’approbation décrit cette opération…",
      risks: "Risques",
      details: "Détails techniques",
      explainedBy: "Expliqué par le modèle d’approbation",
      explanationCaveat:
        "Voici comment le modèle d’approbation comprend la demande. Ce sont les paramètres d’origine, sous « Détails techniques », qui seront exécutés.",
      detailsReason: "Pourquoi Pine demande",
      detailsDescription: "Description de l’agent",
      detailsParameters: "Paramètres d’origine",
      mcp: {
        titleAdd: "Pine veut ajouter le serveur MCP « {name} ».",
        titleUpdate: "Pine veut modifier le serveur MCP « {name} ».",
        titleRename:
          "Pine veut modifier le serveur MCP « {previousName} » et le renommer « {name} ».",
        titleEnable: "Pine veut réactiver le serveur MCP « {name} ».",
        intro:
          "Une fois approuvé, l’agent peut utiliser ses outils dès le prochain message.",
        runs: "S’exécute sur cet ordinateur",
        runsNote: "Avec vos droits, hors du bac à sable de Pine.",
        connects: "Se connecte à",
        scope: "Disponible dans",
        scopeGlobal: "Tous les projets",
        scopeProject: "Ce projet uniquement",
        credentials: "Identifiants transmis",
        credentialsNote: "Les valeurs sont masquées.",
        definition: "Définition du serveur",
      },
      liveContext: {
        title:
          "Pine veut démarrer le contexte en direct dans cette conversation.",
        intro: {
          octavo:
            "Il envoie ce qu’il entend à Octavo pour le transcrire, et l’agent peut lire la transcription. L’audio n’est jamais enregistré.",
          device:
            "Il transcrit ce qu’il entend sur ce Mac, et l’agent peut lire la transcription. L’audio n’est jamais enregistré.",
        },
        note: "Vous pouvez le mettre en pause ou l’arrêter à tout moment depuis la carte Contexte en direct.",
      },
      folderAccess: {
        title:
          "Pine demande à utiliser des dossiers extérieurs au projet dans cette conversation.",
        note: "Cela ne vaut que pour cette conversation. Les dossiers s’affichent ensuite au-dessus de la zone de texte, où vous pouvez retirer chacun d’eux.",
        include: "Autoriser l’accès à {path}",
        access: "Droits d’accès à {path}",
        allow: "Autoriser dans cette conversation",
        addToProject: "Ajouter au projet",
        addFailed: "Les dossiers n’ont pas été ajoutés au projet",
        addFailedDescription:
          "Une autre conversation du projet est peut-être en cours, ou un dossier en recoupe un autre du projet. Vous pouvez toujours les autoriser dans cette conversation.",
      },
      detailsReviewerNotes: "Notes de vérification",
      approve: "Approuver",
      reject: "Refuser",
      activateNow: "Activer maintenant",
      compactFirst: "Compresser puis continuer",
      abortActivation: "Arrêter",
      activationTools: {
        activate_computer_use:
          "Contrôle de l'ordinateur : permet à Pine de voir votre écran et d'utiliser vos applications.",
        activate_skill_authoring:
          "Création de Skills : permet à Pine de créer et de modifier des Skills.",
        activate_automation_authoring:
          "Création d'automatisations : permet à Pine de créer et de modifier des automatisations.",
        activate_mcp_authoring:
          "Gestion MCP : permet à Pine d'ajouter, de modifier et de supprimer des serveurs MCP.",
        activate_media_generation:
          "Génération de médias : permet à Pine de générer des images et des vidéos.",
      },
      activationWhy:
        "Ce modèle ne peut pas recevoir de nouveaux outils au milieu d'une conversation. Les activer modifie le début de la requête : les quelque {tokens} de contexte mis en cache par le fournisseur deviennent inutilisables.",
      activationNowEffect:
        "Activer maintenant : ce tour retraite tout le contexte au tarif plein, la réponse est plus lente et plus chère. Le cache refonctionne normalement ensuite.",
      activationCompactEffect:
        "Compresser puis continuer : la conversation est d'abord résumée, puis les outils sont activés. La compression réutilise le contexte mis en cache et coûte généralement bien moins qu'un retraitement ; les tours suivants sont plus courts et moins chers. Des détails anciens peuvent être omis.",
      guide: "Refuser avec des consignes",
    },
    questionnaireRequest: {
      progress: "Question {current} sur {total}",
      customAnswer: "Saisissez quelque chose…",
      required: "Choisissez une réponse pour continuer.",
      previous: "Précédent",
      next: "Suivant",
      cancel: "Annuler",
      submit: "Envoyer",
    },
    transcript: {
      search: {
        placeholder: "Rechercher dans la conversation",
        results: "Résultats de la recherche",
        noResults: "Aucun résultat",
        loading: "Recherche dans les messages précédents",
        you: "Vous",
        pine: "Pine",
      },
      deleteMessage: "Supprimer le message",
      confirmDeleteMessage: "Confirmer",
      deleteMessageFailed: "Impossible de supprimer le message",
      copyMessage: "Copier le message",
      copyMessageFailed: "Impossible de copier le message",
      editMessage: "Modifier le message",
      retry: "Réessayer",
      retryFailed: "Impossible de réessayer",
      editMessageFailed: "Impossible de renvoyer le message modifié",
      editMessageLabel: "Message modifié",
      sendEditedMessage: "Envoyer",
      error: "Erreur",
      stopped: "Arrêté",
      busyError: {
        retrying:
          "Le service du modèle est très sollicité. Nouvelle tentative…",
        retryingCount:
          "Le service du modèle est très sollicité. Nouvelle tentative ({attempt} sur {max})…",
      },
      networkError: {
        retrying: "Problème de réseau. Nouvelle tentative…",
        retryingCount:
          "Problème de réseau. Nouvelle tentative ({attempt} sur {max})…",
        failed:
          "La connexion a été interrompue et cette réponse n’a pas pu être terminée. Vérifiez votre réseau, puis réessayez.",
        failedAfterRetries:
          "La connexion a été interrompue et n’est pas revenue après {retries} nouvelles tentatives. Vérifiez votre réseau, puis réessayez.",
      },
      queuedSubSession: {
        status: "Cette sous-session attend son tour.",
        hint: "Votre forfait Octavo exécute déjà autant de sous-sessions simultanées que possible. Celle-ci démarrera d’elle-même dès qu’une autre sera terminée.",
      },
      queuedRequest: {
        status: "Cette réponse attend son tour.",
        hint: "Votre forfait Octavo exécute déjà autant de requêtes simultanées que possible. Celle-ci reprendra d’elle-même dès qu’une autre sera terminée.",
      },
      awaitingResponse: {
        status: "Pine attend toujours la réponse du fournisseur de modèles.",
        hint: "Si ce message reste affiché pendant plusieurs dizaines de secondes, vérifiez votre connexion réseau et la disponibilité du fournisseur de modèles.",
      },
      emptyDescription: "Posez une question, déléguez ou suivez une idée",
      emptyTitle: "Osez l’impossible",
      loadHistory: "Charger les messages précédents",
      loadingHistory: "Chargement",
      scrollToBottom: "Défiler jusqu’en bas",
      outline: "Plan de la conversation",
      outlineAttachments: "[Pièce jointe]",
      outlineInteractive: "[Contenu interactif]",
      outlineEmpty:
        "Vos tours de parole apparaîtront ici après l'envoi d'un message.",
      thinking: "Raisonnement",
      thinkingActive: "Réflexion ({duration})",
      thinkingComplete: "A réfléchi pendant {duration}",
      thinkingCompleteWithoutDuration: "A réfléchi",
      workBlock: {
        failed: "Échec",
        steps: "{count} étapes effectuées",
        thinking: "Réflexion",
        writing: "Rédaction",
        preparing: "Préparation d’un appel d’outil",
        working: "Travail en cours",
        done: "Terminé",
        thinkingDialogDescription:
          "Le raisonnement complet du modèle pour cette étape",
      },
      thinkingDuration: {
        minutes: "{minutes} min {seconds} s",
        seconds: "{value} s",
      },
      sessionNotice: {
        finished: "Sous-session {name} terminée",
        failed: "Échec de la sous-session {name}",
        awaitingApproval: "La sous-session {name} attend votre approbation",
        stopped: "Vous avez arrêté la sous-session {name}",
        untitled: "Sans titre",
      },
      relay: {
        startedBy: "Lancée par {name}",
        from: "De {name}",
      },
      backgroundTask: {
        completed: "Le processus en arrière-plan {name} est terminé",
        failed: "Le processus en arrière-plan {name} a échoué",
        killed: "Le processus en arrière-plan {name} a été arrêté",
        running: "Le processus en arrière-plan {name} est en cours d'exécution",
      },
      compaction: {
        running: "Compactage du contexte",
        complete: "Contexte compacté",
        error: "Échec du compactage du contexte",
        aborted: "Compactage du contexte annulé",
      },
      toolSteps: {
        bash: {
          active: "Exécution de {count} commandes",
          complete: "{count} commandes exécutées",
        },
        browser: {
          active: "Utilisation de {count} actions du navigateur",
          complete: "{count} actions du navigateur utilisées",
        },
        computer: {
          active: "Utilisation de {count} actions de l'ordinateur",
          complete: "{count} actions de l'ordinateur utilisées",
        },
        edit: {
          active: "Modification de {count} fichiers",
          complete: "{count} fichiers modifiés",
        },
        generic: {
          active: "Utilisation de {count} outils",
          complete: "{count} outils utilisés",
        },
        read: {
          active: "Lecture de {count} fichiers",
          complete: "{count} fichiers lus",
        },
        readMedia: {
          active: "Lecture de {count} fichiers multimédias",
          complete: "{count} fichiers multimédias lus",
        },
        fileSearch: {
          active: "Recherche de fichiers ({count} fois)",
          complete: "Recherche de fichiers effectuée {count} fois",
        },
        search: {
          active: "Recherche ({count} fois)",
          complete: "Recherche effectuée {count} fois",
        },
        recall: {
          active: "Recherche dans l'historique ({count} fois)",
          complete: "Recherche dans l'historique effectuée {count} fois",
        },
        fetch: {
          active: "Récupération de {count} pages web",
          complete: "{count} pages web récupérées",
        },
        media: {
          active: "Génération de {count} images",
          complete: "{count} images générées",
        },
        mcp: {
          active: "Exécution de {count} opérations MCP",
          complete: "{count} opérations MCP exécutées",
        },
        presentFile: {
          active: "Présentation de {count} fichiers",
          complete: "{count} fichiers présentés",
        },
        submitArtifact: {
          active: "Remise d’artefacts {count} fois",
          complete: "Artefacts remis {count} fois",
        },
        workbenchState: {
          active: "Vérification de l'état de l'espace de travail",
          complete: "État de l'espace de travail vérifié",
        },
        workbench: {
          active: "Organisation de l'espace de travail",
          complete: "Espace de travail organisé",
        },
        automation: {
          active: "{count} actions d’automatisation en cours",
          complete: "{count} actions d’automatisation effectuées",
        },
        model: {
          active: "Consultation des modèles ({count} fois)",
          complete: "Modèles consultés {count} fois",
        },
        datetime: {
          active: "Consultation de l’heure {count} fois",
          complete: "Heure consultée {count} fois",
        },
        orchestrator: {
          active: "Consultation de Pine {count} fois",
          complete: "Pine consulté {count} fois",
        },
        liveContext: {
          active: "Utilisation du contexte en direct {count} fois",
          complete: "Contexte en direct utilisé {count} fois",
        },
        memory: {
          active: "Utilisation de la mémoire ({count} fois)",
          complete: "Mémoire utilisée ({count} fois)",
        },
        mcpConfig: {
          active: "Configuration de serveurs MCP ({count} fois)",
          complete: "Serveurs MCP configurés ({count} fois)",
        },
        project: {
          active: "Exécution de {count} actions de projet",
          complete: "{count} actions de projet exécutées",
        },
        session: {
          active: "Exécution de {count} actions de session",
          complete: "{count} actions de session exécutées",
        },
        background: {
          active: "Gestion de {count} processus en arrière-plan",
          complete: "{count} processus en arrière-plan gérés",
        },
        todo: {
          active: "Mise à jour des tâches ({count} fois)",
          complete: "Tâches mises à jour {count} fois",
        },
        write: {
          active: "Écriture de {count} fichiers",
          complete: "{count} fichiers écrits",
        },
        skill: {
          active: "Traitement de {count} Skills",
          complete: "{count} Skills traitées",
        },
      },
      automationRun: {
        started: "Exécution d’automatisation",
      },
      toolKinds: {
        bash: "exécution de commande",
        browser: "action du navigateur",
        computer: "action de l'ordinateur",
        edit: "modification",
        generic: "outil",
        media: "génération d'image",
        mcp: "opération MCP",
        read: "lecture",
        readMedia: "lecture multimédia",
        search: "recherche",
        fileSearch: "recherche de fichiers",
        recall: "recherche dans l'historique",
        fetch: "récupération web",
        presentFile: "présentation de fichier",
        submitArtifact: "remise d’artefacts",
        workbench: "modification de l'espace de travail",
        workbenchState: "état de l'espace de travail",
        automation: "action d’automatisation",
        model: "consultation des modèles",
        datetime: "date et heure",
        orchestrator: "action du Chef d’orchestre",
        liveContext: "contexte en direct",
        mcpConfig: "Configuration MCP",
        memory: "mémoire",
        project: "action de projet",
        session: "action de session",
        background: "processus en arrière-plan",
        todo: "tâches",
        skill: "Skill",
        write: "écriture",
      },
      toolParams: {
        invalidUrl: "URL non valide",
        searchDomainTypeSuffix: "{value}",
        searchTypes: {
          web: "web",
          news: "actualités",
          researchPaper: "articles de recherche",
        },
        searchRecency: "{value} dernier(s)",
        searchRecencyUnits: {
          days: "{count} j",
          hours: "{count} h",
          minutes: "{count} min",
        },
        searchIncludedDomain: "site {value}",
        searchMoreSites: "{count} autres sites",
        searchPage: "page {value}",
        fetchMoreUrls: "et {count} autres pages web",
        fetchHighlights: "points forts : {value}",
      },
      toolDetails: {
        reviewHistory: "Historique des vérifications",
        noReviewModel: "Modèle d’approbation indisponible",
        reviewKinds: {
          decisions: "Filtrage Decisions",
          model: "Modèle d’approbation",
        },
        reviewOutcomes: {
          allow: "Autorisé",
          deny: "Refusé",
          needs_user: "Confirmation requise",
          fallback: "Transmis au modèle de vérification",
          error: "Échec de la vérification",
        },
        reviewReasons: {
          decisionsAllow:
            "La présélection Decisions a jugé cette action autorisée et permise.",
          decisionsNeedsUser:
            "La présélection Decisions vous demande de confirmer l'autorisation et les risques de cette action.",
          decisionsModelReview:
            "Decisions a demandé un examen détaillé par le modèle.",
          decisionsNoAnswer:
            "Decisions n'a renvoyé aucune réponse valide pour cet appel d'outil.",
          decisionsNoApiKey:
            "Aucune clé API OpenRouter n'est disponible pour la présélection Decisions.",
        },
        title: "Détails de l'appel d'outil",
        description:
          "Consultez l'état, les paramètres et le résultat de cet appel d'outil.",
        status: "État d'exécution",
        approval: "État d'approbation",
        tool: "Outil",
        callId: "ID de l'appel",
        duration: "Durée",
        durationMilliseconds: "{value} ms",
        durationSeconds: "{value} s",
        submittedFiles: "Fichiers remis",
        parameters: "Paramètres du LLM",
        result: "Résultat de l'outil",
        rejectionReason: "Motif du refus",
        noParameters: "Aucun paramètre",
        noResult: "Aucun résultat pour le moment",
        editHunk: "Modification {count}",
        webPage: "Page",
        webSnippet: "Extrait",
        question: "Question",
        answer: "Réponse",
        file: "Fichier",
        line: "Ligne",
        match: "Correspondance",
        moreResults:
          "D’autres résultats existent ; l’agent peut reprendre là où la recherche s’est arrêtée.",
        format: "Format",
        kind: "Type",
        imageResult: "Résultat image",
        multipleChoice: "Choix multiple",
        embeddedImage: "Image intégrée",
        statuses: {
          pending: "En attente",
          running: "En cours",
          complete: "Terminé",
          error: "Échec",
          reviewing: "Approbation automatique en cours",
          awaitingApproval: "En attente de l'approbation de l'utilisateur",
          autoApprovalDenied: "Refusé par l'approbation automatique",
          userApprovalDenied: "Refusé par l'utilisateur",
          stopped: "Arrêté",
          sandboxDenied: "Refusé par le bac à sable",
        },
        approvals: {
          awaitingApproval: "En attente de l'approbation de l'utilisateur",
          autoApproved: "Approuvé automatiquement",
          autoDenied: "Refusé automatiquement",
          userApproved: "Approuvé par l'utilisateur",
          userDenied: "Refusé par l'utilisateur",
          sandboxDenied: "Refusé par le bac à sable",
        },
      },
      tools: {
        operationSeparator: " : ",
        activateComputerUse: {
          complete: "Contrôle de l'ordinateur activé",
          error: "Impossible d'activer le contrôle de l'ordinateur",
          running: "Activation du contrôle de l'ordinateur",
          awaiting:
            "En attente de votre choix avant d'activer le contrôle de l'ordinateur",
          denied: "Contrôle de l'ordinateur non activé",
        },
        activatePineOps: {
          complete: "Opérations Pine activées",
          error: "Impossible d'activer les opérations Pine",
          running: "Activation des opérations Pine",
        },
        questionnaire: {
          complete: "Réponses reçues pour {count} questions",
          error: "Impossible de préparer les questions",
          running: "Préparation de quelques questions",
        },
        presentFile: {
          complete: "Fichier présenté : ",
          error: "Impossible de présenter : ",
          running: "Présentation de ",
        },
        submitArtifact: {
          complete: "{count} fichiers remis : ",
          completeOne: "Fichier remis : ",
          error: "Impossible de remettre : ",
          partial: "{count} fichiers remis sur {total} : ",
          partialOne: "1 fichier remis sur {total} : ",
          running: "Remise de {count} fichiers : ",
          runningOne: "Remise du fichier : ",
        },
        workbench: {
          state: {
            complete: "État de l'espace de travail vérifié",
            error: "Impossible de vérifier l'état de l'espace de travail",
            running: "Vérification de l'état de l'espace de travail",
          },
          open: {
            complete: "{panel} affiché dans l'espace de travail",
            error: "Impossible d'afficher {panel} dans l'espace de travail",
            running: "Affichage de {panel} dans l'espace de travail",
          },
          closeCard: {
            complete: "Carte {panel} fermée",
            error: "Impossible de fermer la carte {panel}",
            running: "Fermeture de la carte {panel}",
          },
          close: {
            complete: "Espace de travail fermé",
            error: "Impossible de fermer l'espace de travail",
            running: "Fermeture de l'espace de travail",
          },
          arrange: {
            complete:
              "Espace de travail organisé : {top} au-dessus de {bottom}",
            completeSingle:
              "Espace de travail organisé pour n'afficher que {panel}",
            error: "Impossible d'organiser l'espace de travail",
            running: "Organisation de l'espace de travail",
          },
          guide: {
            complete: "Guide « {guide} » ouvert",
            error: "Impossible d’ouvrir le guide « {guide} »",
            running: "Ouverture du guide « {guide} »",
          },
          guideUnknown: {
            complete: "Guide ouvert",
            error: "Impossible d’ouvrir le guide",
            running: "Ouverture d’un guide",
          },
        },
        automation: {
          activate: {
            running: "Chargement des outils d’automatisation",
            complete: "Outils d’automatisation chargés",
            error: "Impossible de charger les outils d’automatisation",
          },
          list: {
            running: "Lecture des automatisations",
            complete: "Automatisations listées",
            error: "Impossible de lister les automatisations",
          },
          get: {
            running: "Lecture de l’automatisation ",
            complete: "Automatisation lue : ",
            error: "Impossible de lire l’automatisation ",
          },
          check: {
            running: "Vérification de l’automatisation ",
            complete: "Automatisation vérifiée : ",
            error: "Impossible de vérifier l’automatisation ",
          },
          create: {
            running: "Création de l’automatisation ",
            complete: "Automatisation créée : ",
            error: "Impossible de créer l’automatisation ",
          },
          update: {
            running: "Mise à jour de l’automatisation ",
            complete: "Automatisation mise à jour : ",
            error: "Impossible de mettre à jour l’automatisation ",
          },
          pause: {
            running: "Mise en pause de l’automatisation ",
            complete: "Automatisation mise en pause : ",
            error: "Impossible de mettre en pause l’automatisation ",
          },
          resume: {
            running: "Reprise de l’automatisation ",
            complete: "Automatisation reprise : ",
            error: "Impossible de reprendre l’automatisation ",
          },
          runNow: {
            running: "Démarrage de l’automatisation ",
            complete: "Automatisation démarrée : ",
            error: "Impossible de démarrer l’automatisation ",
          },
          delete: {
            running: "Suppression de l’automatisation ",
            complete: "Automatisation supprimée : ",
            error: "Impossible de supprimer l’automatisation ",
          },
          report: {
            running: "Envoi du résultat de l’exécution",
            complete: "Résultats signalés : ",
            nothing: "Rien de nouveau signalé : ",
            error: "Impossible d’envoyer le résultat de l’exécution",
          },
        },
        model: {
          list: {
            running: "Consultation des modèles",
            complete: "Modèles disponibles consultés",
            error: "Impossible de lister les modèles",
          },
        },
        datetime: {
          running: "Consultation de la date et de l’heure",
          complete: "Date et heure consultées",
          error: "Impossible d’obtenir la date et l’heure",
        },
        orchestrator: {
          overview: {
            running: "Tour d’horizon de Pine",
            complete: "Tour d’horizon de Pine fait",
            error: "Impossible de faire le tour de Pine",
          },
          dispatch: {
            running: "Envoi en cours",
            complete: "Confié",
            error: "Impossible de confier",
          },
          digest: {
            running: "Consultation de l’avancement de la session",
            complete: "Avancement de la session consulté",
            error: "Impossible de consulter l’avancement de la session",
          },
          watch: {
            running: "Réglage du suivi d’une session",
            complete: "Suivi de la session réglé",
            error: "Impossible de régler le suivi de la session",
          },
          settings: {
            running: "Lecture des réglages",
            complete: "Réglages lus",
            error: "Impossible de lire les réglages",
          },
          file: {
            running: "Envoie un fichier sur WeChat",
            complete: "Fichier envoyé sur WeChat",
            error: "Impossible d’envoyer le fichier",
          },
          quiet: {
            running: "Décide d’attendre avant d’écrire",
            complete: "Attend avant d’écrire",
            error: "Doit d’abord répondre",
          },
        },
        liveContext: {
          read: {
            running: "Lecture de la transcription du contexte en direct",
            complete: "Transcription du contexte en direct lue",
            error: "Impossible de lire la transcription du contexte en direct",
          },
          start: {
            running: "Démarrage du contexte en direct",
            complete: "Contexte en direct démarré",
            error: "Le contexte en direct n’a pas démarré",
          },
          pause: {
            running: "Mise en pause du contexte en direct",
            complete: "Contexte en direct mis en pause",
            error: "Impossible de mettre en pause le contexte en direct",
          },
          resume: {
            running: "Reprise du contexte en direct",
            complete: "Contexte en direct repris",
            error: "Impossible de reprendre le contexte en direct",
          },
          stop: {
            running: "Arrêt du contexte en direct",
            complete: "Contexte en direct arrêté",
            error: "Impossible d’arrêter le contexte en direct",
          },
        },
        memory: {
          list: {
            running: "Liste des notes en mémoire",
            complete: "Notes en mémoire listées",
            error: "Impossible de lister les notes en mémoire",
          },
          read: {
            running: "Lecture de la note ",
            complete: "Note lue : ",
            error: "Impossible de lire la note ",
          },
          save: {
            running: "Enregistrement de la note ",
            complete: "Note enregistrée : ",
            error: "Impossible d’enregistrer la note ",
          },
          remove: {
            running: "Suppression de la note ",
            complete: "Note supprimée : ",
            error: "Impossible de supprimer la note ",
          },
        },
        mcpConfig: {
          activate: {
            running: "Chargement des outils de configuration MCP",
            complete: "Outils de configuration MCP chargés",
            error: "Impossible de charger les outils de configuration MCP",
          },
          list: {
            running: "Liste des serveurs MCP",
            complete: "Serveurs MCP listés",
            error: "Impossible de lister les serveurs MCP",
          },
          create: {
            running: "Ajout du serveur MCP ",
            complete: "Serveur MCP ajouté : ",
            error: "Impossible d’ajouter le serveur MCP ",
          },
          update: {
            running: "Mise à jour du serveur MCP ",
            complete: "Serveur MCP mis à jour : ",
            error: "Impossible de mettre à jour le serveur MCP ",
          },
          enable: {
            running: "Activation du serveur MCP ",
            complete: "Serveur MCP activé : ",
            error: "Impossible d’activer le serveur MCP ",
          },
          disable: {
            running: "Désactivation du serveur MCP ",
            complete: "Serveur MCP désactivé : ",
            error: "Impossible de désactiver le serveur MCP ",
          },
          remove: {
            running: "Suppression du serveur MCP ",
            complete: "Serveur MCP supprimé : ",
            error: "Impossible de supprimer le serveur MCP ",
          },
        },
        project: {
          folderAccess: {
            complete: "Accès obtenu à ",
            error: "Pas d’accès à ",
            running: "Demande d’accès à ",
            unchanged: "Accès vérifié à ",
          },
          list: {
            complete: "Projets listés",
            error: "Impossible de lister les projets",
            running: "Liste des projets",
          },
          teleport: {
            complete: "Déplacé vers le projet ",
            declined: "Pas de déplacement vers le projet ",
            error: "Impossible de se déplacer vers le projet ",
            running: "Demande de déplacement vers le projet ",
          },
          create: {
            running: "Création du projet ",
            complete: "Projet créé : ",
            declined: "Projet non créé : ",
            error: "Impossible de créer le projet ",
          },
          update: {
            running: "Modification du projet ",
            complete: "Projet modifié : ",
            declined: "Projet non modifié : ",
            error: "Impossible de modifier le projet ",
          },
          delete: {
            running: "Suppression du projet ",
            complete: "Projet supprimé : ",
            declined: "Projet non supprimé : ",
            error: "Impossible de supprimer le projet ",
          },
        },
        session: {
          search: {
            running: "Recherche dans les sessions : ",
            complete: "Sessions recherchées : ",
            error: "Impossible de rechercher les sessions : ",
          },
          recent: {
            running: "Liste des sessions récentes",
            complete: "Sessions récentes listées",
            error: "Impossible de lister les sessions",
          },
          new: {
            running: "Démarrage d’une session",
            complete: "Session démarrée dans ",
            declined: "Session non démarrée",
            error: "Impossible de démarrer une session",
            model: " avec {model}",
          },
          tree: {
            running: "Lecture des dossiers de sessions de ",
            complete: "Dossiers de sessions lus : ",
            error: "Impossible de lire les dossiers de sessions de ",
          },
          organize: {
            running: "Organisation des sessions de ",
            complete: "Sessions organisées : ",
            declined: "Sessions non organisées : ",
            error: "Impossible d’organiser les sessions de ",
          },
          rename: {
            running: "Renommage de la session en ",
            complete: "Session renommée en ",
            kept: "Titre de la session conservé",
            error: "Impossible de renommer la session",
          },
          relatives: {
            running: "Liste des sessions liées",
            complete: "Sessions liées listées",
            error: "Impossible de lister les sessions liées",
          },
          read: {
            running: "Lecture de la session ",
            complete: "Session lue : ",
            error: "Impossible de lire la session ",
          },
          send: {
            running: "Envoi d’un message à la session ",
            complete: "Message envoyé à la session ",
            error: "Impossible d’envoyer un message à la session ",
          },
          stop: {
            running: "Arrêt de la session ",
            complete: "Session arrêtée : ",
            idle: "Rien à arrêter dans la session ",
            declined: "Session non arrêtée : ",
            error: "Impossible d’arrêter la session ",
          },
          delete: {
            running: "Suppression d’une session",
            complete: "Session supprimée : ",
            declined: "Session non supprimée",
            error: "Impossible de supprimer la session",
          },
        },
        background: {
          run: {
            running: "Démarrage du processus en arrière-plan ",
            complete: "Processus en arrière-plan démarré : ",
            error: "Impossible de démarrer le processus en arrière-plan ",
          },
          status: {
            running: "Vérification des processus en arrière-plan",
            complete: "Processus en arrière-plan vérifiés",
            error: "Impossible de vérifier les processus en arrière-plan",
          },
          logs: {
            running: "Lecture de la sortie de ",
            complete: "Sortie lue pour ",
            error: "Impossible de lire la sortie de ",
          },
          kill: {
            running: "Arrêt de ",
            complete: "Arrêté : ",
            error: "Impossible d'arrêter ",
          },
        },
        todo: {
          create: {
            running: "Ajout de la tâche ",
            complete: "Tâche ajoutée : ",
          },
          start: {
            running: "Démarrage de la tâche ",
            complete: "Tâche démarrée : ",
          },
          complete: {
            running: "Finalisation de la tâche ",
            complete: "Tâche terminée : ",
          },
          reopen: {
            running: "Remise en attente de ",
            complete: "Remis en attente : ",
          },
          update: {
            running: "Mise à jour de la tâche ",
            complete: "Tâche mise à jour : ",
          },
          delete: {
            running: "Suppression de la tâche ",
            complete: "Tâche supprimée : ",
          },
          get: { running: "Lecture de la tâche ", complete: "Tâche lue : " },
          list: { running: "Lecture des tâches", complete: "Tâches lues" },
          clear: {
            running: "Effacement des tâches",
            complete: "Tâches effacées",
          },
          error: "Modification de tâche refusée : ",
        },
        reviewing: "Examen de {tool} : ",
        writeLines: "({count} lignes)",
        denied: "{tool} refusé : ",
        awaitingApproval:
          "En attente de votre approbation pour ce(tte) {tool} : ",
        skillScopes: {
          global: "globale",
          project: "de projet",
        },
        skillOperations: {
          activateAuthoring: {
            label: "activer la création de Skills",
            complete: "Création de Skills activée",
            running: "Activation de la création de Skills",
            error: "Impossible d'activer la création de Skills",
          },
          invoke: {
            label: "invoquer une Skill",
            complete: "Skill invoquée",
            running: "Invocation d'une Skill",
            error: "Impossible d'invoquer la Skill",
          },
          listResources: {
            label: "lister les ressources d'une Skill",
            complete: "Ressources de la Skill listées",
            running: "Liste des ressources de la Skill",
            error: "Impossible de lister les ressources de la Skill",
          },
          readResource: {
            label: "lire une ressource d'une Skill",
            complete: "Ressource de la Skill lue",
            running: "Lecture d'une ressource de la Skill",
            error: "Impossible de lire la ressource de la Skill",
          },
          create: {
            label: "créer une Skill",
            complete: "Skill {scope} créée",
            running: "Création d'une Skill {scope}",
            error: "Impossible de créer une Skill {scope}",
          },
          edit: {
            label: "modifier une Skill",
            complete: "Skill {scope} modifiée",
            running: "Modification d'une Skill {scope}",
            error: "Impossible de modifier une Skill {scope}",
          },
          remove: {
            label: "supprimer une Skill",
            complete: "Skill {scope} supprimée",
            running: "Suppression d'une Skill {scope}",
            error: "Impossible de supprimer une Skill {scope}",
          },
        },
        mediaOperations: {
          activateMediaGeneration: {
            label: "activer la génération de médias",
            complete: "Génération de médias activée",
            running: "Activation de la génération de médias",
            error: "Impossible d'activer la génération de médias",
          },
          generateImage: {
            label: "générer une image",
            complete: "Image générée",
            running: "Génération d'une image",
            error: "Impossible de générer l'image",
          },
          generateVideo: {
            saved: "Vidéo enregistrée",
            pending: "Vidéo en file d'attente",
            inProgress: "Génération de la vidéo en cours",
            label: "générer une vidéo",
            complete: "Génération de vidéo soumise",
            running: "Génération d'une vidéo",
            error: "Impossible de générer la vidéo",
          },
          listVideoModels: {
            label: "consulter les modèles vidéo",
            complete: "Modèles vidéo consultés",
            running: "Consultation des modèles vidéo",
            error: "Impossible de consulter les modèles vidéo",
          },
          getVideoGeneration: {
            saved: "Vidéo enregistrée",
            pending: "Vidéo en file d'attente",
            inProgress: "Génération de la vidéo en cours",
            label: "vérifier la génération de vidéo",
            complete: "Génération de vidéo vérifiée",
            running: "Vérification de la génération de vidéo",
            error: "Impossible de vérifier la génération de vidéo",
          },
        },
        bash: {
          complete: { before: "Exécuté : ", after: "" },
          error: { before: "Échec de l'exécution de ", after: "" },
          running: { before: "Exécution de ", after: "" },
        },
        browser: {
          complete: { before: "Action du navigateur utilisée : ", after: "" },
          error: { before: "Échec de l'action du navigateur : ", after: "" },
          running: {
            before: "Utilisation de l'action du navigateur ",
            after: "",
          },
        },
        computer: {
          complete: { before: "Action de l'ordinateur utilisée : ", after: "" },
          error: { before: "Échec de l'action de l'ordinateur : ", after: "" },
          running: {
            before: "Utilisation de l'action de l'ordinateur ",
            after: "",
          },
        },
        computerOperations: {
          screen: "l'écran",
          requestPermissions: {
            label: "demander les autorisations système",
            complete: "Autorisations système demandées",
            running: "Demande des autorisations système",
            error: "Impossible de demander les autorisations système",
          },
          installExtension: {
            label: "installer l'extension du navigateur",
            complete: "Extension du navigateur installée",
            running: "Installation de l'extension du navigateur",
            error: "Impossible d'installer l'extension du navigateur",
          },
          listApps: {
            label: "afficher les applications ouvertes",
            complete: "Applications ouvertes affichées",
            running: "Affichage des applications ouvertes",
            error: "Impossible d'afficher les applications ouvertes",
          },
          getAppState: {
            label: "afficher l'état d'une application",
            complete: "État de l'application {app} affiché",
            completeNoApp: "État de l'application affiché",
            running: "Affichage de l'état de l'application {app}",
            runningNoApp: "Affichage de l'état de l'application",
            error: "Impossible d'afficher l'état de l'application {app}",
            errorNoApp: "Impossible d'afficher l'état de l'application",
          },
          click: {
            label: "cliquer sur un élément de l'interface",
            complete: "Clic sur {target} dans l'interface",
            completeNoTarget: "Clic dans l'interface",
            running: "Clic sur {target} dans l'interface",
            runningNoTarget: "Clic dans l'interface",
            error: "Impossible de cliquer sur {target} dans l'interface",
            errorNoTarget: "Impossible de cliquer dans l'interface",
          },
          typeText: {
            label: "saisir du texte",
            complete: "Texte saisi",
            running: "Saisie de texte",
            error: "Impossible de saisir le texte",
          },
          pressKey: {
            label: "appuyer sur une touche",
            complete: "Touche pressée",
            running: "Pression d'une touche",
            error: "Impossible d'appuyer sur la touche",
          },
          scroll: {
            label: "faire défiler l'interface",
            complete: "Interface défilée",
            running: "Défilement de l'interface",
            error: "Impossible de faire défiler l'interface",
          },
          activateApp: {
            label: "passer à une application",
            complete: "Passage à {app}",
            completeNoApp: "Passage à une application",
            running: "Passage à {app}",
            runningNoApp: "Passage à une application",
            error: "Impossible de passer à {app}",
            errorNoApp: "Impossible de passer à une application",
          },
          screenshot: {
            label: "capturer l'écran",
            complete: "Capture de {app} réalisée et examinée",
            completeNoApp: "Capture d'écran réalisée et examinée",
            running: "Capture de {app} et examen en cours",
            runningNoApp: "Capture d'écran et examen en cours",
            error: "Impossible de capturer {app}",
            errorNoApp: "Impossible de capturer et d'examiner l'écran",
          },
          listDisplays: {
            label: "afficher les écrans",
            complete: "Écrans affichés",
            running: "Affichage des écrans",
            error: "Impossible d'afficher les écrans",
          },
          rightClick: {
            label: "faire un clic droit sur un élément de l'interface",
            complete: "Clic droit sur un élément de l'interface",
            running: "Clic droit sur un élément de l'interface",
            error:
              "Impossible de faire un clic droit sur l'élément de l'interface",
          },
          drag: {
            label: "faire glisser un élément de l'interface",
            complete: "Élément de l'interface glissé",
            running: "Glissement d'un élément de l'interface",
            error: "Impossible de faire glisser l'élément de l'interface",
          },
          setValue: {
            label: "définir la valeur d'un champ",
            complete: "Valeur du champ définie",
            running: "Définition de la valeur d'un champ",
            error: "Impossible de définir la valeur du champ",
          },
          browserOpenTab: {
            label: "ouvrir un onglet du navigateur",
            complete: "Onglet du navigateur ouvert",
            running: "Ouverture d'un onglet du navigateur",
            error: "Impossible d'ouvrir l'onglet du navigateur",
          },
          browserListTabs: {
            label: "afficher les onglets du navigateur",
            complete: "Onglets du navigateur affichés",
            running: "Affichage des onglets du navigateur",
            error: "Impossible d'afficher les onglets du navigateur",
          },
          browserUseTab: {
            label: "utiliser un onglet du navigateur",
            complete: "Onglet du navigateur utilisé",
            running: "Utilisation d'un onglet du navigateur",
            error: "Impossible d'utiliser l'onglet du navigateur",
          },
          browserReleaseTab: {
            label: "libérer un onglet du navigateur",
            complete: "Onglet du navigateur libéré",
            running: "Libération d'un onglet du navigateur",
            error: "Impossible de libérer l'onglet du navigateur",
          },
          browserSelectTab: {
            label: "changer d'onglet du navigateur",
            complete: "Onglet du navigateur changé",
            running: "Changement d'onglet du navigateur",
            error: "Impossible de changer d'onglet du navigateur",
          },
          browserCloseTab: {
            label: "fermer un onglet du navigateur",
            complete: "Onglet du navigateur fermé",
            running: "Fermeture d'un onglet du navigateur",
            error: "Impossible de fermer l'onglet du navigateur",
          },
          browserSnapshot: {
            label: "afficher la page web",
            complete: "Page web {target} affichée",
            completeNoTarget: "Page web affichée",
            running: "Affichage de la page web {target}",
            runningNoTarget: "Affichage de la page web",
            error: "Impossible d'afficher la page web {target}",
            errorNoTarget: "Impossible d'afficher la page web",
          },
          browserClick: {
            label: "cliquer sur un élément de la page web",
            complete: "Clic sur un élément de la page web",
            running: "Clic sur un élément de la page web",
            error: "Impossible de cliquer sur l'élément de la page web",
          },
          browserType: {
            label: "saisir du texte dans la page web",
            complete: "Texte saisi dans la page web",
            running: "Saisie de texte dans la page web",
            error: "Impossible de saisir du texte dans la page web",
          },
          browserPressKey: {
            label: "appuyer sur une touche dans la page web",
            complete: "Touche pressée dans la page web",
            running: "Pression d'une touche dans la page web",
            error: "Impossible d'appuyer sur la touche dans la page web",
          },
          browserCloseAllTabs: {
            label: "fermer tous les onglets du navigateur",
            complete: "Tous les onglets du navigateur fermés",
            running: "Fermeture de tous les onglets du navigateur",
            error: "Impossible de fermer tous les onglets du navigateur",
          },
          browserNavigate: {
            label: "accéder à une page web",
            complete: "Accès à une page web effectué",
            running: "Accès à une page web",
            error: "Impossible d'accéder à la page web",
          },
          zoom: {
            label: "zoomer sur l'interface",
            complete: "Zoom sur l'interface effectué",
            running: "Zoom sur l'interface",
            error: "Impossible de zoomer sur l'interface",
          },
          hover: {
            label: "survoler un élément",
            complete: "Élément survolé",
            running: "Survol d'un élément",
            error: "Impossible de survoler l'élément",
          },
          wait: {
            label: "attendre l'interface",
            complete: "Attente de l'interface terminée",
            running: "Attente de l'interface",
            error: "Impossible d'attendre l'interface",
          },
          selectText: {
            label: "sélectionner du texte",
            complete: "Texte sélectionné",
            running: "Sélection de texte",
            error: "Impossible de sélectionner le texte",
          },
        },
        edit: {
          complete: { before: "Modifié : ", after: "" },
          error: { before: "Impossible de modifier ", after: "" },
          running: { before: "Modification de ", after: "" },
        },
        generic: {
          complete: { before: "Utilisé : ", after: "" },
          error: { before: "Échec de ", after: "" },
          running: { before: "Utilisation de ", after: "" },
        },
        mcp: {
          complete: "MCP exécuté ({operation})",
          error: "Échec de MCP ({operation})",
          running: "Exécution de MCP ({operation})",
          operations: {
            call: "appel d'outil",
            search: "recherche d'outil",
            connect: "connexion au serveur",
            describe: "consultation d'outil",
            instructions: "consultation des instructions",
            action: "action",
            script: "script",
            status: "vérification de l'état",
          },
        },
        read: {
          complete: { before: "Lu : ", after: "" },
          error: { before: "Impossible de lire ", after: "" },
          running: { before: "Lecture de ", after: "" },
        },
        readMedia: {
          frames: "{count} images",
          audio: {
            label: "lire un fichier audio",
            complete: { before: "Audio lu : ", after: "" },
            error: { before: "Impossible de lire l'audio ", after: "" },
            running: { before: "Lecture de l'audio ", after: "" },
          },
          video: {
            label: "lire une vidéo",
            complete: { before: "Vidéo lue : ", after: "" },
            error: { before: "Impossible de lire la vidéo ", after: "" },
            running: { before: "Lecture de la vidéo ", after: "" },
          },
          file: {
            label: "lire un fichier multimédia",
            complete: { before: "Fichier multimédia lu : ", after: "" },
            error: {
              before: "Impossible de lire le fichier multimédia ",
              after: "",
            },
            running: { before: "Lecture du fichier multimédia ", after: "" },
          },
        },
        fileSearch: {
          find: {
            running: { before: "Recherche de fichiers pour ", after: "" },
            complete: { before: "Fichiers recherchés : ", after: "" },
            error: {
              before: "Impossible de rechercher des fichiers pour ",
              after: "",
            },
          },
          grep: {
            running: { before: "Recherche dans le contenu de ", after: "" },
            complete: { before: "Contenu recherché : ", after: "" },
            error: {
              before: "Impossible de rechercher dans le contenu de ",
              after: "",
            },
          },
          found: " · {count} trouvé(s)",
          none: " · aucun résultat",
        },
        search: {
          complete: { before: "Recherché : ", after: "" },
          error: { before: "Impossible de rechercher ", after: "" },
          running: { before: "Recherche de ", after: "" },
        },
        recall: {
          complete: { before: "Historique recherché : ", after: "" },
          error: {
            before: "Impossible de rechercher dans l'historique : ",
            after: "",
          },
          running: { before: "Recherche dans l'historique : ", after: "" },
        },
        recallTargets: {
          recent: "entrées récentes",
          touched: "fichiers modifiés",
        },
        fetch: {
          complete: { before: "Récupéré : ", after: "" },
          error: { before: "Impossible de récupérer ", after: "" },
          running: { before: "Récupération de ", after: "" },
        },
        write: {
          complete: { before: "Écrit : ", after: "" },
          error: { before: "Impossible d'écrire ", after: "" },
          running: { before: "Écriture de ", after: "" },
        },
      },
    },
    files: {
      open: "Ouvrir",
      reveal: "Afficher dans le gestionnaire de fichiers",
      copyPath: "Copier le chemin",
      newFolder: "Nouveau dossier",
      rename: "Renommer",
      trash: "Mettre à la corbeille",
      refresh: "Actualiser",
      name: "Nom",
      nameDescription: "Saisissez un nom de fichier ou de dossier.",
      trashDescription: "Mettre « {name} » à la corbeille du système ?",
      operationFailed: "Échec de l'opération sur le fichier",
      loading: "Chargement",
      emptyTitle: "Aucun dossier accessible",
      emptyDescription: "Ajoutez un dossier dans les réglages du projet.",
    },
  },
  assistant: {
    name: "Chef d’orchestre",
    emptyTitle: "Que faut-il faire ?",
    emptyDescription:
      "Le Chef d’orchestre confie le travail à une session du bon projet, suit son avancement et revient vers vous ici quand c’est terminé ou qu’une décision vous revient.",
    placeholder: "Confiez la tâche comme vous l’expliqueriez à un collègue…",
    targetDescription: "Confie le travail au bon projet",
    clear: {
      action: "Effacer la conversation",
      title: "Effacer la conversation du Chef d’orchestre ?",
      description:
        "Ses messages sont effacés, et votre prochain message commence une nouvelle conversation. Les sessions qu'il a confiées restent en place mais ne font plus de rapport ici. Ses notes dans « Mémoire » sont conservées.",
      confirm: "Effacer",
    },
    source: {
      desktop: "Depuis l’ordinateur",
      wechat: "Depuis WeChat",
    },
    typing: "En train d’écrire…",
    thinking: "Réflexion",
  },
  quickComposer: {
    permission: {
      screen:
        "Autoriser Pine à capturer la fenêtre de l'application dans laquelle vous êtes",
      accessibility:
        "Autoriser Pine à lire le titre de la fenêtre et le texte sélectionné de l'application dans laquelle vous êtes",
      both: "Autoriser Pine à capturer l'application dans laquelle vous êtes et à lire son texte sélectionné",
    },
    openSettings: "Ouvrir les réglages",
  },
  agentDefaults: {
    title: "Nouveaux réglages par défaut disponibles",
    description:
      "Aldine a mis à jour les réglages par défaut de Pine. Vous aviez modifié ceux-ci, ils restent donc tels que vous les avez choisis. Si vous adoptez les nouveaux, ils suivront aussi les prochaines mises à jour.",
    now: "Actuel :",
    new: "Nouveau :",
    on: "Activé",
    off: "Désactivé",
    keep: "Garder les miens",
    use: "Utiliser les nouveaux",
    failed: "Impossible d’enregistrer votre réponse",
  },
  octavoLineup: {
    title: "Changements dans Octavo",
    description:
      "Ces modèles ou réglages par défaut ont changé. Tout ce qui suit Octavo a déjà été mis à jour.",
    descriptionModels: "Les modèles proposés par Octavo ont changé.",
    chat: "Modèle de discussion",
    models: "Modèles disponibles",
    removed: "Supprimé :",
    added: "Ajouté :",
    gone: "Retiré",
    kept: "Vous utilisez toujours {model}",
    keptFor: "{work} : vous utilisez toujours {model}",
  },
  deviceLinks: {
    retry: "Réessayer",
    menu: { usage: "Forfait et utilisation", devices: "Vos appareils" },
    settings: {
      description:
        "Ouvrez Pine sur vos autres appareils connectés au même Aldine Account, sans code.",
      show: "Afficher les appareils",
    },
    dialog: {
      title: "Vos appareils",
      description:
        "Appareils connectés à votre Aldine Account. Ouvrez-en un pour utiliser son Pine dans une fenêtre ici.",
      signInTitle: "Connectez-vous pour voir vos appareils",
      signInDescription:
        "Connectez-vous au même Aldine Account dans Pine sur chaque appareil pour les retrouver ici.",
      failed:
        "Impossible de charger vos appareils. Vérifiez votre connexion et réessayez.",
      notListed:
        "Cet ordinateur a été retiré de vos appareils. Pour l'ajouter de nouveau, reconnectez-vous, ou activez ici « Contrôle à distance via Aldine ».",
      empty:
        "Aucun autre appareil pour l'instant. Sur un autre appareil, connectez-vous au même Aldine Account dans Pine et activez « Contrôle à distance via Aldine ».",
    },
    device: {
      thisDevice: "Cet appareil",
      lastSeenAt: "Vu pour la dernière fois le {date}",
      remoteOff: "Le contrôle à distance y est désactivé",
      browser: "Navigateur",
      open: "Ouvrir",
      remove: "Retirer",
      removeTitle: "Retirer « {name} » ?",
      removeDescription:
        "Il est déconnecté de vos appareils et disparaît de la liste. Pour le rétablir, reconnectez-vous à Aldine Account dans Pine sur cet appareil, ou activez-y « Contrôle à distance via Aldine ».",
    },
    request: {
      title: "Autoriser « {name} » à utiliser ce Pine ?",
      description:
        "Cet appareil est connecté au même Aldine Account. Une fois autorisé, il pourra faire tout ce que vous pouvez faire dans ce Pine. Autorisez-le seulement s'il est à vous et affiche ce code :",
      allow: "Autoriser",
      deny: "Ne pas autoriser",
    },
    window: {
      waking: {
        title: "Réveil de Pine Cloud",
        description:
          "Il se met en veille quand personne ne l'utilise. Cela peut prendre un instant.",
      },
      connecting: {
        title: "Connexion",
        description: "Recherche de cet appareil.",
      },
      confirming: {
        title: "Autorisez-le sur l'autre appareil",
        description:
          "Pine y demande s'il faut autoriser cet ordinateur. Vérifiez que le même code est affiché.",
      },
      problems: {
        network: {
          title: "Pas de connexion",
          description:
            "Vérifiez la connexion Internet de cet ordinateur. Pine continue d'essayer.",
        },
        offline: {
          title: "Pine n'est pas ouvert sur cet appareil",
          description:
            "Ouvrez Pine sur l'appareil et empêchez-le de se mettre en veille. Cette fenêtre se connectera dès qu'il sera joignable.",
        },
        "remote-off": {
          title: "Le contrôle à distance y est désactivé",
          description:
            "Dans Pine sur l'appareil, activez « Contrôle à distance via Aldine » dans Réglages › Contrôle à distance.",
        },
        busy: {
          title: "L'autre appareil traite déjà une demande",
          description:
            "Il demande déjà une confirmation pour un autre appareil ou a reçu trop de demandes. Répondez-y sur cet appareil ou réessayez dans quelques minutes.",
        },
        declined: {
          title: "Non autorisé",
          description:
            "La demande a été refusée sur l'autre appareil, ou personne n'y a répondu.",
        },
        unavailable: {
          title: "L'accès par navigateur y est désactivé",
          description:
            "Dans Pine sur l'appareil, activez « Accès par navigateur » dans Réglages › Contrôle à distance.",
        },
        outdated: {
          title: "Pine y est trop ancien",
          description:
            "Mettez Pine à jour sur l'appareil, puis reconnectez-vous.",
        },
        "signed-out": {
          title: "Déconnecté sur cet appareil",
          description:
            "Connectez-vous au même Aldine Account dans Pine sur l'appareil.",
        },
        "not-signed-in": {
          title: "Non connecté",
          description:
            "Connectez-vous à Aldine Account dans Pine sur cet ordinateur, puis réessayez.",
        },
        removed: {
          title: "Cet appareil a été retiré",
          description:
            "Cet appareil ou cet ordinateur ne fait plus partie de votre compte. Dans Pine sur celui qui a été retiré, reconnectez-vous, ou activez « Contrôle à distance via Aldine ».",
        },
        "not-allowed": {
          title: "Pine Cloud n'est pas disponible",
          description: "Ce compte ne peut pas utiliser Pine Cloud.",
        },
        "used-up": {
          title: "Quota Octavo épuisé",
          description:
            "Pine Cloud a enregistré votre travail et s'est arrêté. Vous pourrez l'utiliser à nouveau une fois votre quota renouvelé.",
        },
        "not-started": {
          title: "Pine Cloud n'a pas pu démarrer",
          description:
            "Votre travail est enregistré. Réessayez dans un instant.",
        },
        failed: {
          title: "Connexion impossible",
          description:
            "Les deux appareils n'ont pas pu se joindre. Pine continue d'essayer.",
        },
      },
    },
    errors: {
      open: "Impossible d'ouvrir cet appareil",
      remove: "Impossible de retirer cet appareil",
      answer: "Impossible de répondre à la demande",
    },
  },
  users: {
    title: "Qui utilise Pine ?",
    add: "Ajouter un utilisateur",
    remember: "Mémoriser mon choix sur cet ordinateur",
    fallbackName: "Moi",
    name: "Nom",
    avatar: "Avatar",
    initial: "Initiale",
    color: "Couleur",
    colors: {
      green: "Vert",
      blue: "Bleu",
      violet: "Violet",
      rose: "Rose",
      amber: "Ambre",
      teal: "Sarcelle",
      orange: "Orange",
      slate: "Ardoise",
    },
    addTitle: "Ajouter un utilisateur",
    addDescription:
      "Il commence avec ses propres conversations, projets et mémoire.",
    editTitle: "Modifier l'utilisateur",
    copyConnections: "Copier mes connexions de modèles",
    copyConnectionsHint:
      "Lui donne sa propre copie de vos clés d'API, connexions et choix de modèles. Rien d'autre n'est copié.",
    create: "Ajouter",
    save: "Enregistrer",
    errors: {
      "duplicate-name": "Un autre utilisateur porte déjà ce nom.",
      damaged:
        "Pine ne peut pas lire sa liste d'utilisateurs et ne la modifiera donc pas.",
      "trash-failed":
        "Le dossier de l'utilisateur n'a pas pu être placé dans la corbeille ; rien n'a été supprimé.",
      protected: "Cet utilisateur ne peut pas être supprimé.",
      generic: "La modification n'a pas pu être enregistrée.",
    },
    settings: {
      description:
        "Chaque personne qui partage cet ordinateur peut avoir son propre Pine, avec ses conversations, projets, mémoire et connexions de modèles.",
      notSecure:
        "Les utilisateurs n'ont pas de mot de passe. Toute personne pouvant utiliser ce compte de l'ordinateur peut ouvrir n'importe quel utilisateur : cela sépare les choses, sans les rendre privées.",
      current: "Actuel",
      switch: "Passer à cet utilisateur",
      delete: "Supprimer l'utilisateur",
      deleteTitle: "Supprimer {name} ?",
      deleteDescription:
        "Ses conversations, projets, mémoire et connexions de modèles sont placés dans la corbeille. Les fichiers de ses dossiers de projet ne sont pas touchés.",
      askAtLaunch: "Demander qui utilise Pine à l'ouverture",
      askAtLaunchHint: "Désactivé, Pine s'ouvre avec le dernier utilisateur.",
      background:
        "Seules les automatisations et la télécommande WeChat de la personne qui utilise Pine fonctionnent. Celles des autres reprennent à leur prochaine ouverture de Pine.",
      actions: "Actions pour {name}",
    },
    switcher: {
      label: "Changer d'utilisateur",
      manage: "Gérer les utilisateurs…",
      current: "Pine est utilisé par {name}",
    },
  },
  webSignIn: {
    title: "Se connecter à Pine",
    description: "Saisissez votre mot de passe de contrôle à distance.",
    password: "Mot de passe",
    submit: "Continuer",
    signingIn: "Connexion…",
    "wrong-password": "Ce mot de passe est incorrect.",
    locked: "Trop de tentatives. Réessayez dans {seconds} s.",
    unavailable:
      "Impossible de joindre Pine. Vérifiez qu'il est toujours en cours d'exécution.",
  },
  errors: {
    assistantOpen: {
      title: "Impossible d’ouvrir le Chef d’orchestre",
      description: "Veuillez réessayer plus tard.",
    },
    skills: {
      title: "Impossible de mettre à jour les Skills",
      description:
        "Vérifiez le nom de la Skill et l'en-tête de SKILL.md, puis réessayez",
    },
    customModel: {
      title: "Impossible d'ajouter le modèle personnalisé",
      description:
        "Vérifiez le point de terminaison et les réglages du modèle, puis réessayez",
    },
    customProvider: {
      title: "Impossible de mettre à jour le fournisseur personnalisé",
      description:
        "Vérifiez le point de terminaison du fournisseur, puis réessayez",
    },
    customDelete: {
      title: "Impossible de supprimer la configuration personnalisée",
      description:
        "Le fournisseur ou le modèle personnalisé n'a pas été supprimé. Réessayez",
    },
    modelMetadata: {
      title:
        "Impossible de renseigner automatiquement les métadonnées du modèle",
      description:
        "Vérifiez l'ID du modèle ou saisissez son ID complet fournisseur/modèle, puis réessayez",
    },
    contextCompaction: {
      title: "Impossible de compacter le contexte",
      description: "Réessayez dans un instant",
    },
    autoApprovalSettings: {
      title:
        "Impossible de mettre à jour les réglages d'approbation automatique",
      description: "Veuillez réessayer plus tard.",
    },
    contextCompactionStrategy: {
      title:
        "Impossible de mettre à jour la stratégie de compactage du contexte",
      description: "Réessayez dans un instant",
    },
    contextCompactionRoute: {
      title: "Impossible de mettre à jour la méthode de compactage du contexte",
      description: "Réessayez dans un instant",
    },
    remoteControl: {
      loadTitle: "Impossible de charger les réglages du contrôle à distance",
      saveTitle: "Impossible de mettre à jour l'accès par navigateur",
      description: "Veuillez réessayer plus tard.",
      portInUse: "Le port {port} est déjà utilisé. Choisissez un autre port.",
      passwordTitle: "Impossible d'enregistrer le mot de passe d'accès",
      signOutTitle: "Impossible de déconnecter les navigateurs",
    },
    relayRemote: {
      loadTitle: "Impossible de charger les réglages du contrôle à distance",
      saveTitle: "Impossible de mettre à jour le contrôle à distance",
      pairTitle: "Impossible de créer un code d'association",
      deviceTitle: "Impossible de mettre à jour cet appareil",
      description: "Veuillez réessayer plus tard.",
    },
    piProviders: {
      loadTitle: "Impossible de charger les fournisseurs Pi",
      saveTitle: "Impossible de mettre à jour les fournisseurs Pi",
      description: "Veuillez réessayer plus tard.",
    },
    desktopSwitches: {
      loadTitle: "Impossible de charger ce réglage",
      saveTitle: "Impossible de mettre à jour ce réglage",
      description: "Veuillez réessayer plus tard.",
    },
    remoteKeepAwake: {
      loadTitle: "Impossible de charger le réglage de maintien en éveil",
      saveTitle: "Impossible de mettre à jour le réglage de maintien en éveil",
      description: "Veuillez réessayer plus tard.",
    },
    wechatRemote: {
      loadTitle: "Impossible de charger les réglages WeChat",
      saveTitle: "Impossible de mettre à jour les réglages WeChat",
      connectTitle: "Impossible de connecter WeChat",
      codeTitle: "Impossible d’envoyer le code",
      disconnectTitle: "Impossible de déconnecter WeChat",
      description: "Veuillez réessayer plus tard.",
    },
    quickComposer: {
      title: "Impossible de mettre à jour les réglages de la saisie rapide",
      description: "Veuillez réessayer plus tard.",
    },
    runInBackground: {
      title: "Impossible de mettre à jour le paramètre d’arrière-plan",
      description: "Veuillez réessayer plus tard.",
    },
    approximateLocation: {
      title:
        "Impossible de mettre à jour les réglages de position approximative",
      description: "Veuillez réessayer plus tard.",
    },
    quickComposerShortcutTaken: {
      title: "Raccourci indisponible",
      description:
        "Une autre application utilise déjà {shortcut}. Quittez cette application ou changez son raccourci, puis réessayez.",
    },
    completionSignal: {
      title: "Impossible de mettre à jour les réglages du signal de fin",
      description: "Veuillez réessayer plus tard.",
    },
    attentionNotifications: {
      title:
        "Impossible de mettre à jour les réglages de notification des approbations et des questions",
      description: "Veuillez réessayer plus tard.",
    },
    diagnosticLogging: {
      title:
        "Impossible de mettre à jour les réglages de journalisation de diagnostic",
      description: "Veuillez réessayer plus tard.",
    },
    defaultModel: {
      title: "Impossible de mettre à jour le modèle par défaut",
      description: "Vérifiez le fournisseur du modèle et réessayez",
    },
    utilityModel: {
      title: "Impossible de mettre à jour le modèle utilitaire",
      description: "Vérifiez le fournisseur du modèle, puis réessayez",
    },
    approvalModel: {
      title: "Impossible de mettre à jour le modèle d'examen",
      description: "Vérifiez le fournisseur du modèle, puis réessayez",
    },
    promptRewriteModel: {
      title: "Impossible de modifier le modèle d'optimisation des prompts",
      description: "Vérifiez le fournisseur du modèle et réessayez",
    },
    liveTranslationModel: {
      title: "Impossible de modifier le modèle de traduction en direct",
      description: "Vérifiez le fournisseur du modèle et réessayez",
    },
    imageModel: {
      title: "Impossible de mettre à jour le modèle d'image",
      description: "Vérifiez la connexion au fournisseur, puis réessayez",
    },
    videoModel: {
      title: "Impossible de mettre à jour le modèle vidéo",
      description: "Vérifiez la connexion au fournisseur, puis réessayez",
    },
    providerDisconnect: {
      title: "Impossible de déconnecter le fournisseur",
      description:
        "Les identifiants n'ont pas été supprimés. Réessayez dans un instant",
    },
    webService: {
      title: "Impossible d'enregistrer les réglages de recherche web",
      description:
        "Vérifiez que le coffre d'identifiants sécurisé du système est disponible, puis réessayez",
    },
    userProfile: {
      title: "Impossible d'enregistrer le profil utilisateur",
      description: "Réessayez dans un instant",
    },
    modelCatalogRefresh: {
      title: "Impossible d'actualiser les catalogues de modèles",
      description: "Vérifiez votre connexion réseau, puis réessayez",
    },
    projectList: {
      title: "Impossible de charger les projets",
      description: "Réessayez dans un instant",
    },
    projectClose: {
      title: "Impossible de fermer le projet",
      description: "Réessayez dans un instant",
    },
    projectCreate: {
      title: "Impossible de créer le projet",
      description: "Vérifiez le nom et les dossiers, puis réessayez",
    },
    projectUpdate: {
      title: "Impossible de mettre à jour le projet",
      description: "Vérifiez que les dossiers sélectionnés sont accessibles",
    },
    projectOpen: {
      title: "Impossible d'ouvrir le projet",
      description:
        "Le dossier par défaut a peut-être été déplacé ou n'est plus disponible",
    },
    projectDelete: {
      title: "Impossible de supprimer le projet",
      description: "Réessayez dans un instant",
    },
    sessionSearch: {
      title: "Impossible de rechercher des sessions",
      description: "Réessayez dans un instant",
    },
    sessionResume: {
      title: "Impossible d'ouvrir la session",
      description: "La session a peut-être été déplacée ou supprimée",
    },
    sessionHistory: {
      title: "Impossible de charger les messages précédents",
      description: "Réessayez dans un instant",
    },
    sessionPrompt: {
      title: "Impossible d'envoyer le message",
      description:
        "Vérifiez les réglages du modèle et l'authentification, puis réessayez",
    },
    sessionAbort: {
      title: "Impossible d'arrêter la réponse",
      description: "Réessayez dans un instant",
    },
    sessionDelete: {
      title: "Impossible de supprimer la conversation",
      description: "Réessayez dans un instant",
    },
    sessionRename: {
      title: "Impossible de renommer la conversation",
      description: "Réessayez dans un instant",
    },
    sessionFork: {
      title: "Impossible de dupliquer la conversation",
      description: "Aucune copie n’a été créée. Réessayez.",
    },
    sessionPin: {
      title: "Impossible de modifier l’épinglage",
      description: "Réessayez dans un instant",
    },
    projectFiles: {
      title: "Impossible de lire les fichiers",
      description: "Vérifiez que le dossier du projet est accessible",
    },
  },
  automations: {
    editor: {
      create: "Écrire une définition",
      edit: "Modifier la définition",
      newTitle: "Nouvelle automatisation",
      editTitle: "Modifier « {name} »",
      description:
        "Écrivez la définition de l’automatisation en JSON. L’enregistrer ici vaut approbation.",
      definition: "Définition",
      definitionHelp:
        "Le même format que Pine utilise pour écrire des automatisations. Vérifier montre ce qu’elle fera avant l’enregistrement.",
      invalidJson: "La définition doit être un objet JSON.",
      check: "Vérifier",
      save: "Enregistrer",
      saved: "Automatisation enregistrée",
      dryRun: "Résultat de l’essai",
    },
    title: "Automatisations",
    description:
      "Du travail que Pine fait seul quand une heure, un changement de fichier ou une mise à jour de site le demande. Demandez à Pine dans une conversation d’en créer une.",
    backgroundNotice:
      "Les automatisations ne s’exécutent que lorsque Pine est ouvert. Activez l’exécution en arrière-plan dans les Préférences pour qu’elles continuent après la fermeture de la fenêtre.",
    started: "Exécution lancée",
    enabled: "Activée",
    runNow: "Exécuter maintenant",
    instructions: "Instructions",
    orchestrator: "Prévenir le Chef d’orchestre",
    orchestratorDescription:
      "Après chaque exécution, le Chef d’orchestre apprend le résultat et vous prévient quand c’est utile.",
    refresh: "Actualiser",
    showNothingRuns: "Afficher les exécutions sans nouveauté",
    markAllRead: "Tout marquer comme lu",
    unread: "Non lu",
    noRuns: "Aucune activité pour l’instant",
    empty: "Aucune automatisation pour l’instant",
    emptyHint:
      "Décrivez ce que vous voulez dans une conversation, par exemple « chaque jour ouvré à 9 h, résume les nouveaux fichiers de Reports ».",
    next: "prochaine {time}",
    deleteTitle: "Supprimer cette automatisation ?",
    deleteDescription:
      "« {name} » et son historique seront supprimés. Les fichiers créés restent en place.",
    tabs: {
      activity: "Activité",
      automations: "Automatisations",
      secrets: "Secrets",
    },
    status: {
      running: "En cours",
      findings: "Trouvé quelque chose",
      nothing: "Rien de nouveau",
      failed: "Échec",
      interrupted: "Interrompue",
      skipped: "Ignorée",
    },
    state: {
      active: "Activée",
      disabled: "Désactivée",
      paused: "En pause",
    },
    trigger: {
      schedule: "Planification",
      folder: "Changement de dossier",
      system: "Événement système",
      script: "Vérification de site ou de flux",
      manual: "Manuelle",
      batch: "Plusieurs déclencheurs",
    },
    pause: {
      failures: "En pause après {count} échecs consécutifs.",
      "script-failures":
        "En pause après {count} échecs consécutifs de la vérification.",
      permission: "En pause : le projet ne l’autorise plus ({detail}).",
      secret: "En pause : le secret {secret} a été supprimé.",
    },
    run: {
      noSession:
        "Cette exécution n’a pas de conversation : elle s’est arrêtée avant le démarrage de l’agent.",
    },
    secrets: {
      description:
        "Des valeurs utilisables par les automatisations, comme des jetons d’API. Elles sont chiffrées sur cet ordinateur, transmises uniquement aux automatisations qui les nomment et masquées dans ce que lit l’agent.",
      noValue: "Aucune valeur",
      usedBy: "utilisé par {names}",
      setValue: "Définir la valeur",
      name: "Nom",
      descriptionLabel: "Description",
      value: "Valeur",
      short:
        "Les valeurs de moins de {count} caractères ne peuvent pas être masquées de façon fiable.",
      add: "Ajouter un secret",
      desktopOnly:
        "Les secrets ne se modifient que dans Pine sur cet ordinateur.",
    },
    approval: {
      title: {
        create: "Nouvelle automatisation",
        update: "Modifier l’automatisation",
        enable: "Activer l’automatisation",
        delete: "Supprimer l’automatisation",
      },
      description:
        "Demandée par l’agent dans {project}. Elle s’exécute sans surveillance dans les autorisations ci-dessous.",
      explanationNote:
        "Résumé rédigé par le modèle d’approbation. Les détails ci-dessous font foi.",
      showScript: "Afficher le script de vérification",
      hideScript: "Masquer le script de vérification",
      reject: "Refuser",
      approve: {
        create: "Approuver",
        update: "Approuver la modification",
        enable: "Activer",
        delete: "Supprimer",
      },
      viaWeChat: "Demandé depuis WeChat",
      desktopOnly: "Approuvez ceci dans Pine sur l’ordinateur qui l’exécute.",
    },
    warnings: {
      "script-read-and-network":
        "Son script de vérification peut lire vos fichiers et accéder à Internet.",
      "secret-network": "Elle envoie un secret enregistré sur Internet.",
      "folder-overlaps-write": "Elle écrit dans le dossier qu’elle surveille.",
      "after-external-content":
        "L’agent l’a proposée après avoir lu du contenu web ou d’outil.",
      "privileged-tools":
        "Elle peut utiliser un shell hors du bac à sable (chaque appel est examiné).",
      networkExecution: "Ses commandes peuvent joindre {hosts}.",
      mcpOutsideSandbox:
        "Ses serveurs MCP ({servers}) s’exécutent hors du bac à sable avec leur propre accès aux fichiers et à Internet ; seuls les outils listés peuvent être appelés.",
    },
    facts: {
      missing: "introuvable",
      localTime: "heure locale",
      schedule: "{rule} ({zone})",
      folder: "{events} dans {folder} correspondant à {include}",
      change: {
        added: "Ajouté",
        changed: "Modifié",
        removed: "Supprimé",
      },
      system: {
        resume: "Au réveil de l’ordinateur",
        unlock: "Au déverrouillage de l’écran",
        "app-start": "Au démarrage de Pine",
        idle: "Après {minutes} minutes d’inactivité",
      },
      window: "entre {from} et {to}",
      oncePer: {
        day: "une fois par jour",
        week: "une fois par semaine",
      },
      script: "Vérifie toutes les {every}, contacte {hosts}",
      none: "aucun",
      manual: "Seulement lancée à la main",
      triggers: "S’exécute",
      read: "Lit",
      write: "Écrit",
      network: "Internet",
      tools: "Outils",
      secrets: "Secrets",
      skills: "Skills",
      outputs: "Résultats dans",
      limits: "Limites",
      limitValues:
        "au plus {runs} exécutions par jour, {minutes} minutes chacune",
      changed: "modifié",
      mcp: "MCP",
      model: "Modèle",
      thinking: "réflexion {level}",
      defaultModel: "votre modèle par défaut",
    },
  },
  onboarding: {
    welcome: "Bienvenue",
    steps: {
      model: "Modèle",
      octavo: "Octavo",
      you: "À propos de vous",
      work: "Façon de travailler",
      start: "Commencer",
    },
    skip: "Passer",
    model: {
      title: "Connectez un modèle",
      description:
        "Pine travaille avec les modèles d'IA de votre choix. Prenez l'option qui vous convient ; vous pourrez ajouter l'autre à tout moment.",
      accountTitle: "Aldine Account",
      accountDescription:
        "Connectez-vous pour utiliser les modèles et la recherche web d'Octavo sans clé.",
      signedInAs:
        "Connecté en tant que {name}. Les modèles d'Octavo sont prêts.",
      modelsPending:
        "Vous êtes connecté. Les modèles d'Octavo ne sont pas encore arrivés.",
      loadModels: "Charger les modèles",
      ownTitle: "Mon abonnement ou ma clé API",
      ownDescription:
        "Connectez-vous avec un abonnement que vous avez déjà, comme ChatGPT, ou saisissez la clé API d'un fournisseur de modèles.",
      connectedTo: "Connecté à {providers}.",
      ownAction: "Connecter",
      noneChosen: "Aucun choisi pour l'instant",
    },
    octavo: {
      applying: "Application de la configuration optimisée d’Octavo",
      title: "La configuration optimisée d’Octavo est active",
      description:
        "Vous êtes connecté : Pine utilise désormais les modèles Octavo ci-dessous pour ces tâches. Vous pourrez modifier chacun d’eux dans Réglages › Modèles.",
      useOwn: "J’utiliserai mes propres réglages plus tard",
      retry: "Réessayer",
      undoFailed: "Certains réglages précédents n’ont pas pu être rétablis",
    },
    you: {
      title: "Comment Pine doit-il vous parler ?",
      description:
        "Pine en tient compte lorsqu'il vous parle et travaille avec vous. Vous pourrez le modifier plus tard dans Réglages › Profil utilisateur.",
    },
    work: {
      title: "Choisissez comment Pine travaille",
      description:
        "Commencez par ce qui vous convient. Tout pourra être modifié plus tard.",
      approvalLabel: "Quand Pine vous consulte d'abord",
      recommended: "Recommandé",
      approvalNote:
        "S'applique à la conversation que vous commencez maintenant. Les suivantes débutent avec « Approbation automatique » ; vous pouvez changer à tout moment sous la zone de texte.",
    },
    start: {
      title: "Commencez une conversation",
      description:
        "Choisissez un point de départ, puis dites à Pine ce que vous voulez faire.",
      projectTitle: "Créer un projet",
      projectDescription:
        "Pine travaille dans les dossiers que vous choisissez.",
      projectAction: "Créer",
      chatTitle: "Commencer sans dossier",
      chatDescription:
        "Posez une question ou confiez une tâche tout de suite. Vous pourrez choisir un dossier plus tard.",
      chatAction: "Commencer",
    },
    confirm: {
      modelTitle: "Vérifiez vos modèles",
      modelDescription:
        "Pine est déjà connecté à un modèle. Gardez-le tel quel ou ajoutez une autre option.",
      youTitle: "Vérifiez comment Pine vous parle",
      youDescription:
        "Voici vos choix actuels. Vous pouvez les modifier ici, ou plus tard dans les réglages.",
    },
    hint: {
      text: "Connectez un modèle pour commencer à discuter avec Pine.",
      action: "Connecter un modèle",
    },
    reopen: {
      title: "Configurer Pine",
      description:
        "Connectez un modèle, choisissez comment Pine travaille et commencez une conversation.",
    },
  },
  help: {
    previous: "Précédent",
    next: "Suivant",
    done: "Terminé",
    stepOf: "Étape {current} sur {total}",
    goToStep: "Aller à l’étape {step}",
    tip: "Astuce",
    caution: "Attention",
    approvalModesGuide: "Comment fonctionnent les modes d’approbation",
    contextWindowGuide: "Comment fonctionne le contexte",
    modelsGuide: "Comment fonctionnent les modèles",
    reasoningEffortGuide: "Comment fonctionne le niveau de raisonnement",
    projectFoldersGuide: "Comment fonctionne l’accès aux dossiers",
    learnWhy: "Comprendre pourquoi",
    whyBlocked: "Pourquoi est-ce bloqué ?",
    automationsGuide: "Comment fonctionnent les automatisations",
    skillsGuide: "Comment fonctionnent les Skills",
    mcpGuide: "Comment fonctionnent les serveurs MCP",
    memoryGuide: "Comment fonctionne la mémoire",
    hintShowGuide: "Voir le guide",
    hintDismiss: "Compris",
    hints: {
      approvalCard:
        "Première approbation ? Découvrez quand Pine vous demande, et pourquoi.",
      compaction:
        "Pine vient de compacter le contexte : les messages plus anciens sont devenus un résumé, et l'historique complet est conservé.",
      artifacts:
        "Les fichiers livrés par Pine arrivent ici. Vous pouvez les classer, revoir leurs versions et les faire glisser directement ailleurs.",
      subSessions:
        "Les sous-sessions travaillent en parallèle et préviennent leur session parente une fois terminées.",
      automationRun:
        "Ceci est une exécution automatique : Pine a fait ce travail de lui-même.",
      memorySaved:
        "Pine a enregistré une note utile pour les prochaines conversations.",
      stopped:
        "Arrêté. Les modifications déjà faites sont conservées ; dites la suite.",
      steering:
        "Pine le lira après l'étape en cours. Entrée à nouveau l'envoie maintenant.",
      skillUsed: "Pine a utilisé une Skill et suit ses instructions.",
      mcpUsed: "Pine a utilisé un outil externe via un serveur MCP.",
    },
    firstUseHints: "Astuces de première fois",
    firstUseHintsDescription:
      "Une courte astuce la première fois que vous croisez une fonction.",
    firstUseHintsReset: "Afficher à nouveau",
    guides: "Guides",
    guidesDescription:
      "De courts guides illustrés sur ce que Pine sait faire et comment en tirer le meilleur parti.",
    groups: {
      start: "Premiers pas",
      work: "Travailler avec Pine",
      extend: "Étendre Pine",
      settings: "Réglages expliqués",
    },
  },
} as const;
