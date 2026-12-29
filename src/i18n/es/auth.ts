// Cuenta: registro e inicio de sesión, consentimiento, documentos legales y perfil. Textos en español: mantén las mismas claves en src/i18n/en/auth.ts.
export const auth = {
  auth: {
    errors: {
      required: 'Este campo es obligatorio.',
      nameTooLong: 'El nombre puede tener hasta 80 caracteres.',
      emailInvalid: 'Escribe un correo válido, por ejemplo nombre@gmail.com.',
      emailTaken: 'Ya existe una cuenta con este correo. Inicia sesión o recupera tu contraseña.',
      passwordShort: 'La contraseña debe tener al menos 8 caracteres.',
      passwordLong: 'La contraseña puede tener hasta 128 caracteres.',
      invalidCredentials: 'El correo o la contraseña no son correctos.',
      tooManyAttempts: 'Demasiados intentos seguidos. Espera un momento y vuelve a probar.',
      registrationUnavailable:
        'No se pudo completar el registro. Si ya tienes una cuenta, inicia sesión o recupera tu contraseña.',
      emailNotSent: 'No pudimos enviarte el correo. Inténtalo más tarde.',
      captchaRequired: 'Completa la verificación de seguridad para continuar.',
      captchaFailed: 'No se pudo validar la verificación de seguridad. Inténtalo de nuevo.',
      emailNotConfirmed:
        'Confirma tu correo con el enlace que te enviamos antes de iniciar sesión.',
    },
    emailPlaceholder: 'correo@gmail.com',
    login: 'Te damos la bienvenida',
    register: 'Únete a la mesa',
    welcomeTitle: 'Tu próxima partida empieza aquí.',
    welcomeDescription: 'Organiza torneos, sigue tus partidas y comparte la mesa con tu comunidad.',
    welcomeChips: {
      organize: 'Organiza torneos',
      follow: 'Sigue tus partidas',
      share: 'Comparte la mesa',
    },
    sharedDescription: 'Inicia sesión para seguir viendo.',
    loginDescription: 'Inicia sesión para volver a tus torneos y partidas.',
    registerDescription: 'Crea tu cuenta y empieza a jugar con tu comunidad.',
    passwordRequirement: 'Al menos 8 caracteres',
    requirementMet: ' (cumplido)',
    requirementPending: ' (pendiente)',
    recovery: 'Recupera tu contraseña',
    reset: 'Crea una contraseña nueva',
    confirmPassword: 'Confirmar contraseña',
    newPassword: 'Nueva contraseña',
    yourName: 'Tu nombre',
    nicknameHelp:
      'Es lo que verán los demás en torneos y clasificaciones. Tu nombre queda privado.',
    nicknameTaken: 'Ese apodo ya está en uso. Prueba con otro.',
    nicknameInvalid: 'El apodo debe tener entre 2 y 24 caracteres.',
    nicknameStepTitle: 'Elige tu apodo',
    continue: 'Continuar',
    signIn: 'Iniciar sesión',
    createAccount: 'Crear cuenta',
    sendInstructions: 'Enviar instrucciones',
    updatePassword: 'Actualizar contraseña',
    processing: 'Procesando…',
    noAccount: '¿No tienes cuenta?',
    signUp: 'Regístrate',
    backToLogin: 'Volver al inicio de sesión',
    forgotPassword: 'Olvidé mi contraseña',
    hidePassword: 'Ocultar contraseña',
    showPassword: 'Mostrar contraseña',
    localMode: 'Configura Supabase para activar el acceso real; el modo demo no requiere cuenta.',
    passwordsMismatch: 'Las contraseñas no coinciden.',
    recoverySent:
      'Si hay una cuenta con ese correo, te llegará un enlace. Revisa también la carpeta de spam.',
    recoveryLinkOpened: 'El enlace ya se abrió',
    recoveryLinkOpenedDescription:
      'Continúa en la pestaña que se abrió desde el correo. Esta ya no se puede usar para cambiar la contraseña.',
    closeTabHelp: 'Si el navegador no cierra esta pestaña, ciérrala manualmente.',
    resetPasswordDescription: 'Escribe y confirma la nueva contraseña para tu cuenta.',
    passwordReset: 'Tu contraseña se actualizó correctamente.',
    passwordResetDescription: 'Iniciando sesión…',
    invalidResetLink: 'Este enlace ya no es válido o venció. Solicita uno nuevo para continuar.',
    requestNewLink: 'Solicitar un enlace nuevo',
    operationFailed: 'No se pudo completar la operación.',
    confirming: 'Confirmando tu cuenta…',
    confirmed: '¡Cuenta confirmada!',
    reviewConfirmation: 'Revisa la confirmación',
    confirmedDescription:
      'Ya puedes cerrar esta pestaña y volver a la ventana original. Entrarás al panel automáticamente.',
    confirmationDescription:
      'Estamos validando el enlace. Espera un momento o vuelve a abrir el enlace del correo.',
    closeTab: 'Cerrar pestaña',
    googleUnavailable: 'Supabase no está configurado para iniciar sesión con Google.',
    googleFailed: 'No se pudo iniciar sesión con Google.',
    continueWith: 'o',
    redirectingGoogle: 'Redirigiendo a Google…',
    signInGoogle: 'Iniciar sesión con Google',
    continueGoogle: 'Continuar con Google',
    legalAgreement: 'He leído y acepto los',
    legalAgreementConnector: ' y ',
    terms: 'Términos y condiciones',
    privacy: 'Política de privacidad',
    legalAgreementSuffix: '.',
    legalConsentRequired:
      'Debes aceptar los Términos y condiciones y la Política de privacidad para crear una cuenta.',
    ageAgreement:
      'Tengo 16 años o más, o permiso de mi madre, padre o tutor para usar la aplicación.',
    ageConsentRequired: 'Confirma tu edad o que tienes permiso para crear una cuenta.',
    roleQuestion: '¿Cómo usarás la plataforma?',
    roleHelp: 'Tu rol define la experiencia de tu cuenta.',
    invitationPlayerTitle: 'Tu cuenta será de jugador',
    invitationPlayerHelp: 'Esta invitación se asociará a una cuenta de jugador.',
    roleSaveFailed: 'No se pudo guardar tu rol. Inténtalo de nuevo.',
    rolePlayer: 'Jugador',
    rolePlayerDescription: 'Únete a torneos, consulta tus mesas e historial.',
    roleOrganizer: 'Organizador',
    roleOrganizerDescription: 'Crea torneos, administra participantes y comparte invitaciones.',
  },
  legalConsent: {
    title: 'Acepta los documentos legales',
    description: 'Antes de usar tu nueva cuenta, revisa y acepta los siguientes documentos.',
    saveFailed: 'No se pudo guardar tu aceptación. Inténtalo de nuevo.',
    saving: 'Guardando…',
  },
  legal: {
    closeTab: 'Cerrar pestaña',
    privacy: {
      title: 'Política de privacidad',
      updated:
        'Fecha de vigencia: 22 de septiembre de 2026. Última actualización: 29 de diciembre de 2026',
      intro:
        'Esta Política de privacidad explica cómo EDH Tournaments maneja la información personal cuando utilizas la plataforma. Es una descripción operativa de la aplicación actual y no constituye asesoría legal.',
      sections: [
        {
          title: '1. Responsable del tratamiento y contacto',
          paragraphs: [
            'El responsable del tratamiento es Jocsan Pérez Coto, ubicado en San José, Costa Rica. Para solicitudes o consultas de privacidad, escribe a edhtournamentscr@gmail.com.',
          ],
        },
        {
          title: '2. Información que procesamos',
          paragraphs: [
            'Información de la cuenta. Cuando te registras con correo electrónico, EDH Tournaments procesa tu dirección de correo y nombre para mostrar. Supabase Auth gestiona la autenticación de contraseñas; la aplicación no recibe ni almacena hashes de contraseñas.',
            'Información de inicio de sesión con Google. Si eliges iniciar sesión con Google, Supabase Auth proporciona la autenticación mediante la información básica de identidad de OpenID Connect de Google. Puede incluir el nombre, el correo y la foto de perfil facilitados por Google. EDH Tournaments utiliza esta información para crear o identificar tu cuenta y mostrar tu nombre y tu foto. No solicitamos acceso a Gmail, Google Drive, contactos, calendarios ni otros datos de Google.',
            'Contenido de torneos. Los organizadores pueden proporcionar nombres de torneos, formatos, nombres de jugadores, rondas, asignaciones de mesa, puntuaciones, eliminaciones, clasificaciones e información opcional. Los torneos públicos pueden mostrar el contenido relevante mediante su enlace público. Un organizador puede inscribir por su nombre a personas que no tienen cuenta.',
            'Mazos. Los jugadores pueden guardar el nombre, el enlace y el comandante de sus mazos y elegir con cuál participan en un torneo. El mazo elegido puede verse en la página del torneo.',
            'Partidas de torneo con Life Counter. Si tu mesa envía su resultado desde la app Life Counter EDH Tournaments, guardamos quién lo envió, el resultado y un resumen de la partida: duración, turnos, vidas, mulligans, tiempo de cada jugador y cómo quedó fuera. Quien organiza ve el resultado; tú ves tus promedios en tus estadísticas. Se borran con el torneo.',
            'Fotos. Puedes subir una foto de perfil y, si organizas, imágenes de tus torneos, eventos y sedes, y una foto de los ganadores al terminar un torneo. Son opcionales. Pide permiso a las personas que salgan en una foto antes de subirla. Cualquier persona que tenga la dirección de una imagen puede verla, aunque el torneo, el evento o la sede sea privado.',
            'Eventos y sedes. Los organizadores pueden guardar eventos y sedes con su nombre, dirección, teléfono, sitio web y punto en el mapa. Todos los datos de una sede pública son visibles para cualquiera. La dirección y el contacto de una sede privada solo los ven quien organiza, quien participa y la administración. Si tienes una cuenta de jugador, guardamos las sedes que sigues hasta que dejes de seguirlas o elimines tu cuenta. Quien administra una sede ve cuántas personas la siguen, pero no quiénes son.',
            'Ubicación del dispositivo. Solo la pedimos si pulsas un botón para usarla y tu navegador te pide permiso. En Explorar se usa en tu navegador para ordenar por distancia y no la guardamos. Si la usas para marcar una sede, ese punto se guarda como parte de la sede.',
            'Accesos a la cuenta. Cada vez que inicias sesión guardamos la fecha, la dirección IP, el país y la ciudad aproximados, el navegador, el sistema operativo y el tipo de dispositivo. De los intentos fallidos guardamos los mismos datos y el correo escrito, parcialmente oculto y como un código que no permite leerlo. Los usamos para proteger las cuentas, detectar usos indebidos y saber desde qué lugares se usa la aplicación.',
            'Perfil de jugador y amigos. Si tienes una cuenta de jugador, las demás personas con cuenta pueden ver tu apodo, tu foto y la fecha en que te uniste. En Configuración, en Privacidad, eliges quién ve además los mazos que guardaste y tus resultados y comandantes en torneos públicos: solo tú, tus amigos o todos. De entrada los ven solo tus amigos, que son las personas cuya solicitud aceptas o que aceptan la tuya. Con «Todos», cualquier persona con el enlace /u/tu-apodo puede verlos, aunque no tenga cuenta. Guardamos tus amigos y las solicitudes, con sus fechas, hasta que se quiten o elimines tu cuenta. Tu correo y tu nombre no se muestran nunca.',
            'Almacenamiento técnico y analítica. La aplicación utiliza el almacenamiento local del navegador para el idioma elegido, datos locales de demostración cuando el backend alojado no está configurado, y datos de autenticación o sesión necesarios para Supabase Auth. En producción, Vercel Web Analytics registra de forma agregada y sin cookies de terceros las visitas, páginas vistas y datos técnicos de navegación para entender el uso del sitio.',
            'Registro de errores. Cuando algo falla en la aplicación, guardamos en nuestra base de datos una descripción técnica del fallo, la página donde ocurrió, el navegador y sistema operativo y, si iniciaste sesión, tu cuenta. Lo usamos solo para corregir el problema, quitamos correos y códigos del texto y se borra después de unos 90 días sin repetirse.',
            'Comentarios. Si nos escribes desde la página principal, guardamos tu mensaje, tu nombre y el correo que dejes (es opcional) o, si iniciaste sesión, tu cuenta. Los usamos solo para leerte, responderte y mejorar la aplicación. Se borran después de un año o junto con tu cuenta.',
          ],
        },
        {
          title: '3. Por qué usamos la información',
          paragraphs: [
            'Usamos la información de la cuenta para autenticar usuarios, mantener su perfil de organizador y ofrecer recuperación de cuenta. Usamos el contenido de los torneos para operar las funciones de gestión y, cuando un organizador hace público un torneo, para mostrar su vista pública. Usamos los datos de eventos y sedes para mostrar dónde y cuándo se juega, y los registros de acceso para la seguridad del servicio. Usamos el almacenamiento técnico estrictamente necesario para mantener la aplicación funcionando y conservar el idioma o sesión seleccionados, y las estadísticas agregadas para comprender el uso del sitio.',
          ],
        },
        {
          title: '4. Base legal y consentimiento',
          paragraphs: [
            'Procesamos información según sea necesario para prestar el servicio solicitado por la persona usuaria y, cuando corresponde, con base en su aceptación de los Términos y condiciones y esta Política de privacidad. Las cuentas nuevas registran la fecha y versión de esa aceptación. Puedes retirar el consentimiento o solicitar eliminación como se describe abajo; esto puede impedir el uso continuado de funciones que dependan de la cuenta.',
          ],
        },
        {
          title: '5. Proveedores de servicio y transferencias internacionales',
          paragraphs: [
            'Supabase proporciona los servicios de autenticación, base de datos y almacenamiento de imágenes para la aplicación de producción configurada. Google proporciona el servicio de identidad para iniciar sesión con Google cuando se utiliza esa opción. Vercel proporciona el alojamiento y Vercel Web Analytics para las estadísticas agregadas de visitas. Cloudflare Turnstile comprueba que quien usa los formularios de cuenta no sea un programa automático. Estos proveedores pueden procesar información en países distintos al tuyo.',
            'Otros servicios reciben solo lo necesario para una función: ipwho.is recibe la dirección IP al iniciar sesión para calcular el país y la ciudad aproximados; OpenStreetMap entrega los mapas y recibe la zona que estás viendo; Scryfall recibe el comandante que buscas y entrega las imágenes de las cartas; y PayPal entrega el icono del enlace de apoyo de la página principal. Como en cualquier visita a un sitio web, los servicios que carga tu navegador también reciben tu dirección IP. Los enlaces a otros sitios, como PayPal, Google Maps, Magic Companion, Moxfield o Archidekt, se rigen por las políticas de esos sitios.',
            'La información obtenida mediante inicio de sesión con Google se accede únicamente para autenticación básica, se utiliza solo para crear o identificar la cuenta, se almacena solo según sea necesario para el perfil y flujo de autenticación, y no se vende ni comparte para publicidad. Se elimina con la cuenta cuando corresponde, sujeto a los límites de conservación indicados abajo. Este uso está sujeto a la Política de datos de usuario de los servicios de API de Google, incluidos sus requisitos de uso limitado.',
          ],
        },
        {
          title: '6. Conservación y seguridad',
          paragraphs: [
            'Conservamos la información de cuentas y torneos mientras la cuenta o torneo relacionado permanezca activo y durante un período limitado posterior cuando sea razonablemente necesario para seguridad, prevención de fraude, atención de disputas u obligaciones legales. De los registros de acceso, la dirección IP se borra después de unos 90 días; la fecha, el país y la ciudad aproximados, el navegador, el sistema operativo y el tipo de dispositivo se conservan mientras exista la cuenta y se borran con ella. Los intentos fallidos se borran después de unos 90 días. Aplicamos salvaguardas técnicas y organizativas razonables, pero ningún servicio en línea puede garantizar seguridad absoluta.',
          ],
        },
        {
          title: '7. Tus derechos y eliminación de cuenta',
          paragraphs: [
            'Sujeto a la ley aplicable, puedes solicitar acceso, corrección, actualización, eliminación o restricción de tu información personal, y retirar el consentimiento. Puedes descargar tus datos y eliminar tu cuenta desde Configuración; si tienes torneos, primero debes eliminarlos. También puedes solicitarlo escribiendo a edhtournamentscr@gmail.com desde el correo de la cuenta con el asunto “Solicitud de eliminación de cuenta”. Podemos solicitar verificación de identidad antes de actuar. Al eliminar una cuenta de jugador, los torneos en los que participó conservan sus resultados y el nombre con el que se inscribió, ya sin relación con la cuenta. Puedes pedir que ese nombre se quite. También puede conservarse información limitada cuando sea necesaria para seguridad, prevención de fraude u obligaciones legales.',
            'Si un organizador anotó tu nombre y no tienes cuenta, tienes los mismos derechos: puedes pedírselo a quien organizó el torneo o escribirnos al mismo correo.',
          ],
        },
        {
          title: '8. Cookies, almacenamiento local y menores de edad',
          paragraphs: [
            'La aplicación no utiliza intencionalmente cookies no esenciales de publicidad ni cookies de terceros para la analítica. Vercel Web Analytics mide las visitas con datos agregados y sin cookies de terceros. Solo utiliza el almacenamiento local y las tecnologías de sesión descritas arriba, además del almacenamiento estrictamente necesario de proveedores para autenticación. Para crear una cuenta hay que confirmar que se tienen 16 años o más, o el permiso de la madre, el padre o el tutor. No guardamos la edad. Si crees que un menor proporcionó información personal sin autorización adecuada, contáctanos en edhtournamentscr@gmail.com.',
          ],
        },
        {
          title: '9. Costa Rica y cambios a la política',
          paragraphs: [
            'Esta política busca leerse de forma coherente con los principios generales de la Ley N.º 8968 de Costa Rica sobre Protección de la Persona frente al Tratamiento de sus Datos Personales. No representa una garantía de cumplimiento legal ni asesoría legal. Podemos actualizar esta política para reflejar cambios al servicio o requisitos legales; la fecha de actualización aparecerá al inicio de esta página.',
          ],
        },
      ],
    },
    terms: {
      title: 'Términos y condiciones',
      updated:
        'Fecha de vigencia: 22 de septiembre de 2026. Última actualización: 27 de diciembre de 2026',
      intro:
        'Estos Términos y condiciones rigen el uso de EDH Tournaments. Son una descripción operativa del servicio actual y no constituyen asesoría legal.',
      sections: [
        {
          title: '1. Servicio y parte responsable',
          paragraphs: [
            'EDH Tournaments es una plataforma para que organizadores creen torneos multijugador de TCG, administren participantes, rondas, resultados y clasificaciones, y opcionalmente compartan una vista pública del torneo. El servicio es operado por Jocsan Pérez Coto, disponible en edhtournamentscr@gmail.com.',
          ],
        },
        {
          title: '2. Elegibilidad y cuentas',
          paragraphs: [
            'Debes proporcionar información precisa, mantener seguras las credenciales de tu cuenta y utilizar una dirección de correo que controles. Eres responsable de la actividad realizada mediante tu cuenta. Las personas usuarias existentes pueden iniciar sesión mediante el método de autenticación disponible para su cuenta. Crear una cuenta nueva exige aceptar estos Términos y la Política de privacidad, y tener 16 años o más o el permiso de tu madre, padre o tutor.',
          ],
        },
        {
          title: '3. Uso aceptable',
          paragraphs: [
            'Puedes utilizar el servicio para organizar y seguir torneos legales de TCG. No debes intentar acceder a la cuenta de otra persona, interferir con el servicio, eludir controles de seguridad, enviar código malicioso, infringir derechos de terceros ni usar la plataforma para actividades ilegales, abusivas, engañosas o dañinas.',
          ],
        },
        {
          title: '4. Contenido de usuarios y torneos públicos',
          paragraphs: [
            'Sigues siendo responsable del contenido de torneos que envíes, incluidos nombres de participantes, puntuaciones, resultados e información opcional. Debes tener una base adecuada para proporcionar esa información. Si haces público un torneo, entiendes que su vista pública puede exponer los detalles destinados a participantes y espectadores. No publiques información personal sensible mediante los campos del torneo.',
            'Si inscribes a personas que no tienen cuenta, avísales que su nombre y sus resultados pueden aparecer en la página pública del torneo. Publica la dirección, el teléfono o la ubicación de una sede solo si puedes hacerlo, y sube únicamente imágenes que tengas derecho a usar.',
          ],
        },
        {
          title: '5. Propiedad intelectual',
          paragraphs: [
            'El software, la marca y el diseño de la plataforma siguen siendo propiedad de sus respectivos titulares. Conservas los derechos sobre el contenido que envías y otorgas al servicio el permiso limitado necesario para almacenar, mostrar y procesar ese contenido para operar la plataforma y su vista pública de torneos.',
          ],
        },
        {
          title: '6. Contenido de fans no oficial',
          paragraphs: [
            'EDH Tournaments es contenido de fans no oficial permitido conforme a la Política de contenido de fans. No está aprobado ni respaldado por Wizards. Partes de los materiales utilizados son propiedad de Wizards of the Coast. © Wizards of the Coast LLC.',
            'EDH Tournaments es una plataforma comunitaria independiente de torneos. Los organizadores son responsables de obtener los permisos requeridos para sus torneos y no deben presentar un torneo como oficial, patrocinado o aprobado por Wizards salvo que estén autorizados.',
          ],
        },
        {
          title: '7. Disponibilidad, cambios y terceros',
          paragraphs: [
            'Podemos mantener, modificar, suspender o descontinuar partes del servicio cuando sea razonablemente necesario. No prometemos disponibilidad ininterrumpida ni libre de errores. La autenticación y la infraestructura pueden depender de servicios de terceros, incluidos Supabase, inicio de sesión con Google, Vercel, Cloudflare, OpenStreetMap y Scryfall, cada uno sujeto a sus propios términos y prácticas de privacidad.',
          ],
        },
        {
          title: '8. Suspensión, cancelación y eliminación',
          paragraphs: [
            'Podemos suspender o retirar el acceso cuando sea razonablemente necesario para proteger el servicio, sus usuarios o derechos legales. Puedes dejar de usar el servicio en cualquier momento. Puedes eliminar tu cuenta desde Configuración o solicitarlo a edhtournamentscr@gmail.com, como explica la Política de privacidad; puede requerirse verificación de identidad.',
          ],
        },
        {
          title: '9. Responsabilidad',
          paragraphs: [
            'En la medida permitida por la ley aplicable, el servicio se proporciona según disponibilidad. No garantizamos resultados de torneos, disponibilidad de datos, compatibilidad ni acceso ininterrumpido. Nada de estos Términos excluye responsabilidad que legalmente no pueda excluirse.',
          ],
        },
        {
          title: '10. Cambios, ley aplicable y contacto',
          paragraphs: [
            'Podemos actualizar estos Términos cuando cambie el servicio o los requisitos aplicables. La fecha de vigencia se mostrará al inicio de esta página. Estos Términos se rigen por las leyes de la República de Costa Rica. Esto no te quita los derechos que la ley de tu país de residencia te otorgue y que no puedan renunciarse. Las preguntas sobre estos Términos pueden enviarse a edhtournamentscr@gmail.com.',
          ],
        },
      ],
    },
  },
  myData: {
    title: 'Mis datos en EDH Tournaments',
    generated: 'Generado el {{date}}',
    print: 'Guardar como PDF',
    failed: 'No se pudieron cargar tus datos. Recarga la página para intentarlo de nuevo.',
    footer:
      'Incluye lo que EDH Tournaments guarda de tu cuenta. Para corregir algo, usa Configuración o escríbenos desde Acerca de.',
    account: {
      title: 'Cuenta',
      nickname: 'Apodo',
      name: 'Nombre',
      email: 'Correo',
      role: 'Tipo de cuenta',
      signIn: 'Inicio de sesión',
      createdAt: 'Cuenta creada',
      terms: 'Términos aceptados',
      privacy: 'Privacidad aceptada',
      publicProfile: 'Quién ve tu perfil',
    },
    values: {
      role: {
        player: 'Jugador',
        organizer: 'Organizador',
        admin: 'Administrador',
        super_admin: 'Superadministrador',
      },
      provider: { email: 'Correo y contraseña', google: 'Google' },
      visibility: { public: 'Todos', friends: 'Mis amigos', private: 'Solo yo' },
      status: { activo: 'Activo', finalizado: 'Finalizado' },
    },
    decks: {
      title: 'Mazos',
      name: 'Nombre',
      commander: 'Comandante',
      link: 'Enlace',
      empty: 'No tienes mazos guardados.',
    },
    friends: { title: 'Amigos', empty: 'Todavía no tienes amigos.' },
    venues: { title: 'Sedes que sigues', empty: 'Todavía no sigues ninguna sede.' },
    played: {
      title: 'Torneos jugados',
      tournament: 'Torneo',
      registeredAs: 'Inscrito como',
      position: 'Puesto',
      positionValue: '#{{position}} de {{count}}',
      inProgress: 'En juego',
      record: 'V-E-D',
      recordValue: '{{wins}}-{{draws}}-{{losses}}',
      empty: 'Todavía no te has inscrito en torneos.',
    },
    organized: {
      title: 'Torneos organizados',
      tournament: 'Torneo',
      status: 'Estado',
      players: 'Jugadores',
      rounds: 'Rondas',
      roundsValue: '{{completed}} de {{planned}}',
      empty: 'Todavía no has creado torneos.',
    },
  },
  profile: {
    title: 'Mi perfil',
    shortTitle: 'Perfil',
    avatar: 'Foto de perfil',
    nameHelp: 'Privado: solo lo ves tú.',
    changeAvatar: 'Cambiar foto',
    removeAvatar: 'Quitar foto',
    cropAvatarTitle: 'Ajustar foto',
    cropAvatarDescription: 'Encuadra tu foto antes de guardarla.',
    cropAvatarHelp: 'Arrastra el círculo para moverlo y usa el control para cambiar su tamaño.',
    zoom: 'Zoom',
    cropSize: 'Tamaño del recorte',
    usePhoto: 'Usar foto',
    savePhoto: 'Guardar foto',
    avatarSaved: 'Foto de perfil actualizada.',
    passwordTitle: 'Contraseña',
    currentPassword: 'Contraseña actual',
    newPassword: 'Nueva contraseña',
    confirmNewPassword: 'Confirmar nueva contraseña',
    changePassword: 'Cambiar contraseña',
    changingPassword: 'Cambiando…',
    passwordUpdated: 'Contraseña actualizada.',
    passwordFailed: 'No se pudo cambiar la contraseña.',
    currentPasswordWrong: 'La contraseña actual no es correcta.',
    samePassword: 'La nueva contraseña debe ser distinta de la actual.',
    googlePasswordDescription:
      'Inicias sesión con Google. Tu contraseña se administra desde tu Cuenta de Google.',
    deleteTitle: 'Eliminar cuenta',
    deleteDescription:
      'Esta acción no se puede deshacer. Si tienes torneos, primero debes eliminarlos; la transferencia aún no está disponible.',
    deleteAction: 'Eliminar cuenta',
    deleteConfirm:
      'Se eliminarán tu cuenta y el acceso a tus datos. Esta acción no se puede deshacer.',
    deleteKeyword: 'ELIMINAR',
    deleteTypeConfirmStart: 'Escribe',
    deleteTypeConfirmEnd: 'para confirmar',
    deleting: 'Eliminando…',
    deleteFailed: 'No se pudo eliminar la cuenta.',
    avatarHelp: 'JPG, PNG o WebP de hasta 2 MB.',
    avatarInvalid: 'Elige una imagen JPG, PNG o WebP de hasta 2 MB.',
    role: 'Rol de cuenta',
    roles: {
      player: 'Jugador',
      organizer: 'Organizador',
      admin: 'Administrador',
      super_admin: 'Superadministrador',
    },
    saved: 'Perfil actualizado.',
    saveFailed: 'No se pudo actualizar el perfil.',
    saving: 'Guardando…',
  },
};
