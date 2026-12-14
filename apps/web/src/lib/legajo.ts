/** Reglas del legajo (ADR 093) que comparten el panel y la demo. La base hace lo mismo en privado.generar_nombre_usuario. */

const limpiar = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

export const NOMBRE_USUARIO_VALIDO = /^[a-z0-9][a-z0-9._-]{2,29}$/;

/** Primera letra del nombre + apellido ("María Gómez" → "mgomez"); si está usado, "mgomez2", "mgomez3"... */
export function generarNombreUsuario(nombre: string, apellido: string, usado: (u: string) => boolean = () => false): string {
  let n = nombre.trim();
  let a = apellido.trim();
  if (!a && n.includes(' ')) {
    a = n.slice(n.indexOf(' ') + 1);
    n = n.slice(0, n.indexOf(' '));
  }
  let base = limpiar(n).slice(0, 1) + limpiar(a);
  if (base.length < 3) base += 'usuario';
  base = base.slice(0, 26);
  let prueba = base;
  for (let i = 2; usado(prueba); i++) prueba = `${base}${i}`;
  return prueba;
}

/** CUIL con guiones a partir de lo que se escriba ("20301234569" → "20-30123456-9"); si no tiene 11 números, lo deja. */
export function formatearCuil(v: string): string {
  const d = v.replace(/\D/g, '');
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : v.trim();
}

/** Teléfono para wa.me: solo números, con 54 adelante si es un número argentino sin código de país. */
export function telefonoWhatsapp(tel: string): string {
  let d = tel.replace(/\D/g, '');
  if (d.startsWith('0')) d = d.slice(1);
  // Celular escrito con el 15 después de la característica (11 15 5555 0000): se le saca el 15.
  if (d.length === 12) {
    const i = [2, 3, 4].find((k) => d.slice(k, k + 2) === '15');
    if (i !== undefined) d = d.slice(0, i) + d.slice(i + 2);
  }
  if (d.length === 10) d = `549${d}`;
  return d;
}

/** Enlace de WhatsApp con el mensaje listo (a un número o, sin número, para elegir el contacto). */
export function enlaceWhatsapp(telefono: string, mensaje: string): string {
  const n = telefonoWhatsapp(telefono);
  return `https://wa.me/${n}?text=${encodeURIComponent(mensaje)}`;
}
