import type zhCN from "./zh-CN";

export default {
  scanCode: "Scanner le code d’association",
  scanDescription:
    "Dirigez la caméra vers le code dans Réglages → Contrôle à distance de Pine. Si Pine Remote est sur votre écran d’accueil, scannez ici pour enregistrer l’ordinateur dans cette app.",
  cameraFailed:
    "Impossible d’accéder à la caméra. Autorisez-la dans les réglages du navigateur ou du système, puis réessayez.",

  pasteLink: "Coller un lien d’appairage",
  pairWithLink: "Associer",

  title: "Pine à distance",
  unsupported:
    "Ce navigateur ne peut pas utiliser le contrôle à distance. Utilisez une version récente de Safari ou de Chrome.",
  starting: "Démarrage…",
  pairing: "Connexion à votre ordinateur…",
  confirmOnComputer: "Cliquez sur Autoriser sur votre ordinateur.",
  connecting: "Connexion à {name}…",
  handshaking: "Établissement d'une connexion chiffrée…",
  computer: "Ordinateur",
  device: "Appareil",
  otherComputers: "Choisir un autre ordinateur",
  retry: "Réessayer",
  back: "Retour",
  reconnect: "Se reconnecter",
  disconnected: "La connexion à {name} a été perdue.",
  forget: "Retirer",
  forgetTitle: "Retirer « {name} » ?",
  forgetDescription:
    "Cet appareil ne pourra plus s'y connecter tant que vous ne l'aurez pas de nouveau associé.",
  cancel: "Annuler",
  emptyList:
    "Aucun ordinateur n'est encore associé. Sur votre ordinateur, ouvrez Réglages de Pine → Contrôle à distance, cliquez sur Associer un appareil, puis scannez le code ou ouvrez le lien d'association.",
  emptyAccountList:
    "Aucun ordinateur disponible pour le moment. Dans Pine sur votre ordinateur, connectez-vous avec le même Aldine Account et activez le contrôle à distance via Aldine dans Réglages → Contrôle à distance. Vous pouvez aussi scanner un code d'association.",
  lastConnected: "Dernière connexion {date}",
  expired: "Ce code a expiré. Créez-en un nouveau sur votre ordinateur.",
  invalid: "Ce n'est pas un lien d'association Pine.",
  network:
    "Impossible de joindre le service de signalisation. Vérifiez votre réseau et réessayez.",
  offline:
    "{name} ne répond pas. Vérifiez que Pine y est en cours d'exécution et que le contrôle à distance via Aldine est activé.",
  declined: "L'association a été refusée sur l'ordinateur.",
  unavailable:
    "L'ordinateur ne peut pas accepter d'appareils pour le moment. Vérifiez que l'accès par navigateur est activé dans Pine.",
  busy: "{name} traite une autre demande de connexion ou en a reçu trop en peu de temps. Réessayez plus tard.",
  outdated:
    "Le contrôle à distance est en pause, car Pine sur {name} n'est pas à jour. Mettez Pine à jour sur l'ordinateur, puis reconnectez-vous.",
  "signed-out":
    "Le contrôle à distance est en pause, car Pine sur {name} n'est pas connecté à Aldine Account. Connectez-vous sur l'ordinateur, puis réessayez.",
  failed: "Impossible de se connecter à l'ordinateur. Réessayez plus tard.",

  signInLead:
    "Connectez-vous avec votre Aldine Account pour accéder à vos ordinateurs.",
  signInToPair:
    "Connectez-vous pour poursuivre l'association. Utilisez le même Aldine Account que Pine sur l'ordinateur.",
  signInExpired: "Votre session a expiré. Connectez-vous à nouveau.",
  signInCancelled: "La connexion a été annulée.",
  signingIn: "Ouverture d'Aldine Account…",
  accountUnreachable:
    "Impossible de joindre Aldine Account. Vérifiez votre réseau et réessayez.",
  signingOut: "Déconnexion…",
  signOutTitle: "Se déconnecter ?",
  signOutDescription:
    "Ce navigateur sera déconnecté et oubliera les ordinateurs enregistrés. Après une nouvelle connexion, chaque ordinateur devra l'autoriser à nouveau.",
  compareCode:
    "Vérifiez que {name} affiche le même numéro, puis cliquez-y sur Autoriser.",
  online: "En ligne",
  notOnline: "Hors ligne",
  notConnectedYet: "Jamais connecté",
  remoteControlOff: "Le contrôle à distance est désactivé",
  refreshDevices: "Actualiser les appareils",
  devicesFailed:
    "Impossible de charger les appareils de votre compte. Réessayez plus tard.",
  deviceRemoved:
    "Ce navigateur a été retiré des appareils de votre compte et a donc été déconnecté. Connectez-vous à nouveau pour l'utiliser.",
  tooManyDevices:
    "Votre compte a atteint le nombre maximal d'appareils. Retirez ceux que vous n'utilisez plus, puis réessayez.",
  clockWrong:
    "L'heure de cet appareil est incorrecte. Corrigez l'heure du système, puis réessayez.",

  cloudTitle: "Pine dans le cloud",
  cloudEntry: "Fonctionne sans votre ordinateur",
  cloudSignedOut:
    "Connectez-vous à Aldine Account pour ouvrir Pine dans le cloud.",
  cloudSignIn: "Se connecter à Aldine Account",
  cloudSignInFailed: "La connexion n'a pas abouti. Réessayez.",
  cloudRefused: "Ce compte ne peut pas encore utiliser Pine dans le cloud.",
  cloudOtherAccount: "Utiliser un autre compte",
  yourComputers: "Vos ordinateurs",
  signOut: "Se déconnecter",
  cloudStarting: "Démarrage de Pine…",
  cloudOffline: "La connexion a été perdue. Reconnexion…",
  cloudFailed: "Pine n'a pas pu démarrer. Réessayez dans un instant.",
  cloudEmpty:
    "Votre quota Octavo est épuisé, Pine ne peut donc pas s'exécuter dans le cloud pour le moment. Vos conversations et fichiers sont conservés.",
  cloudNotReady: "Pine dans le cloud n'est pas encore prêt.",
  cloudUnreachable:
    "Impossible de joindre Pine dans le cloud. Vérifiez votre réseau et réessayez.",
  cloudChecking: "Vérification…",
  cloudAsleep: "En veille. Il démarre quand vous l'ouvrez.",
  cloudStopping: "Enregistrement et mise en veille…",
  cloudAwake: "En cours d'exécution",
} satisfies typeof zhCN;
