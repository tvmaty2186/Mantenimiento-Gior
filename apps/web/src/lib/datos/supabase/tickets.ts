import 'server-only';
import type { Atencion, HaceFalta, ReporteLocal, TipoTicket } from '@gior/shared';
import { todas } from '@/lib/datos/paginas';
import type { EstadoTicket, MensajeTicket, PrioridadOrden, PropuestaIa, Repositorio, Ticket } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

const COLUMNAS_TICKET =
  'id, numero, local_id, equipo_id, area_gestion_id, titulo, descripcion, urgencia, atencion, estado, ot_id, unido_a_id, motivo, ' +
  'resuelto_en, version, creado_en, creado_por, locales (nombre), equipos (nombre), areas_gestion (nombre), ' +
  'sintomas, peligros, funciona, afecta_venta, desde, horario, horario_detalle, contacto_nombre, contacto_telefono, ' +
  'tipo, hace_falta, reportado_en_ot_id, ot:ordenes_trabajo!tickets_ot_id_fkey (numero), ' +
  'reportado:ordenes_trabajo!tickets_reportado_en_ot_id_fkey (numero)';

function aTicket(f: any, nombresPorId: Map<string, string>, numeros: Map<string, number>): Ticket {
  return {
    id: f.id,
    numero: Number(f.numero),
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? '',
    equipoId: f.equipo_id,
    equipoNombre: f.equipos?.nombre ?? null,
    areaId: f.area_gestion_id,
    areaNombre: f.areas_gestion?.nombre ?? null,
    titulo: f.titulo,
    descripcion: f.descripcion,
    urgencia: f.urgencia as PrioridadOrden,
    atencion: (f.atencion ?? 'programada') as Atencion,
    estado: f.estado as EstadoTicket,
    creadoEn: f.creado_en,
    creadoPor: f.creado_por,
    creadoPorNombre: nombresPorId.get(f.creado_por) ?? '',
    otId: f.ot_id,
    otNumero: f.ot?.numero != null ? Number(f.ot.numero) : null,
    tipo: f.tipo as TipoTicket,
    haceFalta: (f.hace_falta ?? null) as HaceFalta | null,
    reportadoEnOtId: f.reportado_en_ot_id,
    reportadoEnOtNumero: f.reportado?.numero != null ? Number(f.reportado.numero) : null,
    motivo: f.motivo,
    unidoAId: f.unido_a_id,
    unidoANumero: f.unido_a_id ? (numeros.get(f.unido_a_id) ?? null) : null,
    resueltoEn: f.resuelto_en,
    version: f.version,
    reporte: aReporte(f),
  };
}

/** Lo que contó el local (ADR 131); null en los pedidos viejos o armados desde el panel. */
function aReporte(f: any): ReporteLocal | null {
  const sintomas = (f.sintomas ?? []) as ReporteLocal['sintomas'];
  const peligros = (f.peligros ?? []) as ReporteLocal['peligros'];
  if (!sintomas.length && !peligros.length && !f.funciona && !f.afecta_venta && !f.horario && !f.contacto_nombre && !f.contacto_telefono) return null;
  return {
    sintomas, peligros, funciona: f.funciona ?? null, afectaVenta: f.afecta_venta ?? null, desde: f.desde ?? null,
    horario: f.horario ?? null, horarioDetalle: f.horario_detalle ?? null, contactoNombre: f.contacto_nombre ?? null,
    contactoTelefono: f.contacto_telefono ?? null,
  };
}

/**
 * Número de los tickets a los que se unieron otros. Va en una consulta aparte: la API de la base no arma
 * relaciones de una tabla consigo misma (tickets → tickets) y la consulta entera fallaba (PGRST200).
 */
async function numerosDeTickets(
  sb: Awaited<ReturnType<typeof clienteServidor>>,
  empresaId: string,
  filas: Array<Record<string, unknown>>,
): Promise<Map<string, number>> {
  const numeros = new Map<string, number>();
  for (const f of filas) numeros.set(f.id as string, Number(f.numero));
  const faltan = [...new Set(filas.map((f) => f.unido_a_id as string | null).filter((x): x is string => !!x && !numeros.has(x)))];
  for (let i = 0; i < faltan.length; i += 200) {
    const { data, error } = await sb.from('tickets').select('id, numero').eq('empresa_id', empresaId).in('id', faltan.slice(i, i + 200));
    if (error) throw error;
    for (const t of data ?? []) numeros.set(t.id as string, Number(t.numero));
  }
  return numeros;
}

