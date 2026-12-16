'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { CATEGORIAS_ARTICULO, TIPOS_DEPOSITO, modoDemo, repositorio, type CategoriaArticulo, type TipoDeposito } from '@/lib/datos';
import { ubicarDireccion } from '@/lib/ubicar';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

/**
 * Altas rápidas desde la lista de otra planilla (ADR 058 y 086): crean lo mínimo y devuelven lo creado para que
 * quede elegido en la lista, sin salir de lo que se estaba cargando. El resto de los datos se completa en su ficha.
 */
export interface EstadoCrearRapido {
  creado?: { id: string; nombre: string };
  /** Invitación mandada: la persona aparece en las listas cuando entra (no tiene usuario todavía). */
  invitado?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

const REVISAR = 'Revisá los campos marcados.';

async function empresaActual() {
  const { empresa } = await contexto();
  return empresa;
}

const esquemaDeposito = z.object({
  nombre: z.string().trim().min(1, 'Poné el nombre del depósito.').max(80, 'Usá hasta 80 caracteres.'),
  tipo: z.enum(TIPOS_DEPOSITO as unknown as [TipoDeposito, ...TipoDeposito[]], { message: 'Elegí el tipo.' }),
});

export async function crearDepositoRapido(_p: EstadoCrearRapido, f: FormData): Promise<EstadoCrearRapido> {
  const r = esquemaDeposito.safeParse(leer(f, ['nombre', 'tipo']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: REVISAR };
  if (r.data.tipo === 'movil_tecnico') return { errores: { tipo: 'El de un técnico se crea en Depósitos.' }, mensaje: REVISAR };
  const empresa = await empresaActual();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).guardarDeposito(empresa.id, null, { ...r.data, tecnicoId: null, sitioId: null, activo: true }, null);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/stock');
  return { creado: { id: res.datos.id, nombre: r.data.nombre } };
}

const esquemaArticulo = z.object({
  codigo: z
    .string()
    .trim()
    .min(1, 'Falta el código.')
    .regex(/^[A-Za-z0-9._-]{1,30}$/, 'Usá letras, números, punto o guion (hasta 30), sin espacios.'),
  nombre: z.string().trim().min(1, 'Poné el nombre del artículo.').max(120, 'Usá hasta 120 caracteres.'),
  categoria: z.enum(CATEGORIAS_ARTICULO as unknown as [CategoriaArticulo, ...CategoriaArticulo[]], { message: 'Elegí la categoría.' }),
  unidad: z.string().trim().min(1, 'Poné la unidad (ej.: u, m, caja).').max(12, 'Usá hasta 12 caracteres.'),
});

export async function crearArticuloRapido(_p: EstadoCrearRapido, f: FormData): Promise<EstadoCrearRapido> {
  const r = esquemaArticulo.safeParse(leer(f, ['codigo', 'nombre', 'categoria', 'unidad']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: REVISAR };
  const empresa = await empresaActual();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).guardarArticulo(
    empresa.id,
    null,
    { ...r.data, marca: null, descripcion: null, stockMinimo: 0, reposicionDias: null, activo: true },
    null,
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/stock');
  return { creado: { id: res.datos.id, nombre: `${r.data.codigo} · ${r.data.nombre}` } };
}

const esquemaLocal = z.object({
  nombre: z.string().trim().min(1, 'Ingresá el nombre del local.').max(120, 'Usá hasta 120 caracteres.'),
  direccion: textoOpcional(250, 'Dirección'),
  marca: textoOpcional(60, 'Marca'),
});

export async function crearLocalRapido(_p: EstadoCrearRapido, f: FormData): Promise<EstadoCrearRapido> {
  const r = esquemaLocal.safeParse(leer(f, ['nombre', 'direccion', 'marca']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: REVISAR };
  const empresa = await empresaActual();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  // Con dirección, la ubicación se busca sola y queda provisoria (ADR 087).
  const punto = r.data.direccion && !modoDemo() ? await ubicarDireccion(r.data.direccion, null) : null;
  const res = await (await repositorio()).guardarLocal(
    empresa.id,
    null,
    {
      ...r.data, codigo: null, telefono: null, horario: null, lat: punto?.lat ?? null, lng: punto?.lng ?? null, radioM: 150, activo: true,
      localidad: null, razonSocial: null, cuit: null,
    },
    null,
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/locales');
  return { creado: { id: res.datos.id, nombre: r.data.nombre } };
}

const esquemaRol = z.object({
  nombre: z.string().trim().min(2, 'Mínimo 2 letras.').max(60, 'Máximo 60 letras.'),
  descripcion: z.string().trim().max(250, 'Máximo 250 letras.'),
});

export async function crearRolRapido(_p: EstadoCrearRapido, f: FormData): Promise<EstadoCrearRapido> {
  const r = esquemaRol.safeParse(leer(f, ['nombre', 'descripcion']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: REVISAR };
  const empresa = await empresaActual();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const res = await repo.crearRol(empresa.id, r.data.nombre, r.data.descripcion, null);
  if (!res.ok) return { mensaje: res.mensaje };
  const rol = (await repo.roles(empresa.id)).find((x) => x.nombre === r.data.nombre);
  revalidatePath('/admin/roles');
  return rol ? { creado: { id: rol.id, nombre: rol.nombre } } : { mensaje: 'Se creó el rol. Recargá la pantalla para verlo.' };
}

const esquemaInvitar = z.object({
  email: z.string().trim().toLowerCase().max(254, 'Es muy largo.').email('Escribí un email válido.'),
  nombre: z.string().trim().max(80, 'Máximo 80 letras.'),
  rolId: z.string().min(1, 'Elegí un rol.'),
});

async function urlBienvenida() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/bienvenida`;
}

export async function invitarRapido(_p: EstadoCrearRapido, f: FormData): Promise<EstadoCrearRapido> {
  const r = esquemaInvitar.safeParse(leer(f, ['email', 'nombre', 'rolId']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: REVISAR };
  const empresa = await empresaActual();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const res = await repo.invitarUsuario(empresa.id, { ...r.data, locales: [] }, await urlBienvenida());
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/usuarios');
  // Si ya tenía cuenta queda agregado: se busca para dejarlo elegido.
  if (res.datos.resultado === 'agregado') {
    const u = (await repo.usuariosEmpresa(empresa.id)).find((x) => x.email.toLowerCase() === r.data.email);
    if (u) return { creado: { id: u.usuarioId, nombre: `${u.nombre} ${u.apellido}`.trim() || r.data.email } };
  }
  return { invitado: true };
}

/** Roles para elegir al invitar desde una lista. */
export async function rolesParaInvitar(): Promise<{ id: string; nombre: string }[]> {
  const empresa = await empresaActual();
  if (!empresa) return [];
  return (await (await repositorio()).rolesAsignables(empresa.id)).map((r) => ({ id: r.id, nombre: r.nombre }));
}
