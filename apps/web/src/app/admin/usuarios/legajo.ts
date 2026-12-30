'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { errorContrasena } from '@gior/shared';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import type { DatosLegajo } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { NOMBRE_USUARIO_VALIDO } from '@/lib/legajo';
import { erroresPorCampo, leer } from '@/lib/validacion';
import { textos } from '@gior/ui/textos';

export interface EstadoLegajo {
  mensaje?: string;
  errores?: Record<string, string>;
  /** Invitación por WhatsApp: el enlace para mandar y a quién. */
  compartir?: { enlace: string; nombre: string; telefono: string; usuario: string; usuarioId?: string | null; aviso?: string | null };
  /** Alta con contraseña (ADR 112): con qué usuario entra. */
  creado?: { nombre: string; telefono: string; usuario: string; usuarioId?: string | null; aviso?: string | null };
  /** Contraseña puesta desde la ficha de la persona (ADR 112). */
  contrasenaPuesta?: boolean;
}

const CAMPOS = [
  'nombre', 'apellido', 'telefono', 'nombreUsuario', 'sector', 'vehiculo', 'talleRemera', 'tallePantalon', 'talleCalzado',
  'talleCampera',
] as const;

const texto = (max: number) => z.string().trim().max(max, `Usá hasta ${max} caracteres.`);

const esquemaLegajo = z.object({
  nombre: z.string().trim().min(1, 'Escribí el nombre.').max(80, 'Usá hasta 80 caracteres.'),
  apellido: texto(80),
  telefono: z.string().trim().max(30, 'Usá hasta 30 caracteres.').refine((v) => v === '' || /^[0-9+()\s-]{6,}$/.test(v), 'Escribí solo números.'),
  nombreUsuario: z.string().trim().toLowerCase().refine((v) => NOMBRE_USUARIO_VALIDO.test(v), 'De 3 a 30 letras o números, sin espacios.'),
  sector: texto(60),
  vehiculo: texto(80),
  talleRemera: texto(10),
  tallePantalon: texto(10),
  talleCalzado: texto(10),
  talleCampera: texto(10),
});

function leerLegajo(formulario: FormData) {
  return esquemaLegajo.safeParse(leer(formulario, CAMPOS));
}

/** Sube la foto elegida (ya convertida a JPG en el navegador). Devuelve el mensaje de error, si hubo. */
async function subirFoto(empresaId: string, usuarioId: string, formulario: FormData): Promise<string | null> {
  const foto = formulario.get('foto');
  if (!(foto instanceof File) || foto.size === 0) return null;
  if (foto.type !== 'image/jpeg' || foto.size > 1024 * 1024) return 'La foto tiene que ser JPG de menos de 1 MB.';
  const r = await (await repositorio()).guardarFotoLegajo(empresaId, usuarioId, foto);
  return r.ok ? null : r.mensaje;
}

