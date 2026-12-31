import 'server-only';
import type { EstadoTicket, PrioridadOrden, Repositorio, Ticket, TicketResumen } from '@/lib/datos/tipos';
import { avisarConPermisoDemo, avisoTicketEstadoDemo, notificarDemo } from './apoyo/avisos';
import { codigoTicket, nombreDe, nombreUsuario, registrarCambioDemo } from './apoyo/nombres';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { mensajeSistema, puedeAportarTicket, puedeVerTicket, ticketAlDespachoDemo } from './apoyo/tickets';
import { estado } from './estado';
import type { OrdenDemo, TicketDemo } from './tipos';

function aTicket(t: TicketDemo): Ticket {
  const { empresaId: _e, mensajes: _m, ...resto } = t;
  const e = estado();
  return {
    ...resto,
    localNombre: e.locales.get(t.localId)?.nombre ?? '',
    equipoNombre: t.equipoId ? e.equipos.get(t.equipoId)?.nombre ?? null : null,
    areaNombre: t.areaId ? e.areas.get(t.areaId)?.nombre ?? null : null,
    creadoPorNombre: t.creadoPor ? nombreUsuario(t.creadoPor) : '',
    otNumero: t.otId ? e.ordenes.get(t.otId)?.numero ?? null : null,
    reportadoEnOtNumero: t.reportadoEnOtId ? e.ordenes.get(t.reportadoEnOtId)?.numero ?? null : null,
    unidoANumero: t.unidoAId ? e.tickets.get(t.unidoAId)?.numero ?? null : null,
  };
}

const TEXTO_ESTADO_TICKET: Record<EstadoTicket, string> = {
  abierto: 'Abierto', en_revision: 'En revisión', convertido_en_ot: 'Con OT', resuelto: 'Resuelto',
  cerrado: 'Cerrado', rechazado: 'Rechazado', unido: 'Unido a otro',
};

