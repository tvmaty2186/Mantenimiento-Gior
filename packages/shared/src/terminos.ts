/**
 * Términos y condiciones de la app de técnicos (ADR 054). Cada cambio del texto lleva una versión nueva (fecha):
 * la app vuelve a pedir que se acepten y la aceptación queda guardada con la hora del servidor.
 */
export const VERSION_TERMINOS = '2026-12-06';

export interface SeccionTerminos {
  titulo: string;
  parrafos: string[];
}

export const TERMINOS: SeccionTerminos[] = [
  {
    titulo: 'Para qué es esta app',
    parrafos: [
      'La app es una herramienta de trabajo de la empresa. Sirve para recibir y hacer órdenes de trabajo, completar formularios, sacar fotos y registrar entregas y auditorías.',
    ],
  },
  {
    titulo: 'Ubicación',
    parrafos: [
      'La app necesita la ubicación del celular para trabajar: al empezar y terminar tareas, al enviar formularios y en las firmas queda guardado dónde estabas.',
      'En el horario laboral que defina la empresa, la app manda tu posición cada 2 minutos como máximo. La empresa también puede consultar tu ubicación en ese momento, sin aviso en cada consulta.',
      'Las posiciones se guardan 15 días y después se borran solas. Fuera del horario laboral no se manda tu posición.',
      'Si la ubicación está apagada o sin permiso, la app no deja empezar tareas.',
    ],
  },
  {
    titulo: 'Fotos, firmas y registros',
    parrafos: [
      'Las fotos, firmas y registros que hagas quedan guardados con la fecha y hora del servidor y no se pueden borrar: son evidencia del trabajo.',
    ],
  },
  {
    titulo: 'Tus datos',
    parrafos: [
      'Tus datos los ve solo la gente de tu empresa que tiene permiso para verlos. No se venden ni se usan para publicidad.',
      'Si tenés dudas o querés saber qué datos tuyos hay, hablá con el administrador de tu empresa.',
    ],
  },
];