/** Tickets. */
export const ticketsSupabase = {
  async tickets(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    const data = await todas((a, b) => {
      let q = sb.from('tickets').select(COLUMNAS_TICKET).eq('empresa_id', empresaId);
      if (filtro.estados) q = q.in('estado', [...filtro.estados]);
      if (filtro.localId) q = q.eq('local_id', filtro.localId);
      if (filtro.equipoId) q = q.eq('equipo_id', filtro.equipoId);
      if (filtro.otId) q = q.eq('ot_id', filtro.otId);
      if (filtro.creadosDesde) q = q.gte('creado_en', filtro.creadosDesde);
      if (filtro.creadosHasta) q = q.lt('creado_en', filtro.creadosHasta);
      return q.order('numero', { ascending: false }).range(a, b);
    });
    const filas = data as unknown as Array<Record<string, unknown>>;
    const n = await nombres(empresaId, filas.map((f) => f.creado_por as string | null));
    const numeros = await numerosDeTickets(sb, empresaId, filas);
    return filas.map((f) => aTicket(f, n, numeros));
  },

  async ticket(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('tickets').select(COLUMNAS_TICKET).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const fila = data as unknown as Record<string, unknown>;
    return aTicket(fila, await nombres(empresaId, [fila.creado_por as string | null]), await numerosDeTickets(sb, empresaId, [fila]));
  },

  async crearTicket(empresaId, datos) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tickets')
      .insert({
        empresa_id: empresaId, local_id: datos.localId, equipo_id: datos.equipoId, area_gestion_id: datos.areaId,
        titulo: datos.titulo, descripcion: datos.descripcion, urgencia: datos.urgencia, atencion: datos.atencion ?? 'programada',
        ...(datos.reporte ? {
          sintomas: datos.reporte.sintomas, peligros: datos.reporte.peligros, funciona: datos.reporte.funciona,
          afecta_venta: datos.reporte.afectaVenta, desde: datos.reporte.desde, horario: datos.reporte.horario,
          horario_detalle: datos.reporte.horarioDetalle, contacto_nombre: datos.reporte.contactoNombre,
          contacto_telefono: datos.reporte.contactoTelefono,
        } : {}),
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async clasificarTicket(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tickets')
      .update({
        area_gestion_id: datos.areaId, urgencia: datos.urgencia, titulo: datos.titulo, descripcion: datos.descripcion,
        ...(datos.atencion ? { atencion: datos.atencion } : {}), version,
      })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async cambiarEstadoTicket(_empresaId, id, estadoNuevo, motivo, version, unidoA = null) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cambiar_estado_ticket', {
      p_ticket: id, p_estado: estadoNuevo, p_motivo: motivo, p_version: version, p_unido_a: unidoA,
    });
    if (error) return traducir(error);
    return { ok: true };
  },

  async convertirTicketEnOt(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('convertir_ticket_en_ot', { p_ticket: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { otId: data as string } };
  },

  async sumarTicketsAOt(_empresaId, ticketIds, otId, titulo) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('sumar_tickets_a_ot', { p_tickets: ticketIds, p_ot: otId, p_titulo: titulo ?? null });
    if (error) return traducir(error);
    return { ok: true, datos: { otId: data as string } };
  },

  async mensajesTicket(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ticket_mensajes')
      .select('id, autor_id, autor_tipo, texto, creado_en')
      .eq('empresa_id', empresaId)
      .eq('ticket_id', id)
      .order('creado_en');
    if (error) throw error;
    const filas = data ?? [];
    const n = await nombres(empresaId, filas.map((f) => f.autor_id as string | null));
    return filas.map((f) => ({
      id: f.id as string,
      autorNombre: n.get(f.autor_id as string) ?? '',
      autorTipo: f.autor_tipo as MensajeTicket['autorTipo'],
      texto: f.texto as string,
      creadoEn: f.creado_en as string,
    }));
  },

  async enviarMensajeTicket(empresaId, id, texto) {
    const sb = await clienteServidor();
    const { error } = await sb.from('ticket_mensajes').insert({ empresa_id: empresaId, ticket_id: id, texto });
    if (error) return traducir(error);
    return { ok: true };
  },

  async propuestasIa(empresaId, ticketId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('propuestas_ia')
      .select('id, ticket_id, estado, area_gestion_id, urgencia, atencion, tecnico_id, borrador, justificacion, modelo, creado_en, creado_por, resuelto_en, areas_gestion(nombre)')
      .eq('empresa_id', empresaId)
      .eq('ticket_id', ticketId)
      .order('creado_en', { ascending: false })
      .limit(10);
    if (error) throw error;
    const filas = data ?? [];
    const n = await nombres(empresaId, filas.flatMap((f) => [f.creado_por as string | null, f.tecnico_id as string | null]));
    return filas.map((f) => ({
      id: f.id as string,
      ticketId: f.ticket_id as string,
      estado: f.estado as PropuestaIa['estado'],
      areaId: (f.area_gestion_id as string | null) ?? null,
      areaNombre: (f.areas_gestion as unknown as { nombre: string } | null)?.nombre ?? null,
      urgencia: (f.urgencia as PropuestaIa['urgencia']) ?? null,
      atencion: (f.atencion as PropuestaIa['atencion']) ?? null,
      tecnicoId: (f.tecnico_id as string | null) ?? null,
      tecnicoNombre: f.tecnico_id ? (n.get(f.tecnico_id as string) ?? null) : null,
      borrador: (f.borrador as string | null) ?? null,
      justificacion: f.justificacion as string,
      modelo: f.modelo as string,
      creadoEn: f.creado_en as string,
      creadoPorNombre: n.get(f.creado_por as string) ?? '',
      resueltoEn: (f.resuelto_en as string | null) ?? null,
    }));
  },

  async registrarPropuestaIa(_empresaId, ticketId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('registrar_propuesta_ia', {
      p_ticket: ticketId, p_area: d.areaId, p_urgencia: d.urgencia, p_atencion: d.atencion, p_tecnico: d.tecnicoId,
      p_borrador: d.borrador, p_justificacion: d.justificacion, p_modelo: d.modelo,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async resolverPropuestaIa(_empresaId, id, aplicada) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('resolver_propuesta_ia', { p_propuesta: id, p_aplicada: aplicada });
    if (error) return traducir(error);
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
