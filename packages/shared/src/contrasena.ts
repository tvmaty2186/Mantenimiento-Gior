/**
 * Contraseñas que se adivinan al primer intento (ADR 186). No obliga a mezclar símbolos: alcanza con que no sea de las
 * que prueba cualquiera, ni el nombre de la persona.
 */
const COMUNES = [
  'contrasena', 'contraseña', 'password', 'passw0rd', 'qwerty', 'qwertyuiop', 'asdfgh', 'asdfghjkl', 'argentina', 'bocajuniors', 'riverplate',
  'mantenimiento', 'tecnico', 'administrador', 'admin', 'gerente', 'usuario', 'bienvenido', 'cambiame', 'iloveyou', 'teamo', 'gior', 'hola',
];
const SECUENCIAS = ['01234567890123456789', '98765432109876543210', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm'];

const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** `true` si la contraseña es fácil de adivinar. `datos`: usuario, nombre, apellido o mail de la persona. */
export function contrasenaFacil(contrasena: string, datos: Array<string | null | undefined> = []): boolean {
  const c = plano(contrasena.trim());
  if (new Set(c).size < 4) return true; // 11111111, 12121212
  if (SECUENCIAS.some((s) => s.includes(c))) return true; // 12345678, qwertyuiop
  const mitad = c.slice(0, c.length / 2);
  if (c.length % 2 === 0 && c === mitad + mitad && mitad.length <= 6) return true; // 12341234, holahola
  // Una palabra conocida (o el nombre) y, a lo sumo, unos números o signos alrededor: gerente123, mrusso2026.
  const centro = c.replace(/^[^a-zñ]+|[^a-zñ]+$/g, '');
  const propias = datos.flatMap((d) => plano(d ?? '').split('@')[0]!.split(/[^a-z0-9ñ]+/)).filter((d) => d.length >= 3);
  return centro.length > 0 && [...COMUNES.map(plano), ...propias].some((p) => centro === p.replace(/[^a-zñ]+$/, '') || c === p);
}

/** Qué le falta a una contraseña nueva, o `null` si sirve. */
export function errorContrasena(contrasena: string, datos: Array<string | null | undefined> = []): string | null {
  if (contrasena.length < 8 || contrasena.length > 72) return 'Usá entre 8 y 72 caracteres.';
  if (contrasenaFacil(contrasena, datos)) return 'Es muy fácil de adivinar. Probá con tres palabras y un número.';
  return null;
}
