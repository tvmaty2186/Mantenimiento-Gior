'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo } from '@/lib/validacion';

export interface EstadoUsuario {
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Adonde lleva el mail de invitación: la página para elegir contraseña de este mismo panel. */
async function urlBienvenida() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/bienvenida`;
}

const esquemaInvitar = z.object({
  email: z.string().trim().toLowerCase().max(254, 'Es muy largo.').email('Escribí un email válido.'),
  nombre: z.string().trim().max(80, 'Máximo 80 letras.'),
  rolId: z.string().min(1, 'Elegí un rol.'),
});

export async function invitar(_previo: EstadoUsuario, formulario: FormData): Promise<EstadoUsuario> {
  const r = esquemaInvitar.safeParse({
    email: formulario.get('email') ?? '', nombre: formulario.get('nombre') ?? '', rolId: formulario.get('rolId') ?? '',
  });
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const locales = formulario.getAll('locales').map(String);
  const res = await (await repositorio()).invitarUsuario(empresa.id, { ...r.data, locales }, await urlBienvenida());
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/usuarios');
  revalidatePath('/admin/personal');
  redirect(`/admin/personal?${res.datos.resultado}=1`);
}

export async function guardarUsuario(_previo: EstadoUsuario, formulario: FormData): Promise<EstadoUsuario> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('membresiaId') ?? '');
  const rolId = String(formulario.get('rolId') ?? '');
  if (!rolId) return { errores: { rolId: 'Elegí un rol.' }, mensaje: 'Revisá los campos marcados.' };
  const res = await (await repositorio()).guardarMembresia(
    empresa.id, id,
    {
      rolId, locales: formulario.getAll('locales').map(String), activo: formulario.get('activo') === 'si',
      // Técnicos a cargo (ADR 132): solo si el campo estaba en la ficha.
      ...(formulario.get('conTecnicos') === 'si' ? { tecnicos: formulario.getAll('tecnicos').map(String) } : {}),
    },
    Number(formulario.get('version')),
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/usuarios');
  revalidatePath('/admin/personal');
  redirect('/admin/personal?guardado=1');
}

export async function reenviar(formulario: FormData) {
  const { empresa } = await contexto();
  if (!empresa) return;
  const id = String(formulario.get('membresiaId') ?? '');
  const res = await (await repositorio()).reenviarInvitacion(empresa.id, String(formulario.get('usuarioId') ?? ''), await urlBienvenida());
  redirect(`/admin/usuarios/${encodeURIComponent(id)}?${res.ok ? 'reenviado=1' : `error=${encodeURIComponent(res.mensaje)}`}`);
}

export async function cancelarInvitacion(formulario: FormData) {
  const { empresa } = await contexto();
  if (!empresa) return;
  await (await repositorio()).cancelarInvitacion(empresa.id, String(formulario.get('id') ?? ''), Number(formulario.get('version')));
  revalidatePath('/admin/usuarios');
  revalidatePath('/admin/personal');
  redirect('/admin/personal?cancelada=1');
}
