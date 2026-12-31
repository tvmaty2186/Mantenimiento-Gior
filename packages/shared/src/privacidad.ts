import type { SeccionTerminos } from './terminos';

/**
 * Política de privacidad de Gior Técnicos y del panel (ADR 201). Google Play la pide publicada en una dirección abierta
 * (`/privacidad`) y a la vista dentro de la app. Tiene que decir lo mismo que hace el sistema: si cambia qué se guarda,
 * cuánto tiempo o con qué servicio, se cambia acá en el mismo cambio, con fecha nueva.
 */
export const FECHA_PRIVACIDAD = '2026-12-31';

/** Aviso destacado que sale antes de pedir "Permitir todo el tiempo". La primera frase tiene la forma que pide Google Play. */
export const AVISO_UBICACION = [
  'Gior Técnicos recopila datos de ubicación para asignarte el trabajo más cercano y registrar tus llegadas y salidas de cada local, incluso cuando la app está cerrada o no la estás usando.',
  'Se manda solo en tu horario de trabajo, la ve tu empresa y se borra a los 15 días.',
  'Si aceptás, el celular te va a preguntar: elegí "Permitir todo el tiempo".',
];

export const PRIVACIDAD: SeccionTerminos[] = [
  {
    titulo: 'De qué se trata',
    parrafos: [
      'Gior Técnicos es una app de trabajo. La usan los técnicos de mantenimiento de una empresa para recibir y hacer sus órdenes de trabajo. Las cuentas las crea la empresa: no se puede abrir una cuenta desde la app.',
      'Esta política explica qué datos se guardan, para qué, quién los ve y cómo pedir que se borren. Vale para la app y para el panel web.',
    ],
  },
  {
    titulo: 'Ubicación',
    parrafos: [
      'La app recopila la ubicación del celular para asignar el trabajo más cercano, registrar la llegada y la salida de cada local y dejar constancia de dónde se hizo cada tarea. Lo hace incluso cuando la app está cerrada o no se está usando, solo si la persona da el permiso "Permitir todo el tiempo".',
      'En el horario de trabajo que define la empresa, la posición se manda cada 2 minutos como máximo, y la empresa puede consultarla en ese momento. Fuera de ese horario no se manda.',
      'Las posiciones del recorrido se guardan 15 días y después se borran solas. La ubicación de las tareas, los formularios y las firmas queda con el registro del trabajo.',
      'El permiso se puede sacar cuando se quiera desde los ajustes del celular. Sin ubicación, la app no deja iniciar ni finalizar tareas.',
    ],
  },
  {
    titulo: 'Qué otros datos se guardan',
    parrafos: [
      'Datos de la persona: nombre, usuario, mail, teléfono, foto de perfil y los datos laborales que carga la empresa, como el sector, los turnos y los documentos del legajo.',
      'Datos del trabajo: órdenes, formularios, fotos, archivos, firmas, pedidos de materiales, entregas, mensajes con los locales y un historial de cambios con fecha y hora.',
      'Datos del celular: un identificador para mandar los avisos, el modelo, la versión del sistema y los errores de la app, para poder arreglarlos.',
      'La cámara y las fotos se usan solo cuando la persona saca o elige una foto, o lee un código QR.',
    ],
  },
  {
    titulo: 'Para qué se usan y quién los ve',
    parrafos: [
      'Se usan solo para organizar y registrar el trabajo de mantenimiento. No se venden y no se usan para publicidad.',
      'Los ve la gente de la misma empresa que tiene permiso para verlos.',
      'Para funcionar, el sistema usa servicios de otras empresas que guardan o transportan los datos: Supabase (base de datos y archivos), Vercel (panel web), Google Firebase y Expo (avisos y actualizaciones de la app) y Google Drive (copias de seguridad, que se guardan cifradas). Los mapas son de OpenStreetMap.',
    ],
  },
  {
    titulo: 'Cómo se cuidan',
    parrafos: [
      'Los datos viajan cifrados. Cada persona entra con su usuario y contraseña y ve solo lo que le corresponde.',
      'Las copias de seguridad de la base se guardan 30 días, y una por mes durante un año. Las de fotos y archivos no tienen vencimiento.',
    ],
  },
  {
    titulo: 'Cómo pedir tus datos o que se borre tu cuenta',
    parrafos: [
      'Pedíselo al gerente de tu empresa o escribí al mail de contacto que figura en la página de Gior Técnicos en Google Play. En el pedido poné tu nombre, tu usuario y la empresa.',
      'Al eliminar la cuenta se quita el acceso y se borran el mail y el usuario. Si lo pedís, también se borran el teléfono, la foto y los documentos del legajo. Los registros del trabajo hecho (órdenes, fotos, firmas y entregas) se conservan con tu nombre, porque son la constancia de la empresa.',
    ],
  },
  {
    titulo: 'Menores y cambios',
    parrafos: [
      'La app es para personas que trabajan en la empresa. No está dirigida a menores de edad.',
      'Si esta política cambia, se publica acá con la fecha nueva.',
    ],
  },
];
