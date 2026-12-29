import type zhCN from "./zh-CN";

export default {
  scanCode: "Kopplungscode scannen",
  scanDescription:
    "Richte die Kamera auf den Code in Pine Einstellungen → Fernsteuerung. Wenn Pine Remote zum Home-Bildschirm hinzugefügt wurde, scanne hier, um den Computer in dieser App zu speichern.",
  cameraFailed:
    "Kein Kamerazugriff. Erlaube den Zugriff in den Browser- oder Systemeinstellungen und versuche es erneut.",

  pasteLink: "Kopplungslink einfügen",
  pairWithLink: "Koppeln",

  title: "Pine Fernzugriff",
  unsupported:
    "Dieser Browser kann die Fernsteuerung nicht nutzen. Verwenden Sie ein aktuelles Safari oder Chrome.",
  starting: "Wird gestartet…",
  pairing: "Verbindung zu Ihrem Computer wird hergestellt…",
  confirmOnComputer: "Klicken Sie auf Ihrem Computer auf „Erlauben“.",
  connecting: "Verbindung zu {name} wird hergestellt…",
  handshaking: "Verschlüsselte Verbindung wird aufgebaut…",
  computer: "Computer",
  device: "Gerät",
  otherComputers: "Anderen Computer wählen",
  retry: "Erneut versuchen",
  back: "Zurück",
  reconnect: "Erneut verbinden",
  disconnected: "Die Verbindung zu {name} wurde unterbrochen.",
  forget: "Entfernen",
  forgetTitle: "„{name}“ entfernen?",
  forgetDescription:
    "Dieses Gerät kann ihn erst wieder erreichen, wenn Sie es erneut koppeln.",
  cancel: "Abbrechen",
  emptyList:
    "Noch keine Computer gekoppelt. Öffnen Sie auf Ihrem Computer die Pine-Einstellungen → Fernsteuerung, klicken Sie auf „Gerät koppeln“ und scannen Sie den Code oder öffnen Sie den Kopplungslink.",
  emptyAccountList:
    "Noch keine Computer verfügbar. Melden Sie sich in Pine auf Ihrem Computer mit demselben Aldine Account an und aktivieren Sie unter Einstellungen → Fernsteuerung die Fernsteuerung über Aldine. Sie können auch einen Kopplungscode scannen.",
  lastConnected: "Zuletzt verbunden {date}",
  expired:
    "Dieser Code ist abgelaufen. Erstellen Sie auf Ihrem Computer einen neuen.",
  invalid: "Das ist kein Pine-Kopplungslink.",
  network:
    "Der Signalisierungsdienst ist nicht erreichbar. Prüfen Sie Ihr Netzwerk und versuchen Sie es erneut.",
  offline:
    "{name} antwortet nicht. Stellen Sie sicher, dass Pine dort läuft und die Fernsteuerung über Aldine aktiviert ist.",
  declined: "Die Kopplung wurde auf dem Computer abgelehnt.",
  unavailable:
    "Der Computer kann derzeit keine Geräte annehmen. Stellen Sie sicher, dass der Browserzugriff in Pine aktiviert ist.",
  busy: "{name} bearbeitet gerade eine andere Verbindungsanfrage oder hat in kurzer Zeit zu viele erhalten. Versuchen Sie es später erneut.",
  outdated:
    "Die Fernsteuerung ist pausiert, weil Pine auf {name} veraltet ist. Aktualisieren Sie Pine auf dem Computer und verbinden Sie sich dann erneut.",
  "signed-out":
    "Die Fernsteuerung ist pausiert, weil Pine auf {name} nicht bei Aldine Account angemeldet ist. Melden Sie sich auf dem Computer an und verbinden Sie sich dann erneut.",
  failed:
    "Verbindung zum Computer fehlgeschlagen. Versuchen Sie es später erneut.",

  signInLead:
    "Melden Sie sich mit Ihrem Aldine Account an, um Ihre Computer zu erreichen.",
  signInToPair:
    "Melden Sie sich an, um die Kopplung fortzusetzen. Verwenden Sie denselben Aldine Account wie Pine auf dem Computer.",
  signInExpired: "Ihre Anmeldung ist abgelaufen. Melden Sie sich erneut an.",
  signInCancelled: "Die Anmeldung wurde abgebrochen.",
  signingIn: "Aldine Account wird geöffnet…",
  accountUnreachable:
    "Aldine Account ist nicht erreichbar. Prüfen Sie Ihr Netzwerk und versuchen Sie es erneut.",
  signingOut: "Abmeldung läuft…",
  signOutTitle: "Abmelden?",
  signOutDescription:
    "Dieser Browser wird getrennt und vergisst die gespeicherten Computer. Nach der nächsten Anmeldung muss jeder Computer ihn erneut erlauben.",
  compareCode:
    "Prüfen Sie, ob {name} dieselbe Zahl anzeigt, und klicken Sie dort auf „Erlauben“.",
  online: "Online",
  notOnline: "Offline",
  notConnectedYet: "Noch nicht verbunden",
  remoteControlOff: "Fernsteuerung ist ausgeschaltet",
  refreshDevices: "Geräte aktualisieren",
  devicesFailed:
    "Die Geräte Ihres Kontos konnten nicht geladen werden. Versuchen Sie es später erneut.",
  deviceRemoved:
    "Dieser Browser wurde aus den Geräten Ihres Kontos entfernt und daher abgemeldet. Melden Sie sich erneut an, um ihn zu verwenden.",
  tooManyDevices:
    "Ihr Konto hat die maximale Anzahl an Geräten erreicht. Entfernen Sie nicht mehr verwendete Geräte und versuchen Sie es erneut.",
  clockWrong:
    "Die Uhrzeit dieses Geräts ist falsch. Korrigieren Sie die Systemzeit und versuchen Sie es erneut.",

  cloudTitle: "Pine Cloud",
  cloudEntry: "Funktioniert ohne deinen Computer",
  cloudSignedOut:
    "Melde dich bei Aldine Account an, um Pine in der Cloud zu öffnen.",
  cloudSignIn: "Bei Aldine Account anmelden",
  cloudSignInFailed:
    "Die Anmeldung wurde nicht abgeschlossen. Versuche es erneut.",
  cloudRefused: "Dieses Konto kann Pine Cloud noch nicht nutzen.",
  cloudOtherAccount: "Anderes Konto verwenden",
  yourComputers: "Deine Computer",
  signOut: "Abmelden",
  cloudStarting: "Pine wird gestartet…",
  cloudOffline: "Die Verbindung wurde unterbrochen. Neuer Versuch…",
  cloudFailed:
    "Pine konnte nicht gestartet werden. Versuche es gleich noch einmal.",
  cloudEmpty:
    "Dein Octavo-Kontingent ist aufgebraucht, daher kann Pine gerade nicht in der Cloud laufen. Deine Unterhaltungen und Dateien bleiben erhalten.",
  cloudNotReady: "Pine Cloud ist noch nicht bereit.",
  cloudUnreachable:
    "Pine Cloud ist nicht erreichbar. Prüfe dein Netzwerk und versuche es erneut.",
  cloudChecking: "Wird geprüft…",
  cloudAsleep: "Im Ruhezustand. Startet beim Öffnen.",
  cloudStopping: "Wird gespeichert und in den Ruhezustand versetzt…",
  cloudAwake: "Läuft",
} satisfies typeof zhCN;
