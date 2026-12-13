'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { TIPOS_ATENCION } from '@gior/shared';
import { repositorio, PRIORIDADES_ORDEN, type EstadoTicket, type PrioridadOrden } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const esquemaTexto = {
  titulo: z.string().trim().min(1, 'Contá en pocas palabras qué pasa.').max(120, 'Usá hasta 120 caracteres.'),
  descripcion: textoOpcional(4000, 'Descripción'),
  urgencia: z.enum(PRIORIDADES_ORDEN as [PrioridadOrden, ...PrioridadOrden[]], { message: 'Elegí la urgencia.' }),
  areaId: z.string().transform((v) => v || null),
  atencion: z.enum(TIPOS_ATENCION).catch('programada'),
};

const esquemaNuevo = z.object({
  ...esquemaTexto,
  localId: z.string().min(1, 'Elegí el local.'),
  equipoId: z.string().transform((v) => v || null),
});

export interface EstadoTicketForm {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

const rutas = (id?: string) => {
  revalidatePath('/admin/tickets');
  if (id) revalidatePath(`/admin/tickets/${id}`);
  revalidatePath('/local');
  if (id) revalidatePath(`/local/tickets/${id}`);
};

export async function crearTicket(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const r = esquemaNuevo.safeParse(leer(formulario, ['titulo', 'descripcion', 'urgencia', 'areaId', 'atencion', 'localId', 'equipoId']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.crearTicket(empresa.id, r.data);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas();
  redirect(`/admin/tickets/${resultado.datos.id}?creado=1`);
}

/** Administración corrige especialidad, urgencia y textos. */
export async function clasificarTicket(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const r = z.object(esquemaTexto).safeParse(leer(formulario, ['titulo', 'descripcion', 'urgencia', 'areaId', 'atencion']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.clasificarTicket(empresa.id, id, r.data, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  // El formulario se vuelve a armar con la versión nueva: el aviso se muestra en la página.
  redirect(`/admin/tickets/${id}?clasificado=1`);
}

const ESTADOS_PERMITIDOS: EstadoTicket[] = ['en_revision', 'rechazado', 'unido', 'cerrado'];

export async function cambiarEstadoTicket(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const estado = String(formulario.get('estado')) as EstadoTicket;
  if (!ESTADOS_PERMITIDOS.includes(estado)) return { mensaje: 'Ese cambio de estado no está permitido.' };
  const motivo = String(formulario.get('motivo') ?? '').trim();
  if (motivo.length > 500) return { errores: { motivo: 'Usá hasta 500 caracteres.' } };
  const unidoA = String(formulario.get('unidoA') ?? '') || null;
  if (estado === 'unido' && !unidoA) return { errores: { unidoA: 'Elegí el ticket.' } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.cambiarEstadoTicket(empresa.id, id, estado, motivo || null, Number(formulario.get('version')), unidoA);
  if (!resultado.ok) {
    return resultado.codigo === 'validacion' && /motivo|problema/i.test(resultado.mensaje)
      ? { errores: { motivo: resultado.mensaje } }
      : { mensaje: resultado.mensaje };
  }
  rutas(id);
  redirect(`/admin/tickets/${id}?estado=1`);
}

export async function convertirEnOt(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.convertirTicketEnOt(empresa.id, id, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  revalidatePath('/admin/ordenes');
  redirect(`/admin/ordenes/${resultado.datos.otId}?creada=1`);
}

export async function enviarMensaje(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const texto = String(formulario.get('texto') ?? '').trim();
  if (texto.length === 0) return { errores: { texto: 'Escribí el mensaje.' } };
  if (texto.length > 2000) return { errores: { texto: 'Usá hasta 2000 caracteres.' } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.enviarMensajeTicket(empresa.id, id, texto);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  return { ok: true };
}