/** Guarda el legajo (la persona o quien edita usuarios). Vuelve a la misma pantalla con "guardado". */
export async function guardarLegajo(_previo: EstadoLegajo, formulario: FormData): Promise<EstadoLegajo> {
  const r = leerLegajo(formulario);
  // ADR 139: el mail es parte del legajo. Vacío: queda sin mail y entra con su nombre de usuario.
  const email = formulario.has('email') ? String(formulario.get('email') ?? '').trim().toLowerCase() : null;
  const cambiaMail = email !== null && email !== String(formulario.get('emailAnterior') ?? '').trim().toLowerCase();
  const errores = r.success ? {} : erroresPorCampo(r.error);
  if (cambiaMail && email && !z.string().email().safeParse(email).success) errores.email = 'Escribí un email válido.';
  if (!r.success || Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const usuarioId = String(formulario.get('usuarioId') ?? '');
  const volver = String(formulario.get('volver') ?? '/admin/mi-legajo');
  const repo = await repositorio();
  // Primero el mail: si no se puede (repetido, sin permiso), no se guarda nada y se corrige en el mismo formulario.
  if (cambiaMail) {
    const m = await repo.cambiarMail(empresa.id, usuarioId, email ?? '');
    if (!m.ok) return { errores: { email: m.mensaje }, mensaje: m.mensaje };
  }
  const res = await repo.guardarLegajo(empresa.id, usuarioId, r.data as DatosLegajo, Number(formulario.get('version') ?? 0));
  if (!res.ok) return { mensaje: res.mensaje };
  const errorFoto = await subirFoto(empresa.id, usuarioId, formulario);
  if (errorFoto) return { mensaje: errorFoto };
  revalidatePath('/admin', 'layout');
  if (volver === '/local/mi-legajo') {
    revalidatePath('/local', 'layout');
    redirect('/local/mi-legajo?guardado=1');
  }
  redirect(`${volver.startsWith('/admin/') ? volver : '/admin/mi-legajo'}?guardado=1`);
}

/** Adonde lleva el enlace de la invitación: la página para elegir contraseña de este mismo panel. */
async function urlBienvenida() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/bienvenida`;
}

const esquemaInvitar = z.object({
  canal: z.enum(['mail', 'whatsapp', 'contrasena']),
  email: z.string().trim().toLowerCase().max(254, 'Es muy largo.'),
  rolId: z.string().min(1, 'Elegí un rol.'),
});

/** Contraseña y su repetición (igual que Bienvenida): devuelve los errores por campo, si hay. */
function erroresContrasena(formulario: FormData): Record<string, string> {
  const contrasena = String(formulario.get('contrasena') ?? '');
  const repetir = String(formulario.get('repetir') ?? '');
  const falta = errorContrasena(contrasena, ['nombreUsuario', 'nombre', 'apellido', 'email'].map((c) => String(formulario.get(c) ?? '')));
  if (falta) return { contrasena: falta };
  if (contrasena !== repetir) return { repetir: 'Las contraseñas no coinciden.' };
  return {};
}

/**
 * Invita con el legajo ya cargado. Por mail: vuelve a la lista. Por WhatsApp: muestra el enlace para mandar.
 * Con contraseña (ADR 112): la cuenta queda creada y muestra con qué usuario entra.
 */
export async function invitarConLegajo(_previo: EstadoLegajo, formulario: FormData): Promise<EstadoLegajo> {
  const repo = await repositorio();
  const crudo = leer(formulario, CAMPOS);
  if (!crudo.nombreUsuario?.trim() && crudo.nombre?.trim()) {
    formulario.set('nombreUsuario', await repo.proponerNombreUsuario(crudo.nombre, crudo.apellido ?? ''));
  }
  const l = leerLegajo(formulario);
  const i = esquemaInvitar.safeParse(leer(formulario, ['canal', 'email', 'rolId']));
  const errores = { ...(l.success ? {} : erroresPorCampo(l.error)), ...(i.success ? {} : erroresPorCampo(i.error)) };
  if (i.success) {
    if (i.data.canal === 'mail' && !i.data.email) errores.email = 'Escribí el mail o elegí WhatsApp.';
    // Por WhatsApp el enlace se manda a ese número (informe de prueba del 15/12).
    if (i.data.canal === 'whatsapp' && !String(formulario.get('telefono') ?? '').trim()) errores.telefono = 'Escribí el teléfono para mandarle el WhatsApp.';
    if (i.data.canal === 'contrasena') Object.assign(errores, erroresContrasena(formulario));
    if (i.data.email && !z.string().email().safeParse(i.data.email).success) errores.email = 'Escribí un email válido.';
  }
  if (!l.success || !i.success || Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const datos = l.data as DatosLegajo;
  const res = await repo.invitarUsuario(
    empresa.id,
    {
      email: i.data.email, nombre: datos.nombre, apellido: datos.apellido, telefono: datos.telefono,
      nombreUsuario: datos.nombreUsuario, canal: i.data.canal, rolId: i.data.rolId, locales: formulario.getAll('locales').map(String),
      ...(i.data.canal === 'contrasena' ? { contrasena: String(formulario.get('contrasena')) } : {}),
    },
    await urlBienvenida(),
  );
  if (!res.ok) return { mensaje: res.mensaje };
  // El legajo se guarda solo si la persona es nueva en la empresa (si ya existía, lo completa ella).
  if (res.datos.usuarioId) {
    const actual = await repo.legajo(empresa.id, res.datos.usuarioId);
    if (actual && actual.version === 0) {
      const g = await repo.guardarLegajo(empresa.id, res.datos.usuarioId, { ...datos, nombreUsuario: actual.nombreUsuario || datos.nombreUsuario }, 0);
      if (g.ok) await subirFoto(empresa.id, res.datos.usuarioId, formulario);
    }
  }
  // Técnico (ADR 184): especialidades y locales donde trabaja en el mismo paso. Si no se puede, queda el alta igual
  // y se avisa que se completan en su ficha.
  const especialidades = formulario.getAll('especialidades').map(String).filter(Boolean);
  const localesTrabajo = formulario.getAll('localesTrabajo').map(String).filter(Boolean);
  let aviso: string | null = null;
  if (res.datos.usuarioId && (especialidades.length > 0 || localesTrabajo.length > 0)) {
    const p = await repo.guardarPerfilTecnico(empresa.id, res.datos.usuarioId, especialidades, localesTrabajo);
    if (!p.ok) aviso = textos.mensajes.perfilTecnicoPendiente;
  }
  revalidatePath('/admin/usuarios');
  revalidatePath('/admin/personal');
  revalidatePath('/admin/tecnicos');
  const usuarioId = res.datos.usuarioId ?? null;
  if (res.datos.resultado === 'creado') {
    const usuario = res.datos.usuarioId ? (await repo.legajo(empresa.id, res.datos.usuarioId))?.nombreUsuario ?? datos.nombreUsuario : datos.nombreUsuario;
    return { creado: { nombre: datos.nombre, telefono: datos.telefono, usuario, usuarioId, aviso } };
  }
  if (res.datos.enlace) {
    const usuario = res.datos.usuarioId ? (await repo.legajo(empresa.id, res.datos.usuarioId))?.nombreUsuario ?? datos.nombreUsuario : datos.nombreUsuario;
    return { compartir: { enlace: res.datos.enlace, nombre: datos.nombre, telefono: datos.telefono, usuario, usuarioId, aviso } };
  }
  redirect(`/admin/personal?${res.datos.resultado}=1`);
}

/** Enlace nuevo para quien todavía no entró, para mandarlo por WhatsApp. */
export async function enlaceNuevo(_previo: EstadoLegajo, formulario: FormData): Promise<EstadoLegajo> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const usuarioId = String(formulario.get('usuarioId') ?? '');
  const repo = await repositorio();
  const res = await repo.reenviarInvitacion(empresa.id, usuarioId, await urlBienvenida(), 'whatsapp');
  if (!res.ok) return { mensaje: res.mensaje };
  const l = await repo.legajo(empresa.id, usuarioId);
  if (!res.datos.enlace || !l) return { mensaje: 'No pudimos armar el enlace. Probá de nuevo en un rato.' };
  return { compartir: { enlace: res.datos.enlace, nombre: l.nombre, telefono: l.telefono, usuario: l.nombreUsuario } };
}

/** Pone una contraseña nueva a una persona (ADR 112). Quien la pone se la pasa; la persona puede cambiarla en Mi legajo. */
export async function ponerContrasena(_previo: EstadoLegajo, formulario: FormData): Promise<EstadoLegajo> {
  const errores = erroresContrasena(formulario);
  if (Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const usuarioId = String(formulario.get('usuarioId') ?? '');
  const res = await (await repositorio()).ponerContrasena(empresa.id, usuarioId, String(formulario.get('contrasena')));
  if (!res.ok) return { mensaje: res.mensaje };
  return { contrasenaPuesta: true };
}

/** Saca a una persona de la empresa (ADR 139) y vuelve a Personal. */
export async function eliminarUsuario(_previo: EstadoLegajo, formulario: FormData): Promise<EstadoLegajo> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const usuarioId = String(formulario.get('usuarioId') ?? '');
  const res = await (await repositorio()).eliminarUsuario(empresa.id, usuarioId);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin', 'layout');
  redirect('/admin/personal?eliminado=1');
}
