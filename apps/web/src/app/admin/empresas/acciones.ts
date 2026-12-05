'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo } from '@/lib/validacion';

export interface EstadoEmpresa {
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Adonde lleva el mail de invitación (igual que en usuarios). */
async function urlBienvenida() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/bienvenida`;
}

async function soloSuperadmin() {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
}

const cuit = z
  .string()
  .trim()
  .regex(/^(\d{2}-?\d{8}-?\d)?$/, 'Son 11 números (ej. 30-12345678-9).')
  .transform((v) => v || null);

const esquemaEmpresa = z.object({
  nombre: z.string().trim().min(1, 'Escribí el nombre.').max(120, 'Máximo 120 letras.'),
  cuit,
});

const esquemaAdmin = z.object({
  email: z.string().trim().toLowerCase().max(254, 'Es muy largo.').email('Escribí un email válido.').or(z.literal('')),
  nombreAdmin: z.string().trim().max(80, 'Máximo 80 letras.'),
});

export async function crearEmpresa(_previo: EstadoEmpresa, formulario: FormData): Promise<EstadoEmpresa> {
  await soloSuperadmin();
  const e = esquemaEmpresa.safeParse({ nombre: formulario.get('nombre') ?? '', cuit: formulario.get('cuit') ?? '' });
  const a = esquemaAdmin.safeParse({ email: formulario.get('email') ?? '', nombreAdmin: formulario.get('nombreAdmin') ?? '' });
  if (!e.success || !a.success) {
    return {
      errores: { ...(e.success ? {} : erroresPorCampo(e.error)), ...(a.success ? {} : erroresPorCampo(a.error)) },
      mensaje: 'Revisá los campos marcados.',
    };
  }
  const admin = a.data.email ? { email: a.data.email, nombre: a.data.nombreAdmin } : null;
  const res = await (await repositorio()).altaEmpresa(e.data, admin, await urlBienvenida());
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin', 'layout');
  const q = new URLSearchParams({ creada: res.datos.invitacion });
  if (res.datos.aviso) q.set('error', res.datos.aviso);
  redirect(`/admin/empresas/${encodeURIComponent(res.datos.id)}?${q}`);
}

export async function guardarEmpresa(_previo: EstadoEmpresa, formulario: FormData): Promise<EstadoEmpresa> {
  await soloSuperadmin();
  const e = esquemaEmpresa.safeParse({ nombre: formulario.get('nombre') ?? '', cuit: formulario.get('cuit') ?? '' });
  if (!e.success) return { errores: erroresPorCampo(e.error), mensaje: 'Revisá los campos marcados.' };
  const id = String(formulario.get('id') ?? '');
  const res = await (await repositorio()).guardarEmpresa(
    id, { ...e.data, activo: formulario.get('activo') === 'si' }, Number(formulario.get('version')),
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin', 'layout');
  redirect('/admin/empresas?guardada=1');
}

export async function invitarAdministrador(_previo: EstadoEmpresa, formulario: FormData): Promise<EstadoEmpresa> {
  await soloSuperadmin();
  const a = esquemaAdmin.safeParse({ email: formulario.get('email') ?? '', nombreAdmin: formulario.get('nombreAdmin') ?? '' });
  if (!a.success) return { errores: erroresPorCampo(a.error), mensaje: 'Revisá los campos marcados.' };
  if (!a.data.email) return { errores: { email: 'Escribí el email.' }, mensaje: 'Revisá los campos marcados.' };
  const id = String(formulario.get('id') ?? '');
  const repo = await repositorio();
  const rolId = await repo.rolAdministrador(id);
  if (!rolId) return { mensaje: 'La empresa no tiene el rol "Administrador". Revisalo en Roles y permisos.' };
  const res = await repo.invitarUsuario(id, { email: a.data.email, nombre: a.data.nombreAdmin, rolId, locales: [] }, await urlBienvenida());
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/empresas');
  redirect(`/admin/empresas/${encodeURIComponent(id)}?invitado=1`);
}
