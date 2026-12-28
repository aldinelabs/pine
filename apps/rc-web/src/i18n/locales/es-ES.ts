import type zhCN from "./zh-CN";

export default {
  scanCode: "Escanear código de vinculación",
  scanDescription:
    "Apunta la cámara al código en Ajustes → Control remoto de Pine. Si añadiste Pine Remote a la pantalla de inicio, escanea aquí para guardar el ordenador en esta app.",
  cameraFailed:
    "No se puede acceder a la cámara. Permite el acceso en los ajustes del navegador o del sistema e inténtalo de nuevo.",

  pasteLink: "Pegar enlace de emparejamiento",
  pairWithLink: "Emparejar",

  title: "Pine Remoto",
  unsupported:
    "Este navegador no puede usar el control remoto. Usa una versión reciente de Safari o Chrome.",
  starting: "Iniciando…",
  pairing: "Conectando con tu ordenador…",
  confirmOnComputer: "Haz clic en Permitir en tu ordenador.",
  connecting: "Conectando con {name}…",
  handshaking: "Configurando una conexión cifrada…",
  computer: "Ordenador",
  device: "Dispositivo",
  otherComputers: "Elegir otro ordenador",
  retry: "Reintentar",
  back: "Atrás",
  reconnect: "Reconectar",
  disconnected: "Se perdió la conexión con {name}.",
  forget: "Quitar",
  forgetTitle: "¿Quitar «{name}»?",
  forgetDescription:
    "Este dispositivo ya no podrá conectarse hasta que lo vincules de nuevo.",
  cancel: "Cancelar",
  emptyList:
    "Aún no hay ordenadores vinculados. En tu ordenador, abre Ajustes de Pine → Control remoto, haz clic en Vincular un dispositivo y escanea el código o abre el enlace de vinculación.",
  lastConnected: "Última conexión {date}",
  expired: "Este código ha caducado. Crea uno nuevo en tu ordenador.",
  invalid: "Este no es un enlace de vinculación de Pine.",
  network:
    "No se puede acceder al servicio de señalización. Comprueba tu red e inténtalo de nuevo.",
  offline:
    "{name} no responde. Comprueba que Pine se está ejecutando en él y que el control remoto mediante Aldine está activado.",
  declined: "La vinculación se rechazó en el ordenador.",
  unavailable:
    "El ordenador no puede aceptar dispositivos ahora mismo. Comprueba que el acceso desde el navegador está activado en Pine.",
  outdated:
    "El control remoto está en pausa porque Pine en {name} no está actualizado. Actualiza Pine en el ordenador y vuelve a conectarte.",
  "signed-out":
    "El control remoto está en pausa porque Pine en {name} no ha iniciado sesión en Aldine Account. Inicia sesión en el ordenador y vuelve a conectarte.",
  failed: "No se pudo conectar con el ordenador. Inténtalo de nuevo más tarde.",

  cloudTitle: "Pine en la nube",
  cloudEntry: "Funciona sin tu ordenador",
  cloudSignedOut: "Inicia sesión en Aldine Account para abrir Pine en la nube.",
  cloudSignIn: "Iniciar sesión en Aldine Account",
  cloudSignInFailed: "No se completó el inicio de sesión. Inténtalo de nuevo.",
  cloudRefused: "Esta cuenta todavía no puede usar Pine en la nube.",
  cloudOtherAccount: "Usar otra cuenta",
  yourComputers: "Tus ordenadores",
  signOut: "Cerrar sesión",
  cloudStarting: "Iniciando Pine…",
  cloudOffline: "Se perdió la conexión. Reconectando…",
  cloudFailed: "No se pudo iniciar Pine. Inténtalo de nuevo en un momento.",
  cloudEmpty:
    "Has agotado tu asignación de Octavo, así que Pine no puede ejecutarse en la nube ahora. Tus conversaciones y archivos se conservan.",
  cloudNotReady: "Pine en la nube todavía no está listo.",
  cloudUnreachable:
    "No se puede conectar con Pine en la nube. Comprueba tu red e inténtalo de nuevo.",
  cloudChecking: "Comprobando…",
  cloudAsleep: "En reposo. Se inicia al abrirlo.",
  cloudStopping: "Guardando y entrando en reposo…",
  cloudAwake: "En ejecución",
} satisfies typeof zhCN;
