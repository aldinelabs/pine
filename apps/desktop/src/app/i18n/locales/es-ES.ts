export default {
  common: {
    manageWithPine: "Gestionar con Pine",
    back: "Atrás",
    downloadFile: "Descargar archivo",
    cancel: "Cancelar",
    close: "Cerrar",
    delete: "Eliminar",
    edit: "Editar",
    done: "Listo",
    help: "Ayuda",
    save: "Guardar",
    saving: "Guardando",
  },
  intelligentUi: {
    sendUnavailable: "Esta respuesta no puede enviar mensajes aquí.",
    carousel: {
      previous: "Anterior",
      next: "Siguiente",
    },
    image: {
      unsupported:
        "Esta ruta de imagen no es compatible: usa una ruta absoluta, ~/…, una ruta dentro de la carpeta del proyecto o una dirección web",
      denied: "Este archivo está fuera de las carpetas del proyecto",
      missing: "No se encontró el archivo de imagen",
      failed: "No se pudo cargar la imagen",
    },
    datePicker: {
      placeholder: "Elegir una fecha",
    },
    timer: {
      start: "Iniciar",
      pause: "Pausar",
      reset: "Restablecer",
    },
    flashcard: {
      flip: "Haz clic para girar",
      showFront: "Mostrar el anverso",
      showBack: "Mostrar el reverso",
    },
    rules: {
      required: "Obligatorio",
      email: "Introduce un correo electrónico válido",
      url: "Introduce una URL válida",
      numeric: "Introduce un número",
      min: "Debe ser al menos {arg}",
      max: "Debe ser como máximo {arg}",
      minLength: "Usa al menos {arg} caracteres",
      maxLength: "Usa como máximo {arg} caracteres",
      pattern: "No tiene el formato esperado",
    },
  },
  markdown: {
    copyCode: "Copiar código",
    copyCodeFailed: "No se pudo copiar el código",
    imageLoadFailed: "No se pudo cargar la imagen",
    externalLinkTitle: "¿Abrir enlace externo?",
    externalLinkDescription:
      "Tras confirmar, esta URL se abrirá en tu navegador predeterminado:",
    openExternalLink: "Abrir enlace",
    externalLinkOpenFailed: "No se pudo abrir el enlace en el navegador.",
    fileLinkOpenFailed:
      "No se pudo abrir este archivo. Puede que esté fuera de las carpetas del proyecto.",
    imageViewer: {
      open: "Ver {name} ampliada",
      untitled: "Imagen",
      description:
        "Imagen ampliada. Usa la barra de herramientas o ⌘ o Ctrl + desplazamiento para hacer zoom, las flechas para cambiar de imagen y Esc o un clic fuera de la imagen para cerrar.",
      close: "Cerrar imagen",
      controls: "Controles de imagen",
      previous: "Imagen anterior",
      next: "Imagen siguiente",
      position: "{index} / {count}",
      fit: "Ajustar a la ventana",
    },
    table: {
      rows: "{total} filas",
      export: "Exportar",
      exportCsv: "CSV (.csv)",
      exportExcel: "Excel (.xlsx)",
      exportJpg: "Imagen (.jpg)",
      exportSuccess: "Tabla exportada",
      exportFailedTitle: "No se pudo exportar la tabla",
      exportFailedDescription:
        "Inténtalo de nuevo o guárdala en otra ubicación.",
      exportTooLarge:
        "La tabla es demasiado grande para una sola imagen. Expórtala como CSV o Excel.",
      search: "Buscar filas",
      matches: "{count} de {total} filas",
      sortBy: "Ordenar por {column}",
      noMatches: "Ninguna fila coincide con tu búsqueda.",
    },
  },
  sync: {
    indicator: {
      conflict: "Archivos en conflicto: {count}",
      full: "Espacio en la nube lleno",
      locked: "Desbloquea para sincronizar",
      settings: "Elige qué ajustes usar",
      syncing: "Sincronizando",
    },
    problem: {
      "key-untrusted": "Confirma la clave",
      "cloud-deleted": "Se eliminó la copia en la nube",
      "many-deletions": "Confirma la eliminación",
      "folder-missing": "No se encuentra la carpeta del proyecto",
      failed: "Hubo un problema al sincronizar",
      "needs-plan": "Tu plan no sincroniza proyectos",
    },
    problemDetail: {
      "key-untrusted":
        "La clave de la cuenta no es la que conoce este dispositivo. Pine no sube nada hasta que lo confirmes.",
      "cloud-deleted":
        "Se eliminó en otro dispositivo. Los archivos de este dispositivo siguen aquí. Puedes detener la sincronización y volver a activarla.",
      "many-deletions":
        "Se iban a eliminar muchos archivos a la vez y Pine se detuvo. Continúa si querías eliminarlos o recupera los archivos si no era así.",
      "folder-missing":
        "Puede que la carpeta se haya movido o renombrado, o que su disco no esté conectado. La sincronización seguirá cuando vuelva; los archivos en la nube están a salvo.",
      failed: "Pine lo sigue intentando. Tus archivos no se ven afectados.",
      "needs-plan":
        "Los cambios nuevos no se suben. Lo que ya está en la nube se puede seguir descargando y eliminando.",
    },
    cloud: {
      projects:
        "Todos los proyectos que sincronizas se pueden abrir aquí. Sus archivos se descargan la primera vez.",
      here: "Descargado",
      download: "Descargar",
      notHere: "Aún sin descargar",
      openTitle: "Abrir «{name}» y descargar sus archivos",
      unlockNotice:
        "Cuando lo desbloquees, el servicio que ejecuta Pine Cloud podrá leer tus proyectos y ajustes.",
      privateOn:
        "El modo privado está activado y esta máquina está desbloqueada, así que el servicio que ejecuta Pine Cloud puede leer tus proyectos y ajustes. El modo privado se gestiona en tus propios dispositivos.",
      privateOff:
        "El modo privado se puede activar en uno de tus dispositivos.",
      downloading: "Descargando los archivos del proyecto.",
      downloadingAmount:
        "Descargando los archivos del proyecto: {done} de {total}.",
      checking: "Obteniendo los archivos más recientes del proyecto.",
      startsAfter: "Tu mensaje empezará cuando estén aquí.",
      messageProblem: {
        asleep:
          "Pine Cloud se durmió antes de empezar con tu mensaje. Envíalo de nuevo.",
        locked:
          "Pine Cloud está bloqueado. Desbloquéalo en Ajustes › Sincronización y envía el mensaje de nuevo.",
        files:
          "No se pudieron descargar los archivos del proyecto. Envía el mensaje de nuevo para volver a intentarlo.",
      },
    },
    requestProblem: {
      "no-key":
        "La cuenta todavía no tiene clave de cifrado. Activa primero la sincronización en uno de tus dispositivos.",
      "key-untrusted":
        "Confirma primero la clave de la cuenta en Ajustes › Sincronización.",
      unfinished:
        "El contenido de la nube aún se está cifrando de nuevo. Inténtalo cuando termine.",
      "signed-out": "Inicia sesión primero en Aldine Account.",
      offline:
        "No se puede conectar con el servicio de sincronización. Revisa la conexión e inténtalo de nuevo.",
      locked:
        "Desbloquea primero este dispositivo en Ajustes › Sincronización.",
      full: "No hay espacio suficiente en la nube. Elimina algunos proyectos de la nube e inténtalo de nuevo.",
      "not-allowed":
        "La sincronización aún no está disponible para esta cuenta.",
      "wrong-code": "El código no es correcto. Revísalo e inténtalo de nuevo.",
      failed: "No ha funcionado. Inténtalo de nuevo en un momento.",
      "needs-plan":
        "Tu plan de Octavo no incluye la sincronización de proyectos y conversaciones.",
      "plan-to-move":
        "Tu plan no guarda proyectos, así que los de la nube no pueden pasar a una clave nueva. Elimínalos antes de la nube o mejora tu plan.",
    },
    details: {
      settingsDescription:
        "Los ajustes de tu cuenta son distintos de los de este dispositivo. La sincronización empieza cuando elijas unos.",
      settingsDecline: "No sincronizar",
      settingsChoose: "Elegir",
      review: "Revisar",
      title: "Sincronización",
      description:
        "Lo que necesita tu atención y lo que se está sincronizando.",
      quiet: "Todo está sincronizado",
      openSettings: "Ajustes de sincronización",
      settingsProblem: "Los ajustes no se sincronizaron",
      moreRoom: "El plan {plan} tiene más espacio.",
      fullDescription:
        "Por ahora no se suben cambios nuevos; los archivos de este dispositivo no se ven afectados. Para seguir, elimina proyectos de la nube o deja de sincronizar archivos grandes.",
      manage: "Gestionar",
      progress: "{done} de {total}",
    },
    phase: {
      idle: "Sincronizado",
      scanning: "Comprobando archivos",
      syncing: "Sincronizando",
      waiting: "Se sincroniza cuando el agente haga una pausa",
      newKeyHere: "Cambiando a la clave nueva; después se sincroniza",
      newKeyElsewhere:
        "Otro dispositivo está cambiando la clave; después se sincroniza",
      paused: "En pausa",
      offline: "Sin conexión; seguirá al conectarte",
      locked: "Bloqueado",
      full: "Espacio en la nube lleno",
      error: "Hubo un problema al sincronizar",
    },
    project: {
      makeCloud: "Convertir en proyecto en la nube",
      manageCloud: "Gestionar la sincronización en la nube",
      label: "Sincronización en la nube",
      off: "Usa los archivos de este proyecto también en tus otros dispositivos.",
      setUp: "Configurar sincronización",
      setUpTitle: "Sincronizar «{name}»",
      setUpDescription:
        "Mira qué se subirá antes de empezar. Los archivos se cifran en este dispositivo y luego se suben a tu cuenta.",
      setUpSyncedDescription:
        "Mira qué se subirá antes de empezar. Las conversaciones del proyecto también se suben y ocupan espacio en la nube, para que tus otros dispositivos puedan mostrarlas. Todo se cifra antes en este dispositivo.",
      upload: "Se subirá",
      stays: "Se queda en este dispositivo",
      amount: "Archivos: {count} · {size}",
      allSynced: "Se sincronizan todos los archivos",
      skippedTitle: "Archivos que no se sincronizan",
      skippedDescription:
        "Activa un interruptor para sincronizar también ese elemento.",
      syncItem: "Sincronizar «{name}»",
      more: "{count} más",
      notEnough: "Solo quedan {size} en la nube; no caben todos los archivos.",
      start: "Empezar a sincronizar",
      tryAgain: "Reintentar",
      manageTitle: "Sincronización de «{name}»",
      manageDescription:
        "Los dispositivos con la misma cuenta pueden añadir este proyecto en Ajustes › Sincronización.",
      elsewhere: "Solo en otros dispositivos",
      elsewhereOn: "Solo en «{device}»",
      stop: "Dejar de sincronizar",
      stopTitle: "¿Dejar de sincronizar «{name}»?",
      stopDescription:
        "Los archivos de este dispositivo se conservan. Si mantienes la copia en la nube, tus otros dispositivos seguirán sincronizando; si la eliminas, todos se detienen.",
      stopOnly: "Detener y conservar la copia",
      stopAndDelete: "Detener y eliminar la copia",
      allowDeletions: "Seguir eliminando",
      restoreFiles: "Recuperar archivos",
      planTitle: "Sincronización de proyectos y conversaciones",
    },
    reason: {
      rebuildable:
        "Se pueden volver a generar: dependencias, cachés y compilaciones",
      temporary: "Archivos temporales y del sistema",
      secret: "Pueden contener contraseñas o claves",
      large: "Archivos muy grandes",
      project: "El propio proyecto indica que no hace falta guardarlos",
      chosen: "Elegiste no sincronizarlos",
      unsupported:
        "Enlaces y archivos especiales, que no se pueden sincronizar",
      unreadable: "No se pueden leer ahora; Pine volverá a intentarlo",
      always: "Elegiste sincronizarlos",
    },
    conflict: {
      title: "Archivos en conflicto",
      both: "Este dispositivo y «{device}» lo cambiaron. Ambas versiones están en la carpeta.",
      deletedHere:
        "Lo eliminaste en este dispositivo, pero «{device}» lo cambió.",
      deletedThere:
        "«{device}» lo eliminó, pero tú lo cambiaste en este dispositivo.",
      otherDevice: "otro dispositivo",
      merge: "Que el agente los combine",
      merging:
        "El agente está combinando este archivo en una conversación nueva",
      keepThis: "Conservar la de este dispositivo",
      keepOther: "Conservar la otra",
      keepBoth: "Conservar ambas",
      keepFile: "Conservar el archivo",
      deleteFile: "Eliminar el archivo",
    },
    files: {
      synced: "Sincronizado",
      notSynced: "Sin sincronizar",
      conflict: "En conflicto",
      always: "Sincronizar siempre",
      never: "No sincronizar",
    },
  },
  updater: {
    available: "Hay una nueva versión de Pine",
    title: "¿Actualizar Pine?",
    description:
      "Pine {version} está disponible. Revisa los cambios antes de actualizar.",
    download: "Descargar actualización",
    downloading: "Descargando actualización",
    background: "Descargar en segundo plano",
    preparing: "Preparando la actualización",
    ready:
      "La actualización está lista. Pine se reiniciará para terminar de instalarla.",
    readyShort: "Actualización lista",
    restart: "Reiniciar e instalar",
    installing: "Iniciando el instalador",
    later: "Más tarde",
    failed: "No se pudo instalar la actualización.",
    keptDownload:
      "Lo que ya se descargó se conserva; al reintentarlo, la descarga continúa desde ahí.",
    downloadFailed: "No se pudo descargar la actualización.",
    updatedTitle: "Pine se ha actualizado a la versión {version}",
    updatedDescription: "Esto es lo que ha cambiado con esta actualización.",
  },
  preferences: {
    remoteControl: {
      browserAccess: "Acceso desde el navegador",
      browserAccessDescription:
        "Usa Pine desde un navegador. Pine debe seguir en ejecución.",
      browserAccessNeedsPassword:
        "Define una contraseña de acceso para activarlo.",
      browserAccessRunning: "En ejecución en {address}.",
      password: "Contraseña de acceso",
      passwordSet: "Los navegadores inician sesión con esta contraseña.",
      passwordNotSet: "Aún no hay ninguna contraseña.",
      setPassword: "Definir contraseña",
      changePassword: "Cambiar contraseña",
      passwordDialogDescription:
        "Cualquiera que conozca esta contraseña puede controlar Pine desde un navegador, así que usa una que no utilices en ningún otro sitio.",
      newPassword: "Nueva contraseña",
      confirmPassword: "Confirmar contraseña",
      passwordTooShort: "Usa al menos {min} caracteres.",
      passwordMismatch: "Las contraseñas no coinciden.",
      changePasswordSignsOut:
        "Al cambiarla se cierra la sesión en todos los navegadores.",
      passwordSaved: "Contraseña de acceso guardada",
      requirePassword: "Exigir contraseña",
      requirePasswordDescription:
        "Los navegadores deben introducir la contraseña de acceso antes de usar Pine.",
      requirePasswordOff:
        "Desactivado. Cualquiera que pueda llegar a esta dirección controla Pine sin iniciar sesión.",
      disablePasswordTitle: "¿Desactivar la contraseña?",
      disablePasswordDescription:
        "Hazlo solo cuando algo delante de Pine, como Cloudflare Access, ya autentique a las personas.",
      disablePasswordRiskControl:
        "Cualquiera que llegue a la dirección de Pine puede leer tus proyectos, ejecutar agentes y ejecutar comandos en este ordenador.",
      disablePasswordRiskLocal:
        "Cualquier programa o usuario de este ordenador puede abrir 127.0.0.1 y hacer lo mismo.",
      disablePasswordRiskLan:
        "Con el acceso por LAN activado, cualquier dispositivo de la misma red puede hacer lo mismo.",
      disablePasswordAction: "Desactivar contraseña",
      rememberFor: "Mantener la sesión iniciada",
      rememberForDescription:
        "Cuánto tiempo permanece iniciada la sesión de un navegador tras introducir la contraseña.",
      remember: {
        session: "Hasta que se cierre el navegador",
        "1d": "1 día",
        "7d": "7 días",
        "30d": "30 días",
      },
      lan: "Permitir acceso por LAN",
      lanDescription:
        "Otros dispositivos de tu red pueden abrir Pine. El tráfico es HTTP sin cifrar, así que úsalo solo en redes de confianza.",
      lanWithoutPassword:
        "La contraseña está desactivada: al activar esto, cualquier dispositivo de la misma red podrá controlar Pine y ejecutar comandos en este equipo sin iniciar sesión.",
      publicOrigin: "Dirección pública",
      publicOriginDescription:
        "Si un proxy inverso o un túnel, como Cloudflare Tunnel, sirve Pine, introduce su dirección.",
      invalidPublicOrigin:
        "Introduce una dirección como https://pine.example.com, sin ruta.",
      port: "Puerto",
      portDescription: "Tras cambiarlo, vuelve a abrir el enlace de acceso.",
      invalidPort: "Usa un puerto entre {min} y {max}.",
      accessLink: "Enlace de acceso",
      accessLinkDescription: "Abre Pine en 127.0.0.1 en este ordenador.",
      copyLink: "Copiar enlace",
      linkCopied: "Enlace de acceso copiado",
      open: "Abrir en el navegador",
      signOut: "Navegadores con sesión iniciada",
      signOutDescription:
        "Cada navegador deberá introducir la contraseña de nuevo.",
      signOutAction: "Cerrar todas las sesiones",
      signedOut: "Se cerró la sesión en todos los navegadores",
    },
    relayRemote: {
      title: "Control remoto mediante {brand}",
      description:
        "Vincula cualquier dispositivo con un código QR o un enlace. Sin redirección de puertos y con cifrado de extremo a extremo.",
      needsWebAccess:
        "Los demás dispositivos se conectan mediante el acceso desde el navegador. Activa primero «Acceso desde el navegador» más abajo.",
      accountTitle: "Inicia sesión en Aldine Account para usarlo",
      accountDescription:
        "El control remoto mediante Aldine requiere una cuenta de Aldine Account. No hace falta ningún plan.",
      accountPausedDescription:
        "El control remoto mediante Aldine requiere una cuenta de Aldine Account. No hace falta ningún plan. Se reactivará automáticamente cuando inicies sesión y tus dispositivos seguirán vinculados.",
      takenOutTitle: "Este ordenador se ha quitado de tus dispositivos",
      takenOutDescription:
        "El control remoto se ha desactivado y hay que volver a permitir los dispositivos que podían conectarse. Actívalo para volver a añadir este ordenador.",
      outdatedTitle: "El control remoto está en pausa",
      outdatedDescription:
        "Pine {version} en este ordenador es anterior a la página de control remoto ({page}), así que otros dispositivos no pueden conectarse mediante Aldine por ahora. Se reactivará automáticamente cuando actualices Pine.",
      updatePine: "Actualizar Pine",
      pair: "Vincular un dispositivo",
      pairTitle: "Vincular un dispositivo",
      pairDescription:
        "Escanea el código con la cámara del dispositivo o abre el enlace de vinculación en su navegador. Este ordenador te pedirá que lo confirmes.",
      pairBrowserHint:
        "Para el control remoto, usa preferiblemente el escáner QR del sistema (normalmente la Cámara) y su navegador nativo. Si Pine Remote está en tu pantalla de inicio, escanea desde esa app para guardar el ordenador allí.",
      pairExpires: "El código y el enlace caducan en {time}.",
      pairExpired: "El código ha caducado.",
      pairAgain: "Nuevo código",
      fingerprint: "Huella de este ordenador: {fingerprint}",
      pairLink: "Enlace de vinculación",
      copyPairLink: "Copiar enlace de vinculación",
      pairLinkCopied: "Enlace de vinculación copiado",
      devices: "Dispositivos vinculados",
      noDevices: "Aún no hay dispositivos vinculados.",
      online: "En línea",
      pairedAt: "Vinculado el {date}",
      lastSeenAt: "Última conexión {date}",
      rename: "Renombrar",
      renameTitle: "Renombrar dispositivo",
      deviceName: "Nombre",
      remove: "Quitar",
      removeTitle: "¿Quitar «{name}»?",
      removeDescription:
        "Este dispositivo se desconecta ahora y deberá vincularse de nuevo para volver a conectarse.",
    },
    octavo: {
      keyGroup: "Clave",
      keyUnnamed: "Clave de Octavo",
      keyUnused: "Pine ya no usa esta clave. Sigue guardada en este ordenador.",
      removeKey: "Eliminar clave",
      removeKeyTitle: "¿Eliminar la clave de Octavo guardada?",
      removeKeyDescription:
        "La clave se eliminará de este ordenador. Esta acción no se puede deshacer.",
      moveToAccount: {
        title: "Octavo ahora se usa con un Aldine Account",
        description:
          "Pine ya no se conecta a Octavo con una clave, así que la que guardaste ha dejado de usarse. Inicia sesión en Aldine Account para seguir usando los modelos de Octavo.",
        details:
          "Tus conversaciones siguen aquí. Las que usaban la clave continúan con otro modelo; compruébalo antes en el menú de modelos. La clave antigua permanece en este ordenador hasta que la elimines en Ajustes › Octavo.",
      },
      usedOfProjected: "{used} usado, {projected} previsto hasta ahora",
      resetsOn: "Reinicio: {date}",
      every: "cada {period}",
      window: "Ventana: {period}",
      modelsGroup: "Modelos disponibles",
      noModels:
        "Aún no hay modelos. Actualiza el catálogo en Ajustes › Modelos.",
      refresh: "Actualizar",
      updatedAt: "Actualizado a las {time}",
    },
    aldineAccount: {
      provider: "Octavo (Aldine Account)",
      notSignedIn: "Sin sesión iniciada",
      signingInShort: "Iniciando sesión…",
      signInQuestion: "¿Iniciar sesión en Aldine Account?",
      signInQuestionDescription:
        "Pine abrirá tu navegador para iniciar sesión. Después podrás usar los modelos y la búsqueda web de Octavo sin clave.",
      usedShort: "{percent} usado",
      creditsShort: "Con créditos",
      usageCard: {
        projected: "Previsto hasta ahora",
        reset: "Próximo reinicio",
      },
      name: "Aldine Account",
      description:
        "Inicia sesión para usar los modelos y la búsqueda web de Octavo con un plan. No hace falta ninguna clave.",
      signIn: "Iniciar sesión",
      signingIn: "Termina de iniciar sesión en el navegador.",
      signInOnComputer: "Inicia sesión en el ordenador donde se ejecuta Pine.",
      signOut: "Cerrar sesión",
      signedOutOffline: "Sesión cerrada en este ordenador",
      signedOutOfflineDescription:
        "No se pudo contactar con Aldine Account, así que la sesión sigue abierta allí. Puedes cerrarla en la página de la cuenta.",
      manageAccount: "Gestionar cuenta",
      plan: "Plan",
      choose: "Elegir {plan}",
      upgrade: "Mejorar a {plan}",
      switchTo: "Cambiar a {plan}",
      stayOn: "Seguir con {plan}",
      resume: "Reanudar suscripción",
      currentPlan: "Plan actual",
      startsOn: "Desde el {date}",
      perMonth: "{price} / mes",
      fullPrice: "Precio normal: {price}",
      firstMonthOnly: "Solo el primer mes; después, {price}",
      firstMonthsOnly: "Solo los primeros {count} meses; después, {price}",
      basicUsage: "Uso semanal básico",
      timesFree: "{count} veces el uso de Free",
      valueNote:
        "A los precios oficiales de los modelos de chat, un plan de pago usado por completo en conversaciones vale mucho más de lo que cuesta.",
      priceNote:
        "Los planes de pago se renuevan cada mes y puedes cancelarlos cuando quieras. La moneda y los impuestos dependen de tu país y se muestran al pagar.",
      changesOn: "Cambia a {plan} el {date}.",
      updating: "Tu plan se está actualizando. Puede tardar un minuto.",
      pay: "Pagar {amount}",
      chargedNow:
        "Se cobrarán ahora {amount} en tu método de pago guardado, impuestos incluidos.",
      notCharged: "Ahora no se cobra nada.",
      effect: {
        upgrade:
          "Es la diferencia por lo que queda del mes. La cuota de esta semana aumenta para los días restantes y se sigue restableciendo el mismo día. A partir de la próxima semana tendrás toda la cuota de {plan}.",
        switchTo:
          "Conservas {current} hasta la próxima renovación. A partir de entonces, tu plan será {plan}.",
        stayOn:
          "Se cancela el cambio a {next} y tu plan se sigue renovando como {plan}.",
        resume:
          "Tu suscripción se reanuda y vuelve a renovarse automáticamente, como {plan} a partir del {date}.",
      },
      manageSubscription: "Gestionar suscripción",
      renewsOn: "Se renueva el {date}.",
      endsOn: "Termina el {date}. Después tu plan será Free.",
      pastDue:
        "El último pago ha fallado. Actualiza el método de pago para conservar tu plan.",
      restorePaid:
        "Tu plan de pago no está activo en este momento. Puedes recuperarlo en «Gestionar suscripción».",
      paused: "La suscripción está en pausa.",
      month: "Cuota mensual",
      week: "Cuota semanal",
      used: "{percent} usado",
      limitReached: "Esta cuota está agotada.",
      credits: "Créditos de uso",
      creditsLeft: "Créditos restantes",
      creditsLeftCount: "Créditos restantes: {count}",
      creditsExpiring: "Próximos en caducar: {count} el {date}",
      creditsNote:
        "Es una compra única, sin suscripción. Los créditos se usan cuando se agota tu cuota y caducan un año después de la compra. La moneda y los impuestos dependen de tu país y se muestran al pagar.",
      creditPack: "{count} créditos",
      buy: "Comprar",
      buyPack: "Comprar {count} créditos",
      creditsInUse: "Usando créditos.",
      testModels: "Modelos de prueba",
      oneTimeLimit: "Límite único, no se renueva",
      testModelsDescription:
        "Modelos en pruebas abiertos a tu cuenta. Cada uno tiene su propio límite y no usa ni tu plan ni los créditos.",
      breakdown: "En qué se ha usado",
      usageKind: {
        chat: "Conversaciones",
        image: "Imágenes",
        video: "Vídeos",
        decisions: "Decisions",
        search: "Búsqueda web",
        extract: "Lectura de páginas web",
        transcription: "Transcripción en directo",
        other: "Otros",
      },
      pageDone: "Has iniciado sesión",
      pageDoneDescription: "Puedes cerrar esta página y volver a Pine.",
      pageFailed: "No se ha iniciado sesión",
      pageFailedDescription: "Vuelve a Pine e inicia sesión de nuevo.",
      trial: {
        badge: "Prueba",
        active:
          "Prueba hasta el {date}. Después tu plan será Free y no se cobrará nada.",
        available:
          "Puedes probar {plan} durante {days} días. Empiezan con tu primer mensaje a Octavo, como muy tarde el {date}.",
        review:
          "Primero tenemos que confirmar tu prueba. No tienes que hacer nada.",
        allowanceEnds: "Termina con la prueba el {date}",
        endsNow:
          "La prueba termina en cuanto te suscribes y los días restantes no se suman. La suscripción se paga en el momento.",
        isLost:
          "Tu prueba aún no ha empezado. Si te suscribes, ya no podrás usarla. La suscripción se paga en el momento.",
        continue: "Continuar al pago",
      },
      referrals: {
        title: "Invitar a amigos",
        limited: "Tiempo limitado",
        fullRules: "Leer todas las reglas",
        link: "Enlace de invitación",
        create: "Crear enlace de invitación",
        copy: "Copiar enlace",
        copied: "Enlace de invitación copiado",
        linkOff:
          "Este enlace no funciona ahora mismo, así que no lo compartas por el momento.",
        stopped:
          "Por ahora no se admiten nuevas invitaciones. Las pruebas que empezaron tus amigos y lo que has ganado siguen en pie.",
        given: "Créditos recibidos",
        pending: "Créditos pendientes",
        places: "Recompensas por uso restantes",
        placesReset: "Todas vuelven a estar disponibles el {date}.",
        noPlaces:
          "Tu enlace sigue funcionando y tus amigos siguen recibiendo su prueba.",
        friend: "Amigo {number}",
        showAll: "Mostrar todos ({count})",
        privacy:
          "Los amigos aparecen solo como números. No verás sus nombres, direcciones ni cuentas.",
        state: {
          joined: "Registrado, prueba sin empezar",
          expired: "No empezó la prueba a tiempo",
          trial: "Probando Octavo",
          missed: "No usó Octavo los días suficientes",
          used: "Ha usado Octavo",
          paid: "Se ha suscrito",
          done: "Completado",
          refunded: "El pago se reembolsó",
          review: "En revisión",
        },
        step: { used: "Uso", paid: "Suscripción" },
        reward: {
          granted: "{credits} recibidos, válidos hasta el {date}",
          grantedNoDate: "{credits} recibidos",
          pending: "{credits} previstos para el {date}",
          pendingNoDate: "{credits} pendientes",
          review: "{credits} en revisión",
          none: {
            no_place: "Sin créditos: se alcanzó el límite",
            paused: "Sin créditos: estaban en pausa",
            declined: "Sin créditos por esto",
            refunded: "Sin créditos: el pago se reembolsó",
          },
        },
      },
      problem: {
        timeout: "El inicio de sesión no terminó a tiempo. Inténtalo de nuevo.",
        denied: "El inicio de sesión se rechazó en el navegador.",
        unreachable:
          "No se puede contactar con Aldine Account o con Octavo. Comprueba la conexión a Internet e inténtalo de nuevo.",
        "invalid-response":
          "La respuesta no era de confianza, así que Pine no la usó. Inténtalo más tarde.",
        "signed-out": "La sesión ha caducado. Inicia sesión de nuevo.",
        "no-secure-storage":
          "Este sistema no tiene un lugar seguro para guardar la sesión, por lo que Pine no puede iniciarla.",
        blocked: "Octavo ha detenido el acceso de esta cuenta.",
        "plan-closed":
          "Free no está abierto a cuentas nuevas en este momento. Puedes empezar con un plan de pago o créditos de uso.",
        "no-access":
          "Esta sesión no incluye Octavo. Ciérrala e inicia sesión de nuevo.",
        "already-subscribed":
          "Esta cuenta ya tiene una suscripción. Cambia el plan en «Gestionar suscripción».",
        "payment-failed":
          "El pago se ha rechazado y tu plan no ha cambiado. Cambia el método de pago en «Gestionar suscripción» e inténtalo de nuevo.",
        "plan-change-unavailable":
          "Ahora no se puede cambiar el plan. Inténtalo más tarde o consulta «Gestionar suscripción».",
        "plan-change-unknown":
          "No ha llegado respuesta, así que Pine no sabe si el cambio se ha hecho. Comprueba aquí tu plan antes de volver a intentarlo.",
        "referrals-closed":
          "Ahora mismo no se puede invitar a amigos desde esta cuenta.",
        failed: "Algo ha ido mal. Inténtalo de nuevo.",
      },
      requestProblem: {
        signed_out:
          "La sesión de Aldine Account ha caducado. Inicia sesión de nuevo en Ajustes › Octavo.",
        account_unreachable:
          "No se puede contactar con Aldine Account. Comprueba la conexión a Internet e inténtalo de nuevo.",
        invalid_token:
          "Octavo no ha aceptado esta sesión. Inicia sesión de nuevo en Aldine Account en Ajustes › Octavo.",
        insufficient_scope:
          "Esta sesión no incluye Octavo. Cierra la sesión de Aldine Account en Ajustes › Octavo e iníciala de nuevo.",
        account_blocked: "Octavo ha detenido el acceso de este Aldine Account.",
        plan_closed:
          "Octavo Free no está abierto a cuentas nuevas en este momento. Puedes empezar con un plan de pago o créditos de uso en Ajustes › Octavo.",
        invalid_request: "Octavo no ha podido aceptar esta solicitud.",
        context_length_exceeded:
          "Esta conversación es demasiado larga para el modelo. Compacta el contexto o elige un modelo con una ventana de contexto mayor.",
        model_not_found:
          "Octavo no ofrece este modelo a tu Aldine Account. Elige otro modelo.",
        already_subscribed:
          "Este Aldine Account ya tiene un plan de pago de Octavo.",
        usage_limit_reached: "Tu cuota de Octavo está agotada.",
        model_limit_reached:
          "El límite propio de este modelo de prueba está agotado. Los demás modelos siguen funcionando.",
        rate_limited:
          "Octavo está muy ocupado ahora mismo. Inténtalo de nuevo en un momento.",
        upstream_error:
          "El proveedor del modelo ha devuelto un error a Octavo. Inténtalo de nuevo.",
        unavailable:
          "Octavo no está disponible en este momento. Inténtalo de nuevo en breve.",
        model_needs_plan:
          "Este modelo necesita Octavo {plan} o un plan superior. Cambia de plan en «Ajustes › Octavo» o elige otro modelo.",
      },
      viewPlans: "Ver planes",
    },
    piProviders: {
      group: "Proveedores de Pi (CC Switch)",
      groupInMenu: "Proveedores de Pi",
      title: "Usar proveedores de Pi",
      description:
        "Añade los proveedores del models.json de Pi, configurados en Pi o CC Switch. Pine solo lee el archivo y sigue sus cambios; edita esos proveedores en Pi o CC Switch.",
      file: "Archivo de modelos de Pi",
      count: "{count} proveedores añadidos",
      off: "Desactivado. Actívalo para añadir estos proveedores.",
      notFound:
        "Aún no hay un models.json aquí. Pine añadirá sus proveedores cuando aparezca el archivo.",
      skipped: "Omitido {key}: {reason}",
      reveal: "Mostrar en la carpeta",
      choose: "Elegir carpeta…",
      useDefault: "Usar carpeta predeterminada",
      reason: {
        commandValue:
          "su clave o un encabezado ejecuta un comando, y Pine nunca lo hace",
        noModels: "no incluye modelos",
        missingBaseUrl: "no tiene URL base",
        missingApi: "falta su tipo de API o no es compatible",
        conflict: "Pine ya tiene un proveedor con este ID",
        invalid: "su configuración no es válida",
      },
      error: {
        tooLarge: "models.json ocupa más de 1 MB, así que Pine no lo ha leído.",
        invalidJson: "models.json no es un JSON válido.",
        unreadable: "Pine no ha podido leer models.json.",
      },
    },
    remoteKeepAwake: {
      title:
        "Mantener el equipo activo mientras el control remoto esté activado",
      description:
        "Se aplica mientras el acceso desde el navegador esté activado o WeChat reciba tareas. Cerrar la tapa sigue suspendiendo el equipo.",
      idle: "Ahora no hay ningún control remoto activado, así que el equipo se suspende como siempre.",
    },
    wechatRemote: {
      title: "WeChat",
      description: "Envía tareas a Pine desde WeChat con ClawBot.",
      notConnected: "No hay ninguna cuenta de WeChat conectada.",
      connect: "Conectar WeChat",
      connectTitle: "Conectar WeChat",
      phaseStarting: "Obteniendo un código…",
      phaseQr: "Escanea el código con WeChat en tu teléfono.",
      phaseScanned: "Escaneado. Confirma en tu teléfono.",
      phaseVerifyCode:
        "Introduce el código de verificación que muestra WeChat en tu teléfono.",
      phaseConfirming: "Confirmando…",
      verifyCode: "Código de verificación",
      verifyRetry: "Ese código no se aceptó. Inténtalo de nuevo.",
      submit: "Enviar",
      pairingInstructions:
        "En WeChat, envía cualquier mensaje al bot (basta con un punto). Responde con un código de 6 dígitos. Introdúcelo aquí.",
      pairingCode: "Código de 6 dígitos",
      pairingWaiting: "Esperando tu mensaje en WeChat…",
      pairingSent: "El código se envió a WeChat.",
      attemptsLeft: "Intentos restantes: {count}",
      expires: "Caduca en {time}.",
      expired: "El código ha caducado.",
      tryAgain: "Reintentar",
      account: "Cuenta de WeChat {digest}",
      connectedAt: "Conectada el {date}",
      statusOnline: "En línea",
      statusConnecting: "Conectando",
      statusRetrying: "Reintentando",
      statusReauth: "Hay que volver a escanear",
      statusPaused: "En pausa",
      receive: "Recibir tareas desde WeChat",
      receiveDescription:
        "Mientras esté desactivado, Pine ignora los mensajes de WeChat. Solo este equipo puede volver a activarlo.",
      scanAgain: "Volver a escanear",
      disconnect: "Desconectar",
      disconnectTitle: "¿Desconectar WeChat?",
      disconnectDescription:
        "Las sesiones que solo WeChat mantiene se detendrán y los permisos de WeChat volverán a sus valores predeterminados.",
      defaultProject: "Proyecto predeterminado",
      defaultProjectDescription: "Dónde empieza una sesión nueva desde WeChat.",
      plainTarget: "Los mensajes normales van a",
      plainTargetDescription:
        "Adónde va un mensaje de WeChat que no es un comando con punto. El director puede iniciar sesiones en cualquier proyecto e informar del resultado; en WeChat, .u y .home cambian el destino.",
      plainTargetAssistant: "Director",
      plainTargetSession: "Sesión actual",
      ceiling: "Modo de aprobación máximo",
      ceilingDescription:
        "Las sesiones controladas desde WeChat nunca se ejecutan con menos supervisión que esta.",
      yoloWarning:
        "Con YOLO, cualquiera que entre en tu cuenta de WeChat controla este equipo.",
      defaultMode: "Modo de aprobación predeterminado",
      defaultModeDescription: "El modo de las sesiones iniciadas desde WeChat.",
      allowHighRisk: "Permitir aprobar acciones de alto riesgo desde WeChat",
      allowHighRiskDescription:
        "Ejecución nativa fuera del sandbox y comandos destructivos. Desactivado: solo se pueden aprobar en este equipo.",
      allowFiles: "Permitir enviar archivos a WeChat",
      allowFilesDescription:
        "Solo los artefactos de la sesión (archivos que entregó el agente), hasta 100 MB cada uno. Los archivos pasan por los servidores de Tencent.",
      notes: "Conviene saber",
      noteRunning:
        "Solo funciona mientras Pine está abierto y el equipo no está suspendido.",
      noteTencent: "Los mensajes pasan por los servidores de Tencent.",
      noteReadScope:
        "La cuenta conectada puede leer títulos de sesiones, resultados de búsqueda y respuestas de todos los proyectos.",
      noteNetwork:
        "Un proxy o una salida de red en el extranjero pueden estar bloqueados.",
      noteOneComputer: "Una cuenta de WeChat se conecta a un solo equipo.",
      noteHelp:
        "En WeChat, envía .help (o .?) para ver los comandos. El texto normal va adonde indica «Los mensajes normales van a»; responde 批准 12 o .y 12 para aprobar la tarjeta 12.",
      noteStale:
        "Las tareas que llegan a Pine más de 10 minutos después de enviarlas esperan a que las confirmes en WeChat.",
      serverGuide: "Ejecutar Pine en un servidor",
      serverGuideDescription:
        "Mantén el acceso remoto de WeChat disponible en un equipo siempre encendido.",
      serverGuideAction: "Ver la documentación",
      error: {
        encryptionUnavailable:
          "Este equipo no puede guardar las credenciales de WeChat de forma segura, así que no se puede conectar WeChat.",
        bindingExpired:
          "El código caducó antes de confirmarse. Inténtalo de nuevo.",
        bindingBlocked: "Tencent rechazó la conexión. Inténtalo más tarde.",
        pairingFailed:
          "El código de emparejamiento no se confirmó. Vuelve a conectar para empezar de nuevo.",
        bindingFailed: "No se pudo conectar WeChat. Inténtalo de nuevo.",
        accountMismatch:
          "Otra cuenta de WeChat escaneó el código. Desconecta primero para conectar otra cuenta.",
        network:
          "No se puede acceder a los servidores de Tencent. Revisa la red o el proxy.",
        settingsReset:
          "No se pudieron leer los ajustes de WeChat y se restablecieron. El control desde WeChat está en pausa.",
      },
    },
    memory: {
      title: "Recordar entre sesiones",
      description:
        "Pine guarda notas sobre tus preferencias, decisiones y lo que ha aprendido, y las lleva a sesiones posteriores. Las notas permanecen en este dispositivo. Gestiónalas en la barra lateral, en {link}.",
      descriptionLink: "Más › Memoria",
      empty: "Pide a Pine que recuerde algo y aparecerá aquí.",
      managerTitle: "Memoria",
      managerDescription:
        "Notas que Pine conserva entre sesiones. Puedes revisarlas, corregirlas y eliminarlas aquí aunque la memoria esté desactivada en Ajustes › Agente; Pine solo las lee y guarda mientras está activada.",
      editNamed: "Editar {name}",
      scopeProject: "Este proyecto",
      emptyTitle: "No hay recuerdos",
      refresh: "Actualizar recuerdos",
      scopeGlobal: "Todos los proyectos",
      unverified: "Sin verificar",
      actions: "Acciones para {name}",
      editTitle: "Editar recuerdo",
      summaryLabel: "Resumen",
      detailsLabel: "Detalles",
      verifiedLabel: "Verificado",
      verifiedDescription:
        "Pine trata los recuerdos sin verificar como pistas por confirmar, no como hechos.",
      deleteTitle: "¿Eliminar el recuerdo «{name}»?",
      deleteDescription:
        "Pine dejará de verlo en sesiones posteriores. Esta acción no se puede deshacer.",
      loadFailed: "No se pudieron cargar los recuerdos",
      saveFailed: "No se pudo guardar el recuerdo",
      deleteFailed: "No se pudo eliminar el recuerdo",
    },
    toolGroups: {
      description:
        "Elige qué puede hacer Pine. Todo está activado de forma predeterminada; un cambio se aplica desde tu siguiente mensaje.",
      loadFailed: "No se pudieron cargar los ajustes de herramientas",
      saveFailed: "No se pudo guardar el ajuste de la herramienta",
      shell: {
        title: "Comandos de terminal",
        description:
          "Ejecutar comandos de terminal, incluidos los aprobados fuera del entorno aislado del proyecto y las tareas largas en segundo plano.",
      },
      web: {
        title: "Búsqueda web",
        description: "Buscar en la web y leer páginas.",
        using: "Servicio en uso: {service}.",
        keyMissing: "Añade una clave de API para usarla.",
      },
      computerUse: {
        title: "Uso del ordenador",
        description:
          "Ver tu pantalla y manejar aplicaciones y pestañas del navegador cuando una tarea lo necesita.",
      },
      media: {
        title: "Generación de imágenes y vídeos",
        description:
          "Crear imágenes y vídeos con los modelos elegidos en {link}.",
      },
      workbench: {
        title: "Artefactos y panel de trabajo",
        description:
          "Guardar resultados como artefactos, previsualizar archivos y organizar el panel de trabajo junto a la conversación.",
      },
      liveContext: {
        title: "Contexto en directo",
        description:
          "Ver la transcripción en directo de lo que se dice y empezar a escuchar cuando lo pidas.",
      },
      sessions: {
        title: "Sesiones",
        description:
          "Buscar, leer y organizar tus sesiones, e iniciar subsesiones, enviarles mensajes y detenerlas.",
      },
      projects: {
        title: "Proyectos",
        description:
          "Listar tus proyectos y crearlos, editarlos o eliminarlos con tu aprobación.",
      },
      skills: {
        title: "Skills",
        description:
          "Usar tus skills y crearlas o editarlas en una conversación.",
      },
      automations: {
        title: "Automatizaciones",
        description:
          "Crear, editar y ejecutar automatizaciones programadas en una conversación.",
      },
      mcp: {
        title: "Servidores MCP",
        description:
          "Usar herramientas de los servidores MCP conectados y configurar servidores en una conversación.",
      },
    },
    projectManagement: {
      title: "Proyectos",
      description:
        "Gestiona todos los proyectos y los datos que Pine guarda de cada uno en su directorio de datos. Las carpetas de los proyectos nunca se modifican.",
      create: "Nuevo proyecto",
      edit: "Editar",
      actions: "Acciones de {name}",
      loading: "Calculando el uso…",
      sessions: "Sesiones {size}",
      attachments: "Adjuntos {size}",
      temporary: "Archivos temporales {size}",
      cache: "Caché de búsqueda {size}",
      clearTemporary: "Borrar archivos temporales",
      clearAttachments: "Borrar adjuntos…",
      cleared: "Se liberaron {size}",
      clearFailed: "No se pudieron borrar los datos",
      loadFailed: "No se pudo calcular el uso de datos",
      clearAttachmentsTitle: "¿Borrar los adjuntos de «{name}»?",
      clearAttachmentsDescription:
        "Se eliminarán las imágenes pegadas y los textos largos ({size}). Los mensajes anteriores que los referencian ya no podrán previsualizar esos adjuntos.",
      clearAttachmentsAction: "Borrar adjuntos",
    },
    title: "Ajustes de Pine",
    description:
      "Gestiona el aspecto de Pine, los modelos que usa y cómo trabaja contigo.",
    open: "Abrir los ajustes de Pine",
    sections: {
      general: "General",
      appearance: "Apariencia",
      models: "Modelos",
      octavo: "Octavo",
      sync: "Sincronización",
      agent: "Agente",
      personalization: "Perfil de usuario",
      projects: "Proyectos",
      remote: "Control remoto",
      users: "Varios usuarios",
      about: "Acerca de",
    },
    sync: {
      favoriteModels: "Modelos favoritos",
      thinkingLevels: "Esfuerzo de razonamiento de cada modelo",
      signInTitle: "Inicia sesión para sincronizar",
      signInDescription:
        "Tus ajustes y proyectos acompañan a tu Aldine Account y son iguales en todos tus dispositivos.",
      settings: "Sincronizar ajustes",
      settingsDescription:
        "La apariencia, el idioma, el perfil, los modelos elegidos y los interruptores del agente acompañan a tu cuenta. Las claves de API, el micrófono, el proxy y las ubicaciones de carpetas se quedan en este dispositivo.",
      lastSynced: "Última sincronización: {time}",
      syncNow: "Sincronizar ahora",
      choiceTitle: "¿Qué ajustes quieres usar?",
      choiceDescription:
        "Tu cuenta ya tiene ajustes y {count} son distintos de los de este dispositivo. Los que no elijas se reemplazan.",
      choiceChanged:
        "Los ajustes de la cuenta cambiaron por última vez: {time}",
      useAccount: "Usar los de la cuenta",
      useDevice: "Usar los de este dispositivo",
      cloud: "Proyectos en la nube",
      cloudDescription:
        "Añade un proyecto sincronizado a este dispositivo o elimina su copia en la nube. Para sincronizar un proyecto de este dispositivo, edítalo.",
      cloudEmpty: "Todavía no hay proyectos en la nube.",
      cloudDetail: "{size} · actualizado: {time}",
      onThisDevice: "En este dispositivo",
      addToDevice: "Añadir a este dispositivo",
      added: "Se añadió «{name}». Sus archivos se están descargando.",
      deleteCloud: "Eliminar copia en la nube",
      deleteCloudTitle: "¿Eliminar la copia en la nube de «{name}»?",
      deleteCloudDescription:
        "Todos los dispositivos dejan de sincronizar este proyecto. Los archivos de tus dispositivos se conservan.",
      usage: "Espacio en la nube",
      usageAmount: "{used} de {limit} en uso",
      private: "Modo privado",
      privateOff:
        "Todo se cifra antes de subirse. Por ahora Aldine guarda la clave por ti, así que basta con iniciar sesión en un dispositivo nuevo. En el modo privado, solo tú puedes abrir tus datos.",
      privateOn:
        "Activado. Solo los métodos de abajo abren tus datos; Aldine no puede.",
      privateTurnOn: "Activar",
      privateNeedsSync:
        "Para usar el modo privado, activa antes la sincronización de ajustes o sincroniza un proyecto.",
      privateNeedsSettings:
        "Para usar el modo privado, activa antes la sincronización de ajustes.",
      privateOnComputer:
        "El modo privado y el desbloqueo solo están disponibles en el ordenador donde se ejecuta Pine.",
      wizardTitle: "Activar el modo privado",
      wizardIntro:
        "Pine crea una clave nueva que solo tú tienes, vuelve a cifrar lo que hay en la nube y lo sube. Si hay muchos datos, tarda un rato.",
      wizardLoss:
        "Si pierdes el código de recuperación y todos los dispositivos desbloqueados, nadie podrá volver a abrir lo que hay en la nube, ni siquiera Aldine.",
      wizardCloudRun:
        "Cuando un proyecto se ejecuta en la nube, esa máquina recibe la clave, porque sin ella no puede trabajar.",
      wizardContinue: "Continuar",
      codeTitle: "Guarda tu código de recuperación",
      codeDescription:
        "Guárdalo en un gestor de contraseñas o anótalo. Solo se muestra esta vez.",
      copyCode: "Copiar código de recuperación",
      copied: "Copiado",
      codeSaved: "Ya lo guardé",
      confirmTitle: "Introduce tu código de recuperación",
      confirmDescription:
        "Escríbelo una vez desde donde lo guardaste, para comprobar que podrás encontrarlo.",
      recoveryCode: "Código de recuperación",
      reencrypting: "Cifrando y subiendo de nuevo…",
      privateDone: "El modo privado está activado",
      locks: "Formas de desbloquear",
      lockAdded: "Añadido: {time}",
      thisDevice: "Este dispositivo",
      keyTitle: "Sincronización detenida: necesita tu confirmación",
      keyMissing:
        "Este dispositivo usaba el modo privado, pero el servicio de sincronización dice ahora que tu cuenta no tiene ninguna clave.",
      keyMissingMeaning:
        "Continúa si has borrado tú los datos de sincronización de tu cuenta. Si no, no continúes todavía: puede que se haya eliminado el contenido de la nube o que algo falle en el servicio.",
      keyExposed:
        "Tu cuenta usaba el modo privado y ahora tiene una clave que Aldine también puede abrir.",
      keyExposedMeaning:
        "Continúa si has vuelto a empezar la sincronización en otro dispositivo. Si no, no continúes todavía: puede que alguien haya iniciado sesión en tu cuenta o que algo falle en el servicio.",
      keySafe:
        "Pine no sube nada hasta que lo confirmes. Los archivos y ajustes de este dispositivo siguen aquí.",
      keyMine: "He sido yo…",
      keyCheckAgain: "Comprobar de nuevo",
      keyConfirmTitle: "¿Seguro que has sido tú?",
      keyMissingConfirm:
        "Este dispositivo dejará de sincronizar los ajustes y todos los proyectos; los archivos se conservan. Podrás volver a activar la sincronización, y entonces Aldine guardará la clave. Activa después el modo privado si solo tú debes poder abrir tus datos.",
      keyMissingConfirmSettings:
        "Este dispositivo dejará de sincronizar los ajustes y conservará los que tiene. Podrás volver a activar la sincronización, y entonces Aldine guardará la clave. Activa después el modo privado si solo tú debes poder abrir tus datos.",
      keyExposedConfirm:
        "Este dispositivo seguirá sincronizando, y Aldine podrá abrir lo que suba a partir de ahora. Vuelve a activar el modo privado si solo tú debes poder abrir tus datos.",
      keyMissingAction: "Dejar de sincronizar",
      keyExposedAction: "Seguir sincronizando",
      keyMissingDone:
        "La sincronización se ha detenido. Puedes volver a activarla.",
      keyExposedDone: "Confirmado",
      removeDevice: "Quitar dispositivo",
      removeDeviceIntro:
        "Pine crea una clave nueva que ese dispositivo no recibe, vuelve a cifrar el contenido de la nube y lo sube. Con muchos datos tarda un rato. Tus otros dispositivos siguen desbloqueados.",
      removeDeviceCode:
        "Tu código de recuperación actual dejará de funcionar. En el siguiente paso recibirás uno nuevo.",
      removeDevicePasskeys:
        "Las llaves de acceso que añadiste también dejarán de funcionar.",
      removeDeviceKeeps:
        "Los archivos que ya descargó siguen en ese dispositivo, y su sesión en tu cuenta sigue iniciada.",
      removeDeviceKeepsSettings:
        "Los ajustes que ya tiene siguen en ese dispositivo, y su sesión en tu cuenta sigue iniciada.",
      removeDeviceDone: "Se ha quitado «{name}»",
      removeLockTitle: "¿Quitar «{name}»?",
      removeLockDescription:
        "Ya no podrá desbloquear tus datos. Un dispositivo ya desbloqueado no se bloquea de inmediato.",
      remove: "Quitar",
      lockedTitle: "Este dispositivo está bloqueado",
      lockedDescription:
        "Tu cuenta usa el modo privado. Introduce el código de recuperación o aprueba este dispositivo desde uno desbloqueado para seguir sincronizando.",
      unlock: "Desbloquear",
      unlocked: "Desbloqueado",
      wrongCode:
        "El código de recuperación no es correcto. Revísalo e inténtalo de nuevo.",
      askDevice: "Pedir a otro dispositivo",
      waitingTitle: "Introduce este código en otro dispositivo",
      waitingDescription:
        "Abre Ajustes › Sincronización en un dispositivo desbloqueado; allí aparece la solicitud. Es válida durante 15 minutos.",
      passkeyAdd: "Añadir llave de acceso",
      passkeyAddDescription:
        "Una llave de acceso también puede desbloquear un dispositivo nuevo. Pine abre una página en el navegador; introduce aquí, en su solicitud, el código que muestra.",
      passkeyUnlock: "Desbloquear con llave de acceso",
      passkeyWaitingTitle: "Introduce este código en el navegador",
      passkeyWaitingDescription:
        "La página abierta pide este código y tu llave de acceso. También puedes introducirlo en un dispositivo desbloqueado, en Ajustes › Sincronización. Es válido durante 15 minutos.",
      refused: "El otro dispositivo rechazó la solicitud.",
      requestTitle: "«{name}» pide que lo desbloquees",
      requestDescription:
        "Introduce el código que muestra ese dispositivo. Recházalo si no es tuyo.",
      requestCode: "Código de ese dispositivo",
      requestWrongCode:
        "El código no coincide. Comprueba lo que muestra el otro dispositivo.",
      approve: "Aprobar",
      refuse: "Rechazar",
    },
    about: {
      version: "Versión {version}",
      by: "De {brand}",
      tagline:
        "Un espacio de trabajo de agentes de IA creado para dar a todos más posibilidades.",
      automaticUpdates: "Descargar actualizaciones automáticamente",
      automaticUpdatesDescription:
        "Las versiones nuevas se descargan en segundo plano. Tú decides cuándo reiniciar.",
      downloadFailed: "No se pudo descargar Pine {version}.",
      downloadFailedRetrying:
        "No se pudo descargar Pine {version}. Pine lo volverá a intentar automáticamente.",
      checkForUpdates: "Buscar actualizaciones",
      checking: "Comprobando…",
      upToDate: "Pine está actualizado.",
      checkFailed:
        "No se pudieron buscar actualizaciones. Inténtalo más tarde.",
      links: "Enlaces",
      docs: "Documentación",
      source: "Código fuente",
      releaseNotes: "Notas de la versión",
      feedback: "Informar de un problema",
      license: "Licencia",
      pineLicense: "Licencia Pública General Affero de GNU v3.0 o posterior",
      openSource: "Software de código abierto",
      openSourceDescription:
        "Pine usa el software de código abierto que aparece a continuación. Selecciona una entrada para abrir su página en el navegador.",
      search: "Buscar por nombre o licencia",
      noResults: "No hay resultados.",
      referenced: "Proyectos adaptados e incluidos",
      referencedDescription:
        "Código que Pine adaptó, y componentes, fuentes y modelos que incluye sin instalarlos como paquetes.",
      packages: "Paquetes ({count})",
      kinds: {
        code: "Código adaptado",
        components: "Componentes de interfaz",
        font: "Fuente",
        native: "Biblioteca nativa",
        model: "Modelo de voz",
      },
      loadFailed: "No se pudo cargar la lista de software de código abierto.",
    },
    groups: {
      language: "Interfaz",
      notifications: "Notificaciones",
      system: "Sistema",
      theme: "Tema",
      reading: "Lectura",
      defaultModel: "Modelo predeterminado",
      modelCatalog: "Catálogo de modelos",
      modelRoles: "Modelos especializados",
      harness: "Comportamiento",
      tools: "Herramientas",
    },
    sectionsLabel: "Secciones de ajustes",
    search: {
      label: "Buscar ajustes",
      clear: "Borrar búsqueda",
      empty: "No hay ajustes que coincidan",
    },
    language: "Idioma",
    currency: "Moneda",
    currencyAuto: "Seguir el sistema ({currency})",
    currencyDescription:
      "Se usa para mostrar el coste de las conversaciones y los límites de coste, convertido al tipo diario del BCE. Muestra dólares estadounidenses si no hay tipos disponibles.",
    transcriptMode: "Estilo de la conversación",
    transcriptModeDescription:
      "Estándar agrupa el trabajo del agente antes de cada respuesta en un resumen en vivo; Detallado muestra cada paso a medida que ocurre",
    transcriptModeStandard: "Estándar",
    transcriptModeVerbose: "Detallado",
    showCost: "Mostrar coste",
    showCostDescription:
      "Muestra el coste de la conversación junto al uso del contexto, abajo a la izquierda del cuadro de texto",
    swipeGestures: "Gestos de deslizamiento",
    swipeGesturesDescription:
      "Deslizar hacia los lados en una conversación, o desplazarse sobre el botón del modelo o del modo de aprobación, permite cambiarlos. Si se desactiva, solo se cambian desde los menús.",
    appearance: "Modo de color",
    themeSystem: "Sistema",
    themeLight: "Claro",
    themeDark: "Oscuro",
    defaultColorTheme: "Tema de color predeterminado de Pine",
    defaultColorThemeDescription:
      "Se usa como tema predeterminado; los colores de acento de los proyectos tienen prioridad.",
    networkProxy: {
      title: "Proxy",
      open: "Configurar",
      dialogTitle: "Configuración del proxy",
      description:
        "Cómo se conectan las solicitudes propias de Pine (modelos, búsqueda web, servidores MCP remotos, actualizaciones, etc.). No afecta a los comandos que ejecuta el agente ni a los servidores MCP locales.",
      modeSystem: "Seguir el sistema",
      modeSystemDescription:
        "Usa el proxy de la configuración del sistema y sigue sus cambios",
      modeManual: "Configurar manualmente",
      modeManualDescription: "Usa siempre la dirección que introduzcas",
      modeNone: "No usar proxy",
      modeNoneDescription: "Se conecta siempre directamente",
      address: "Dirección del proxy",
      addressDescription: "Un proxy HTTP o HTTPS, por ejemplo 127.0.0.1:7890",
      addressInvalid: "Introduce una dirección como http://127.0.0.1:7890",
      addressProtocol:
        "Solo se admiten proxies HTTP y HTTPS. Muchas aplicaciones de proxy también ofrecen un puerto HTTP.",
      addressCredentials:
        "No se admiten proxies que requieran nombre de usuario y contraseña",
      bypass: "Conectar directamente a",
      bypassDescription:
        "Separa los hosts con comas; se incluyen sus subdominios. A este equipo (localhost) siempre se accede directamente.",
      bypassInvalid: "Host no válido: {hosts}",
      loadFailed: "No se pudo cargar la configuración del proxy",
      saveFailed: "No se pudo guardar la configuración del proxy",
    },
    octavoInModelMenu: {
      title: "Mostrar siempre Octavo en el menú de modelos",
      description:
        "El menú de modelos incluye siempre los modelos de Octavo, después de tus favoritos. Si se desactiva, solo aparecen mientras no tengas favoritos.",
    },
    connectionReports: {
      group: "Preferencias",
      title: "Compartir datos de análisis anónimos",
      description:
        "Como máximo una vez al día, indica a Octavo a cuáles de sus direcciones pudo conectarse este equipo y con qué rapidez, para ayudarle a elegir direcciones que funcionen mejor. No se envían datos de la cuenta ni de las conversaciones. Octavo obtiene de la conexión tu provincia o región y tu operador, y no guarda la dirección IP. Las conexiones a través de un proxy no se cuentan.",
      loadFailed: "No se pudo cargar el ajuste de los datos de análisis",
      saveFailed: "No se pudo guardar el ajuste de los datos de análisis",
    },
    quickComposer: "Redacción rápida",
    quickComposerDescription:
      "Pulsa {shortcut} en cualquier aplicación para iniciar una conversación nueva desde un cuadro de redacción flotante.",
    quickComposerCapture: {
      title: "La redacción rápida captura la aplicación en uso",
      description:
        "Al abrir la redacción rápida, se captura la ventana que estabas usando y se lee el texto seleccionado en ella, para enviarlos con tu mensaje.",
    },
    dictationDevice: {
      title: "Micrófono para el dictado",
      description:
        "Si no está conectado, el dictado usa el micrófono del sistema.",
      system: "Seguir el sistema",
      systemNamed: "Seguir el sistema ({name})",
      notConnected: "{name} (no conectado)",
      loadFailed: "No se pudo obtener la lista de micrófonos",
    },
    runInBackground: "Seguir en segundo plano",
    runInBackgroundDescriptionMac:
      "Al cerrar la última ventana, Pine permanece en la barra de menús y el control remoto y el compositor rápido siguen disponibles. Sal desde el icono de la barra de menús.",
    runInBackgroundDescriptionWindows:
      "Al cerrar la última ventana, Pine permanece en el área de notificaciones y el control remoto y el compositor rápido siguen disponibles. Sal desde el icono de la bandeja.",
    keepAwakeWhileWorking: {
      title: "Mantener el equipo activo mientras trabaja un agente",
      description:
        "El trabajo no se interrumpe cuando te alejas. La pantalla puede apagarse igualmente, y cerrar la tapa sigue suspendiendo el equipo.",
    },
    approximateLocation: "Compartir ubicación aproximada con la IA",
    approximateLocationDescription:
      "Obtiene la dirección IP pública de este ordenador a través de Cloudflare y estima tu ciudad en este dispositivo con la base de datos GeoIP integrada en Pine (IP Geolocation by DB-IP). A la IA solo le llegan la ciudad, la región y el país. Una VPN o un proxy pueden hacer que la ubicación sea inexacta.",
    completionSignal: "Avisar al terminar el trabajo",
    completionSignalOff: "Desactivado",
    completionSignalNotification: "Notificación",
    completionSignalNotificationSound: "Notificación y sonido",
    attentionNotifications: "Notificar aprobaciones y preguntas",
    attentionNotificationsDescription:
      "Mientras Pine está en segundo plano, muestra una notificación del sistema cuando una llamada a una herramienta necesita aprobación o Pine te hace una pregunta. Las notificaciones de aprobación tienen los botones Aprobar y Denegar.",
    diagnosticLogging: "Registro de diagnóstico",
    diagnosticLoggingHelp: "Acerca del registro de diagnóstico",
    diagnosticLoggingDescription:
      "Registra localmente errores y eventos de recuperación tras la suspensión para ayudar a solucionar problemas. Conserva los dos registros más recientes, hasta unos 2 MB en total. No incluye el texto de las conversaciones y los registros nunca se suben automáticamente. Al desactivarlo se detiene el registro y se conservan los existentes.",
    contextCompactionStrategy: "Estrategia de compactación de contexto",
    contextCompactionStrategyHelp:
      "Acerca de la estrategia de compactación de contexto",
    contextCompactionStrategyDescription:
      "Los ajustes recomendados compactan al llegar al 80 % de uso del contexto, con un tope de 400 K tokens.",
    contextCompactionPassive: "Compactación pasiva",
    contextCompactionRecommended: "Usar los ajustes recomendados",
    contextCompactionRoute: "Método de compactación de contexto",
    contextCompactionRouteHelp:
      "Acerca de los métodos de compactación de contexto",
    contextCompactionRouteDescription:
      "«Modelo» pide al modelo actual que redacte el resumen. «Algoritmo semántico» no llama a ningún modelo: extrae de la conversación los objetivos, los cambios en archivos, los commits y una breve transcripción, por lo que la compactación es más rápida y no consume tokens.",
    contextCompactionRouteModel: "Modelo",
    contextCompactionRouteSemantic: "Algoritmo semántico (beta)",
    fontSize: "Tamaño de letra",
    fontSizeDescription:
      "Ajusta el texto, los controles y los espacios en todo Pine, en todas las ventanas abiertas",
    fontSizeDefault: "{size} % (predeterminado)",
    fontSizeOption: "{size} %",
    monetFont: "Familia tipográfica Monet",
    monetFontDescription:
      "Muestra las respuestas, los títulos de sesión y los encabezados con una tipografía de lectura con serifa.",
    invertDocuments: "Invertir documentos en modo oscuro",
    invertDocumentsDescription:
      "Abre PDF, presentaciones y otros documentos con las páginas invertidas en modo oscuro",
    composerGlow: "Brillo de trabajo",
    composerGlowDescription:
      "Muestra una luz que recorre el borde del cuadro de texto mientras el agente trabaja",
    helpGuides: "Botones de guías",
    helpGuidesDescription:
      "Muestra botones que abren guías ilustradas, por ejemplo en el menú de modos de aprobación y en Uso del contexto",
    setupAssistant: "Asistente de configuración",
    setupAssistantDescription:
      "Vuelve a repasar la conexión de un modelo, cómo te habla Pine y cómo trabaja",
    setupAssistantRun: "Volver a ejecutar",
    replySuggestions: "Sugerencias de respuesta",
    replySuggestionsDescription:
      "Cuando el agente responde, sugiere un siguiente mensaje en el cuadro de texto; pulsa Tab para usarlo. Usa el modelo de optimización de prompts.",
    replySuggestionStyle: "Imitar el estilo de mis prompts",
    replySuggestionStyleDescription:
      "Redacta las sugerencias de respuesta como escribes tú. Envía como referencia al modelo de optimización de prompts un lote de tus mensajes cortos recientes de todos los proyectos, que se renueva periódicamente.",
    startupAnimation: "Animación de inicio",
    startupAnimationDescription:
      "Reproduce la animación del logotipo al abrir Pine. Si está desactivada, la ventana solo aparece con un fundido",
    sidebarVibrancy: "Material nativo de la barra lateral",
    sidebarVibrancyDescription:
      "Dibuja la barra lateral con el material nativo de macOS",
    modelCatalogRefresh: "Catálogos de modelos",
    modelCatalogRefreshDescription:
      "Obtiene las listas de modelos más recientes de los proveedores configurados.",
    modelCatalogRefreshAction: "Actualizar ahora",
    modelCatalogRefreshing: "Actualizando…",
    modelCatalogRefreshed: "Catálogos de modelos actualizados",
    autoApprovalStrategy: "Vía de aprobación automática",
    autoApprovalModel: "Revisión por modelo",
    autoApprovalDecisions: "Modelo Decisions (beta)",
    autoApprovalModelDescription:
      "«Aprobar automáticamente» y «Trabajo autónomo» usan el modelo de generación de títulos y revisión en cada revisión.",
    autoApprovalDecisionsDescription:
      "Decisions hace el primer filtrado: allow continúa directamente y needs_user abre una tarjeta de confirmación. Las llamadas denegadas o con el filtrado no disponible pasan al modelo de generación de títulos y revisión, que emite la decisión final y su justificación. «Trabajo autónomo» no pregunta al usuario.",
    decisionsModel: "Modelo de filtrado de Decisions",
    selectDecisionsModel: "Elegir modelo",
    autoApprovalHelp: "Acerca de las vías de aprobación automática",
    decisionsSignedOut:
      "Inicia sesión en tu Aldine Account para usar este modelo de Octavo; mientras tanto se usa la revisión por modelo.",
    decisionsCredentialMissing:
      "OpenRouter no está configurado. Añade una credencial en {link}; mientras tanto se usa la revisión por modelo.",
    utilityModel: "Modelo de generación de títulos",
    approvalModel: "Modelo de revisión de aprobaciones",
    promptRewriteModel: "Modelo de optimización de prompts",
    liveTranslationModel: "Modelo de traducción en directo",
    defaultModelUnset: "Sin especificar",
    defaultModelUnsetDescription:
      "Las sesiones nuevas empiezan con el último modelo que elegiste para una sesión nueva",
    defaultModelSetDescription: "Cada sesión nueva empieza con este modelo",
    clearDefaultModel: "Quitar",
    selectUtilityModel: "Elegir modelo",
    noUtilityModelSelected: "Ningún modelo seleccionado",
    automaticModel: {
      title: "Sigue los títulos",
      session: "Sigue las sesiones nuevas",
      octavo: "Recomendado",
      default: "Predeterminado",
    },
    imageModel: "Modelo de generación de imágenes",
    selectImageModel: "Elegir modelo",
    noImageModelSelected: "Modelo predeterminado",
    imageModelUnconfigured:
      "Añade una clave de API de OpenRouter o inicia sesión en OpenAI Codex en {link} para empezar a crear imágenes.",
    imageModelChatGpt:
      "GPT Image con tu plan de ChatGPT. Cada imagen usa parte del uso de Codex del plan. Funciona por la vía propia de ChatGPT y no por una API pública, así que una actualización futura podría ajustarla.",
    videoModel: "Modelo de generación de vídeo",
    selectVideoModel: "Elegir modelo",
    noVideoModelSelected: "Ningún modelo seleccionado",
    videoModelUnconfigured:
      "OpenRouter aún no está configurado. Usa {link} para añadir su clave de API.",
    webService: {
      addKey: "Añadir clave",
      change: "Cambiar",
      dialogTitle: "Configurar la búsqueda web",
      service: "Servicio",
      apiKey: "Clave de API",
      enterKey: "Introduce tu clave de API de {service}",
      keepKey: "Clave añadida; déjalo vacío para conservarla",
      keySource: "Consigue una clave en {site}.",
      signInForOctavo:
        "Inicia sesión en Aldine Account en Ajustes › Octavo para usar Octavo by Aldine.",
      octavoAllowance:
        "Las búsquedas cuentan para la cuota de tu plan, igual que las conversaciones. No hace falta ninguna clave.",
    },
    userProfileAddressLabel: "Nombre y pronombres",
    userProfileNicknamePlaceholder: "¿Cómo quieres que te llame Pine?",
    userProfileAddressDescription:
      "Pine usa este nombre cuando es oportuno y los pronombres cuando habla de ti en tercera persona, por ejemplo en documentos o mensajes que redacta por ti.",
    userProfilePronounsLabel: "Pronombres",
    userProfilePronounsUnspecified: "Sin especificar",
    userProfilePronounsHe: "él",
    userProfilePronounsShe: "ella",
    userProfilePronounsThey: "elle",
    userProfilePronounsCustom: "Personalizado",
    userProfilePronounsCustomLabel: "Pronombres personalizados",
    userProfilePronounsCustomPlaceholder: "Escribe tus pronombres",
    userProfileStyleLabel: "Estilo de comunicación",
    userProfileStyleCalm: "Sereno y profesional",
    userProfileStyleNeutral: "Neutro",
    userProfileStyleWarm: "Cercano y amable",
    userProfileStyleCalmDescription:
      "Usa un lenguaje conciso y directo, centrado en la eficiencia y en el significado preciso, con un tono serio, académico y colaborativo.",
    userProfileStyleNeutralDescription:
      "Un tono equilibrado y natural, ni formal ni efusivo: directo y honesto, sin halagos ni exageraciones.",
    userProfileStyleWarmDescription:
      "Habla como un buen amigo servicial: sé cálido y entusiasta, y ofrece apoyo emocional cuando resulte útil.",
    userProfileTechLabel: "Perfil técnico",
    userProfileTechGeneral: "Usuario general",
    userProfileTechProfessional: "Usuario profesional",
    userProfileTechGeneralDescription:
      "Evita la jerga innecesaria, explica el trabajo con un lenguaje claro y orientado a objetivos, ayuda a elegir la opción más acertada y ofrece alternativas sencillas cuando algo falla.",
    userProfileTechProfessionalDescription:
      "Evita las explicaciones excesivas, comunica los detalles técnicos complejos con franqueza y propone soluciones avanzadas a un usuario dispuesto a trastear, eligiendo el camino más constructivo.",
    userProfileWorkStyleLabel: "Estilo de trabajo",
    userProfileWorkStyleCollaborate: "Colaborar",
    userProfileWorkStyleTakeover: "Control total",
    userProfileWorkStyleCollaborateDescription:
      "Pine da por hecho que tienes el archivo abierto junto al chat, señala secciones, párrafos o números de línea en lugar de repetirlos, te mantiene al tanto y te consulta antes de las decisiones clave.",
    userProfileWorkStyleTakeoverDescription:
      "Pine lleva la tarea por sí mismo y cita o resume las partes del archivo que comenta, para que entiendas sus conclusiones y cambios sin abrir el archivo.",
    interactiveAnswers: "Respuestas interactivas",
    interactiveAnswersDescription:
      "Permitir que Pine incluya listas de verificación, calculadoras, tablas y gráficos interactivos en sus respuestas cuando sea útil.",
    interimAnswers: "Respuestas intermedias",
    interimAnswersDescription:
      "Permitir que Pine dé una respuesta preliminar con lo que ya sabe, o cada parte en cuanto la resuelva, antes de terminar de buscar o trabajar.",
    userProfileDetailsLabel: "Otros datos personales",
    userProfileDetailsPlaceholder:
      "Por ejemplo: tu trabajo, intereses, preferencias u objetivos actuales",
    userProfileDetailsDescription:
      "Estos datos ayudan a Pine a entenderte mejor.",
    userProfileInstructionsLabel: "Instrucciones personalizadas",
    userProfileInstructionsPlaceholder:
      "Escribe otras formas en que quieres que Pine trabaje…",
    userProfileInstructionsDescription:
      "Personalización a nivel de sistema; las reglas de seguridad y aprobación siguen aplicándose.",
  },
  models: {
    current: "Modelo actual",
    favorites: "Favoritos",
    loading: "Cargando modelos",
    recent: "Usados recientemente",
    reasoning: "Nivel de razonamiento",
    reasoningFaster: "Más rápido",
    reasoningSmarter: "Más inteligente",
    picker: {
      title: "Elige un modelo",
      description: "Busca entre los modelos configurados o añade un proveedor",
      searchPlaceholder: "Buscar proveedores y modelos…",
      empty: "No hay modelos que coincidan",
      manageServiceOrModel: "Gestionar proveedores y modelos",
      addCustomModel: "Añadir modelo personalizado",
      addFavorite: "Añadir {model} a favoritos",
      backToModels: "Volver a los modelos",
      browse: "Explorar todos los modelos…",
      contextWindow: "Ventana de contexto: {tokens}",
      decisionsTitle: "Elige un modelo de Decisions",
      decisionsDescription:
        "Elige el modelo que filtra las llamadas a herramientas antes del modelo de aprobación.",
      decisionsSearchPlaceholder: "Buscar modelos de Decisions",
      decisionsEmpty: "No hay modelos de Decisions que coincidan",
      imageTitle: "Elige un modelo de imagen",
      imageDescription:
        "Elige el modelo predeterminado para generar imágenes. GPT Image usa tu plan de ChatGPT.",
      imageSearchPlaceholder: "Buscar modelos de imagen…",
      imageEmpty: "No hay modelos de imagen que coincidan",
      chatGptImageHint:
        "Modelo más reciente de tu plan de ChatGPT · consume uso de Codex",
      chatGptImageSignIn: "Inicia sesión en OpenAI Codex para usarlo",
      videoTitle: "Elige un modelo de vídeo",
      videoDescription:
        "Busca entre los modelos de vídeo y elige el predeterminado para generar vídeos.",
      videoSearchPlaceholder: "Buscar modelos de vídeo…",
      retainsData: "El proveedor conserva los prompts y resultados un tiempo",
      videoEmpty: "No hay modelos de vídeo que coincidan",
      removeFavorite: "Quitar {model} de favoritos",
      vision: "Visión",
      editCustomModel: "Editar modelo personalizado",
      deleteCustomModel: "Eliminar modelo personalizado",
      deleteCustomModelTitle: "¿Eliminar {model}?",
      deleteCustomModelDescription:
        "Esto elimina el modelo personalizado del archivo local models.json.",
    },
    custom: {
      title: "Añadir modelo",
      description: "Crea un proveedor o añade un modelo a uno que ya uses.",
      providerMode: "Proveedor",
      newProvider: "Proveedor personalizado",
      existingProvider: "Proveedor existente",
      provider: "Proveedor existente",
      selectProvider: "Elige un proveedor",
      existingProviderDescription:
        "Usa el endpoint y las credenciales que ya tiene este proveedor.",
      providerName: "Nombre del proveedor",
      providerNamePlaceholder: "Mi proveedor local",
      providerId: "ID del proveedor",
      providerIdInvalid:
        "Introduce un ID de proveedor válido con minúsculas, números, puntos, guiones o guiones bajos.",
      baseUrl: "URL base",
      api: "Formato de API",
      apiKey: "Clave de API o referencia de valor",
      apiKeyPlaceholder: "Clave de API, $ENV_VAR o un marcador local",
      apiKeyDescription:
        "Se guarda localmente en models.json. Puedes usar $ENV_VAR en lugar de guardar un secreto; los servidores locales sin clave aceptan cualquier marcador.",
      modelName: "Nombre del modelo (opcional)",
      modelNamePlaceholder: "Se muestra en Pine",
      modelId: "ID del modelo",
      contextWindow: "Ventana de contexto",
      maxTokens: "Máximo de tokens de salida",
      thinkingLevels: "Niveles de razonamiento admitidos",
      thinkingLevelsDescription:
        "Elige todos los niveles que acepta este modelo. Deja solo «Desactivado» para un modelo sin razonamiento.",
      vision: "Entrada de imágenes",
      visionDescription: "El modelo acepta texto e imágenes.",
      tryAutoFill: "Probar autocompletado",
      autoFillDescription:
        "Busca el ID de modelo introducido en models.dev y rellena su nombre visible, los límites de contexto y salida, la compatibilidad con imágenes y la capacidad de razonamiento conocida. Revisa los valores antes de guardar.",
      save: "Añadir modelo",
      editTitle: "Editar modelo personalizado",
      editDescription:
        "Actualiza los ajustes de este modelo sin cambiar su proveedor.",
      editProviderDescription:
        "El proveedor no se puede cambiar una vez creado el modelo.",
      editSave: "Guardar modelo",
    },
    octavoSetup: {
      name: "Configuración optimizada de Octavo",
      summary:
        "Usa los modelos que recomienda Octavo para chats, títulos, aprobaciones, imágenes y más.",
      title: "¿Usar la configuración optimizada de Octavo?",
      description:
        "Pine usará los siguientes modelos de Octavo en lugar de los que tienes ahora. Podrás cambiar cada uno más tarde en Ajustes › Modelos.",
      later: "Ahora no",
      apply: "Usar",
      applied: "Pine ya usa la configuración de Octavo",
      failed: "No se pudo aplicar toda la configuración",
      failedDescription:
        "Puede que algunos modelos ya hayan cambiado. Inténtalo de nuevo o revísalos en Ajustes › Modelos.",
    },
    tiers: {
      default: "Predeterminado",
      light: "Ligero",
      flagship: "Insignia",
      test: "Prueba",
    },
    thinkingLevels: {
      off: "Desactivado",
      minimal: "Mínimo",
      low: "Bajo",
      medium: "Medio",
      high: "Alto",
      xhigh: "Muy alto",
      max: "Máximo",
    },
    thinkingLevelWarnings: {
      max: "Puede aportar beneficios adicionales, pero aumenta mucho el coste y el tiempo de la tarea.",
      off: "Los modelos actuales ofrecen su mejor rendimiento en Pine con el razonamiento activado. No recomendamos desactivarlo en ningún modelo.",
    },
  },
  providers: {
    pi: {
      label: "Pi",
      title: "Del models.json de Pi (Pi o CC Switch)",
    },
    connected: "Conectado",
    custom: {
      label: "Personalizado",
      edit: "Editar proveedor personalizado",
      delete: "Eliminar proveedor personalizado",
      editTitle: "Editar proveedor personalizado",
      editDescription:
        "Actualiza el endpoint y las credenciales que usa este proveedor.",
      idDescription:
        "El ID del proveedor lo usan las selecciones de modelo guardadas y no se puede cambiar.",
      apiKeyPlaceholder: "Déjalo en blanco para conservar el valor actual",
      apiKeyDescription:
        "Déjalo en blanco para conservar la clave o la referencia de valor actual.",
      save: "Guardar proveedor",
      deleteTitle: "¿Eliminar {provider}?",
      deleteDescription:
        "Esto elimina el proveedor y todos sus modelos personalizados del archivo local models.json.",
      invalidDescription:
        "Introduce un nombre de proveedor y una URL HTTP o HTTPS válida.",
    },
    disconnect: "Desconectar {provider}",
    disconnectConfirm: "Eliminar credenciales y desconectar",
    disconnectDescription:
      "Esto elimina las credenciales de {provider} guardadas por Pine y deja sus modelos temporalmente no disponibles. Puedes volver a conectarlo cuando quieras.",
    disconnectTitle: "¿Desconectar {provider}?",
    modelCount: "{count} modelos",
    picker: {
      title: "Elige un proveedor",
      description: "Busca en el catálogo de proveedores integrado de Pi",
      searchPlaceholder: "Buscar proveedores…",
      empty: "No hay proveedores que coincidan",
      all: "Proveedores",
    },
    commandCode: {
      sign_in: "Iniciar sesión en el navegador",
      api_key: "Clave de API",
      finish_in_browser:
        "Termina de iniciar sesión en Command Code en el navegador. Pine se conectará automáticamente.",
      paste_instead: "O pega una clave de API de Command Code",
      enter_key: "Introduce la clave de API de Command Code",
      sign_in_timed_out:
        "El inicio de sesión en Command Code ha tardado demasiado. Inténtalo de nuevo.",
      invalid_key:
        "Command Code no ha aceptado esta clave de API. Comprueba la clave y vuelve a conectar Command Code.",
      plan_without_api:
        "Tu plan de Command Code no incluye el acceso a la API que Pine necesita. El plan Go no lo ofrece; elige en Command Code un plan con acceso a la Provider API e inténtalo de nuevo.",
      model_not_in_plan:
        "Tu plan de Command Code no incluye este modelo. Elige otro modelo o cambia de plan en Command Code.",
      access_denied:
        "Command Code ha rechazado esta solicitud. Comprueba en Command Code qué permiten tu plan y tu clave de API.",
    },
    auth: {
      title: "Conectar {provider}",
      method: "Método de autenticación",
      openBrowser: "Abrir el navegador",
      deviceCode: "Introduce este código en el navegador:",
      chooseOption: "Elige una opción",
      manualCodeDescription:
        "Pega el código de autorización que muestra tu navegador.",
      connected: "Proveedor conectado.",
      waiting: "Esperando al proveedor…",
      continue: "Continuar",
    },
  },
  environments: {
    title: "Entorno",
    approvalMode: "Modo de aprobación",
    thisDevice: "Este dispositivo",
    short: { thisDevice: "Local", cloud: "Nube" },
    cloud: "Pine Cloud",
    anotherDevice: "otro dispositivo",
    available: "Disponible",
    checking: "Comprobando…",
    moveTo: "Mover a…",
    moveDescription: "Continúa esta conversación en otro dispositivo.",
    moveFailed: "No se pudo mover la conversación",
    opening: "Abriendo en {device}…",
    openFailed: "No se pudo abrir en {device}",
    attachmentsLeft: "Algunos adjuntos se quedaron en este dispositivo",
    draftHeld:
      "Elige otro dispositivo antes de escribir, o borra primero el texto y los adjuntos.",
    syncFailed:
      "No se pudo sincronizar el proyecto. Comprueba la conexión e inténtalo de nuevo.",
    cancelFailed: "No se pudo cancelar el traslado",
    tooLate: "{device} ya tiene la conversación.",
    wakesWhenUsed: "En reposo, se activa al usarlo",
    cloudState: {
      asleep: "En reposo",
      waking: "Activándose…",
      "used-up": "Cuota agotada",
      "not-started": "No se inició",
      locked: "Necesita permiso",
    },
    unlock: {
      title: "Permitir que Pine Cloud abra",
      description:
        "Tu cuenta está en modo privado. Después de permitirlo, el servicio que ejecuta Pine Cloud podrá leer tus proyectos y ajustes sincronizados.",
      allow: "Permitir",
      failed: "No se pudo dar permiso a Pine Cloud",
    },
    unavailable: {
      locked: "Necesita antes tu permiso",
      "used-up": "Cuota agotada",
      "not-paired": "Conéctate a él una vez antes",
      offline: "Sin conexión",
      "no-workspace": "Este proyecto no está en ese dispositivo",
      browser: "Elígelo en la aplicación Pine de tu ordenador",
    },
    blockers: {
      "key-untrusted":
        "La clave de la cuenta ha cambiado. Confírmala para seguir sincronizando.",
      "no-sync": "Sincroniza antes este proyecto con la nube.",
      "no-project": "Las conversaciones sin proyecto no se pueden mover.",
      "not-synced":
        "Los archivos del proyecto aún no están del todo sincronizados.",
      running: "Espera a que termine la respuesta actual.",
      "sub-session":
        "Una subsesión se mueve con la conversación a la que pertenece.",
      assistant: "El Director se queda en este dispositivo.",
    },
    fixes: {
      "confirm-key": "Revisar",
      "set-up": "Configurar",
      sync: "Sincronizar",
      stop: "Detener",
      plans: "Ver planes",
    },
    problems: {
      locked:
        "Permite antes que Pine Cloud abra tu cuenta, en este menú o en Ajustes › Sincronización.",
      "used-up":
        "Tu cuota de Octavo está agotada, así que Pine Cloud no puede funcionar. Inténtalo de nuevo cuando se renueve.",
      "not-started":
        "Pine Cloud no pudo iniciarse. Inténtalo de nuevo en un momento.",
      "cloud-offline":
        "No se puede acceder a Pine Cloud. Comprueba tu conexión e inténtalo de nuevo.",
      "cloud-no-workspace":
        "Pine Cloud aún no tiene este proyecto. Inténtalo de nuevo cuando esté sincronizado.",
      "not-paired":
        "Empieza antes una conversación nueva en {device} para que admita este dispositivo.",
      "key-untrusted":
        "La clave de la cuenta ha cambiado. Confírmala en tus dispositivos en Ajustes › Sincronización e inténtalo de nuevo.",
      "no-sync": "Sincroniza antes este proyecto con la nube.",
      "not-synced":
        "No se pudieron sincronizar todos los archivos del proyecto. Inténtalo cuando lo estén.",
      running: "Espera a que termine la respuesta actual.",
      "sub-session":
        "Una subsesión se mueve con la conversación a la que pertenece.",
      assistant: "El Director se queda en este dispositivo.",
      offline:
        "No se puede acceder a {device}. Comprueba que esté en línea y con Pine abierto.",
      "no-workspace": "Añade antes este proyecto a {device}.",
      browser: "Hazlo en la aplicación Pine de tu ordenador.",
      full: "Tu espacio en la nube está lleno. Libera espacio e inténtalo de nuevo.",
      failed:
        "Algo salió mal. La conversación sigue aquí; inténtalo más tarde.",
      cancelled: "El traslado se canceló.",
      "needs-plan":
        "Tu plan de Octavo no incluye mover conversaciones entre dispositivos.",
    },
    kept: {
      title: "Una conversación siguió en dos sitios",
      description:
        "Lo que solo estaba en {device} es ahora una conversación aparte.",
    },
    tasks: {
      title: "¿Finalizar los procesos en segundo plano?",
      description:
        "Esta conversación aún tiene procesos en segundo plano en curso. No pueden moverse con ella y se finalizarán.",
      confirm: "Finalizar y mover",
    },
    deviceTab: {
      usedUp:
        "Tu cuota de Octavo está agotada y Pine Cloud se ha detenido. Tu trabajo está guardado.",
      notStarted: "Pine Cloud no pudo iniciarse.",
      waking: "Activando Pine Cloud…",
      locked: "Pine Cloud aún no puede abrir tus proyectos sincronizados.",
      syncSettings: "Ajustes de sincronización",
      reconnecting: "Reconectando con {device}…",
      lost: "No se puede conectar con {device}. Lo que hay en esta página se conserva.",
      silent:
        "Pine no respondió en ese dispositivo. Comprueba la conexión e inténtalo de nuevo.",
      draftFailed:
        "No se pudo enviar el borrador. Sigue aquí; inténtalo más tarde.",
      tooOldTitle: "Pine está desactualizado en {device}",
      tooOldDescription:
        "Actualiza Pine allí para usar sus conversaciones en esta ventana, o ábrelo en su propia ventana.",
      openWindow: "Abrir en su propia ventana",
      continueHere: "Continuar en este dispositivo",
      back: "Volver a la conversación",
    },
    card: {
      moving: "Moviendo a {device}",
      preparing: "Preparando la conversación…",
      uploading: "Subiendo… {percent} %",
      waiting: "Esperando a {device}",
      waitingDescription:
        "La conversación ya está subida. Continuará allí cuando ese dispositivo la recoja.",
      away: "Esta conversación continúa en {device}",
      awayDescription:
        "Puedes leerla aquí. Tráela de vuelta para continuar en este dispositivo.",
      returning: "Volviendo a este dispositivo",
      returningDescription: "{device} está subiendo la conversación.",
      cancel: "Cancelar traslado",
      moveBack: "Traer de vuelta",
      open: "Abrir",
    },
    /** While conversations sync between the devices by themselves. */
    synced: {
      away: "Esta conversación está en {device}",
      awayDescription:
        "Se actualiza aquí sola. Elige «Continuar aquí» para seguir en este dispositivo.",
      running: "{device} está trabajando en esta conversación",
      runningDescription: "Podrás continuarla aquí cuando se detenga.",
      interrupted: "{device} se desconectó mientras trabajaba",
      interruptedDescription:
        "Puede que aquí falte la última parte. Puedes continuar igualmente o esperar a que vuelva ese dispositivo.",
      returning: "Trasladando a este dispositivo",
      returningDescription: "Obteniendo los últimos mensajes…",
      continueHere: "Continuar aquí",
      open: "Abrir en {device}",
      tasks:
        "Esta conversación aún tiene procesos en segundo plano en curso. No pueden moverse con ella y se finalizarán.",
      endTasks: "Finalizar y continuar",
      failed: "No se pudo continuar aquí",
      problems: {
        cancelled: "La conversación se acaba de mover o eliminar.",
        offline:
          "No se puede acceder a la nube. Comprueba tu conexión e inténtalo de nuevo.",
        running:
          "{device} está trabajando en ella. Inténtalo cuando se detenga.",
        "not-synced":
          "Los últimos archivos o mensajes aún no están en la nube. Inténtalo en un momento.",
      },
    },
  },
  projects: {
    title: "Proyectos",
    temporaryWorkspace: "Sin proyecto",
    temporaryWorkspaceDescription:
      "Trabajo rápido que no pertenece a ningún proyecto",
    deleteAction: "Eliminar proyecto",
    sortByRecent: "Ordenar por más reciente",
    welcomeTitle: "Manos a la obra",
    description:
      "Organiza las sesiones y elige exactamente a qué carpetas puede acceder la IA.",
    createAction: "Nuevo proyecto",
    createDescription: "Elige las carpetas a las que puede acceder la IA",
    createTitle: "Nuevo proyecto",
    editTitle: "Editar proyecto",
    index: {
      title: "¿Indexar «{name}»?",
      description:
        "Pine explorará las carpetas del proyecto en una sesión nueva para conocer su contenido, de modo que las siguientes sesiones entiendan mejor el proyecto. El mensaje aparece en el cuadro de texto para que lo completes y lo envíes.",
      confirm: "Indexar proyecto",
      later: "Ahora no",
      prompt:
        "Indexa este proyecto: familiarízate con lo que hay, para que las próximas sesiones sepan desde el principio en qué trabajo y no tenga que volver a explicarlo.\n\n- Revisa los documentos, hojas de cálculo y demás materiales de las carpetas del proyecto para saber qué estoy haciendo, qué tengo que entregar y por dónde va. Si hay muchos archivos, empieza por la estructura de carpetas y los pocos que más cuentan.\n- Fíjate en el contexto del que depende el trabajo: para qué sirven los materiales, qué versiones están vigentes y cuáles son borradores o antiguas, las personas, organizaciones y términos que aparecen a menudo, y los formatos, el estilo y las convenciones que se usan.\n- Si la memoria está disponible, guárdalo en unas pocas notas del proyecto. No incluyas contraseñas, números de identificación, cuentas bancarias ni otros datos sensibles.\n- Esta vez solo se trata de leer y anotar: no modifiques ningún archivo.\n- Termina explicando en unas frases cómo entiendes el proyecto y pregúntame lo que los archivos no muestran. Si todavía hay poco en las carpetas, pregúntame qué pienso hacer aquí.",
      extraLine:
        "Instrucciones adicionales: [[opcional, se omite si no se cambia]]",
    },
    openAction: "Abrir",
    emptyTitle: "Aún no hay proyectos",
    emptyDescription:
      "Crea un proyecto y selecciona las carpetas a las que la IA puede acceder para sus tareas.",
    folderCount: "{count} carpetas",
    unavailable: "No disponible",
    lastOpened: "Última apertura: {date}",
    projectActions: "Acciones de {name}",
    deleteTitle: "¿Eliminar el proyecto?",
    deleteDescription:
      "Se eliminarán los metadatos de Pine y las sesiones de «{name}». Los archivos que añadiste nunca se eliminan.",
    searchLabel: "Buscar proyectos",
    searchPlaceholder: "Buscar proyectos…",
    access: {
      metadata: "Metadatos del archivo",
      file: "Archivo",
      text: "Texto",
      lines: "{count} líneas",
      sendToTab: "Enviar a una pestaña…",
      noSessionTabs: "No hay pestañas de sesión abiertas",
      sendFailed: "No se pudo adjuntar el archivo a la sesión",
      readOnly: "Solo lectura",
      readWrite: "Lectura y escritura",
    },
    editor: {
      dialogDescription:
        "Define el nombre del proyecto y las carpetas a las que pueden acceder sus sesiones.",
      nameLabel: "Nombre del proyecto",
      namePlaceholder: "Mi nuevo proyecto",
      iconLabel: "Icono del proyecto",
      colorThemeLabel: "Color de acento del proyecto",
      colorThemes: {
        default: "Predeterminado de Pine",
        neutral: "Neutro",
        olive: "Oliva",
        red: "Rojo",
        rose: "Rosa",
        orange: "Naranja",
        green: "Verde",
        blue: "Azul",
        yellow: "Amarillo",
        violet: "Violeta",
      },
      defaultFolderLabel: "Carpeta predeterminada",
      chooseDefaultFolder: "Elegir carpeta predeterminada",
      changeDefaultFolder: "Cambiar",
      contextFoldersLabel: "Carpetas de contexto adicionales (opcional)",
      addContextFolders: "Añadir carpetas",
      overlappingFoldersSkipped:
        "Se omitieron carpetas que ya están en el proyecto o que contienen una de sus carpetas o están dentro de ella",
      foldersOverlap:
        "Las carpetas de un proyecto no pueden repetirse ni estar unas dentro de otras. Quita la carpeta superpuesta e inténtalo de nuevo",
      removeFolder: "Quitar carpeta",
      folderName: "Nombre visible",
      folderPath: "Ruta",
      accessLabel: "Acceso",
      actionsLabel: "Acciones",
      folderAccess: "Acceso de {name}",
      hostFolder: {
        title: "Carpeta en el ordenador de Pine",
        description:
          "El navegador no puede explorar el ordenador donde se ejecuta Pine. Introduce la ruta completa de la carpeta.",
        placeholder: "/Users/tu/Projects/app",
        hint: "Usa una ruta absoluta, como /Users/tu/Projects/app.",
        absoluteRequired: "Introduce una ruta absoluta.",
        confirm: "Añadir",
      },
    },
  },
  skills: {
    title: "Skills",
    description:
      "Gestiona las instrucciones globales y las del proyecto. Los interruptores globales solo se aplican a este proyecto.",
    scope: { global: "Global", project: "Proyecto" },
    piPackageReadOnly:
      "Lo proporciona un paquete de Pi instalado. Edita el código fuente del paquete para cambiar esta Skill.",
    globalEnabledLabel: "Usar {name} en este proyecto",
    new: "Nueva Skill",
    create: "Crear",
    empty: "No hay Skills en este ámbito",
    untitled: "Skill sin nombre",
    draftBadge: "Borrador",
    emptyDescription:
      "Una Skill es un conjunto de instrucciones reutilizable. El agente la usa por su cuenta cuando una tarea encaja con su descripción.",
    nameLabel: "Nombre",
    namePlaceholder: "release-notes",
    nameHint:
      "No se puede cambiar después. Lo que escribas se convierte en minúsculas, dígitos y guiones.",
    nameErrors: {
      required: "Escribe un nombre",
      invalid: "Usa solo minúsculas, dígitos y guiones, sin terminar en guion",
      tooLong: "El nombre admite como máximo {max} caracteres",
    },
    descriptionLabel: "Cuándo usarla",
    descriptionPlaceholder:
      "Por ejemplo: Úsala al redactar notas de versión. Agrupa los cambios visibles en el formato del CHANGELOG del proyecto.",
    descriptionHint: "El agente lo usa para decidir cuándo usar la Skill.",
    descriptionErrors: {
      required: "Describe qué hace esta Skill y cuándo usarla",
      tooLong: "La descripción admite como máximo {max} caracteres",
    },
    instructionsLabel: "Instrucciones",
    instructionsHint:
      "Admite Markdown. El agente lee todo el contenido cuando usa la Skill.",
    contentPlaceholder:
      "Escribe los pasos, reglas y ejemplos que el agente debe seguir en esta tarea",
    templatesLabel: "Empezar con:",
    templates: {
      workflow: {
        label: "Flujo de trabajo",
        content:
          "## Objetivo\n\n- \n\n## Pasos\n\n1. \n2. \n3. \n\n## Terminado cuando\n\n- \n",
      },
      checklist: {
        label: "Lista de reglas",
        content:
          "## Se aplica a\n\n- \n\n## Siempre\n\n- \n\n## Evitar\n\n- \n\n## Ejemplos\n\n\n",
      },
      reference: {
        label: "Referencia",
        content:
          "## Contexto\n\n\n\n## Conceptos clave\n\n- \n\n## Preguntas frecuentes\n\n- \n",
      },
    },
    optional: "Opcional",
    licenseLabel: "Licencia",
    licenseNone: "Ninguna",
    licenseCustom: "Otra…",
    licenseCustomPlaceholder:
      "Nombre o archivo de licencia, p. ej. LICENSE.txt",
    compatibilityLabel: "Requisitos del entorno",
    compatibilityPlaceholder:
      "Por ejemplo: Requiere git y Node.js 20 o superior",
    compatibilityHint:
      "Herramientas de línea de comandos, sistemas o acceso a red de los que depende esta Skill.",
    compatibilityTooLong: "Como máximo {max} caracteres",
    allowedToolsLabel: "Herramientas preaprobadas",
    allowedToolsHint:
      "Indica al agente que puede usar estas herramientas en cuanto use la Skill. Los permisos y aprobaciones de Pine siguen aplicándose.",
    allowedToolsCustomPlaceholder:
      "Otra herramienta; pulsa Intro para añadirla",
    allowedToolsAdd: "Añadir",
    removeTool: "Quitar {name}",
    toolGroups: {
      inspect: "Consultar",
      modify: "Modificar",
      run: "Ejecutar",
      web: "Web",
    },
    tools: {
      read: "Leer un archivo",
      find: "Buscar archivos por nombre",
      grep: "Buscar en el contenido",
      edit: "Editar archivos existentes",
      write: "Crear o sobrescribir archivos",
      shell: "Ejecutar comandos de shell",
      webSearch: "Buscar en la web",
      webFetch: "Abrir una URL",
    },
    unsaved: "Cambios sin guardar",
    resourcesLabel: "Recursos incluidos:",
    deleteTitle: "¿Eliminar la Skill?",
    deleteDescription:
      "¿Seguro que quieres eliminar «{name}»? Esta acción no se puede deshacer.",
  },
  usage: {
    title: "Uso",
    description: "Lo que ha consumido cada modelo y cuánto ha costado.",
    range: "Periodo",
    ranges: { "7": "7 días", "30": "30 días", "90": "90 días", all: "Todo" },
    source: "Origen",
    sources: { all: "Todos los modelos", octavo: "Octavo" },
    octavoUnavailable:
      "Octavo no puede mostrar sus registros ahora mismo. Inténtalo más tarde.",
    octavoNote:
      "Lo que tu cuenta ha usado con Octavo en todos los ordenadores. Las solicitudes hechas aquí también están en «Todos los modelos». Los costes siguen el precio de lista de cada modelo y no son una factura; la búsqueda web y la lectura de páginas no indican ninguno.",
    octavoSince:
      "Octavo guarda registros desde el {date}; el uso anterior no se incluye.",
    groupBy: "Agrupar por",
    dimensions: { model: "Modelo", kind: "Finalidad", project: "Proyecto" },
    measure: "Medida",
    cost: "Coste",
    tokens: "Tokens",
    requests: "Solicitudes",
    cached: "{percent} de la entrada desde la caché",
    requestCount: "{count} solicitudes",
    tokenCount: "{count} tokens",
    chartByDay: "Uso por día",
    chartByMonth: "Uso por mes",
    rest: "Otros",
    outsideProjects: "Sin proyecto asociado",
    showAll: "Mostrar todo ({count})",
    showLess: "Mostrar menos",
    empty: "No hay uso en este periodo",
    emptyDescription: "Elige un periodo más largo o inicia una conversación.",
    loadFailed: "No se pudo cargar el uso",
    retry: "Reintentar",
    note: "Se calcula a partir de las conversaciones que Pine conserva, por lo que las eliminadas no se incluyen. Los costes siguen el precio de lista de cada modelo o lo que indica el servicio; no son una factura, y los modelos usados mediante suscripción no se cobran así. «–» significa que el modelo es gratuito o que su precio se desconoce. Los títulos, las revisiones de aprobación, la optimización de prompts, la traducción en directo y la generación de imágenes se cuentan desde que Pine incluye esta página.",
    kinds: {
      chat: "Conversaciones",
      sideChat: "Chats paralelos",
      compaction: "Compactación del contexto",
      cache: "Mantenimiento de la caché",
      title: "Títulos",
      approval: "Revisiones de aprobación",
      prompt: "Optimización de prompts y sugerencias de respuesta",
      translation: "Traducción en directo",
      image: "Generación de imágenes",
      video: "Generación de vídeo",
      other: "Otros",
    },
  },
  sessions: {
    moreSidebarMenu: "Más",
    searchTitle: "Buscar sesiones",
    searchDescription:
      "Busca en los títulos y el contenido de las conversaciones de todos los proyectos",
    searchPlaceholder: "Buscar en el contenido de las sesiones",
    searchAction: "Buscar sesiones",
    attachTitle: "Añadir conversación",
    attachDescription:
      "Busca una conversación para adjuntarla como archivo JSONL",
    searching: "Buscando",
    newSession: "Nueva sesión",
    showMore: "Mostrar más",
    newProjectSession: "Nueva sesión en {project}",
    current: "Actual",
    noSessions: "Aún no hay sesiones",
    fromWeChat: "Desde WeChat",
    fromAssistant: "Del Director",
    dispatchedByAssistant: "Encargada por el Director",
    usedFromWeChat: "Usada desde WeChat",
    awaitingApproval: "Esperando tu aprobación",
    awaitingAnswer: "Esperando tu respuesta",
    statusRunning: "En curso",
    statusUnread: "No leído",
    showSubSessions: "Mostrar subsesiones ({count})",
    hideSubSessions: "Ocultar subsesiones ({count})",
    onDevice: "En {device}",
    deleteEverywhere:
      "También se eliminará de la nube y de tus otros dispositivos.",
    deleteOnlyHere: "Solo se quita de este dispositivo y sigue en {device}.",
    deleteSubSessions: "Subsesiones que se eliminan con ella: {count}.",
    noResults: "No hay sesiones que coincidan",
    groupTitle: "Carpetas de sesiones",
    createGroupAction: "Nueva carpeta",
    newProjectGroup: "Nueva carpeta en {project}",
    createGroupTitle: "Crear carpeta",
    createGroupDescription:
      "Mantén juntas las conversaciones relacionadas del proyecto.",
    renameGroupAction: "Renombrar carpeta",
    renameGroupTitle: "Renombrar carpeta",
    renameGroupDescription: "Introduce un nombre nuevo para esta carpeta.",
    deleteGroupAction: "Eliminar carpeta",
    deleteGroupTitle: "¿Eliminar la carpeta?",
    deleteGroupDescription:
      "Se eliminará la carpeta «{name}». Sus conversaciones vuelven al proyecto y se conservan.",
    groupNameLabel: "Nombre de la carpeta",
    groupNamePlaceholder: "p. ej., Planificación del producto",
    emptyGroup: "No hay conversaciones en esta carpeta",
    pinned: "Fijadas",
    pinAction: "Fijar conversación",
    unpinAction: "Desfijar conversación",
    moveToGroupAction: "Mover a carpeta",
    removeFromGroupAction: "Quitar de la carpeta",
    renameAction: "Renombrar conversación",
    findAction: "Buscar en la conversación",
    forkAction: "Duplicar conversación",
    forkName: "{name} (copia)",
    exportAction: "Exportar conversación",
    exportSuccess: "Conversación exportada",
    exportFailedTitle: "No se pudo exportar la conversación",
    exportFailedDescription:
      "Elige una ubicación con permiso de escritura para el archivo Markdown e inténtalo de nuevo.",
    renameTitle: "Renombrar conversación",
    renameDescription: "Introduce un nombre nuevo para esta conversación.",
    nameLabel: "Nombre de la conversación",
    deleteAction: "Eliminar conversación",
    deleteTitle: "¿Eliminar la conversación?",
    deleteDescription:
      "«{name}» y sus mensajes se eliminarán de forma permanente.",
  },
  mcp: {
    title: "Servidores MCP",
    description:
      "Conecta herramientas externas mediante el adaptador MCP. Los cambios se aplican a la sesión actual.",
    project: "Proyecto",
    global: "Todos los proyectos",
    name: "Nombre del servidor",
    definition: "Configuración del servidor (JSON)",
    definitionHelp:
      "Usa command y args para un servidor local, o url para un servidor remoto. Aquí puedes añadir otras opciones del adaptador.",
    configured: "Configurados",
    status: {
      connected: "Conectado",
      disabled: "Desactivado",
      needsAuth: "Requiere autorización",
      failed: "Error de conexión",
      cached: "En caché",
      notConnected: "No conectado",
    },
    enabled: "Activar servidor",
    empty: "No hay servidores configurados",
    emptyDescription:
      "Añade un servidor para que el agente pueda usar sus herramientas.",
    add: "Añadir servidor",
    edit: "Editar",
    editTitle: "Editar servidor MCP",
    remove: "Quitar",
    cancel: "Cancelar",
    save: "Guardar",
    refresh: "Actualizar estado",
    saved: "Servidor MCP guardado",
    removed: "Servidor MCP quitado",
    invalidName:
      "Usa letras, números, puntos, guiones bajos o guiones en el nombre del servidor.",
    invalidDefinition: "Introduce un objeto JSON con un comando o una URL.",
    duplicateName: "Ya existe un servidor con este nombre en este ámbito.",
    removeTitle: "¿Quitar el servidor MCP?",
    removeDescription: "¿Quitar {name} de esta configuración?",
  },
  project: {
    cacheLoss: {
      switched: "Has cambiado a {model}. ",
      cost: "Cambiar de modelo en mitad de una conversación larga puede hacer que el próximo mensaje sea mucho más lento y mucho más caro, y que el modelo rinda de forma menos estable.",
      allowance:
        "Cambiar de modelo en mitad de una conversación larga puede hacer que el próximo mensaje sea mucho más lento y consuma mucho más de tu cuota, y que el modelo rinda de forma menos estable.",
      switchBack: "Volver al anterior",
      confirmTitle: "¿Cambiar a {model}?",
      confirmAction: "Cambiar",
    },
    octavoTrial: {
      available:
        "Puedes probar Octavo {plan} durante {days} días. Empiezan con tu primer mensaje. Después tu plan será Free y no se cobrará nada.",
      started:
        "Tu prueba de {plan} ha empezado y termina el {date}. Después tu plan será Free y no se cobrará nada.",
      ending:
        "Tu prueba de {plan} termina el {date}. Has usado el {used} de su cuota. Con Free, la cuota semanal es menor, se pueden ejecutar menos tareas a la vez y solo se incluyen los modelos de Free. No se cobrará nada.",
    },
    octavoUsage: {
      fast: "Tu cuota de Octavo se gasta más rápido de lo que se renueva: ya has usado el {used}.",
      low: "Solo te queda el {left} de tu cuota de Octavo.",
      "used-up": "Has agotado tu cuota de Octavo.",
      subscribe: "Suscribirse",
      buyCredits: "Comprar créditos",
      testModel: {
        fast: "El límite semanal de {model} se gasta más rápido de lo que se renueva: ya has usado el {used}.",
        low: "Solo te queda el {left} del límite de {model}.",
        "used-up":
          "Has agotado el límite de {model}. Los demás modelos siguen funcionando.",
      },
    },
    sideChat: {
      title: "Chat lateral",
      followUpTitle: "Pregunta adicional",
      notSaved: "No se guarda",
      delete: "Eliminar pregunta adicional",
      close: "Cerrar chat lateral",
      readOnlyHint:
        "Pregunta sobre esta conversación. Un chat lateral puede leer archivos y buscar en la web, pero no puede cambiar nada.",
      placeholder: "Escribe una pregunta",
      stop: "Detener",
      send: "Enviar",
      sendFailed: "No se pudo enviar la pregunta",
      deleteFailed: "No se pudo eliminar la pregunta adicional",
      deleteTitle: "¿Eliminar esta pregunta adicional?",
      deleteDescription:
        "La pregunta adicional y sus respuestas se eliminarán de forma permanente, y el pasaje dejará de estar resaltado.",
      deleteConfirm: "Eliminar",
      openFailed: "No se pudo abrir el chat lateral",
      needsConversation: "Envía un mensaje antes de preguntar más",
      waitForMessage: "Espera a que termine la respuesta",
      overlaps: "Este texto ya forma parte de una pregunta adicional",
      discardTitle: "¿Cerrar el chat lateral?",
      discardDescription:
        "Este chat lateral no se guarda. Al cerrarlo se descartan sus preguntas y respuestas.",
      discard: "Cerrar y descartar",
      discardTabTitle: "¿Cerrar esta pestaña?",
      discardTabDescription:
        "Esta conversación tiene un chat lateral sin guardar. Al cerrar la pestaña, sus preguntas y respuestas se eliminarán de forma permanente.",
      discardTab: "Cerrar pestaña",
    },
    choices: { listLabel: "Lo que elegiste" },
    quote: {
      label: "Cita",
      listLabel: "Fragmentos citados",
      remove: "Quitar cita",
      comment: "Comentario",
    },
    selection: {
      label: "Texto seleccionado",
      quote: "Citar",
      followUp: "Preguntar más",
    },
    closeProject: "Cerrar proyecto",
    workbench: {
      toggle: "Mostrar u ocultar el panel de trabajo",
      switchPanel: "Cambiar de panel",
      resize: "Cambiar el tamaño del panel de trabajo",
      resizeCards: "Cambiar el tamaño de las tarjetas",
      addCard: "Añadir tarjeta",
      closeCard: "Cerrar tarjeta",
      beta: "Beta",
      panels: {
        artifacts: "Artefactos",
        tasks: "Procesos en segundo plano",
        preview: "Vista previa",
        files: "Archivos",
        "side-chat": "Chat lateral",
        "live-context": "Contexto en directo",
      },
      liveContext: {
        start: "Iniciar",
        resume: "Reanudar",
        continue: "Seguir capturando",
        pause: "Pausar",
        stop: "Detener",
        sources: "Fuentes",
        language: "Idioma",
        options: "Opciones de captura",
        source: {
          mic: "Micrófono",
          system: "Audio del sistema",
        },
        speaker: {
          mic: "Yo",
          system: "Otros",
        },
        state: {
          preparing: "Preparando…",
          downloading: "Descargando el modelo de voz…",
          listening: "Escuchando",
          connecting: "Conectando…",
          paused: "En pausa",
          stopping: "Deteniendo…",
        },
        engine: {
          label: "Transcribir con",
          octavo: "Octavo",
          octavoNote: "Distingue a los hablantes y reconoce el idioma",
          device: "En este Mac",
          deviceNote: "Gratis, también sin conexión",
          signIn: "Iniciar sesión para usar Octavo",
          fallbackLanguage: "Idioma si este Mac toma el relevo",
        },
        fallback: {
          title: "Ahora transcribe este Mac",
          usage_limit:
            "Has agotado tu uso de Octavo. Por ahora no se distingue a los hablantes.",
          usage_limit_until:
            "Has agotado tu uso de Octavo hasta el {time}. Hasta entonces no se distingue a los hablantes.",
          plan_closed:
            "Tu plan no permite usar Octavo en este momento. Por ahora no se distingue a los hablantes.",
          account:
            "Octavo no está disponible para tu cuenta. Por ahora no se distingue a los hablantes.",
          signed_out:
            "Has cerrado la sesión de Aldine Account. Por ahora no se distingue a los hablantes.",
          unreachable:
            "No se puede conectar con Octavo. Pine sigue intentándolo y volverá por sí solo.",
          unavailable:
            "Octavo no puede transcribir ahora mismo. Por ahora no se distingue a los hablantes.",
        },
        speakers: {
          numbered: "Hablante {n}",
          rename: "Cambiar nombre",
          mergeInto: "Combinar con",
          chipHint: "Haz clic para renombrar o combinar",
          resetName: "Usar «{name}»",
          manage: "Hablantes",
          title: "Hablantes",
          nameOf: "Nombre de {name}",
          segments: "{n} segmento | {n} segmentos",
          mergeLabel: "Combinar {name} con",
          unknown: "Aún no se sabe quién es",
          echo: "Eco del audio del sistema",
        },
        elsewhere: "Otra conversación está capturando contexto en directo.",
        empty: {
          octavo:
            "Transcribe una reunión o clase para esta conversación y distingue a los hablantes. El audio se envía a Octavo para transcribirlo y nunca se guarda.",
          device:
            "Transcribe una reunión o clase en este Mac para esta conversación. Nunca se guarda el audio.",
        },
        systemSilent: {
          title: "Aún no llega audio del sistema",
          description:
            "Si algo se está reproduciendo, permite Pine en Ajustes del Sistema › Privacidad y seguridad › Grabación de pantalla y audio del sistema.",
        },
        languageMismatch: {
          title: "Parece {language}",
          description:
            "El contexto en directo está reconociendo {current}. Al cambiar, la transcripción se conserva y continúa en {language}.",
          action: "Cambiar a {language}",
        },
        transcript: "Transcripción",
        waiting: "Esperando las primeras palabras…",
        waitingPaused: "En pausa. Reanuda para seguir transcribiendo.",
        menu: "Acciones del contexto en directo",
        delete: {
          action: "Eliminar contexto en directo",
          title: "¿Eliminar este contexto en directo?",
          description:
            "La transcripción y los nombres de los hablantes de esta conversación se eliminarán de forma permanente. No se puede deshacer.",
          stopsCapture: "Primero se detiene la captura.",
          confirm: "Eliminar",
          failed: "No se pudo eliminar el contexto en directo",
        },
        level: "Nivel de entrada",
        levelBoth:
          "Nivel de entrada: micrófono en el color del texto, audio del sistema en gris",
        noSession:
          "Abre una conversación para capturar contexto en directo en ella.",
        showElsewhere: "Ver",
        openSettings: "Abrir Ajustes del Sistema",
        translation: {
          toggle: "Traducir al {language}",
          into: "Traducir al",
          sameLanguage:
            "La voz ya está en {language}, así que no se traducirá nada.",
          pending: "Traduciendo",
          error: {
            no_model: {
              title: "No hay ningún modelo para traducir",
              description:
                "Elige un modelo de traducción en directo en Ajustes › Modelos y vuelve a activar la traducción. La transcripción continúa.",
            },
            failed: {
              title: "La traducción no funciona en este momento",
              description:
                "Pine sigue intentándolo. La transcripción continúa.",
            },
          },
        },
        dismiss: "Cerrar",
        error: {
          permission: {
            mic: {
              title: "El acceso al micrófono está desactivado",
              description:
                "Permite Pine en Ajustes del Sistema › Privacidad y seguridad › Micrófono y vuelve a empezar.",
            },
            system: {
              title: "El acceso al audio del sistema está desactivado",
              description:
                "Permite Pine en Ajustes del Sistema › Privacidad y seguridad › Grabación de pantalla y audio del sistema y vuelve a empezar.",
            },
          },
          unsupported_locale: "Este Mac no puede transcribir este idioma",
          assets_failed: "No se pudo descargar el modelo de voz",
          generic: "El contexto en directo tuvo un problema",
        },
        loadFailed: "No se pudo cargar la transcripción",
        actionFailed: "El contexto en directo no responde",
        unavailable: {
          platform: "El contexto en directo requiere macOS 26 o posterior.",
          "helper-missing":
            "Esta versión de Pine no incluye contexto en directo.",
        },
      },
      artifacts: {
        empty:
          "Los archivos que Pine entregue como resultado de esta conversación aparecerán aquí.",
        openFailed: "No se pudo abrir este archivo",
        preview: "Previsualizar en el panel de trabajo",
        versions: {
          menu: "Historial de versiones",
          currentFile: "Archivo actual",
          openFailed: "No se pudo abrir esta versión",
          viewing: "Versión del {time}",
          backToCurrent: "Volver al archivo actual",
          count: "{count} versiones guardadas",
          loadFailed: "No se pudo cargar el historial de versiones",
          empty:
            "No se guardaron versiones de este archivo. Se guardarán a partir de la próxima vez que Pine lo entregue.",
          current: "Actual",
          backup: "Antes de restaurar",
          pruned: "Eliminada para ahorrar espacio",
          tooLarge: "Demasiado grande para guardarla",
          failed: "No guardada",
          compare: "Comparar con el actual",
          compareFailed: "No se pudo comparar esta versión",
          identical: "Esta versión es igual al archivo actual.",
          binary: "Este archivo no se puede comparar como texto.",
          missing: "El archivo ya no existe en esta ruta.",
          diffTooLarge: "Este archivo es demasiado grande para compararlo.",
          modified: "El archivo ha cambiado desde la última entrega.",
          readOnly:
            "Solo se pueden restaurar archivos de una carpeta del proyecto con lectura y escritura.",
          restore: "Restaurar",
          restoreTitle: "¿Restaurar esta versión?",
          restoreDescription:
            "{name} se sustituirá por la versión del {time}. El archivo actual se conserva en el historial, así que puedes deshacerlo.",
          restored: "Versión restaurada",
          restoreFailed: "No se pudo restaurar esta versión",
          saveAs: "Guardar como…",
          saveFailed: "No se pudo guardar esta versión",
          saved: "Se guardó una copia de esta versión",
        },
      },
      preview: {
        empty: "Elige un archivo en Artefactos para previsualizarlo aquí.",
        failed: "No se pudo cargar este archivo",
        unsupported: "Este archivo no se puede previsualizar",
        openInTab: "Abrir en una pestaña",
      },
    },
    todos: {
      heading: "Tareas",
      progress: "{completed}/{total}",
      blockedBy: "después de {ids}",
      statuses: {
        pending: "Pendiente",
        in_progress: "En curso",
        completed: "Completada",
        deleted: "Eliminada",
      },
      dialog: {
        title: "Todas las tareas",
        summaryCompleted: "{completed}/{total} completadas",
        summaryInProgress: "{count} en curso",
        summaryPending: "{count} pendientes",
        emptyTitle: "Aún no hay tareas",
        emptyDescription: "¡Pídele al agente que añada algunas!",
      },
    },
    backgroundTasks: {
      heading: "Procesos en segundo plano",
      running: "{count} en ejecución",
      empty: "No hay procesos en segundo plano",
      stop: "Detener",
      native: "Permisos nativos",
      sandboxed: "Sandbox del proyecto",
      exitCode: "salida {code}",
      stopped: "Se detuvo {name}",
      stopFailed: "No se pudo detener el proceso",
      statuses: {
        running: "En ejecución",
        completed: "Completado",
        failed: "Fallido",
        killed: "Detenido",
      },
      dialog: {
        description: "{status} · {id}",
        duration: "Duración",
        started: "Inicio",
        ended: "Fin",
        permissions: "Permisos",
        timeout: "Tiempo límite",
        timeoutValue: "{seconds} s",
        exitCode: "Código de salida",
        command: "Comando",
        details: "Descripción",
        outputFile: "Archivo de salida",
        error: "Error",
        output: "Salida",
        noOutput: "Aún no hay salida",
        outputTail: "Mostrando las últimas {shown} de {total}",
        outputFailed: "No se pudo leer la salida",
        copyPath: "Copiar ruta",
        pathCopied: "Ruta de salida copiada",
        copyFailed: "No se pudo copiar la ruta",
        gone: "Este proceso ya no está disponible.",
      },
    },
    preferences: "Ajustes del proyecto",
    manageProjects: "Gestionar proyectos",
    version: "Versión {version}",
    skills: "Skills",
    preview: {
      file: "Archivo",
      text: "Texto",
      lines: "{count} líneas",
      pages: "{count} páginas",
      sendToTab: "Enviar a una pestaña…",
      sendSelectionToTab: "Enviar la selección a una pestaña…",
      rendered: "Renderizado",
      invertColors: "Invertir colores",
      zoom: "Zoom",
      zoomValue: "Zoom: {value} %",
      openDefault: "Abrir con la aplicación predeterminada",
      openDefaultFailed:
        "No se pudo abrir el archivo con la aplicación predeterminada",
      selectedContent: "Contenido seleccionado",
      newSession: "Crear sesión",
      noSessionTabs: "No hay pestañas de sesión abiertas",
      sendFailed: "No se pudo adjuntar el archivo a la sesión",
      failedTitle: "No se puede previsualizar el archivo",
      failedDescription:
        "Puede que el archivo se haya movido o eliminado, o que use una codificación o un formato multimedia no admitidos.",
      retry: "Reintentar",
      unsupportedTitle: "Vista previa no disponible",
      unsupportedDescription:
        "Se admiten texto y código, imágenes, audio y vídeo, PDF, documentos de Office, archivos comprimidos, correo electrónico, libros electrónicos, planos CAD, modelos 3D y más.",
      tooLarge:
        "Los archivos de texto de más de 2 MB aún no se pueden previsualizar.",
      documentTooLarge:
        "Los archivos de más de 1 GB aún no se pueden previsualizar.",
      documentControls: "Controles del documento",
      search: "Buscar en el documento",
      searchPrevious: "Coincidencia anterior",
      searchNext: "Coincidencia siguiente",
      searchCount: "{current}/{total}",
      previousPage: "Página anterior",
      nextPage: "Página siguiente",
      page: "Página",
      fitWidth: "Ajustar al ancho",
      play: "Reproducir",
      pause: "Pausar",
      seek: "Posición de reproducción",
      mute: "Silenciar",
      unmute: "Activar sonido",
      media: {
        controls: "Controles del reproductor",
        loop: "Repetir",
        speed: "Velocidad de reproducción",
        volume: "Volumen",
        fullscreen: "Pantalla completa",
        exitFullscreen: "Salir de pantalla completa",
        pictureInPicture: "Imagen en imagen",
        exitPictureInPicture: "Salir de imagen en imagen",
        commentMoment: "Comentar este momento",
        commentSpan: "Comentar {span}",
        commentHint:
          "Arrastra en la línea de tiempo con Mayús o pulsa I y O para marcar un tramo.",
        commentAt: "Comentario en {time}: {comment}",
      },
      rotateLeft: "Girar a la izquierda",
      rotateRight: "Girar a la derecha",
      tableSize: "{rows} filas · {columns} columnas",
      rowNumber: "Número de fila",
      truncatedRows: "Mostrando las primeras {count} filas",
      table: "Tabla",
      fontSamplePlaceholder: "Escribe un texto de ejemplo",
      fontSampleCjk: "天地玄黄 宇宙洪荒 The quick brown fox",
      fontVersion: "Versión {version}",
      fontGlyphs: "{count} glifos",
      copyColor: "Copiar {color}",
      colorCopied: "Se copió {color}",
      colorCopyFailed: "No se pudo copiar el color",
      paletteEmpty: "La paleta no tiene colores",
      layers: "Capas",
      showAllLayers: "Mostrar todas las capas",
      hideAllLayers: "Ocultar todas las capas",
      pianoRoll: "Piano roll",
      midiTempo: "{bpm} BPM",
      midiTracks: "{count} pistas",
      midiNotes: "{count} notas",
      midiTrack: "Pista",
      midiInstrument: "Instrumento",
      midiChannel: "Canal",
      midiNoteCount: "Notas",
      psdUntitledLayer: "Capa sin título",
      midiUntitled: "Pista {index}",
      midiPercussion: "Percusión",
      toggleTrack: "Mostrar u ocultar {name}",
      archiveFilter: "Filtrar archivos",
      archiveChoose: "Elige un archivo para previsualizar",
      archiveLocked: "Este archivo comprimido está cifrado",
      archiveWrongPassword: "La contraseña es incorrecta",
      archivePassword: "Contraseña",
      archiveUnlock: "Abrir",
      sheet: "Hoja",
      sheetFallback: "Hoja {index}",
      geoNoProperties: "Este elemento no tiene propiedades",
      modelFit: "Ajustar a la vista",
      modelDisplay: "Opciones de visualización",
      modelWireframe: "Estructura alámbrica",
      modelGrid: "Cuadrícula",
      modelAxes: "Ejes",
      modelRotate: "Rotación automática",
      modelStats: "{meshes} mallas · {triangles} triángulos",
      modelUnsupported:
        "IFC y Rhino 3DM necesitan un motor de modelado que Pine aún no incluye.",
      modelPoints: "{points} puntos",
      zoomIn: "Acercar",
      zoomOut: "Alejar",
      cadMonochrome: "Monocromo",
      cadExport: "Exportar como imagen",
      cadStats: "{entities} objetos · {layers} capas",
      edaView: "Vista del contenido",
      edaStreams: "Flujos {count}",
      edaStrings: "Texto {count}",
      edaStream: "Flujo",
      edaSize: "Bytes",
      edaText: "Texto",
      edaLayer: "Capa {layer}",
      ebookContents: "Contenido",
      ebookChapterFailed: "No se pudo abrir este capítulo.",
      worksheet: "Hoja de cálculo",
      slideshow: "Presentar",
      pageLabel: "Página {page}",
      typstFailed: "Este documento de Typst no se compila",
      mailView: "Vista del mensaje",
      mailBody: "Mensaje",
      mailHeaders: "Encabezados",
      mailFrom: "De",
      mailTo: "Para",
      mailCc: "Cc",
      mailDate: "Fecha",
      mailEmpty: "Este mensaje no tiene cuerpo",
      mailNoSubject: "(Sin asunto)",
      mailUnknownSender: "Remitente desconocido",
      archiveEmpty: "No se encontraron archivos",
      archiveEmptyDescription:
        "El archivo comprimido está vacío o usa una compresión que Pine no puede leer, como Zstandard.",
      details: {
        title: "Detalles",
        hide: "Ocultar barra lateral",
        type: "Tipo",
        size: "Tamaño",
        modified: "Modificado",
        created: "Creado",
        location: "Ubicación",
        encoding: "Codificación",
        lines: "Líneas",
        dimensions: "Dimensiones",
        duration: "Duración",
        pages: "Páginas",
        rows: "Filas",
        columns: "Columnas",
        yes: "Sí",
        no: "No",
        properties: {
          title: "Título",
          subject: "Asunto",
          author: "Autor",
          lastModifiedBy: "Modificado por última vez por",
          application: "Aplicación",
          producer: "Productor",
          keywords: "Palabras clave",
          documentCreated: "Documento creado",
          documentModified: "Documento modificado",
          published: "Publicado",
          publisher: "Editorial",
          identifier: "Identificador",
          language: "Idioma",
          version: "Versión del formato",
          words: "Palabras",
          characters: "Caracteres",
          paragraphs: "Párrafos",
          slides: "Diapositivas",
          sheets: "Hojas",
          chapters: "Capítulos",
          tables: "Tablas",
          layers: "Capas",
          colorMode: "Modo de color",
          bitDepth: "Profundidad de bits",
          resolution: "Resolución",
          frames: "Fotogramas",
          camera: "Cámara",
          taken: "Tomada",
          codec: "Códec",
          frameRate: "Velocidad de fotogramas",
          sampleRate: "Frecuencia de muestreo",
          channels: "Canales",
          bitrate: "Tasa de bits",
          artist: "Artista",
          album: "Álbum",
          from: "De",
          to: "Para",
          cc: "CC",
          sent: "Enviado",
          attachments: "Adjuntos",
          delimiter: "Delimitador",
          lineEndings: "Finales de línea",
          syntax: "Sintaxis",
          entries: "Entradas",
          topics: "Temas",
          encrypted: "Cifrado",
          fontFamily: "Familia tipográfica",
          fontStyle: "Estilo",
          glyphs: "Glifos",
          features: "Entidades",
          geometry: "Geometría",
          vertices: "Vértices",
          meshes: "Mallas",
          materials: "Materiales",
          tracks: "Pistas",
          tempo: "Tempo",
          timeSignature: "Compás",
          colors: "Colores",
          units: "Unidades",
          entities: "Entidades de dibujo",
          uncompressedSize: "Tamaño descomprimido",
          comment: "Comentario",
        },
      },
      annotations: {
        comment: "Comentar",
        placeholder: "Añade un comentario…",
        cancel: "Cancelar",
        title: "Comentarios",
        empty: "Aún no hay comentarios",
        emptyDescription:
          "Los comentarios que añadas en la vista previa aparecen aquí.",
        send: "Enviar {count} comentario | Enviar {count} comentarios",
        clearAll: "Borrar todo",
        clearTitle: "¿Borrar todos los comentarios?",
        clearDescription:
          "Se eliminará {count} comentario de este archivo. | Se eliminarán {count} comentarios de este archivo.",
        clearConfirm: "Borrar",
        edit: "Editar",
        delete: "Eliminar",
        save: "Guardar",
        orphaned: "El texto original cambió",
        fileChanged: "El archivo cambió",
        line: "Línea {line}",
        lines: "Líneas {start}–{end}",
        sourceView: "Vista de código",
        renderedView: "Vista renderizada",
        page: "Página {number}",
        slide: "Diapositiva {number}",
        area: "Área",
        regionPercent:
          "Área: {x} % desde la izquierda, {y} % desde arriba, {width} % de ancho, {height} % de alto",
        regionOfSize: "{area} (total: {width} × {height} {unit})",
        emptyArea: "Enmarca lo que debe cambiar y añade un comentario.",
        emptyAreaOrText:
          "Enmarca lo que debe cambiar, o selecciona texto, y añade un comentario.",
        commentOnArea: "Comentar un área",
        drawHint: "Arrastra para enmarcar un área",
        limit: "Un archivo admite hasta {max} comentarios.",
      },
    },
    contentTabs: {
      emptyTitle: "No hay pestañas abiertas",
      emptyDescription:
        "Selecciona un archivo en la barra lateral para previsualizarlo, o inicia una sesión nueva.",
      newSession: "Nueva sesión",
      addTab: "Añadir pestaña de sesión",
      moreActions: "Más acciones",
      closeTab: "Cerrar {name}",
      switchTab: "Cambiar de pestaña",
      switchComputer: "Cambiar de ordenador",
      tabListLabel: "Contenido abierto",
      shortcuts: {
        newTab: "Nueva pestaña",
        closeTab: "Cerrar pestaña",
        newWindow: "Nueva ventana",
        toggleSidebar: "Mostrar u ocultar la barra lateral izquierda",
      },
    },
    composer: {
      sendTo: "Enviar a {name}",
      sendToLabel: "Elige el proyecto de esta sesión",
      chooseProjectLabel: "Proyectos",
      chooseProjectPlaceholder: "Escribe el nombre de un proyecto…",
      chooseProjectHint: "elegir",
      skipProjectHint: "cerrar",
      noProjectMatches: "No hay proyectos que coincidan",
      commands: {
        label: "Comandos",
        mode: "Modo de aprobación",
        run: "ejecutar",
        complete: "completar",
        noOptions: "No hay opciones que coincidan",
        needsConversation: "disponible tras el primer mensaje",
        whileRunning: "disponible cuando termine la respuesta",
        notRunning: "no hay ninguna respuesta en curso",
        noEffort: "no ajustable en este modelo",
        text: {
          compact: "en qué debe centrarse el resumen",
          rename: "el nuevo nombre",
          side: "una pregunta para hacer al momento",
          new: "el primer mensaje de la nueva sesión",
          search: "qué buscar",
          orchestrator: "un mensaje para el Director",
        },
        groups: {
          session: "Sesión",
          message: "Mensaje",
          pine: "Pine",
        },
      },
      label: "Mensaje de la sesión",
      placeholder: "Describe una tarea o aclara lo que necesitas…",
      draftPlaceholder:
        "Describe una tarea o escribe {'@'} para elegir un proyecto",
      steeringPlaceholder: "Añade requisitos o cambia de rumbo…",
      optimizePrompt: "Optimizar prompt",
      optimizingPrompt: "Optimizando…",
      optimizePromptFailed: "No se pudo optimizar el prompt",
      optimizePromptFailedDescription:
        "Revisa el modelo de optimización de prompts en Ajustes › Modelos e inténtalo de nuevo.",
      undoPromptOptimization: "Deshacer optimización",
      acceptReplySuggestion: "Pulsa Tab o → para usar la sugerencia",
      useReplySuggestion: "Usar sugerencia",
      addAttachment: "Añadir adjunto",
      addFile: "Añadir archivo",
      addFolder: "Añadir carpeta",
      addSession: "Conversación",
      addProject: "Proyecto",
      projectAttachment: "Proyecto",
      attachProjectTitle: "Añadir un proyecto",
      attachProjectDescription:
        "El agente también puede trabajar en sus carpetas, con el mismo acceso que en ese proyecto.",
      noOtherProjects: "No hay ningún otro proyecto que añadir.",
      folderAttachment: "Carpeta",
      sessionAttachment: "Conversación",
      untitledSessionAttachment: "Conversación sin título",
      attachmentLines: "Líneas {startLine}–{endLine}",
      openAttachment: "Abrir el adjunto {name}",
      attachmentOpenFailed:
        "No se pudo abrir el adjunto con la aplicación predeterminada del sistema",
      removeAttachment: "Quitar el adjunto {name}",
      contextSelection: "Seleccionado «{text}»",
      authoring: {
        skill: "Creando una habilidad con Pine",
        automation: "Creando una automatización con Pine",
        mcp: "Gestionando servidores MCP con Pine",
        remove: "Empezar una conversación normal",
      },
      folderGrants: {
        label: "Carpetas abiertas a esta conversación",
        revoke: "Retirar el acceso a {path}",
        revokeFailed: "No se pudo retirar el acceso a la carpeta",
      },
      contextCapturing: "Capturando la app en la que estabas…",
      contextRemove: "para quitar",
      contextRemoveButton: "Quitar contexto",
      attachmentPickerFailed:
        "No se pudieron abrir o inspeccionar los elementos seleccionados",
      attachmentDropFailed: "No se pudieron inspeccionar los adjuntos soltados",
      attachmentPasteFailed:
        "No se pudo guardar el texto, la imagen o el archivo pegado",
      sessionAttachmentFailed:
        "No se pudo adjuntar la conversación seleccionada",
      dropAttachmentsTitle: "Suelta para añadir adjuntos",
      dropAttachmentsDescription:
        "Puedes añadir varios archivos o carpetas a la vez",
      send: "Enviar mensaje",
      steer: "Reorientar la respuesta",
      stop: "Detener la respuesta",
      sendWithoutScrolling: "Enviar sin desplazarse al final",
      sendInBackground: "Enviar en segundo plano",
      dictate: "Dictar",
      stopDictation: "Detener el dictado",
      dictationPreparing: "Preparando…",
      dictationListening: "Escuchando…",
      dictationFinishing: "Escribiendo las últimas palabras…",
      dictationFailed: "No se pudo completar el dictado",
      steerWithoutScrolling: "Reorientar sin desplazarse al final",
      withdrawSteering: "Retirar el mensaje en cola",
      withdrawSteeringFailed: "No se pudo retirar el mensaje en cola",
      withdrawSteeringLabel: "Retirar",
      titleSuggestion: "¿Cambiar el nombre de esta sesión a «{title}»?",
      titleSuggestionHint:
        "Pusiste tú el nombre de esta sesión, así que Pine pregunta antes de cambiar su título.",
      titleSuggestionAccept: "Cambiar nombre",
      titleSuggestionDismiss: "Ahora no",
      titleSuggestionNever: "No volver a sugerir",
      titleSuggestionFailed: "No se pudo actualizar el título de la sesión",
      sendSteeringNow: "Enviar ahora el mensaje en cola",
      sendSteeringNowLabel: "Enviar ahora",
      sendSteeringNowFailed: "No se pudo enviar el mensaje en cola",
      sendAllSteeringNowFailed: "No se pudieron enviar los mensajes en cola",
      model: "Modelo",
      selectModel: "Elegir modelo",
      reasoningEffort: "Nivel de razonamiento",
      approval: {
        askForPermissionLabel: "Revisar yo",
        askForPermission:
          "Pide confirmación para las operaciones no autorizadas fuera del espacio de trabajo.",
        agentDecidesLabel: "Aprobar automáticamente",
        agentDecides:
          "Equilibra autonomía y control; pregunta de forma selectiva.",
        autonomousLabel: "Trabajo autónomo",
        autonomous: "Maximiza la autonomía y nunca se detiene a preguntar.",
        yoloLabel: "YOLO",
        yolo: "Elimina todas las restricciones de permisos. No recomendado.",
        yoloConfirmTitle: "¿Activar «YOLO»?",
        yoloConfirmDescription:
          "Aunque los modelos de lenguaje actuales han mejorado mucho, su resultado aún puede ser impredecible. Al activar esta opción aceptas la responsabilidad por la pérdida irreversible de datos y otros posibles riesgos.",
        yoloConfirmAction: "Activar",
        yoloDontShowAgain: "No volver a mostrar",
        yoloHint:
          "YOLO está activado. Elimina todas las restricciones de permisos, lo que puede causar una pérdida de datos irreversible.",
      },
      contextUsage: {
        label: "Uso del contexto",
        usedTokens: "Tokens usados",
        contextWindow: "Ventana de contexto",
        utilization: "Utilización",
        cost: "Coste de la conversación",
        cacheHitRate: "Tasa de aciertos de caché",
        responseSpeed: "Velocidad de respuesta",
        peak: "Punta",
        peakDescription: "DeepSeek cobra el doble a esta hora del día.",
        cacheExpired: "Caché caducada",
        cacheExpiredIdle:
          "La conversación ha estado inactiva un rato, así que el modelo tiene que volver a procesarla entera. El próximo mensaje puede ser más lento y consumir más cuota.",
        cacheExpiredSwitchedAllowance:
          "El nuevo modelo tiene que procesar primero toda la conversación. El próximo mensaje puede ser más lento y consumir más cuota.",
        cacheExpiredSwitchedCost:
          "El nuevo modelo tiene que procesar primero toda la conversación. El próximo mensaje puede ser más lento y costar más.",
        cacheExpiredLevelAllowance:
          "El nivel de razonamiento ha cambiado, así que es posible que el modelo tenga que procesar de nuevo toda la conversación. El próximo mensaje puede ser más lento y consumir más cuota.",
        cacheExpiredLevelCost:
          "El nivel de razonamiento ha cambiado, así que es posible que el modelo tenga que procesar de nuevo toda la conversación. El próximo mensaje puede ser más lento y costar más.",
        unknown: "Desconocido",
        compactNow: "Compactar el contexto ahora",
        compacting: "Compactando…",
        costLimit: "Límite de coste de la sesión",
        limitReachedTitle: "Límite de coste alcanzado",
        limitReachedDescription:
          "Esta sesión gastó {cost}, alcanzó su límite de {limit} y se detuvo.",
        limitReachedPrompt:
          "Esta sesión alcanzó su límite de coste. Aumenta o quita el límite para continuar.",
      },
    },
    approvalReasons: {
      failures: {
        noApprovalModel: "No hay ningún modelo de aprobación configurado.",
        noResponse: "El modelo revisor no devolvió ninguna respuesta.",
        noRuling: "El modelo revisor no envió ninguna decisión.",
        malformedRulings:
          "Las decisiones del modelo revisor tenían un formato incorrecto.",
        rulingCountMismatch:
          "El modelo revisor no devolvió una decisión por cada llamada de herramienta.",
        streamFailed: "Falló el flujo del modelo revisor.",
        omittedCall:
          "El modelo revisor omitió esta llamada de herramienta en sus decisiones.",
      },
      autoReviewUnavailable: "Revisión automática no disponible: {detail}",
      autoReviewerDenied: "La revisión automática rechazó esta llamada.",
      escalationLimit:
        "Demasiadas escalaciones en este turno; el agente debe revisar la acción y su justificación antes de reintentar.",
      authorizationUnclear:
        "La justificación aún no demuestra autorización para esta llamada; el agente debe explicar la necesidad y el alcance exactos antes de reintentar.",
    },
    approvalRequest: {
      autoApprovalFailed: "Falló la aprobación automática",
      autoApprovalFallback:
        "Falló la aprobación automática. Revísalo manualmente.",
      title: "Se requiere aprobación",
      triggerPreExecution:
        "Pine solicita confirmación antes de ejecutar esta operación.",
      triggerSandboxDenied:
        "El sandbox bloqueó esta operación. Si la apruebas, se vuelve a ejecutar fuera del sandbox.",
      triggerAuthorizeDenied:
        "Esta operación accede a una ruta fuera de las carpetas compartidas con Pine. Si la apruebas, se ejecuta sin tener en cuenta los permisos de carpeta.",
      triggerDestructivePattern:
        "Esta operación coincide con un patrón de comando destructivo. Revísala antes de ejecutarla.",
      triggerPrivilegedExecution:
        "Esta operación solicita una ejecución nativa fuera del sandbox de proyecto de Pine.",
      triggerLongContextActivation:
        "Pine quiere activar nuevas herramientas. Confírmalo antes de continuar.",
      explanationLoading:
        "El modelo de aprobación está describiendo esta operación…",
      risks: "Riesgos",
      details: "Detalles técnicos",
      explainedBy: "Explicado por el modelo de aprobación",
      explanationCaveat:
        "Así interpreta la solicitud el modelo de aprobación. Lo que se ejecuta son los parámetros originales de «Detalles técnicos».",
      detailsReason: "Por qué pregunta Pine",
      detailsDescription: "Descripción del agente",
      detailsParameters: "Parámetros originales",
      mcp: {
        titleAdd: "Pine quiere añadir el servidor MCP «{name}».",
        titleUpdate: "Pine quiere modificar el servidor MCP «{name}».",
        titleRename:
          "Pine quiere modificar el servidor MCP «{previousName}» y renombrarlo a «{name}».",
        titleEnable: "Pine quiere volver a activar el servidor MCP «{name}».",
        intro:
          "Una vez aprobado, el agente podrá usar sus herramientas a partir del siguiente mensaje.",
        runs: "Se ejecuta en este equipo",
        runsNote: "Con tus permisos, fuera del sandbox de Pine.",
        connects: "Se conecta a",
        scope: "Disponible en",
        scopeGlobal: "Todos los proyectos",
        scopeProject: "Solo este proyecto",
        credentials: "Credenciales que recibe",
        credentialsNote: "Los valores están ocultos.",
        definition: "Definición del servidor",
      },
      liveContext: {
        title:
          "Pine quiere iniciar el contexto en directo en esta conversación.",
        intro: {
          octavo:
            "Envía lo que oye a Octavo para transcribirlo y el agente puede leer la transcripción. El audio nunca se guarda.",
          device:
            "Transcribe lo que oye en este Mac y el agente puede leer la transcripción. El audio nunca se guarda.",
        },
        note: "Puedes pausarlo o detenerlo en cualquier momento desde la tarjeta de contexto en directo.",
      },
      folderAccess: {
        title:
          "Pine pide usar carpetas de fuera del proyecto en esta conversación.",
        note: "Solo se aplica a esta conversación. Las carpetas aparecen después encima del cuadro de texto, donde puedes retirar cada una.",
        include: "Permitir el acceso a {path}",
        access: "Permisos de acceso a {path}",
        allow: "Permitir en esta conversación",
        addToProject: "Añadir al proyecto",
        addFailed: "Las carpetas no se añadieron al proyecto",
        addFailedDescription:
          "Puede que otra conversación del proyecto esté trabajando o que una carpeta se solape con otra del proyecto. Aún puedes permitirlas en esta conversación.",
      },
      detailsReviewerNotes: "Notas de la revisión",
      approve: "Aprobar",
      reject: "Rechazar",
      activateNow: "Activar ahora",
      compactFirst: "Comprimir y continuar",
      abortActivation: "Detener",
      activationTools: {
        activate_computer_use:
          "Uso del ordenador: permite a Pine ver tu pantalla y manejar tus aplicaciones.",
        activate_skill_authoring:
          "Creación de Skills: permite a Pine crear y editar Skills.",
        activate_automation_authoring:
          "Creación de automatizaciones: permite a Pine crear y editar automatizaciones.",
        activate_mcp_authoring:
          "Gestión de MCP: permite a Pine añadir, modificar y eliminar servidores MCP.",
        activate_media_generation:
          "Generación de medios: permite a Pine generar imágenes y vídeos.",
      },
      activationWhy:
        "Este modelo no admite añadir herramientas a mitad de una conversación. Activarlas cambia el inicio de la solicitud, por lo que el contexto que el proveedor tiene en caché (aprox. {tokens}) dejará de servir.",
      activationNowEffect:
        "Activar ahora: en este turno se reprocesa todo el contexto a precio completo, así que la respuesta es más lenta y cara. Después la caché vuelve a funcionar con normalidad.",
      activationCompactEffect:
        "Comprimir y continuar: primero se resume la conversación y después se activan las herramientas. La compresión reutiliza el contexto en caché, por lo que suele costar mucho menos que reprocesarlo, y los turnos posteriores son más cortos y baratos. Pueden omitirse detalles iniciales.",
      guide: "Rechazar con indicaciones",
    },
    questionnaireRequest: {
      progress: "Pregunta {current} de {total}",
      customAnswer: "Escribe algo…",
      required: "Elige una respuesta para continuar.",
      previous: "Anterior",
      next: "Siguiente",
      cancel: "Cancelar",
      submit: "Enviar",
    },
    transcript: {
      search: {
        placeholder: "Buscar en la conversación",
        results: "Resultados de la búsqueda",
        noResults: "No hay coincidencias",
        loading: "Buscando en mensajes anteriores",
        you: "Tú",
        pine: "Pine",
      },
      deleteMessage: "Eliminar mensaje",
      confirmDeleteMessage: "Confirmar",
      deleteMessageFailed: "No se pudo eliminar el mensaje",
      copyMessage: "Copiar mensaje",
      copyMessageFailed: "No se pudo copiar el mensaje",
      editMessage: "Editar mensaje",
      retry: "Reintentar",
      retryFailed: "No se pudo reintentar",
      editMessageFailed: "No se pudo reenviar el mensaje editado",
      editMessageLabel: "Mensaje editado",
      sendEditedMessage: "Enviar",
      error: "Error",
      stopped: "Detenido",
      busyError: {
        retrying: "El servicio del modelo está muy ocupado. Reintentando…",
        retryingCount:
          "El servicio del modelo está muy ocupado. Reintentando ({attempt} de {max})…",
      },
      networkError: {
        retrying: "Problema de red. Reintentando…",
        retryingCount: "Problema de red. Reintentando ({attempt} de {max})…",
        failed:
          "Se perdió la conexión y no se pudo completar esta respuesta. Comprueba tu red e inténtalo de nuevo.",
        failedAfterRetries:
          "Se perdió la conexión y no se recuperó tras {retries} reintentos. Comprueba tu red e inténtalo de nuevo.",
      },
      queuedSubSession: {
        status: "Esta subsesión está esperando su turno.",
        hint: "Tu plan de Octavo ya ejecuta a la vez todas las subsesiones que permite. Esta empezará sola cuando termine otra.",
      },
      queuedRequest: {
        status: "Esta respuesta está esperando su turno.",
        hint: "Tu plan de Octavo ya ejecuta a la vez todas las solicitudes que permite. Esta continuará sola cuando termine otra.",
      },
      awaitingResponse: {
        status: "Pine sigue esperando la respuesta del proveedor del modelo.",
        hint: "Si este mensaje no desaparece tras varias decenas de segundos, comprueba tu conexión de red y la disponibilidad del proveedor del modelo.",
      },
      emptyDescription: "Pregunta, delega una tarea o sigue una idea",
      emptyTitle: "Atrévete con lo imposible",
      loadHistory: "Cargar mensajes anteriores",
      loadingHistory: "Cargando",
      scrollToBottom: "Desplazarse hasta abajo",
      outline: "Esquema de la conversación",
      outlineAttachments: "[Adjunto]",
      outlineInteractive: "[Contenido interactivo]",
      outlineEmpty: "Tus turnos aparecerán aquí después de enviar un mensaje.",
      thinking: "Razonamiento",
      thinkingActive: "Pensando ({duration})",
      thinkingComplete: "Pensó durante {duration}",
      thinkingCompleteWithoutDuration: "Pensó",
      workBlock: {
        failed: "Error",
        steps: "Realizó {count} pasos",
        thinking: "Pensando",
        writing: "Escribiendo",
        preparing: "Preparando una llamada de herramienta",
        working: "Trabajando",
        done: "Listo",
        thinkingDialogDescription:
          "El razonamiento completo del modelo en este paso",
      },
      thinkingDuration: {
        minutes: "{minutes} min {seconds} s",
        seconds: "{value} s",
      },
      sessionNotice: {
        finished: "Subsesión {name} terminada",
        failed: "La subsesión {name} falló",
        awaitingApproval: "La subsesión {name} espera tu aprobación",
        stopped: "Detuviste la subsesión {name}",
        untitled: "Sin título",
      },
      relay: {
        startedBy: "Iniciada por {name}",
        from: "De {name}",
      },
      backgroundTask: {
        completed: "El proceso en segundo plano {name} se completó",
        failed: "El proceso en segundo plano {name} falló",
        killed: "El proceso en segundo plano {name} se detuvo",
        running: "El proceso en segundo plano {name} se está ejecutando",
      },
      compaction: {
        running: "Compactando el contexto",
        complete: "Contexto compactado",
        error: "Falló la compactación del contexto",
        aborted: "Se canceló la compactación del contexto",
      },
      toolSteps: {
        bash: {
          active: "Ejecutando {count} comandos",
          complete: "Ejecutó {count} comandos",
        },
        browser: {
          active: "Usando {count} acciones del navegador",
          complete: "Usó {count} acciones del navegador",
        },
        computer: {
          active: "Usando {count} acciones del ordenador",
          complete: "Usó {count} acciones del ordenador",
        },
        edit: {
          active: "Editando {count} archivos",
          complete: "Editó {count} archivos",
        },
        generic: {
          active: "Usando {count} herramientas",
          complete: "Usó {count} herramientas",
        },
        read: {
          active: "Leyendo {count} archivos",
          complete: "Leyó {count} archivos",
        },
        readMedia: {
          active: "Leyendo {count} archivos multimedia",
          complete: "Leyó {count} archivos multimedia",
        },
        fileSearch: {
          active: "Buscando archivos {count} veces",
          complete: "Buscó archivos {count} veces",
        },
        search: {
          active: "Buscando {count} veces",
          complete: "Buscó {count} veces",
        },
        recall: {
          active: "Buscando en el historial {count} veces",
          complete: "Buscó en el historial {count} veces",
        },
        fetch: {
          active: "Obteniendo {count} páginas web",
          complete: "Obtuvo {count} páginas web",
        },
        media: {
          active: "Generando {count} imágenes",
          complete: "Generó {count} imágenes",
        },
        mcp: {
          active: "Ejecutando {count} operaciones MCP",
          complete: "Ejecutó {count} operaciones MCP",
        },
        presentFile: {
          active: "Presentando {count} archivos",
          complete: "Presentó {count} archivos",
        },
        submitArtifact: {
          active: "Entregando artefactos {count} veces",
          complete: "Entregó artefactos {count} veces",
        },
        workbenchState: {
          active: "Comprobando el estado del panel de trabajo",
          complete: "Comprobó el estado del panel de trabajo",
        },
        workbench: {
          active: "Organizando el panel de trabajo",
          complete: "Organizó el panel de trabajo",
        },
        automation: {
          active: "Ejecutando {count} acciones de automatización",
          complete: "Se ejecutaron {count} acciones de automatización",
        },
        model: {
          active: "Consultando modelos {count} veces",
          complete: "Se consultaron modelos {count} veces",
        },
        datetime: {
          active: "Consultando la hora {count} veces",
          complete: "Hora consultada {count} veces",
        },
        orchestrator: {
          active: "Consultando Pine {count} veces",
          complete: "Pine consultado {count} veces",
        },
        liveContext: {
          active: "Usando el contexto en directo {count} veces",
          complete: "Contexto en directo usado {count} veces",
        },
        memory: {
          active: "Usando la memoria {count} veces",
          complete: "Se usó la memoria {count} veces",
        },
        mcpConfig: {
          active: "Configurando servidores MCP {count} veces",
          complete: "Se configuraron servidores MCP {count} veces",
        },
        project: {
          active: "Ejecutando {count} acciones del proyecto",
          complete: "Ejecutó {count} acciones del proyecto",
        },
        session: {
          active: "Ejecutando {count} acciones de sesión",
          complete: "Ejecutó {count} acciones de sesión",
        },
        background: {
          active: "Gestionando {count} procesos en segundo plano",
          complete: "Gestionó {count} procesos en segundo plano",
        },
        todo: {
          active: "Actualizando las tareas {count} veces",
          complete: "Actualizó las tareas {count} veces",
        },
        write: {
          active: "Escribiendo {count} archivos",
          complete: "Escribió {count} archivos",
        },
        skill: {
          active: "Procesando {count} Skills",
          complete: "Procesó {count} Skills",
        },
      },
      automationRun: {
        started: "Ejecución de automatización",
      },
      toolKinds: {
        bash: "ejecución de comandos",
        browser: "acción del navegador",
        computer: "acción del ordenador",
        edit: "edición",
        generic: "herramienta",
        media: "generación de imágenes",
        mcp: "operación MCP",
        read: "lectura",
        readMedia: "lectura multimedia",
        search: "búsqueda",
        fileSearch: "búsqueda de archivos",
        recall: "búsqueda en el historial",
        fetch: "obtención web",
        presentFile: "presentación de archivo",
        submitArtifact: "entrega de artefactos",
        workbench: "cambio del panel de trabajo",
        workbenchState: "estado del panel de trabajo",
        automation: "acción de automatización",
        model: "consulta de modelos",
        datetime: "fecha y hora",
        orchestrator: "acción del Director",
        liveContext: "contexto en directo",
        mcpConfig: "Configuración de MCP",
        memory: "memoria",
        project: "acción del proyecto",
        session: "acción de sesión",
        background: "proceso en segundo plano",
        todo: "tareas",
        skill: "Skill",
        write: "escritura",
      },
      toolParams: {
        invalidUrl: "URL no válida",
        searchDomainTypeSuffix: "{value}",
        searchTypes: {
          web: "web",
          news: "noticias",
          researchPaper: "artículos científicos",
        },
        searchRecency: "últimos {value}",
        searchRecencyUnits: {
          days: "{count} d",
          hours: "{count} h",
          minutes: "{count} min",
        },
        searchIncludedDomain: "sitio {value}",
        searchMoreSites: "{count} sitios más",
        searchPage: "página {value}",
        fetchMoreUrls: "y {count} páginas web más",
        fetchHighlights: "destacados: {value}",
      },
      toolDetails: {
        reviewHistory: "Historial de revisión",
        noReviewModel: "Modelo de aprobación no disponible",
        reviewKinds: {
          decisions: "Filtrado de Decisions",
          model: "Modelo de aprobación",
        },
        reviewOutcomes: {
          allow: "Permitido",
          deny: "Denegado",
          needs_user: "Requiere confirmación del usuario",
          fallback: "Enviado al modelo de revisión",
          error: "Error de revisión",
        },
        reviewReasons: {
          decisionsAllow:
            "La evaluación previa de Decisions clasificó esta acción como autorizada y permitida.",
          decisionsNeedsUser:
            "La evaluación previa de Decisions pide que confirmes la autorización y los riesgos de esta acción.",
          decisionsModelReview:
            "Decisions solicitó una revisión detallada por el modelo.",
          decisionsNoAnswer:
            "Decisions no devolvió una respuesta válida para esta llamada a la herramienta.",
          decisionsNoApiKey:
            "No hay ninguna clave de API de OpenRouter disponible para la evaluación previa de Decisions.",
        },
        title: "Detalles de la llamada a la herramienta",
        description:
          "Consulta el estado, los parámetros y el resultado de esta llamada a la herramienta.",
        status: "Estado de ejecución",
        approval: "Estado de aprobación",
        tool: "Herramienta",
        callId: "ID de la llamada",
        duration: "Duración",
        durationMilliseconds: "{value} ms",
        durationSeconds: "{value} s",
        submittedFiles: "Archivos entregados",
        parameters: "Parámetros del LLM",
        result: "Resultado de la herramienta",
        rejectionReason: "Motivo del rechazo",
        noParameters: "Sin parámetros",
        noResult: "Aún no hay resultado",
        editHunk: "Edición {count}",
        webPage: "Página",
        webSnippet: "Fragmento",
        question: "Pregunta",
        answer: "Respuesta",
        file: "Archivo",
        line: "Línea",
        match: "Coincidencia",
        moreResults:
          "Hay más resultados; el agente puede continuar desde donde terminó la búsqueda.",
        format: "Formato",
        kind: "Tipo",
        imageResult: "Resultado de imagen",
        multipleChoice: "Opción múltiple",
        embeddedImage: "Imagen incrustada",
        statuses: {
          pending: "Pendiente",
          running: "En ejecución",
          complete: "Completada",
          error: "Fallida",
          reviewing: "Aprobación automática en curso",
          awaitingApproval: "Pendiente de aprobación del usuario",
          autoApprovalDenied: "Denegada por la aprobación automática",
          userApprovalDenied: "Denegada por el usuario",
          stopped: "Detenida",
          sandboxDenied: "Denegada por el sandbox",
        },
        approvals: {
          awaitingApproval: "Pendiente de aprobación del usuario",
          autoApproved: "Aprobada automáticamente",
          autoDenied: "Denegada automáticamente",
          userApproved: "Aprobada por el usuario",
          userDenied: "Denegada por el usuario",
          sandboxDenied: "Denegada por el sandbox",
        },
      },
      tools: {
        operationSeparator: ": ",
        activateComputerUse: {
          complete: "Activó el uso del ordenador",
          error: "No se pudo activar el uso del ordenador",
          running: "Activando el uso del ordenador",
          awaiting:
            "Esperando tu elección antes de activar el uso del ordenador",
          denied: "Uso del ordenador no activado",
        },
        activatePineOps: {
          complete: "Activó las operaciones de Pine",
          error: "No se pudieron activar las operaciones de Pine",
          running: "Activando las operaciones de Pine",
        },
        questionnaire: {
          complete: "Recibió respuestas a {count} preguntas",
          error: "No se pudieron preparar las preguntas",
          running: "Preparando algunas preguntas",
        },
        presentFile: {
          complete: "Presentó ",
          error: "No se pudo presentar ",
          running: "Presentando ",
        },
        submitArtifact: {
          complete: "Entregó {count} archivos ",
          completeOne: "Entregó ",
          error: "No se pudo entregar ",
          partial: "Entregó {count} de {total} archivos ",
          partialOne: "Entregó 1 de {total} archivos ",
          running: "Entregando {count} archivos ",
          runningOne: "Entregando ",
        },
        workbench: {
          state: {
            complete: "Comprobó el estado del panel de trabajo",
            error: "No se pudo comprobar el estado del panel de trabajo",
            running: "Comprobando el estado del panel de trabajo",
          },
          open: {
            complete: "Mostró {panel} en el panel de trabajo",
            error: "No se pudo mostrar {panel} en el panel de trabajo",
            running: "Mostrando {panel} en el panel de trabajo",
          },
          closeCard: {
            complete: "Cerró la tarjeta {panel}",
            error: "No se pudo cerrar la tarjeta {panel}",
            running: "Cerrando la tarjeta {panel}",
          },
          close: {
            complete: "Cerró el panel de trabajo",
            error: "No se pudo cerrar el panel de trabajo",
            running: "Cerrando el panel de trabajo",
          },
          arrange: {
            complete:
              "Organizó el panel de trabajo: {top} arriba y {bottom} abajo",
            completeSingle:
              "Organizó el panel de trabajo para mostrar solo {panel}",
            error: "No se pudo organizar el panel de trabajo",
            running: "Organizando el panel de trabajo",
          },
          guide: {
            complete: "Se abrió la guía «{guide}»",
            error: "No se pudo abrir la guía «{guide}»",
            running: "Abriendo la guía «{guide}»",
          },
          guideUnknown: {
            complete: "Se abrió una guía",
            error: "No se pudo abrir una guía",
            running: "Abriendo una guía",
          },
        },
        automation: {
          activate: {
            running: "Cargando herramientas de automatización",
            complete: "Herramientas de automatización cargadas",
            error: "No se pudieron cargar las herramientas de automatización",
          },
          list: {
            running: "Listando automatizaciones",
            complete: "Automatizaciones listadas",
            error: "No se pudieron listar las automatizaciones",
          },
          get: {
            running: "Leyendo la automatización ",
            complete: "Automatización leída: ",
            error: "No se pudo leer la automatización ",
          },
          check: {
            running: "Comprobando la automatización ",
            complete: "Automatización comprobada: ",
            error: "No se pudo comprobar la automatización ",
          },
          create: {
            running: "Creando la automatización ",
            complete: "Automatización creada: ",
            error: "No se pudo crear la automatización ",
          },
          update: {
            running: "Actualizando la automatización ",
            complete: "Automatización actualizada: ",
            error: "No se pudo actualizar la automatización ",
          },
          pause: {
            running: "Pausando la automatización ",
            complete: "Automatización pausada: ",
            error: "No se pudo pausar la automatización ",
          },
          resume: {
            running: "Reanudando la automatización ",
            complete: "Automatización reanudada: ",
            error: "No se pudo reanudar la automatización ",
          },
          runNow: {
            running: "Iniciando la automatización ",
            complete: "Automatización iniciada: ",
            error: "No se pudo iniciar la automatización ",
          },
          delete: {
            running: "Eliminando la automatización ",
            complete: "Automatización eliminada: ",
            error: "No se pudo eliminar la automatización ",
          },
          report: {
            running: "Informando del resultado de la ejecución",
            complete: "Se informó de novedades: ",
            nothing: "Se informó de que no hay novedades: ",
            error: "No se pudo informar del resultado de la ejecución",
          },
        },
        model: {
          list: {
            running: "Consultando los modelos disponibles",
            complete: "Modelos disponibles consultados",
            error: "No se pudieron listar los modelos",
          },
        },
        datetime: {
          running: "Consultando la fecha y la hora",
          complete: "Fecha y hora consultadas",
          error: "No se pudo obtener la fecha y la hora",
        },
        orchestrator: {
          overview: {
            running: "Revisando Pine",
            complete: "Pine revisado",
            error: "No se pudo revisar Pine",
          },
          dispatch: {
            running: "Encargando",
            complete: "Encargado",
            error: "No se pudo encargar",
          },
          digest: {
            running: "Consultando el avance de la sesión",
            complete: "Avance de la sesión consultado",
            error: "No se pudo consultar el avance de la sesión",
          },
          watch: {
            running: "Configurando el seguimiento de una sesión",
            complete: "Seguimiento de la sesión configurado",
            error: "No se pudo configurar el seguimiento de la sesión",
          },
          settings: {
            running: "Leyendo la configuración",
            complete: "Configuración leída",
            error: "No se pudo leer la configuración",
          },
          file: {
            running: "Enviando un archivo a WeChat",
            complete: "Archivo enviado a WeChat",
            error: "No se pudo enviar el archivo",
          },
          quiet: {
            running: "Decidiendo esperar antes de escribir",
            complete: "Esperará antes de escribir",
            error: "Debe responder primero",
          },
        },
        liveContext: {
          read: {
            running: "Leyendo la transcripción del contexto en directo",
            complete: "Transcripción del contexto en directo leída",
            error: "No se pudo leer la transcripción del contexto en directo",
          },
          start: {
            running: "Iniciando el contexto en directo",
            complete: "Contexto en directo iniciado",
            error: "El contexto en directo no se inició",
          },
          pause: {
            running: "Pausando el contexto en directo",
            complete: "Contexto en directo en pausa",
            error: "No se pudo pausar el contexto en directo",
          },
          resume: {
            running: "Reanudando el contexto en directo",
            complete: "Contexto en directo reanudado",
            error: "No se pudo reanudar el contexto en directo",
          },
          stop: {
            running: "Deteniendo el contexto en directo",
            complete: "Contexto en directo detenido",
            error: "No se pudo detener el contexto en directo",
          },
        },
        memory: {
          list: {
            running: "Listando las notas de la memoria",
            complete: "Notas de la memoria listadas",
            error: "No se pudieron listar las notas de la memoria",
          },
          read: {
            running: "Leyendo la nota ",
            complete: "Nota leída: ",
            error: "No se pudo leer la nota ",
          },
          save: {
            running: "Guardando la nota ",
            complete: "Nota guardada: ",
            error: "No se pudo guardar la nota ",
          },
          remove: {
            running: "Eliminando la nota ",
            complete: "Nota eliminada: ",
            error: "No se pudo eliminar la nota ",
          },
        },
        mcpConfig: {
          activate: {
            running: "Cargando las herramientas de configuración de MCP",
            complete: "Herramientas de configuración de MCP cargadas",
            error:
              "No se pudieron cargar las herramientas de configuración de MCP",
          },
          list: {
            running: "Listando servidores MCP",
            complete: "Servidores MCP listados",
            error: "No se pudieron listar los servidores MCP",
          },
          create: {
            running: "Añadiendo el servidor MCP ",
            complete: "Servidor MCP añadido: ",
            error: "No se pudo añadir el servidor MCP ",
          },
          update: {
            running: "Actualizando el servidor MCP ",
            complete: "Servidor MCP actualizado: ",
            error: "No se pudo actualizar el servidor MCP ",
          },
          enable: {
            running: "Activando el servidor MCP ",
            complete: "Servidor MCP activado: ",
            error: "No se pudo activar el servidor MCP ",
          },
          disable: {
            running: "Desactivando el servidor MCP ",
            complete: "Servidor MCP desactivado: ",
            error: "No se pudo desactivar el servidor MCP ",
          },
          remove: {
            running: "Eliminando el servidor MCP ",
            complete: "Servidor MCP eliminado: ",
            error: "No se pudo eliminar el servidor MCP ",
          },
        },
        project: {
          folderAccess: {
            complete: "Acceso obtenido a ",
            error: "Sin acceso a ",
            running: "Pidiendo acceso a ",
            unchanged: "Acceso comprobado a ",
          },
          list: {
            complete: "Listó los proyectos",
            error: "No se pudieron listar los proyectos",
            running: "Listando los proyectos",
          },
          teleport: {
            complete: "Se movió al proyecto ",
            declined: "No se movió al proyecto ",
            error: "No se pudo mover al proyecto ",
            running: "Pidiendo mover al proyecto ",
          },
          create: {
            running: "Creando el proyecto ",
            complete: "Proyecto creado: ",
            declined: "No se creó el proyecto ",
            error: "No se pudo crear el proyecto ",
          },
          update: {
            running: "Editando el proyecto ",
            complete: "Proyecto editado: ",
            declined: "No se editó el proyecto ",
            error: "No se pudo editar el proyecto ",
          },
          delete: {
            running: "Eliminando el proyecto ",
            complete: "Proyecto eliminado: ",
            declined: "No se eliminó el proyecto ",
            error: "No se pudo eliminar el proyecto ",
          },
        },
        session: {
          search: {
            running: "Buscando sesiones: ",
            complete: "Sesiones buscadas: ",
            error: "No se pudieron buscar sesiones: ",
          },
          recent: {
            running: "Listando sesiones recientes",
            complete: "Sesiones recientes listadas",
            error: "No se pudieron listar las sesiones",
          },
          new: {
            running: "Iniciando una sesión",
            complete: "Sesión iniciada en ",
            declined: "No se inició la sesión",
            error: "No se pudo iniciar una sesión",
            model: " con {model}",
          },
          tree: {
            running: "Leyendo las carpetas de sesiones de ",
            complete: "Carpetas de sesiones leídas: ",
            error: "No se pudieron leer las carpetas de sesiones de ",
          },
          organize: {
            running: "Organizando las sesiones de ",
            complete: "Sesiones organizadas: ",
            declined: "No se organizaron las sesiones de ",
            error: "No se pudieron organizar las sesiones de ",
          },
          rename: {
            running: "Cambiando el título de la sesión a ",
            complete: "Título de la sesión cambiado a ",
            kept: "Se mantuvo el título de la sesión",
            error: "No se pudo cambiar el título de la sesión",
          },
          relatives: {
            running: "Listando sesiones relacionadas",
            complete: "Sesiones relacionadas listadas",
            error: "No se pudieron listar las sesiones relacionadas",
          },
          read: {
            running: "Leyendo la sesión ",
            complete: "Sesión leída: ",
            error: "No se pudo leer la sesión ",
          },
          send: {
            running: "Enviando mensaje a la sesión ",
            complete: "Mensaje enviado a la sesión ",
            error: "No se pudo enviar el mensaje a la sesión ",
          },
          stop: {
            running: "Deteniendo la sesión ",
            complete: "Sesión detenida: ",
            idle: "Nada que detener en la sesión ",
            declined: "No se detuvo la sesión ",
            error: "No se pudo detener la sesión ",
          },
          delete: {
            running: "Eliminando una sesión",
            complete: "Sesión eliminada: ",
            declined: "No se eliminó la sesión",
            error: "No se pudo eliminar la sesión",
          },
        },
        background: {
          run: {
            running: "Iniciando el proceso en segundo plano ",
            complete: "Inició el proceso en segundo plano ",
            error: "No se pudo iniciar el proceso en segundo plano ",
          },
          status: {
            running: "Comprobando los procesos en segundo plano",
            complete: "Comprobó los procesos en segundo plano",
            error: "No se pudieron comprobar los procesos en segundo plano",
          },
          logs: {
            running: "Leyendo la salida de ",
            complete: "Leyó la salida de ",
            error: "No se pudo leer la salida de ",
          },
          kill: {
            running: "Deteniendo ",
            complete: "Detuvo ",
            error: "No se pudo detener ",
          },
        },
        todo: {
          create: {
            running: "Añadiendo la tarea ",
            complete: "Añadió la tarea ",
          },
          start: {
            running: "Iniciando la tarea ",
            complete: "Inició la tarea ",
          },
          complete: {
            running: "Completando la tarea ",
            complete: "Completó la tarea ",
          },
          reopen: {
            running: "Devolviendo a pendiente ",
            complete: "Devolvió a pendiente ",
          },
          update: {
            running: "Actualizando la tarea ",
            complete: "Actualizó la tarea ",
          },
          delete: {
            running: "Eliminando la tarea ",
            complete: "Eliminó la tarea ",
          },
          get: { running: "Leyendo la tarea ", complete: "Leyó la tarea " },
          list: { running: "Leyendo las tareas", complete: "Leyó las tareas" },
          clear: {
            running: "Borrando las tareas",
            complete: "Borró las tareas",
          },
          error: "Cambio de tarea rechazado: ",
        },
        reviewing: "Revisando {tool}: ",
        writeLines: "({count} líneas)",
        denied: "Denegó {tool}: ",
        awaitingApproval: "Esperando tu aprobación para este {tool}: ",
        skillScopes: {
          global: "global",
          project: "de proyecto",
        },
        skillOperations: {
          activateAuthoring: {
            label: "activar la creación de Skills",
            complete: "Activó la creación de Skills",
            running: "Activando la creación de Skills",
            error: "No se pudo activar la creación de Skills",
          },
          invoke: {
            label: "invocar una Skill",
            complete: "Invocó una Skill",
            running: "Invocando una Skill",
            error: "No se pudo invocar la Skill",
          },
          listResources: {
            label: "listar los recursos de una Skill",
            complete: "Listó los recursos de una Skill",
            running: "Listando los recursos de una Skill",
            error: "No se pudieron listar los recursos de la Skill",
          },
          readResource: {
            label: "leer un recurso de una Skill",
            complete: "Leyó un recurso de una Skill",
            running: "Leyendo un recurso de una Skill",
            error: "No se pudo leer el recurso de la Skill",
          },
          create: {
            label: "crear una Skill",
            complete: "Creó una Skill {scope}",
            running: "Creando una Skill {scope}",
            error: "No se pudo crear una Skill {scope}",
          },
          edit: {
            label: "editar una Skill",
            complete: "Editó una Skill {scope}",
            running: "Editando una Skill {scope}",
            error: "No se pudo editar una Skill {scope}",
          },
          remove: {
            label: "eliminar una Skill",
            complete: "Eliminó una Skill {scope}",
            running: "Eliminando una Skill {scope}",
            error: "No se pudo eliminar una Skill {scope}",
          },
        },
        mediaOperations: {
          activateMediaGeneration: {
            label: "activar la generación de medios",
            complete: "Activó la generación de medios",
            running: "Activando la generación de medios",
            error: "No se pudo activar la generación de medios",
          },
          generateImage: {
            label: "generar una imagen",
            complete: "Generó una imagen",
            running: "Generando una imagen",
            error: "No se pudo generar la imagen",
          },
          generateVideo: {
            saved: "Vídeo guardado",
            pending: "Vídeo en cola",
            inProgress: "Generación de vídeo en curso",
            label: "generar un vídeo",
            complete: "Envió la generación de vídeo",
            running: "Generando un vídeo",
            error: "No se pudo generar el vídeo",
          },
          listVideoModels: {
            label: "consultar los modelos de vídeo",
            complete: "Consultó los modelos de vídeo",
            running: "Consultando los modelos de vídeo",
            error: "No se pudieron consultar los modelos de vídeo",
          },
          getVideoGeneration: {
            saved: "Vídeo guardado",
            pending: "Vídeo en cola",
            inProgress: "Generación de vídeo en curso",
            label: "comprobar la generación de vídeo",
            complete: "Comprobó la generación de vídeo",
            running: "Comprobando la generación de vídeo",
            error: "No se pudo comprobar la generación de vídeo",
          },
        },
        bash: {
          complete: { before: "Ejecutó ", after: "" },
          error: { before: "No se pudo ejecutar ", after: "" },
          running: { before: "Ejecutando ", after: "" },
        },
        browser: {
          complete: { before: "Usó la acción del navegador ", after: "" },
          error: { before: "Falló la acción del navegador: ", after: "" },
          running: { before: "Usando la acción del navegador ", after: "" },
        },
        computer: {
          complete: { before: "Usó la acción del ordenador ", after: "" },
          error: { before: "Falló la acción del ordenador: ", after: "" },
          running: { before: "Usando la acción del ordenador ", after: "" },
        },
        computerOperations: {
          screen: "la pantalla",
          requestPermissions: {
            label: "solicitar permisos del sistema",
            complete: "Solicitó permisos del sistema",
            running: "Solicitando permisos del sistema",
            error: "No se pudieron solicitar los permisos del sistema",
          },
          installExtension: {
            label: "instalar la extensión del navegador",
            complete: "Instaló la extensión del navegador",
            running: "Instalando la extensión del navegador",
            error: "No se pudo instalar la extensión del navegador",
          },
          listApps: {
            label: "ver las aplicaciones abiertas",
            complete: "Vio las aplicaciones abiertas",
            running: "Viendo las aplicaciones abiertas",
            error: "No se pudieron ver las aplicaciones abiertas",
          },
          getAppState: {
            label: "ver el estado de una aplicación",
            complete: "Vio el estado de la aplicación {app}",
            completeNoApp: "Vio el estado de la aplicación",
            running: "Viendo el estado de la aplicación {app}",
            runningNoApp: "Viendo el estado de la aplicación",
            error: "No se pudo ver el estado de la aplicación {app}",
            errorNoApp: "No se pudo ver el estado de la aplicación",
          },
          click: {
            label: "hacer clic en un elemento de la interfaz",
            complete: "Hizo clic en {target} de la interfaz",
            completeNoTarget: "Hizo clic en la interfaz",
            running: "Haciendo clic en {target} de la interfaz",
            runningNoTarget: "Haciendo clic en la interfaz",
            error: "No se pudo hacer clic en {target} de la interfaz",
            errorNoTarget: "No se pudo hacer clic en la interfaz",
          },
          typeText: {
            label: "escribir texto",
            complete: "Escribió texto",
            running: "Escribiendo texto",
            error: "No se pudo escribir el texto",
          },
          pressKey: {
            label: "pulsar una tecla",
            complete: "Pulsó una tecla",
            running: "Pulsando una tecla",
            error: "No se pudo pulsar la tecla",
          },
          scroll: {
            label: "desplazar la interfaz",
            complete: "Desplazó la interfaz",
            running: "Desplazando la interfaz",
            error: "No se pudo desplazar la interfaz",
          },
          activateApp: {
            label: "cambiar a una aplicación",
            complete: "Cambió a {app}",
            completeNoApp: "Cambió a una aplicación",
            running: "Cambiando a {app}",
            runningNoApp: "Cambiando a una aplicación",
            error: "No se pudo cambiar a {app}",
            errorNoApp: "No se pudo cambiar a una aplicación",
          },
          screenshot: {
            label: "capturar la pantalla",
            complete: "Hizo una captura de {app} y la revisó",
            completeNoApp: "Hizo una captura de pantalla y la revisó",
            running: "Haciendo una captura de {app} y revisándola",
            runningNoApp: "Haciendo una captura de pantalla y revisándola",
            error: "No se pudo hacer una captura de {app}",
            errorNoApp: "No se pudo capturar y revisar la pantalla",
          },
          listDisplays: {
            label: "ver las pantallas",
            complete: "Vio las pantallas",
            running: "Viendo las pantallas",
            error: "No se pudieron ver las pantallas",
          },
          rightClick: {
            label: "hacer clic derecho en un elemento de la interfaz",
            complete: "Hizo clic derecho en un elemento de la interfaz",
            running: "Haciendo clic derecho en un elemento de la interfaz",
            error:
              "No se pudo hacer clic derecho en el elemento de la interfaz",
          },
          drag: {
            label: "arrastrar un elemento de la interfaz",
            complete: "Arrastró un elemento de la interfaz",
            running: "Arrastrando un elemento de la interfaz",
            error: "No se pudo arrastrar el elemento de la interfaz",
          },
          setValue: {
            label: "establecer el valor de un campo",
            complete: "Estableció el valor de un campo",
            running: "Estableciendo el valor de un campo",
            error: "No se pudo establecer el valor del campo",
          },
          browserOpenTab: {
            label: "abrir una pestaña del navegador",
            complete: "Abrió una pestaña del navegador",
            running: "Abriendo una pestaña del navegador",
            error: "No se pudo abrir la pestaña del navegador",
          },
          browserListTabs: {
            label: "ver las pestañas del navegador",
            complete: "Vio las pestañas del navegador",
            running: "Viendo las pestañas del navegador",
            error: "No se pudieron ver las pestañas del navegador",
          },
          browserUseTab: {
            label: "usar una pestaña del navegador",
            complete: "Usó una pestaña del navegador",
            running: "Usando una pestaña del navegador",
            error: "No se pudo usar la pestaña del navegador",
          },
          browserReleaseTab: {
            label: "liberar una pestaña del navegador",
            complete: "Liberó una pestaña del navegador",
            running: "Liberando una pestaña del navegador",
            error: "No se pudo liberar la pestaña del navegador",
          },
          browserSelectTab: {
            label: "cambiar de pestaña del navegador",
            complete: "Cambió de pestaña del navegador",
            running: "Cambiando de pestaña del navegador",
            error: "No se pudo cambiar de pestaña del navegador",
          },
          browserCloseTab: {
            label: "cerrar una pestaña del navegador",
            complete: "Cerró una pestaña del navegador",
            running: "Cerrando una pestaña del navegador",
            error: "No se pudo cerrar la pestaña del navegador",
          },
          browserSnapshot: {
            label: "ver la página web",
            complete: "Vio la página web {target}",
            completeNoTarget: "Vio la página web",
            running: "Viendo la página web {target}",
            runningNoTarget: "Viendo la página web",
            error: "No se pudo ver la página web {target}",
            errorNoTarget: "No se pudo ver la página web",
          },
          browserClick: {
            label: "hacer clic en un elemento de la página web",
            complete: "Hizo clic en un elemento de la página web",
            running: "Haciendo clic en un elemento de la página web",
            error: "No se pudo hacer clic en el elemento de la página web",
          },
          browserType: {
            label: "escribir en la página web",
            complete: "Escribió en la página web",
            running: "Escribiendo en la página web",
            error: "No se pudo escribir en la página web",
          },
          browserPressKey: {
            label: "pulsar una tecla en la página web",
            complete: "Pulsó una tecla en la página web",
            running: "Pulsando una tecla en la página web",
            error: "No se pudo pulsar la tecla en la página web",
          },
          browserCloseAllTabs: {
            label: "cerrar todas las pestañas del navegador",
            complete: "Cerró todas las pestañas del navegador",
            running: "Cerrando todas las pestañas del navegador",
            error: "No se pudieron cerrar todas las pestañas del navegador",
          },
          browserNavigate: {
            label: "ir a una página web",
            complete: "Fue a una página web",
            running: "Yendo a una página web",
            error: "No se pudo ir a la página web",
          },
          zoom: {
            label: "ampliar la interfaz",
            complete: "Amplió la interfaz",
            running: "Ampliando la interfaz",
            error: "No se pudo ampliar la interfaz",
          },
          hover: {
            label: "pasar el cursor sobre un elemento",
            complete: "Pasó el cursor sobre un elemento",
            running: "Pasando el cursor sobre un elemento",
            error: "No se pudo pasar el cursor sobre el elemento",
          },
          wait: {
            label: "esperar a la interfaz",
            complete: "Esperó a la interfaz",
            running: "Esperando a la interfaz",
            error: "No se pudo esperar a la interfaz",
          },
          selectText: {
            label: "seleccionar texto",
            complete: "Seleccionó texto",
            running: "Seleccionando texto",
            error: "No se pudo seleccionar el texto",
          },
        },
        edit: {
          complete: { before: "Editó ", after: "" },
          error: { before: "No se pudo editar ", after: "" },
          running: { before: "Editando ", after: "" },
        },
        generic: {
          complete: { before: "Usó ", after: "" },
          error: { before: "", after: " falló" },
          running: { before: "Usando ", after: "" },
        },
        mcp: {
          complete: "Ejecutó MCP: {operation}",
          error: "Falló MCP: {operation}",
          running: "Ejecutando MCP: {operation}",
          operations: {
            call: "llamada a herramienta",
            search: "búsqueda de herramientas",
            connect: "conexión con el servidor",
            describe: "consulta de herramienta",
            instructions: "consulta de instrucciones",
            action: "acción",
            script: "script",
            status: "comprobación de estado",
          },
        },
        read: {
          complete: { before: "Leyó ", after: "" },
          error: { before: "No se pudo leer ", after: "" },
          running: { before: "Leyendo ", after: "" },
        },
        readMedia: {
          frames: "{count} fotogramas",
          audio: {
            label: "leer audio",
            complete: { before: "Leyó el audio ", after: "" },
            error: { before: "No se pudo leer el audio ", after: "" },
            running: { before: "Leyendo el audio ", after: "" },
          },
          video: {
            label: "leer un vídeo",
            complete: { before: "Leyó el vídeo ", after: "" },
            error: { before: "No se pudo leer el vídeo ", after: "" },
            running: { before: "Leyendo el vídeo ", after: "" },
          },
          file: {
            label: "leer multimedia",
            complete: { before: "Leyó el archivo multimedia ", after: "" },
            error: {
              before: "No se pudo leer el archivo multimedia ",
              after: "",
            },
            running: { before: "Leyendo el archivo multimedia ", after: "" },
          },
        },
        fileSearch: {
          find: {
            running: { before: "Buscando archivos para ", after: "" },
            complete: { before: "Buscó archivos para ", after: "" },
            error: {
              before: "No se pudieron buscar archivos para ",
              after: "",
            },
          },
          grep: {
            running: { before: "Buscando en el contenido: ", after: "" },
            complete: { before: "Buscó en el contenido: ", after: "" },
            error: { before: "No se pudo buscar en el contenido: ", after: "" },
          },
          found: " · {count} encontrados",
          none: " · sin resultados",
        },
        search: {
          complete: { before: "Buscó ", after: "" },
          error: { before: "No se pudo buscar ", after: "" },
          running: { before: "Buscando ", after: "" },
        },
        recall: {
          complete: { before: "Buscó en el historial ", after: "" },
          error: { before: "No se pudo buscar en el historial ", after: "" },
          running: { before: "Buscando en el historial ", after: "" },
        },
        recallTargets: {
          recent: "entradas recientes",
          touched: "archivos modificados",
        },
        fetch: {
          complete: { before: "Obtuvo ", after: "" },
          error: { before: "No se pudo obtener ", after: "" },
          running: { before: "Obteniendo ", after: "" },
        },
        write: {
          complete: { before: "Escribió ", after: "" },
          error: { before: "No se pudo escribir ", after: "" },
          running: { before: "Escribiendo ", after: "" },
        },
      },
    },
    files: {
      open: "Abrir",
      reveal: "Mostrar en el gestor de archivos",
      copyPath: "Copiar ruta",
      newFolder: "Nueva carpeta",
      rename: "Renombrar",
      trash: "Mover a la papelera",
      refresh: "Actualizar",
      name: "Nombre",
      nameDescription: "Introduce un nombre de archivo o carpeta.",
      trashDescription: "¿Mover «{name}» a la papelera del sistema?",
      operationFailed: "Falló la operación con el archivo",
      loading: "Cargando",
      emptyTitle: "No hay carpetas accesibles",
      emptyDescription: "Añade una carpeta en los ajustes del proyecto.",
    },
  },
  assistant: {
    name: "Director",
    emptyTitle: "¿Qué hay que hacer?",
    emptyDescription:
      "El Director encarga el trabajo a una sesión del proyecto adecuado, le hace seguimiento y vuelve aquí cuando termina o necesita que decidas.",
    placeholder: "Encarga la tarea como se la explicarías a un compañero…",
    targetDescription: "Encarga el trabajo al proyecto adecuado",
    clear: {
      action: "Borrar conversación",
      title: "¿Borrar la conversación del Director?",
      description:
        "Sus mensajes se borran y tu próximo mensaje empieza una conversación nueva. Las sesiones que encargó se quedan donde están, pero ya no informan aquí. Sus notas en «Memoria» se conservan.",
      confirm: "Borrar",
    },
    source: {
      desktop: "Desde el escritorio",
      wechat: "Desde WeChat",
    },
    typing: "Escribiendo…",
    thinking: "Pensando",
  },
  quickComposer: {
    permission: {
      screen:
        "Permite que Pine capture la ventana de la aplicación en la que estás",
      accessibility:
        "Permite que Pine lea el título de la ventana y el texto seleccionado de la aplicación en la que estás",
      both: "Permite que Pine capture la aplicación en la que estás y lea su texto seleccionado",
    },
    openSettings: "Abrir ajustes",
  },
  agentDefaults: {
    title: "Hay nuevos ajustes predeterminados",
    description:
      "Aldine ha actualizado los ajustes predeterminados de Pine. Estos los cambiaste tú, así que siguen como los dejaste. Si usas los nuevos, también seguirán las próximas actualizaciones.",
    now: "Ahora:",
    new: "Nuevo:",
    on: "Activado",
    off: "Desactivado",
    keep: "Mantener los míos",
    use: "Usar los nuevos",
    failed: "No se pudo guardar tu respuesta",
  },
  octavoLineup: {
    title: "Cambios en Octavo",
    description:
      "Estos modelos o ajustes predeterminados han cambiado. Todo lo que sigue a Octavo ya se ha actualizado.",
    descriptionModels: "Los modelos que ofrece Octavo han cambiado.",
    chat: "Modelo de chat",
    models: "Modelos disponibles",
    removed: "Eliminado:",
    added: "Añadido:",
    gone: "Retirado",
    kept: "Sigues usando {model}",
    keptFor: "{work}: sigues usando {model}",
  },
  deviceLinks: {
    retry: "Reintentar",
    menu: { usage: "Plan y uso", devices: "Tus dispositivos" },
    settings: {
      description:
        "Abre Pine en tus otros dispositivos con la sesión iniciada en la misma Aldine Account, sin códigos.",
      show: "Ver dispositivos",
    },
    dialog: {
      title: "Tus dispositivos",
      description:
        "Dispositivos con la sesión iniciada en tu Aldine Account. Abre uno para usar su Pine en una ventana aquí.",
      signInTitle: "Inicia sesión para ver tus dispositivos",
      signInDescription:
        "Inicia sesión en la misma Aldine Account en Pine en cada dispositivo para encontrarlos aquí.",
      failed:
        "No se han podido cargar tus dispositivos. Comprueba la conexión e inténtalo de nuevo.",
      notListed:
        "Este ordenador se ha quitado de tus dispositivos. Para volver a añadirlo, inicia sesión de nuevo, o activa aquí «Control remoto mediante Aldine».",
      empty:
        "Aún no hay otros dispositivos. En otro dispositivo, inicia sesión en la misma Aldine Account en Pine y activa «Control remoto mediante Aldine».",
    },
    device: {
      thisDevice: "Este dispositivo",
      lastSeenAt: "Última conexión el {date}",
      remoteOff: "El control remoto está desactivado allí",
      browser: "Navegador",
      open: "Abrir",
      remove: "Quitar",
      removeTitle: "¿Quitar «{name}»?",
      removeDescription:
        "Se desconecta de tus dispositivos y desaparece de la lista. Para recuperarlo, vuelve a iniciar sesión en Aldine Account en Pine en él, o activa allí «Control remoto mediante Aldine».",
    },
    request: {
      title: "¿Permitir que «{name}» use este Pine?",
      description:
        "Este dispositivo tiene la sesión iniciada en la misma Aldine Account. Si lo permites, podrá hacer todo lo que tú puedes hacer en este Pine. Permítelo solo si es tuyo y muestra este código:",
      allow: "Permitir",
      deny: "No permitir",
    },
    window: {
      waking: {
        title: "Activando Pine Cloud",
        description:
          "Queda en reposo cuando nadie lo usa. Puede tardar un momento.",
      },
      connecting: {
        title: "Conectando",
        description: "Buscando este dispositivo.",
      },
      confirming: {
        title: "Permítelo en el otro dispositivo",
        description:
          "Pine pregunta allí si se permite este ordenador. Comprueba que muestra el mismo código.",
      },
      problems: {
        network: {
          title: "Sin conexión",
          description:
            "Comprueba la conexión a Internet de este ordenador. Pine sigue intentándolo.",
        },
        offline: {
          title: "Pine no está abierto allí",
          description:
            "Abre Pine en ese dispositivo y evita que entre en reposo. Esta ventana se conectará en cuanto esté disponible.",
        },
        "remote-off": {
          title: "El control remoto está desactivado allí",
          description:
            "En Pine en ese dispositivo, activa «Control remoto mediante Aldine» en Ajustes › Control remoto.",
        },
        busy: {
          title: "El otro dispositivo está atendiendo una solicitud",
          description:
            "Ya está preguntando por otro dispositivo o ha recibido demasiadas solicitudes. Responde a la solicitud allí o vuelve a intentarlo en unos minutos.",
        },
        declined: {
          title: "No permitido",
          description:
            "La solicitud se rechazó en el otro dispositivo o nadie respondió.",
        },
        unavailable: {
          title: "El acceso desde el navegador está desactivado allí",
          description:
            "En Pine en ese dispositivo, activa «Acceso desde el navegador» en Ajustes › Control remoto.",
        },
        outdated: {
          title: "Pine está desactualizado allí",
          description:
            "Actualiza Pine en ese dispositivo y vuelve a conectarte.",
        },
        "signed-out": {
          title: "Sesión cerrada allí",
          description:
            "Inicia sesión en la misma Aldine Account en Pine en ese dispositivo.",
        },
        "not-signed-in": {
          title: "Sesión no iniciada",
          description:
            "Inicia sesión en Aldine Account en Pine en este ordenador e inténtalo de nuevo.",
        },
        removed: {
          title: "Este dispositivo se ha quitado",
          description:
            "Este dispositivo o este ordenador ya no está en tu cuenta. En Pine en el que se quitó, vuelve a iniciar sesión, o activa «Control remoto mediante Aldine».",
        },
        "not-allowed": {
          title: "Pine Cloud no está disponible",
          description: "Esta cuenta no puede usar Pine Cloud.",
        },
        "used-up": {
          title: "Cuota de Octavo agotada",
          description:
            "Pine Cloud guardó tu trabajo y se detuvo. Podrás volver a usarlo cuando se renueve tu cuota.",
        },
        "not-started": {
          title: "Pine Cloud no pudo iniciarse",
          description:
            "Tu trabajo está guardado. Inténtalo de nuevo en un momento.",
        },
        failed: {
          title: "No se pudo conectar",
          description:
            "Los dos dispositivos no han podido comunicarse. Pine sigue intentándolo.",
        },
      },
    },
    errors: {
      open: "No se puede abrir este dispositivo",
      remove: "No se puede quitar este dispositivo",
      answer: "No se puede responder a la solicitud",
    },
  },
  users: {
    title: "¿Quién usa Pine?",
    add: "Añadir usuario",
    remember: "Recordar mi elección en este ordenador",
    fallbackName: "Yo",
    name: "Nombre",
    avatar: "Avatar",
    initial: "Inicial",
    color: "Color",
    colors: {
      green: "Verde",
      blue: "Azul",
      violet: "Violeta",
      rose: "Rosa",
      amber: "Ámbar",
      teal: "Verde azulado",
      orange: "Naranja",
      slate: "Pizarra",
    },
    addTitle: "Añadir un usuario",
    addDescription:
      "Empieza con sus propias conversaciones, proyectos y memoria.",
    editTitle: "Editar usuario",
    copyConnections: "Copiar mis conexiones de modelos",
    copyConnectionsHint:
      "Le da su propia copia de tus claves de API, inicios de sesión y modelos elegidos. No se copia nada más.",
    create: "Añadir",
    save: "Guardar",
    errors: {
      "duplicate-name": "Otro usuario ya tiene este nombre.",
      damaged:
        "Pine no puede leer su lista de usuarios, así que no la cambiará.",
      "trash-failed":
        "No se pudo mover la carpeta del usuario a la papelera, así que no se eliminó nada.",
      protected: "Este usuario no se puede eliminar.",
      generic: "No se pudo guardar el cambio.",
    },
    settings: {
      description:
        "Cada persona que comparte este ordenador puede tener su propio Pine, con sus conversaciones, proyectos, memoria y conexiones de modelos.",
      notSecure:
        "Los usuarios no tienen contraseña. Cualquiera que pueda usar esta cuenta del ordenador puede abrir cualquier usuario, así que esto separa las cosas, pero no las hace privadas.",
      current: "Actual",
      switch: "Cambiar a este usuario",
      delete: "Eliminar usuario",
      deleteTitle: "¿Eliminar a {name}?",
      deleteDescription:
        "Sus conversaciones, proyectos, memoria y conexiones de modelos se mueven a la papelera. Los archivos de sus carpetas de proyecto no se tocan.",
      askAtLaunch: "Preguntar quién usa Pine al abrirlo",
      askAtLaunchHint:
        "Si está desactivado, Pine se abre con el último usuario.",
      background:
        "Solo funcionan las automatizaciones y el control remoto de WeChat de quien está usando Pine. Las de los demás se ponen al día la próxima vez que abran Pine.",
      actions: "Acciones de {name}",
    },
    switcher: {
      label: "Cambiar de usuario",
      manage: "Gestionar usuarios…",
      current: "Usando Pine como {name}",
    },
  },
  webSignIn: {
    title: "Iniciar sesión en Pine",
    description: "Introduce tu contraseña de control remoto.",
    password: "Contraseña",
    submit: "Continuar",
    signingIn: "Iniciando sesión…",
    "wrong-password": "La contraseña es incorrecta.",
    locked: "Demasiados intentos. Inténtalo de nuevo en {seconds} s.",
    unavailable:
      "No se pudo conectar con Pine. Comprueba que sigue en ejecución.",
  },
  errors: {
    assistantOpen: {
      title: "No se puede abrir el Director",
      description: "Inténtalo de nuevo más tarde.",
    },
    skills: {
      title: "No se pueden actualizar las Skills",
      description:
        "Comprueba el nombre de la Skill y el frontmatter de SKILL.md e inténtalo de nuevo",
    },
    customModel: {
      title: "No se puede añadir el modelo personalizado",
      description:
        "Comprueba el endpoint y los ajustes del modelo e inténtalo de nuevo",
    },
    customProvider: {
      title: "No se puede actualizar el proveedor personalizado",
      description: "Comprueba el endpoint del proveedor e inténtalo de nuevo",
    },
    customDelete: {
      title: "No se puede eliminar la configuración personalizada",
      description:
        "No se eliminó el proveedor ni el modelo personalizado. Inténtalo de nuevo",
    },
    modelMetadata: {
      title: "No se pueden autocompletar los metadatos del modelo",
      description:
        "Comprueba el ID del modelo o introduce su ID completo de proveedor/modelo e inténtalo de nuevo",
    },
    contextCompaction: {
      title: "No se puede compactar el contexto",
      description: "Inténtalo de nuevo en un momento",
    },
    autoApprovalSettings: {
      title: "No se pueden actualizar los ajustes de aprobación automática",
      description: "Inténtalo de nuevo más tarde.",
    },
    contextCompactionStrategy: {
      title: "No se puede actualizar la estrategia de compactación de contexto",
      description: "Inténtalo de nuevo en un momento",
    },
    contextCompactionRoute: {
      title: "No se puede actualizar el método de compactación de contexto",
      description: "Inténtalo de nuevo en un momento",
    },
    remoteControl: {
      loadTitle: "No se pueden cargar los ajustes de control remoto",
      saveTitle: "No se puede actualizar el acceso desde el navegador",
      description: "Inténtalo de nuevo más tarde.",
      portInUse: "El puerto {port} ya está en uso. Elige otro puerto.",
      passwordTitle: "No se puede guardar la contraseña de acceso",
      signOutTitle: "No se puede cerrar la sesión de los navegadores",
    },
    relayRemote: {
      loadTitle: "No se pueden cargar los ajustes de control remoto",
      saveTitle: "No se puede actualizar el control remoto",
      pairTitle: "No se puede crear un código de vinculación",
      deviceTitle: "No se puede actualizar este dispositivo",
      description: "Inténtalo de nuevo más tarde.",
    },
    piProviders: {
      loadTitle: "No se pudieron cargar los proveedores de Pi",
      saveTitle: "No se pudieron actualizar los proveedores de Pi",
      description: "Inténtalo de nuevo más tarde.",
    },
    desktopSwitches: {
      loadTitle: "No se puede cargar este ajuste",
      saveTitle: "No se puede actualizar este ajuste",
      description: "Inténtalo de nuevo más tarde.",
    },
    remoteKeepAwake: {
      loadTitle: "No se puede cargar el ajuste para mantener el equipo activo",
      saveTitle:
        "No se puede actualizar el ajuste para mantener el equipo activo",
      description: "Inténtalo de nuevo más tarde.",
    },
    wechatRemote: {
      loadTitle: "No se pueden cargar los ajustes de WeChat",
      saveTitle: "No se pueden actualizar los ajustes de WeChat",
      connectTitle: "No se puede conectar WeChat",
      codeTitle: "No se puede enviar el código",
      disconnectTitle: "No se puede desconectar WeChat",
      description: "Inténtalo de nuevo más tarde.",
    },
    quickComposer: {
      title: "No se pueden actualizar los ajustes de redacción rápida",
      description: "Inténtalo de nuevo más tarde.",
    },
    runInBackground: {
      title: "No se pudo actualizar el ajuste de segundo plano",
      description: "Inténtalo de nuevo más tarde.",
    },
    approximateLocation: {
      title: "No se pueden actualizar los ajustes de ubicación aproximada",
      description: "Inténtalo de nuevo más tarde.",
    },
    quickComposerShortcutTaken: {
      title: "Atajo no disponible",
      description:
        "Otra aplicación ya usa {shortcut}. Cierra esa aplicación o cambia su atajo e inténtalo de nuevo.",
    },
    completionSignal: {
      title: "No se pueden actualizar los ajustes del aviso de finalización",
      description: "Inténtalo de nuevo más tarde.",
    },
    attentionNotifications: {
      title:
        "No se pueden actualizar los ajustes de notificaciones de aprobaciones y preguntas",
      description: "Inténtalo de nuevo más tarde.",
    },
    diagnosticLogging: {
      title: "No se pueden actualizar los ajustes del registro de diagnóstico",
      description: "Inténtalo de nuevo más tarde.",
    },
    defaultModel: {
      title: "No se puede actualizar el modelo predeterminado",
      description: "Revisa el proveedor del modelo e inténtalo de nuevo",
    },
    utilityModel: {
      title: "No se puede actualizar el modelo auxiliar",
      description: "Comprueba el proveedor del modelo e inténtalo de nuevo",
    },
    approvalModel: {
      title: "No se puede actualizar el modelo de revisión",
      description: "Comprueba el proveedor del modelo e inténtalo de nuevo",
    },
    promptRewriteModel: {
      title: "No se pudo actualizar el modelo de optimización de prompts",
      description: "Revisa el proveedor del modelo e inténtalo de nuevo",
    },
    liveTranslationModel: {
      title: "No se pudo actualizar el modelo de traducción en directo",
      description: "Revisa el proveedor del modelo e inténtalo de nuevo",
    },
    imageModel: {
      title: "No se puede actualizar el modelo de imagen",
      description:
        "Comprueba el inicio de sesión del proveedor e inténtalo de nuevo",
    },
    videoModel: {
      title: "No se puede actualizar el modelo de vídeo",
      description:
        "Comprueba el inicio de sesión del proveedor e inténtalo de nuevo",
    },
    providerDisconnect: {
      title: "No se puede desconectar el proveedor",
      description:
        "No se eliminaron las credenciales. Inténtalo de nuevo en un momento",
    },
    webService: {
      title: "No se pueden guardar los ajustes de búsqueda web",
      description:
        "Comprueba que el almacén seguro de credenciales del sistema está disponible e inténtalo de nuevo",
    },
    userProfile: {
      title: "No se puede guardar el perfil de usuario",
      description: "Inténtalo de nuevo en un momento",
    },
    modelCatalogRefresh: {
      title: "No se pueden actualizar los catálogos de modelos",
      description: "Comprueba tu conexión de red e inténtalo de nuevo",
    },
    projectList: {
      title: "No se pueden cargar los proyectos",
      description: "Inténtalo de nuevo en un momento",
    },
    projectClose: {
      title: "No se puede cerrar el proyecto",
      description: "Inténtalo de nuevo en un momento",
    },
    projectCreate: {
      title: "No se puede crear el proyecto",
      description: "Comprueba el nombre y las carpetas e inténtalo de nuevo",
    },
    projectUpdate: {
      title: "No se puede actualizar el proyecto",
      description: "Comprueba que las carpetas seleccionadas son accesibles",
    },
    projectOpen: {
      title: "No se puede abrir el proyecto",
      description:
        "Puede que la carpeta predeterminada se haya movido o ya no esté disponible",
    },
    projectDelete: {
      title: "No se puede eliminar el proyecto",
      description: "Inténtalo de nuevo en un momento",
    },
    sessionSearch: {
      title: "No se pueden buscar sesiones",
      description: "Inténtalo de nuevo en un momento",
    },
    sessionResume: {
      title: "No se puede abrir la sesión",
      description: "Puede que la sesión se haya movido o eliminado",
    },
    sessionHistory: {
      title: "No se pueden cargar los mensajes anteriores",
      description: "Inténtalo de nuevo en un momento",
    },
    sessionPrompt: {
      title: "No se puede enviar el mensaje",
      description:
        "Comprueba los ajustes del modelo y la autenticación e inténtalo de nuevo",
    },
    sessionAbort: {
      title: "No se puede detener la respuesta",
      description: "Inténtalo de nuevo en un momento",
    },
    sessionDelete: {
      title: "No se puede eliminar la conversación",
      description: "Inténtalo de nuevo en un momento",
    },
    sessionRename: {
      title: "No se puede renombrar la conversación",
      description: "Inténtalo de nuevo en un momento",
    },
    sessionFork: {
      title: "No se puede duplicar la conversación",
      description: "No se ha creado ninguna copia. Inténtalo de nuevo.",
    },
    sessionPin: {
      title: "No se puede cambiar la fijación",
      description: "Inténtalo de nuevo en un momento",
    },
    projectFiles: {
      title: "No se pueden leer los archivos",
      description: "Comprueba que la carpeta del proyecto es accesible",
    },
  },
  automations: {
    editor: {
      create: "Escribir una definición",
      edit: "Editar definición",
      newTitle: "Nueva automatización",
      editTitle: "Editar «{name}»",
      description:
        "Escribe la definición de la automatización en JSON. Guardarla aquí cuenta como tu aprobación.",
      definition: "Definición",
      definitionHelp:
        "El mismo formato que usa Pine al escribir automatizaciones. Comprobar muestra lo que hará antes de guardar.",
      invalidJson: "La definición debe ser un objeto JSON.",
      check: "Comprobar",
      save: "Guardar",
      saved: "Automatización guardada",
      dryRun: "Resultado de la prueba",
    },
    title: "Automatizaciones",
    description:
      "Trabajo que Pine hace por su cuenta cuando una hora, un cambio de archivo o una actualización de un sitio lo piden. Pídele a Pine en una conversación que cree una.",
    backgroundNotice:
      "Las automatizaciones solo se ejecutan mientras Pine está abierto. Activa la ejecución en segundo plano en Preferencias para que sigan tras cerrar la ventana.",
    started: "Ejecución iniciada",
    enabled: "Activada",
    runNow: "Ejecutar ahora",
    instructions: "Instrucciones",
    orchestrator: "Avisar al Director",
    orchestratorDescription:
      "Tras cada ejecución, el Director conoce el resultado y te avisa cuando importa.",
    refresh: "Actualizar",
    showNothingRuns: "Mostrar ejecuciones sin novedades",
    markAllRead: "Marcar todo como leído",
    unread: "No leído",
    noRuns: "Aún no hay actividad",
    empty: "Aún no hay automatizaciones",
    emptyHint:
      "Describe lo que quieres en una conversación, por ejemplo «cada día laborable a las 9, resume los archivos nuevos de Reports».",
    next: "próxima {time}",
    deleteTitle: "¿Eliminar esta automatización?",
    deleteDescription:
      "Se eliminarán «{name}» y su historial. Los archivos que creó se conservan.",
    tabs: {
      activity: "Actividad",
      automations: "Automatizaciones",
      secrets: "Secretos",
    },
    status: {
      running: "En curso",
      findings: "Encontró algo",
      nothing: "Nada nuevo",
      failed: "Fallida",
      interrupted: "Interrumpida",
      skipped: "Omitida",
    },
    state: {
      active: "Activada",
      disabled: "Desactivada",
      paused: "En pausa",
    },
    trigger: {
      schedule: "Programación",
      folder: "Cambio en carpeta",
      system: "Evento del sistema",
      script: "Comprobación de sitio o feed",
      manual: "Manual",
      batch: "Varios disparadores",
    },
    pause: {
      failures: "En pausa tras {count} ejecuciones fallidas seguidas.",
      "script-failures":
        "En pausa tras fallar la comprobación {count} veces seguidas.",
      permission: "En pausa: el proyecto ya no lo permite ({detail}).",
      secret: "En pausa: se eliminó el secreto {secret}.",
    },
    run: {
      noSession:
        "Esta ejecución no tiene conversación: se detuvo antes de que se iniciara el agente.",
    },
    secrets: {
      description:
        "Valores que pueden usar las automatizaciones, como tokens de API. Se cifran en este equipo, solo se entregan a las automatizaciones que los nombran y se ocultan en lo que lee el agente.",
      noValue: "Sin valor",
      usedBy: "usado por {names}",
      setValue: "Definir valor",
      name: "Nombre",
      descriptionLabel: "Descripción",
      value: "Valor",
      short:
        "Los valores de menos de {count} caracteres no se pueden ocultar de forma fiable.",
      add: "Añadir secreto",
      desktopOnly: "Los secretos solo se cambian en Pine en este equipo.",
    },
    approval: {
      title: {
        create: "Nueva automatización",
        update: "Cambiar automatización",
        enable: "Activar automatización",
        delete: "Eliminar automatización",
      },
      description:
        "Solicitada por el agente en {project}. Se ejecuta sin supervisión dentro de los permisos siguientes.",
      explanationNote:
        "Resumen escrito por el modelo de aprobación. Lo que cuenta son los detalles de abajo.",
      showScript: "Ver script de comprobación",
      hideScript: "Ocultar script de comprobación",
      reject: "Rechazar",
      approve: {
        create: "Aprobar",
        update: "Aprobar cambio",
        enable: "Activar",
        delete: "Eliminar",
      },
      viaWeChat: "Solicitada desde WeChat",
      desktopOnly: "Apruébala en Pine en el equipo que la ejecuta.",
    },
    warnings: {
      "script-read-and-network":
        "Su script de comprobación puede leer tus archivos y acceder a internet.",
      "secret-network": "Envía un secreto guardado a internet.",
      "folder-overlaps-write": "Escribe en la carpeta que vigila.",
      "after-external-content":
        "El agente la propuso después de leer contenido web o de herramientas.",
      "privileged-tools":
        "Puede usar un shell fuera del sandbox (cada llamada se revisa).",
      networkExecution: "Los comandos que ejecuta pueden acceder a {hosts}.",
      mcpOutsideSandbox:
        "Sus servidores MCP ({servers}) se ejecutan fuera del sandbox con su propio acceso a archivos e internet; solo se pueden llamar las herramientas indicadas.",
    },
    facts: {
      missing: "no encontrado",
      localTime: "hora local",
      schedule: "{rule} ({zone})",
      folder: "{events} en {folder} que coinciden con {include}",
      change: {
        added: "Añadido",
        changed: "Modificado",
        removed: "Eliminado",
      },
      system: {
        resume: "Al reactivarse el equipo",
        unlock: "Al desbloquear la pantalla",
        "app-start": "Al iniciar Pine",
        idle: "Tras {minutes} minutos de inactividad",
      },
      window: "entre {from} y {to}",
      oncePer: {
        day: "una vez al día",
        week: "una vez por semana",
      },
      script: "Comprueba cada {every}, contacta {hosts}",
      none: "ninguno",
      manual: "Solo al iniciarla a mano",
      triggers: "Se ejecuta",
      read: "Lee",
      write: "Escribe",
      network: "Internet",
      tools: "Herramientas",
      secrets: "Secretos",
      skills: "Skills",
      outputs: "Resultados en",
      limits: "Límites",
      limitValues:
        "como máximo {runs} ejecuciones al día, {minutes} minutos cada una",
      changed: "cambiado",
      mcp: "MCP",
      model: "Modelo",
      thinking: "razonamiento {level}",
      defaultModel: "tu modelo predeterminado",
    },
  },
  onboarding: {
    welcome: "Te damos la bienvenida",
    steps: {
      model: "Modelo",
      octavo: "Octavo",
      you: "Sobre ti",
      work: "Cómo trabaja Pine",
      start: "Empezar",
    },
    skip: "Omitir",
    model: {
      title: "Conecta un modelo",
      description:
        "Pine trabaja con los modelos de IA que elijas. Usa la opción que prefieras; puedes añadir la otra cuando quieras.",
      accountTitle: "Aldine Account",
      accountDescription:
        "Inicia sesión para usar los modelos y la búsqueda web de Octavo sin clave.",
      signedInAs:
        "Has iniciado sesión como {name}. Los modelos de Octavo están listos.",
      modelsPending:
        "Has iniciado sesión. Los modelos de Octavo aún no han llegado.",
      loadModels: "Cargar modelos",
      ownTitle: "Mi propia suscripción o clave de API",
      ownDescription:
        "Inicia sesión con una suscripción que ya tengas, como ChatGPT, o introduce una clave de API de un proveedor de modelos.",
      connectedTo: "Conectado a {providers}.",
      ownAction: "Conectar",
      noneChosen: "Ninguno elegido todavía",
    },
    octavo: {
      applying: "Aplicando la configuración optimizada de Octavo",
      title: "La configuración optimizada de Octavo está activa",
      description:
        "Como has iniciado sesión, Pine usa ahora los siguientes modelos de Octavo para estas tareas. Podrás cambiar cada uno más tarde en Ajustes › Modelos.",
      useOwn: "Usaré mis propios ajustes más tarde",
      retry: "Reintentar",
      undoFailed: "No se pudieron recuperar todos los ajustes anteriores",
    },
    you: {
      title: "¿Cómo quieres que Pine hable contigo?",
      description:
        "Pine lo tiene en cuenta al hablar y trabajar contigo. Podrás cambiarlo más adelante en Ajustes › Perfil de usuario.",
    },
    work: {
      title: "Elige cómo trabaja Pine",
      description:
        "Empieza con lo que te encaje. Podrás cambiarlo todo más adelante.",
      approvalLabel: "Cuándo te pregunta Pine antes",
      recommended: "Recomendado",
      approvalNote:
        "Se aplica a la conversación que empieces ahora. Las siguientes empiezan con «Aprobar automáticamente» y puedes cambiarlo cuando quieras debajo del cuadro de texto.",
    },
    start: {
      title: "Empieza una conversación",
      description: "Elige por dónde empezar y dile a Pine qué quieres hacer.",
      projectTitle: "Crear un proyecto",
      projectDescription: "Pine trabaja en las carpetas que elijas.",
      projectAction: "Crear",
      chatTitle: "Empezar sin carpeta",
      chatDescription:
        "Haz una pregunta o encarga una tarea ahora mismo. Puedes elegir una carpeta más adelante.",
      chatAction: "Empezar",
    },
    confirm: {
      modelTitle: "Revisa tus modelos",
      modelDescription:
        "Pine ya está conectado a un modelo. Déjalo como está o añade otra opción.",
      youTitle: "Revisa cómo te habla Pine",
      youDescription:
        "Estas son tus opciones actuales. Puedes cambiarlas aquí o más adelante en los ajustes.",
    },
    hint: {
      text: "Conecta un modelo para empezar a hablar con Pine.",
      action: "Conectar un modelo",
    },
    reopen: {
      title: "Configurar Pine",
      description:
        "Conecta un modelo, elige cómo trabaja Pine y empieza una conversación.",
    },
  },
  help: {
    previous: "Anterior",
    next: "Siguiente",
    done: "Listo",
    stepOf: "Paso {current} de {total}",
    goToStep: "Ir al paso {step}",
    tip: "Consejo",
    caution: "Atención",
    approvalModesGuide: "Cómo funcionan los modos de aprobación",
    contextWindowGuide: "Cómo funciona el contexto",
    modelsGuide: "Cómo funcionan los modelos",
    reasoningEffortGuide: "Cómo funciona el nivel de razonamiento",
    projectFoldersGuide: "Cómo funciona el acceso a carpetas",
    learnWhy: "Ver por qué",
    whyBlocked: "¿Por qué se bloqueó?",
    automationsGuide: "Cómo funcionan las automatizaciones",
    skillsGuide: "Cómo funcionan las Skills",
    mcpGuide: "Cómo funcionan los servidores MCP",
    memoryGuide: "Cómo funciona la memoria",
    hintShowGuide: "Ver la guía",
    hintDismiss: "Entendido",
    hints: {
      approvalCard:
        "¿Primera aprobación? Mira cuándo te pregunta Pine y por qué.",
      compaction:
        "Pine acaba de compactar el contexto: los mensajes anteriores se resumieron y el historial completo se conserva.",
      artifacts:
        "Aquí llegan los archivos que entrega Pine. Se pueden agrupar, conservan sus versiones y se arrastran directamente fuera.",
      subSessions:
        "Las subsesiones trabajan en paralelo y avisan a su sesión principal al terminar.",
      automationRun:
        "Esta es una ejecución automática: Pine hizo este trabajo por su cuenta.",
      memorySaved:
        "Pine guardó una nota que podrá usar en próximas conversaciones.",
      stopped: "Detenido. Los cambios hechos se conservan; di qué sigue.",
      steering:
        "Pine lo leerá al terminar el paso actual. Pulsa Intro otra vez para enviarlo ya.",
      skillUsed: "Pine usó una Skill y sigue sus instrucciones.",
      mcpUsed: "Pine usó una herramienta externa a través de un servidor MCP.",
    },
    firstUseHints: "Consejos de primera vez",
    firstUseHintsDescription:
      "Un consejo breve la primera vez que encuentras una función.",
    firstUseHintsReset: "Volver a mostrar",
    guides: "Guías",
    guidesDescription:
      "Guías breves e ilustradas sobre lo que Pine puede hacer y cómo sacarle el máximo partido.",
    groups: {
      start: "Primeros pasos",
      work: "Trabajar con Pine",
      extend: "Ampliar Pine",
      settings: "Ajustes explicados",
    },
  },
} as const;
