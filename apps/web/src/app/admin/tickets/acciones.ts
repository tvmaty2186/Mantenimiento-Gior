'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { TIPOS_ATENCION, puede } from '@gior/shared';
import { repositorio, PRIORIDADES_ORDEN, type EstadoTicket, type PrioridadOrden } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { desdeEntradaFechaHora, diaDe } from '@/lib/fechas';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';
import { tecnicosCercanos } from '@/lib/cercanos';
import { iaDisponible, proponerParaTicket } from '@/lib/ia/agente';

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
  // El encargado cierra o reabre desde su portal (ADR 134): vuelve al pedido del portal.
  redirect(formulario.get('portal') === '1' ? `/local/tickets/${id}?estado=${estado}` : `/admin/tickets/${id}?estado=${estado}`);
}

export async function convertirEnOt(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const { empresa, permisos } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const programadaPara = desdeEntradaFechaHora(String(formulario.get('programadaPara') ?? ''));
  if (programadaPara === undefined) return { errores: { programadaPara: 'Ingresá una fecha y hora válidas.' } };
  const tecnicos = formulario.getAll('tecnicos').map(String).filter(Boolean);
  // ADR 118: otros tickets del local en la misma OT, o el ticket a una OT que todavía no empezó.
  const sumados = formulario.getAll('tickets').map(String).filter((t) => t && t !== id);
  const destino = String(formulario.get('ot') ?? '') || null;
  if (destino) {
    const r = await repo.sumarTicketsAOt(empresa.id, [id, ...sumados], destino);
    if (!r.ok) return { mensaje: r.mensaje };
    for (const t of [id, ...sumados]) rutas(t);
    revalidatePath('/admin/ordenes');
    redirect(`/admin/ordenes/${destino}?sumados=1`);
  }
  // Igual que en Nueva OT (regla del dueño, ADR 133 y 158): toda OT nueva lleva al menos un formulario.
  const formularios = [...new Set(formulario.getAll('formularios').map(String).filter(Boolean))];
  if (formularios.length === 0) return { errores: { formularios: 'Elegí al menos un formulario.' }, mensaje: 'Revisá los campos marcados.' };
  const resultado = sumados.length
    ? await repo.sumarTicketsAOt(empresa.id, [id, ...sumados], null, String(formulario.get('titulo') ?? '').trim() || null)
    : await repo.convertirTicketEnOt(empresa.id, id, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  for (const t of sumados) rutas(t);
  const otId = resultado.datos.otId;
  const conFormulario = (await repo.agregarFormulariosOrden(empresa.id, otId, formularios)).ok;
  // Fecha y técnicos del formulario corto. Si algo falla, la OT queda creada igual y se avisa en la ficha.
  let completa = true;
  if (programadaPara) {
    const o = await repo.orden(empresa.id, otId);
    const g = o
      ? await repo.guardarOrden(
          empresa.id,
          otId,
          {
            titulo: o.titulo,
            descripcion: o.descripcion,
            prioridad: o.prioridad,
            areaId: o.areaId,
            // Con fecha para otro día ya no es para la guardia (ADR 158).
            atencion: diaDe(programadaPara) > diaDe(new Date()) ? 'programada' : o.atencion,
            programadaPara,
            venceEn: o.venceEn && o.venceEn >= programadaPara ? o.venceEn : null,
          },
          o.version,
        )
      : null;
    completa = !!g?.ok;
  }
  if (tecnicos.length && puede(permisos, 'ordenes.asignar', 'locales_asignados')) {
    const o = await repo.orden(empresa.id, otId);
    const a = o ? await repo.asignarTecnicos(empresa.id, otId, tecnicos, tecnicos[0]!, o.version) : null;
    completa = completa && !!a?.ok;
  }
  rutas(id);
  revalidatePath('/admin/ordenes');
  redirect(`/admin/ordenes/${otId}?creada=${!conFormulario ? 'sin-formulario' : completa ? '1' : 'sin-asignar'}`);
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

/** Pide una sugerencia al agente de IA (ADR 099). Solo guarda la propuesta: no cambia el ticket. */
export async function pedirPropuestaIa(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const { empresa, permisos } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  if (!iaDisponible()) return { mensaje: 'La IA no está configurada.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const ticket = await repo.ticket(empresa.id, id);
  if (!ticket) return { mensaje: 'No tenés permiso para hacer esto.' };
  const [areas, cercanos] = await Promise.all([repo.areas(empresa.id), tecnicosCercanos(repo, empresa.id, permisos, ticket)]);
  const r = await proponerParaTicket({
    ticket,
    areas: areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre })),
    tecnicos: cercanos.lista,
  });
  if (!r.ok) return { mensaje: r.mensaje };
  const guardado = await repo.registrarPropuestaIa(empresa.id, id, r.datos);
  if (!guardado.ok) return { mensaje: guardado.mensaje };
  rutas(id);
  redirect(`/admin/tickets/${id}?ia=1#sugerencia-ia`);
}

/** Aplica la especialidad, la urgencia y la atención sugeridas. El técnico queda como sugerencia. */
export async function aplicarPropuestaIa(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const propuestaId = String(formulario.get('propuesta'));
  const repo = await repositorio();
  const [ticket, propuestas] = await Promise.all([repo.ticket(empresa.id, id), repo.propuestasIa(empresa.id, id)]);
  const p = propuestas.find((x) => x.id === propuestaId && x.estado === 'pendiente');
  if (!ticket || !p) return { mensaje: 'Esta sugerencia ya se resolvió.' };
  const r = await repo.clasificarTicket(
    empresa.id,
    id,
    {
      titulo: ticket.titulo,
      descripcion: ticket.descripcion,
      areaId: p.areaId ?? ticket.areaId,
      urgencia: p.urgencia ?? ticket.urgencia,
      atencion: p.atencion ?? ticket.atencion ?? 'programada',
    },
    Number(formulario.get('version')),
  );
  if (!r.ok) return { mensaje: r.mensaje };
  const resuelto = await repo.resolverPropuestaIa(empresa.id, propuestaId, true);
  if (!resuelto.ok) return { mensaje: resuelto.mensaje };
  rutas(id);
  redirect(`/admin/tickets/${id}?clasificado=1`);
}

export async function descartarPropuestaIa(_previo: EstadoTicketForm, formulario: FormData): Promise<EstadoTicketForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const r = await repo.resolverPropuestaIa(empresa.id, String(formulario.get('propuesta')), false);
  if (!r.ok) return { mensaje: r.mensaje };
  rutas(id);
  redirect(`/admin/tickets/${id}#sugerencia-ia`);
}
