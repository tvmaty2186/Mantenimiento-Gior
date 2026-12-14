'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import type { DatosLegajo } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { formatearCuil, NOMBRE_USUARIO_VALIDO } from '@/lib/legajo';
import { erroresPorCampo, leer } from '@/lib/validacion';

export interface EstadoLegajo {
  mensaje?: string;
  errores?: Record<string, string>;
  /** Invitación por WhatsApp: el enlace para mandar y a quién. */
  compartir?: { enlace: string; nombre: string; telefono: string; usuario: string };
}

const CAMPOS = [
  'nombre', 'apellido', 'telefono', 'nombreUsuario', 'dni', 'cuil', 'fechaNacimiento', 'domicilio', 'contactoEmergencia',
  'telefonoEmergencia', 'sector', 'fechaIngreso', 'vehiculo', 'registroVence', 'talleRemera', 'tallePantalon', 'talleCalzado',
  'talleCampera',
] as const;

const texto = (max: number) => z.string().trim().max(max, `Usá hasta ${max} caracteres.`);
const fecha = z.string().trim().refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Ingresá una fecha válida.');

const esquemaLegajo = z.object({
  nombre: z.string().trim().min(1, 'Escribí el nombre.').max(80, 'Usá hasta 80 caracteres.'),
  apellido: texto(80),
  telefono: z.string().trim().max(30, 'Usá hasta 30 caracteres.').refine((v) => v === '' || /^[0-9+()\s-]{6,}$/.test(v), 'Escribí solo números.'),
  nombreUsuario: z.string().trim().toLowerCase().refine((v) => NOMBRE_USUARIO_VALIDO.test(v), 'De 3 a 30 letras o números, sin espacios.'),
  dni: z.string().transform((v) => v.replace(/\D/g, '')).refine((v) => v === '' || /^\d{7,8}$/.test(v), 'El DNI tiene 7 u 8 números.'),
  cuil: z.string().transform(formatearCuil).refine((v) => v === '' || /^\d{2}-\d{8}-\d$/.test(v), 'El Cuil tiene 11 números.'),
  fechaNacimiento: fecha.refine((v) => v === '' || v <= new Date().toISOString().slice(0, 10), 'Revisá la fecha.'),
  domicilio: texto(200),
  contactoEmergencia: texto(80),
  telefonoEmergencia: texto(30),
  sector: texto(60),
  fechaIngreso: fecha,
  vehiculo: texto(80),
  registroVence: fecha,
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
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const usuarioId = String(formulario.get('usuarioId') ?? '');
  const volver = String(formulario.get('volver') ?? '/admin/mi-legajo');
  const repo = await repositorio();
  const res = await repo.guardarLegajo(empresa.id, usuarioId, r.data as DatosLegajo, Number(formulario.get('version') ?? 0));
  if (!res.ok) return { mensaje: res.mensaje };
  const errorFoto = await subirFoto(empresa.id, usuarioId, formulario);
  if (errorFoto) return { mensaje: errorFoto };
  revalidatePath('/admin', 'layout');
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
  canal: z.enum(['mail', 'whatsapp']),
  email: z.string().trim().toLowerCase().max(254, 'Es muy largo.'),
  rolId: z.string().min(1, 'Elegí un rol.'),
});

/** Invita con el legajo ya cargado. Por mail: vuelve a la lista. Por WhatsApp: muestra el enlace para mandar. */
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
  revalidatePath('/admin/usuarios');
  if (res.datos.enlace) {
    const usuario = res.datos.usuarioId ? (await repo.legajo(empresa.id, res.datos.usuarioId))?.nombreUsuario ?? datos.nombreUsuario : datos.nombreUsuario;
    return { compartir: { enlace: res.datos.enlace, nombre: datos.nombre, telefono: datos.telefono, usuario } };
  }
  redirect(`/admin/usuarios?${res.datos.resultado}=1`);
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