/** Tickets. */
export const ticketsDemo = {
  async tickets(empresaId, filtro = {}) {
    const lista = [...estado().tickets.values()].filter((t) => t.empresaId === empresaId);
    const visibles: TicketResumen[] = [];
    for (const t of lista) {
      if (!(await puedeVerTicket(t))) continue;
      const r = aTicket(t);
      if (filtro.estados && !filtro.estados.includes(r.estado)) continue;
      if (filtro.localId && r.localId !== filtro.localId) continue;
      if (filtro.equipoId && r.equipoId !== filtro.equipoId) continue;
      if (filtro.otId && r.otId !== filtro.otId) continue;
      if (filtro.creadosDesde && r.creadoEn < filtro.creadosDesde) continue;
      if (filtro.creadosHasta && r.creadoEn >= filtro.creadosHasta) continue;
      visibles.push(r);
    }
    return visibles.sort((a, b) => b.numero - a.numero);
  },

  async ticket(empresaId, id) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return null;
    return aTicket(t);
  },

  async crearTicket(empresaId, datos) {
    if (!(await puedeEn(empresaId, 'tickets.crear', datos.localId))) return SIN_PERMISO;
    const e = estado();
    if (e.locales.get(datos.localId)?.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del ticket.' };
    if (datos.equipoId && e.equipos.get(datos.equipoId)?.localId !== datos.localId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no es de ese local.' };
    }
    if (datos.areaId && e.areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'La especialidad no es de la empresa.' };
    }
    const u = await usuarioActual();
    const numero = Math.max(0, ...[...e.tickets.values()].filter((t) => t.empresaId === empresaId).map((t) => t.numero)) + 1;
    const id = `tk-${crypto.randomUUID()}`;
    // Como en la base (ADR 131): con algún peligro el pedido es urgente y de atención inmediata.
    const peligro = (datos.reporte?.peligros.length ?? 0) > 0;
    e.tickets.set(id, {
      ...datos, id, numero, empresaId, estado: 'abierto', creadoEn: new Date().toISOString(), creadoPor: u?.usuarioId ?? null,
      urgencia: peligro ? 'urgente' : datos.urgencia,
      atencion: peligro ? 'inmediata' : (datos.atencion ?? 'programada'),
      reporte: datos.reporte ?? null,
      tipo: 'local', haceFalta: null, reportadoEnOtId: null,
      otId: null, motivo: null, unidoAId: null, resueltoEn: null, version: 1, mensajes: [],
    });
    const tk = e.tickets.get(id)!;
    avisarConPermisoDemo('tickets.gestionar', empresaId, tk.localId, {
      tipo: 'ticket.nuevo',
      titulo: `${tk.atencion === 'inmediata' ? 'Ticket urgente' : 'Ticket nuevo'}: ${tk.titulo}`,
      cuerpo: `${e.locales.get(tk.localId)?.nombre ?? ''} · ${codigoTicket(numero)}`, enlace: `/admin/tickets/${id}`,
    }, tk.creadoPor);
    ticketAlDespachoDemo(tk);
    return { ok: true, datos: { id } };
  },

  async clasificarTicket(empresaId, id, datos, version) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return SIN_PERMISO;
    if (t.version !== version) return CONFLICTO;
    if (['cerrado', 'rechazado', 'unido'].includes(t.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Un ticket cerrado, rechazado o unido ya no se puede modificar.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'La especialidad no es de la empresa.' };
    }
    Object.assign(t, datos, { version: t.version + 1 });
    return { ok: true };
  },

  async cambiarEstadoTicket(empresaId, id, nuevo, motivo, version, unidoA = null) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return SIN_PERMISO;
    if (t.version !== version) return CONFLICTO;
    const u = await usuarioActual();
    const gestion = await puedeEn(empresaId, 'tickets.gestionar', t.localId);
    // ADR 202: el ticket técnico lo cierra o lo reabre solo quien gestiona, no el local.
    const local = t.tipo === 'local' && ((await puedeEn(empresaId, 'tickets.crear', t.localId)) || t.creadoPor === u?.usuarioId);
    const m = motivo?.trim() || null;
    const validacion = (mensaje: string) => ({ ok: false, codigo: 'validacion', mensaje }) as const;
    let destino: TicketDemo | undefined;
    if (t.estado === 'abierto' && nuevo === 'en_revision') {
      if (!gestion) return SIN_PERMISO;
    } else if (['abierto', 'en_revision'].includes(t.estado) && nuevo === 'rechazado') {
      if (!gestion) return SIN_PERMISO;
      if (!m || m.length < 3) return validacion('Contá el motivo del rechazo.');
    } else if (['abierto', 'en_revision'].includes(t.estado) && nuevo === 'unido') {
      if (!gestion) return SIN_PERMISO;
      destino = unidoA ? estado().tickets.get(unidoA) : undefined;
      if (!destino || destino.empresaId !== empresaId || destino.id === t.id || ['rechazado', 'unido', 'cerrado'].includes(destino.estado)) {
        return validacion('Elegí un ticket abierto de la misma empresa para unirlo.');
      }
    } else if (t.estado === 'resuelto' && (nuevo === 'cerrado' || nuevo === 'en_revision')) {
      if (!gestion && !local) return SIN_PERMISO;
      if (nuevo === 'en_revision') {
        if (!m || m.length < 3) return validacion('Contá por qué sigue el problema.');
        if (t.resueltoEn && Date.parse(t.resueltoEn) < Date.now() - 7 * 86400_000) return validacion('Pasaron más de 7 días: creá un ticket nuevo.');
      }
    } else {
      return validacion('Ese cambio de estado no está permitido.');
    }
    const anterior = t.estado;
    t.estado = nuevo;
    if (['rechazado', 'unido', 'en_revision'].includes(nuevo)) t.motivo = m;
    if (nuevo === 'unido') t.unidoAId = unidoA;
    t.version += 1;
    avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
    const texto =
      anterior === 'resuelto' && nuevo === 'en_revision' ? 'Reabierto'
      : nuevo === 'unido' && destino ? `Unido al ticket ${codigoTicket(destino.numero)}`
      : TEXTO_ESTADO_TICKET[nuevo];
    mensajeSistema(t, m ? `${texto}: ${m}` : texto, u?.usuarioId ?? null);
    return { ok: true };
  },

  async convertirTicketEnOt(empresaId, id, version) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    if (!(await puedeEn(empresaId, 'tickets.gestionar', t.localId)) || !(await puedeEn(empresaId, 'ordenes.crear', t.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para crear la OT de este ticket.' };
    }
    if (t.version !== version) return CONFLICTO;
    if (!['abierto', 'en_revision'].includes(t.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Este ticket ya no se puede convertir en OT.' };
    }
    const r = await this.crearOrden(
      empresaId, t.localId,
      { titulo: t.titulo, descripcion: t.descripcion, prioridad: t.urgencia, areaId: t.areaId, programadaPara: null, venceEn: null, atencion: t.atencion ?? 'programada' },
      t.equipoId ? [t.equipoId] : [], [],
    );
    if (!r.ok) return r;
    const o = estado().ordenes.get(r.datos.id)!;
    o.ticketId = t.id;
    t.estado = 'convertido_en_ot';
    t.otId = o.id;
    t.version += 1;
    const u = await usuarioActual();
    avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
    mensajeSistema(t, `Se creó la OT-${String(o.numero).padStart(6, '0')}`, u?.usuarioId ?? null);
    return { ok: true, datos: { otId: o.id } };
  },

  // Como public.sumar_tickets_a_ot (ADR 118).
  async sumarTicketsAOt(empresaId, ticketIds, otId, titulo) {
    const ids = [...new Set(ticketIds)];
    if (ids.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Elegí al menos un ticket.' };
    if (ids.length > 30) return { ok: false, codigo: 'validacion', mensaje: 'Podés juntar hasta 30 tickets en una OT.' };
    const lista = ids.map((i) => estado().tickets.get(i)).sort((a, b) => (a?.numero ?? 0) - (b?.numero ?? 0));
    const primero = lista[0];
    const sinPermiso = { ok: false as const, codigo: 'sin_permiso' as const, mensaje: 'No tenés permiso para crear la OT de este ticket.' };
    if (!primero || lista.some((t) => !t || t.empresaId !== empresaId)) return sinPermiso;
    if (!(await puedeEn(empresaId, 'tickets.gestionar', primero.localId)) || !(await puedeEn(empresaId, 'ordenes.crear', primero.localId))) return sinPermiso;
    const tickets = lista as NonNullable<(typeof lista)[number]>[];
    if (tickets.some((t) => t.localId !== primero.localId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se juntan en una OT tickets del mismo local.' };
    }
    if (tickets.some((t) => !['abierto', 'en_revision'].includes(t.estado))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Algún ticket ya no se puede pasar a OT. Volvé a cargar la página.' };
    }
    const ORDEN: PrioridadOrden[] = ['baja', 'media', 'alta', 'urgente'];
    const prioridad = tickets.reduce<PrioridadOrden>((m, t) => (ORDEN.indexOf(t.urgencia) > ORDEN.indexOf(m) ? t.urgencia : m), 'baja');
    const areas = new Set(tickets.map((t) => t.areaId));
    const area = areas.size === 1 ? primero.areaId : null;
    const texto = tickets
      .map((t) => `• ${codigoTicket(t.numero)}: ${t.titulo}${t.descripcion?.trim() ? ` – ${t.descripcion.trim()}` : ''}`)
      .join('\n');
    const equipos = [...new Set(tickets.map((t) => t.equipoId).filter((e): e is string => !!e))];
    let o: OrdenDemo;
    if (otId === null) {
      const n = tickets.length;
      const r = await this.crearOrden(
        empresaId, primero.localId,
        {
          titulo: titulo?.trim() ? titulo.trim().slice(0, 120) : n === 1 ? primero.titulo : `${primero.titulo.trim().slice(0, 108)} y ${n - 1} más`,
          descripcion: n === 1 ? primero.descripcion : `Tickets de esta OT:\n${texto}`.slice(0, 4000),
          prioridad, areaId: area, programadaPara: null, venceEn: null,
          atencion: tickets.some((t) => t.atencion === 'inmediata') ? 'inmediata' : 'programada',
        },
        equipos, [],
      );
      if (!r.ok) return r;
      o = estado().ordenes.get(r.datos.id)!;
      o.ticketId = primero.id;
    } else {
      const x = estado().ordenes.get(otId);
      if (!x || x.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', x.localId))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esa OT.' };
      }
      if (x.localId !== primero.localId) return { ok: false, codigo: 'validacion', mensaje: 'La OT es de otro local.' };
      if (!['nueva', 'asignada'].includes(x.estado)) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se suman tickets a una OT que todavía no empezó.' };
      }
      o = x;
      o.descripcion = `${o.descripcion?.trim() ? `${o.descripcion.trim()}\n\n` : ''}Tickets sumados:\n${texto}`.slice(0, 4000);
      if (ORDEN.indexOf(prioridad) > ORDEN.indexOf(o.prioridad)) o.prioridad = prioridad;
      o.ticketId = o.ticketId ?? primero.id;
      o.equipos = [...new Set([...o.equipos, ...equipos])];
      o.version += 1;
    }
    const u = await usuarioActual();
    for (const t of tickets) {
      t.estado = 'convertido_en_ot';
      t.otId = o.id;
      t.version += 1;
      avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
      mensajeSistema(t, `${otId === null ? 'Se creó la OT-' : 'Se sumó a la OT-'}${String(o.numero).padStart(6, '0')}`, u?.usuarioId ?? null);
    }
    return { ok: true, datos: { otId: o.id } };
  },

  async mensajesTicket(empresaId, id) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return [];
    return t.mensajes.map((m) => ({
      id: m.id, autorNombre: m.autorId ? nombreUsuario(m.autorId) : '', autorTipo: m.autorTipo, texto: m.texto, creadoEn: m.creadoEn,
    }));
  },

  async enviarMensajeTicket(empresaId, id, texto) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeAportarTicket(t))) return SIN_PERMISO;
    const u = await usuarioActual();
    t.mensajes.push({ id: crypto.randomUUID(), autorId: u?.usuarioId ?? null, autorTipo: 'usuario', texto, creadoEn: new Date().toISOString() });
    // Como privado.avisos_ticket_mensaje().
    const cod = codigoTicket(t.numero);
    if ((u?.usuarioId ?? null) !== t.creadoPor) {
      notificarDemo(empresaId, t.creadoPor, 'ticket.mensaje', `Te respondieron: ${t.titulo}`, `${texto.slice(0, 280)} · ${cod}`, `/admin/tickets/${t.id}`);
    } else {
      avisarConPermisoDemo('tickets.gestionar', empresaId, t.localId,
        { tipo: 'ticket.mensaje', titulo: `Mensaje nuevo: ${t.titulo}`, cuerpo: `${texto.slice(0, 280)} · ${cod}`, enlace: `/admin/tickets/${t.id}` }, t.creadoPor);
    }
    return { ok: true };
  },

  async propuestasIa(empresaId, ticketId) {
    const t = estado().tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return [];
    return estado().propuestasIa
      .filter((p) => p.ticketId === ticketId && p.empresaId === empresaId)
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .slice(0, 10)
      .map(({ empresaId: _e, creadoPorId, resueltoPorId: _r, ...p }) => ({
        ...p,
        areaNombre: p.areaId ? estado().areas.get(p.areaId)?.nombre ?? null : null,
        tecnicoNombre: p.tecnicoId ? nombreDe(p.tecnicoId) || null : null,
        creadoPorNombre: creadoPorId ? nombreDe(creadoPorId) : '',
      }));
  },

  async registrarPropuestaIa(empresaId, ticketId, d) {
    const t = estado().tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return SIN_PERMISO;
    if (!['abierto', 'en_revision'].includes(t.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede pedir una sugerencia para un ticket abierto.' };
    }
    const justificacion = d.justificacion.trim().slice(0, 1000);
    if (!justificacion) return { ok: false, codigo: 'validacion', mensaje: 'La sugerencia vino vacía.' };
    const u = await usuarioActual();
    const ahora = new Date().toISOString();
    for (const p of estado().propuestasIa) {
      if (p.ticketId === ticketId && p.estado === 'pendiente') {
        p.estado = 'descartada';
        p.resueltoEn = ahora;
        p.resueltoPorId = u?.usuarioId ?? null;
      }
    }
    const areaId = d.areaId && estado().areas.get(d.areaId)?.empresaId === empresaId ? d.areaId : null;
    const tecnicoId = d.tecnicoId && estado().usuarios.some((x) => x.usuarioId === d.tecnicoId && x.membresias[empresaId]) ? d.tecnicoId : null;
    const id = `pia-${crypto.randomUUID()}`;
    const fila = {
      id, empresaId, ticketId, estado: 'pendiente' as const, areaId, urgencia: d.urgencia, atencion: d.atencion, tecnicoId,
      borrador: d.borrador?.trim().slice(0, 2000) || null, justificacion, modelo: d.modelo.slice(0, 80),
      creadoEn: ahora, creadoPorId: u?.usuarioId ?? null, resueltoEn: null, resueltoPorId: null,
    };
    estado().propuestasIa.push(fila);
    // Como privado.auditar() con app.actor_tipo = 'agente_ia'.
    registrarCambioDemo(empresaId, u?.usuarioId ?? null, 'INSERT', 'propuestas_ia', id, null, { ticketId, areaId, urgencia: d.urgencia, atencion: d.atencion });
    const ultimo = estado().historial[estado().historial.length - 1];
    if (ultimo) ultimo.actorTipo = 'agente_ia';
    return { ok: true, datos: { id } };
  },

  async resolverPropuestaIa(empresaId, id, aplicada) {
    const p = estado().propuestasIa.find((x) => x.id === id && x.empresaId === empresaId);
    const t = p ? estado().tickets.get(p.ticketId) : undefined;
    if (!p || !t || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return SIN_PERMISO;
    if (p.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Esta sugerencia ya se resolvió.' };
    const u = await usuarioActual();
    p.estado = aplicada ? 'aplicada' : 'descartada';
    p.resueltoEn = new Date().toISOString();
    p.resueltoPorId = u?.usuarioId ?? null;
    return { ok: true };
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
