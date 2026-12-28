/** Política de privacidad y aviso legal (fase 138). Parte de los textos en español, reunidos en ../es.ts. */
import type { Messages } from '../de.ts';

export const legal: Messages['legal'] = {
  privacyLink: 'Privacidad',
  imprintLink: 'Aviso legal',
  licensesLink: 'Licencias',
  versionLabel: (version: string) => `Versión ${version}`,
  updated: 'Versión del 24 de diciembre de 2026',
  backToStart: 'Volver al inicio',
  backToGame: 'Volver al juego',
  loading: 'Cargando datos …',
  missing: 'Los datos del operador aún no se han configurado en este servidor.',
  emailLabel: 'Correo electrónico',
  privacy: {
    title: 'Política de privacidad',
    intro:
      'Quadrant Reign es un proyecto privado de afición sin ánimo de lucro. No hay publicidad, ni seguimiento, ni servicios de analítica, ni cookies. Los datos personales solo se tratan en la medida en que el juego los necesita. Esta página explica qué datos son, para qué se usan y durante cuánto tiempo.',
    controllerTitle: 'Responsable',
    controllerIntro: 'El responsable del tratamiento de datos (art. 4, apdo. 7 RGPD) es:',
    sections: [
      {
        title: 'Alojamiento y cifrado',
        paragraphs: [
          'El sitio web y el servidor de juego funcionan en un servidor de Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Alemania, en un centro de datos de la UE. Hetzner trata los datos como encargado del tratamiento conforme al art. 28 RGPD; existe un contrato de encargo del tratamiento.',
          'Todas las conexiones están cifradas con TLS (HTTPS y WSS).',
        ],
      },
      {
        title: 'Visita al sitio web',
        paragraphs: [
          'Cuando visitas el sitio, tu navegador transmite datos técnicamente necesarios, sobre todo tu dirección IP, para que la página pueda entregarse. El servidor web no guarda registros de acceso para ello. La base jurídica es el art. 6, apdo. 1, letra f RGPD (interés legítimo en la entrega del sitio).',
          'La antigua dirección en github.io solo muestra un aviso de que el juego se ha mudado. La gestiona GitHub Inc. (EE. UU.); GitHub trata las direcciones IP en cada acceso según su propia declaración de privacidad (docs.github.com/site-policy/privacy-policies). La transferencia a EE. UU. se basa en el Marco de Privacidad de Datos UE-EE. UU. El aviso lleva a la nueva dirección, dentro del enlace, los datos del juego guardados en tu navegador; esa parte del enlace nunca se envía a ningún servidor.',
        ],
      },
      {
        title: 'Almacenamiento en tu navegador',
        paragraphs: [
          'El juego guarda lo que necesita para funcionar en el almacenamiento de tu navegador (localStorage): tu partida de un jugador, tu inicio de sesión online, ajustes como el idioma y la apariencia, y marcas de lectura (p. ej. mensajes e informes leídos). Estos datos permanecen en tu dispositivo; el modo un jugador funciona íntegramente en el navegador. La base es el art. 25, apdo. 2, n.º 2 TDDDG (ley alemana), porque el almacenamiento es estrictamente necesario para el juego que has solicitado. Puedes borrarlos en cualquier momento en los ajustes de tu navegador.',
        ],
      },
      {
        title: 'Juego online y cuenta',
        paragraphs: [
          'Para jugar online creas una cuenta. El servidor guarda tu nombre de usuario, tu contraseña solo como hash irreversible y los inicios de sesión de tus dispositivos, también solo como hash; un inicio de sesión caduca a los 30 días. No se recoge ninguna dirección de correo electrónico. Preferiblemente no uses tu nombre real como nombre de usuario.',
          'El juego incluye tu imperio con su nombre, escudo, raza y todas las acciones de juego. Los demás jugadores ven el nombre de tu imperio, tu escudo y tus resultados, por ejemplo en la clasificación. La base jurídica es el art. 6, apdo. 1, letra b RGPD (prestación del juego que quieres usar).',
          'El estado de juego de una temporada se conserva hasta que termina la temporada. Después, la clasificación final (nombre del imperio, raza, escudo, puntos) y un archivo del estado de juego se conservan de forma permanente como resultado público de la temporada (art. 6, apdo. 1, letra f RGPD).',
          'El servidor guarda además tus logros con tu cuenta: qué niveles alcanzaste, cuándo y en qué mundo, tus mejores valores y tus puestos al final de las temporadas. Se conservan hasta que elimines tu cuenta (art. 6, apdo. 1, letra b RGPD).',
        ],
      },
      {
        title: 'Notificaciones push',
        paragraphs: [
          'Si activas las notificaciones push en los ajustes, tu navegador crea una suscripción en el servicio push de su fabricante (p. ej. Google Firebase Cloud Messaging en Chrome y Edge para Android, Mozilla en Firefox, Apple en Safari, Microsoft en Edge para Windows). El servidor guarda la dirección de esta suscripción con sus claves, tu cuenta, tu inicio de sesión en el dispositivo y los tipos de evento elegidos con sus textos. La base jurídica es el art. 6.1.a del RGPD (tu consentimiento al activarlo).',
          'Cuando ocurre un evento elegido mientras no estás conectado, el servidor envía un mensaje cifrado al servicio push, que lo entrega a tu dispositivo. El servicio push ve la dirección de la suscripción, la hora y el tamaño, pero no el contenido. Algunos proveedores tienen su sede en EE. UU.; la transferencia se basa en el Marco de Privacidad de Datos UE-EE. UU.',
          'La suscripción se elimina cuando desactivas el push, eliminas tu cuenta o el servicio push la declara no válida; además caduca al terminar tu sesión (cerrar sesión, cambiar la contraseña, tras 30 días sin uso). Puedes retirar tu consentimiento en cualquier momento en los ajustes del juego o del navegador.',
        ],
      },
      {
        title: 'Chat, denuncias e informes de batalla',
        paragraphs: [
          'Los mensajes de chat son visibles para los destinatarios del canal correspondiente. Se borran a los 90 días, también después de que termine una temporada. Si denuncias un mensaje, el equipo del juego ve la denuncia con su contexto; las denuncias se borran 90 días después de realizarse.',
          'Los informes de batalla y de espionaje, así como un registro de estos eventos para el equipo del juego, se borran a los 90 días mientras la temporada está en curso. Cuando termina una temporada, los informes se borran; el registro se conserva con los nombres de los imperios como parte del archivo de la temporada (art. 6, apdo. 1, letra f RGPD).',
        ],
      },
      {
        title: 'Comentarios',
        paragraphs: [
          'Si envías un comentario, el servidor guarda tu texto y datos técnicos (versión, idioma, vista abierta, ancho de pantalla) y, en el juego online, también tu nombre de usuario e imperio. Sirve para mejorar el juego (art. 6, apdo. 1, letra f RGPD). Si eliminas tu cuenta, el comentario se conserva sin ningún vínculo contigo.',
        ],
      },
      {
        title: 'Seguridad y registro del servidor',
        paragraphs: [
          'Para protegerse del abuso (demasiadas conexiones, intentos de inicio de sesión o mensajes), el servidor trata brevemente tu dirección IP en memoria. Al registrarte, cambiar la contraseña, eliminar la cuenta y en inicios de sesión rechazados, escribe tu dirección IP y tu nombre de usuario en su registro. También anota allí las solicitudes sospechosas (mensajes no válidos, acciones de juego no permitidas o rechazadas con una frecuencia inusual), resumidas por tipo y número, junto con tu nombre de usuario y tu imperio o, si no has iniciado sesión, tu dirección IP; no guarda su contenido. El registro se borra a los 14 días. La base jurídica es el art. 6, apdo. 1, letra f RGPD (seguridad del juego).',
          'El servidor hace una copia de seguridad de los datos del juego cada hora. Las copias se borran a los dos días; hasta entonces pueden contener todavía datos ya borrados. Antes de restaurar una copia, cosa poco frecuente, también se respalda el estado actual, que se borra como máximo a los 14 días. Además, cada día se guarda una copia cifrada de las copias de seguridad en un ordenador del responsable del juego, que se borra a los 14 días.',
        ],
      },
      {
        title: 'Eliminar tu cuenta y exportar tus datos',
        paragraphs: [
          'En la pestaña «Cuenta» puedes descargar tus datos y eliminar tu cuenta en cualquier momento. Al eliminarla, la IA asume tus imperios en todos los mundos con un nombre nuevo, tus mensajes de chat se eliminan, también los de temporadas anteriores, y los comentarios y las clasificaciones archivadas pierden su vínculo con tu cuenta. Los nombres de imperio en las clasificaciones finales de temporadas pasadas se mantienen como resultados del juego. En los demás mundos esto ocurre unos segundos después; si un mundo no está en marcha, lo hace en su próximo inicio. Para ello, el servidor guarda el número interno de la cuenta eliminada y las fechas de creación y eliminación, pero ningún nombre.',
        ],
      },
      {
        title: 'Destinatarios',
        paragraphs: [
          'Los datos no se venden ni se ceden a terceros. El único destinatario es el proveedor de alojamiento como encargado del tratamiento. No hay decisiones automatizadas ni elaboración de perfiles.',
          'Si has activado las notificaciones push, el servicio push de tu navegador recibe además los mensajes cifrados (véase «Notificaciones push»).',
        ],
      },
      {
        title: 'Tus derechos',
        paragraphs: [
          'Tienes derecho de acceso (art. 15 RGPD), rectificación (art. 16), supresión (art. 17), limitación del tratamiento (art. 18), portabilidad de los datos (art. 20) y oposición al tratamiento basado en intereses legítimos (art. 21). Dirígete a la dirección indicada arriba.',
          'También puedes presentar una reclamación ante una autoridad de control de protección de datos, en particular en el Estado miembro de la UE donde vivas.',
        ],
      },
    ],
  },
  imprint: {
    title: 'Aviso legal',
    lead: 'Información según el art. 5 DDG (Ley alemana de servicios digitales)',
    note: 'Quadrant Reign es un proyecto privado de afición sin ánimo de lucro.',
  },
  licenses: {
    title: 'Licencias',
    intro: 'El juego usa estas bibliotecas de código abierto. Aquí están sus avisos de copyright y los textos de sus licencias en el original inglés.',
  },
};
