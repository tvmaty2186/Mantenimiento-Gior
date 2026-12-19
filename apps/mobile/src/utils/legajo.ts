/** Validación del legajo propio en la app (las mismas reglas que el panel, ADR 093 y 139). */
export interface DatosLegajoApp {
  nombre: string;
  telefono: string;
  email: string;
  nombreUsuario: string;
}

const USUARIO_VALIDO = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const MAIL_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Devuelve los errores por campo (vacío si está todo bien). */
export function erroresLegajo(d: DatosLegajoApp): Partial<Record<keyof DatosLegajoApp, string>> {
  const e: Partial<Record<keyof DatosLegajoApp, string>> = {};
  if (!d.nombre.trim()) e.nombre = 'Escribí el nombre.';
  if (d.telefono.trim() && !/^[0-9+()\s-]{6,}$/.test(d.telefono.trim())) e.telefono = 'Escribí solo números.';
  const mail = d.email.trim().toLowerCase();
  if (mail && (mail.length > 254 || !MAIL_VALIDO.test(mail))) e.email = 'Escribí un email válido.';
  if (!USUARIO_VALIDO.test(d.nombreUsuario.trim().toLowerCase())) e.nombreUsuario = 'De 3 a 30 letras o números, sin espacios.';
  return e;
}
