import 'server-only';
import { avisoObligatorio, AVISOS_PARA_SABER, diaMesHoraLatina, esSinHora } from '@gior/shared';
import type { CodigoPermiso } from '@gior/shared';
import { resumenItems as resumenItemsSolicitud } from '@/lib/datos/solicitudes';
import type { EstadoOrden, EstadoTicket } from '@/lib/datos/tipos';
import { estado } from '../estado';
import type { OrdenDemo, SolicitudDemo, TicketDemo } from '../tipos';
import { codigoOt, codigoSolicitud, codigoTicket, nombreDe } from './nombres';
import { alcanceDemo, usuariosConPermiso } from './permisos';

export function notificarDemo(empresaId: string, usuarioId: string | null, tipo: string, titulo: string, cuerpo: string, enlace: string) {
  // Como privado.notificar(): respeta lo que eligió la persona, salvo los avisos obligatorios (ADR 130).
  if (!usuarioId || (!avisoObligatorio(tipo) && estado().avisos.get(`${empresaId}|${usuarioId}|${tipo}`) === false)) return;
  estado().notificaciones.push({
    id: `not-${crypto.randomUUID()}`, empresaId, usuarioId, tipo, titulo: titulo.slice(0, 80), cuerpo: cuerpo.slice(0, 300),
    enlace, entidadId: entidadDeEnlace(enlace), leida: false, creadoEn: new Date().toISOString(),
  });
}
/** Como la columna entidad_id: de qué es el aviso, sacado del enlace (/admin/ordenes/ot-1 → ot-1). */
const entidadDeEnlace = (enlace: string) => /^\/admin\/[a-z-]+\/([^/?#]+)$/.exec(enlace)?.[1] ?? null;

// ---- Avisos (ADR 030): como privado.avisar_con_permiso() y privado.avisar_local(). Nunca a quien hizo la acción.
interface Aviso { tipo: string; titulo: string; cuerpo: string; enlace: string }
/**
 * Como privado.otro_aprueba_solicitud(): alguien que no la pidió puede aprobarla (ADR 103). Si quien pide administra
 * roles, solo cuenta otro administrador (ADR 140): el administrador aprueba la suya si es el único.
 */
export function otroApruebaDemo(x: { empresaId: string; localId: string | null; solicitanteId: string }) {
  const admins = new Set(usuariosConPermiso('roles.administrar', x.empresaId, null).map((u) => u.usuarioId));
  const pideAdmin = admins.has(x.solicitanteId);
  return usuariosConPermiso('solicitudes.aprobar', x.empresaId, x.localId).some(
    (p) => p.usuarioId !== x.solicitanteId && (!pideAdmin || admins.has(p.usuarioId)),
  );
}
export function avisarConPermisoDemo(permiso: CodigoPermiso, empresaId: string, localId: string | null, a: Aviso, actor: string | null) {
  for (const u of usuariosConPermiso(permiso, empresaId, localId)) {
    if (u.usuarioId !== actor) notificarDemo(empresaId, u.usuarioId, a.tipo, a.titulo, a.cuerpo, a.enlace);
  }
}
function avisarLocalDemo(permiso: CodigoPermiso, empresaId: string, localId: string, a: Aviso, actor: string | null, excluir: string[] = []) {
  for (const u of usuariosConPermiso(permiso, empresaId, localId)) {
    if (u.usuarioId === actor || excluir.includes(u.usuarioId)) continue;
    if (alcanceDemo(u, empresaId, permiso) === 'locales_asignados' || estado().avisos.get(`${empresaId}|${u.usuarioId}|${a.tipo}`) === true) {
      notificarDemo(empresaId, u.usuarioId, a.tipo, a.titulo, a.cuerpo, a.enlace);
    }
  }
}
/** Quienes asignan las OT de ese local por tenerlo a cargo (como privado.asigna_en_su_local). */
const asignanEnSuLocalDemo = (empresaId: string, localId: string) =>
  usuariosConPermiso('ordenes.asignar', empresaId, localId).filter((u) => alcanceDemo(u, empresaId, 'ordenes.asignar') === 'locales_asignados').map((u) => u.usuarioId);
export function avisosOtCreadaDemo(o: OrdenDemo, actor: string | null) {
  const local = estado().locales.get(o.localId)?.nombre ?? 'tu local';
  const urgente = o.atencion === 'inmediata';
  const asignan = asignanEnSuLocalDemo(o.empresaId, o.localId);
  // ADR 165: el supervisor regional recibe el suyo, para asignar (las urgencias en manual ya avisan aparte).
  if (!urgente || (estado().despacho.get(o.empresaId)?.modo ?? 'manual') !== 'manual') {
    for (const id of asignan) {
      if (id === actor) continue;
      notificarDemo(o.empresaId, id, 'ot.para_asignar', `${urgente ? 'Urgente para asignar' : 'Para asignar'}: ${o.titulo}`,
        `${local}. Si todavía no tiene técnico, asignalo vos. · ${codigoOt(o.numero)}`, `/admin/ordenes/${o.id}`);
    }
  }
  avisarLocalDemo('ordenes.ver', o.empresaId, o.localId, {
    tipo: urgente ? 'local.urgencia' : 'local.ot_nueva',
    titulo: `${urgente ? 'Urgencia' : 'Trabajo nuevo'}: ${o.titulo}`, cuerpo: `${local}${cuandoAviso(o)} · ${codigoOt(o.numero)}`, enlace: `/admin/ordenes/${o.id}`,
  }, actor, asignan);
}
export function avisosOtTecnicoDemo(o: OrdenDemo, tecnicoId: string, actor: string | null) {
  const local = estado().locales.get(o.localId)?.nombre ?? 'tu local';
  avisarLocalDemo('ordenes.ver', o.empresaId, o.localId, {
    tipo: 'local.tecnico', titulo: `Asignamos a ${nombreDe(tecnicoId) || 'un técnico'}: ${o.titulo}`, cuerpo: `${local}${cuandoAviso(o)} · ${codigoOt(o.numero)}`,
    enlace: `/admin/ordenes/${o.id}`,
  }, actor);
}
export const paraSaber = (tipo: string) => (AVISOS_PARA_SABER as readonly string[]).includes(tipo);
export function avisosOtEstadoDemo(o: OrdenDemo, nuevo: EstadoOrden, actor: string | null) {
  const local = estado().locales.get(o.localId)?.nombre ?? '';
  const cod = codigoOt(o.numero);
  const enlace = `/admin/ordenes/${o.id}`;
  // Una sola vez "empezó" y "terminada" por OT (como privado.avisos_ot_estado, ADR 158). El historial ya tiene este paso.
  const veces = o.historial.filter((h) => h.a === nuevo).length;
  if (nuevo === 'pausada' || ((nuevo === 'en_curso' || nuevo === 'finalizada') && veces <= 1)) {
    const que = nuevo === 'en_curso' ? 'Empezaron' : nuevo === 'pausada' ? 'En pausa' : 'Terminaron';
    avisarLocalDemo('ordenes.ver', o.empresaId, o.localId, { tipo: 'local.ot_estado', titulo: `${que}: ${o.titulo}`, cuerpo: `${local || 'Tu local'} · ${cod}`, enlace }, actor);
  }
  if (nuevo === 'finalizada') {
    avisarConPermisoDemo('ordenes.validar', o.empresaId, o.localId, { tipo: 'ot.finalizada', titulo: `Para validar: ${o.titulo}`, cuerpo: `${local} · ${cod}`, enlace }, actor);
  }
  if (nuevo === 'devuelta' || nuevo === 'cancelada') {
    for (const t of o.asignados) {
      if (t.id === actor) continue;
      notificarDemo(o.empresaId, t.id, `ot.${nuevo}`, nuevo === 'devuelta' ? `Te devolvieron: ${o.titulo}` : `Se canceló: ${o.titulo}`, `${local} · ${cod}`, enlace);
    }
  }
}
const ESTADO_TICKET_AVISO: Record<EstadoTicket, string> = {
  abierto: 'Reabierto', en_revision: 'En revisión', convertido_en_ot: 'Armamos el trabajo', resuelto: 'Resuelto', cerrado: 'Cerrado',
  rechazado: 'Rechazado', unido: 'Unido a otro pedido',
};
export function avisoTicketEstadoDemo(t: TicketDemo, actor: string | null) {
  if (!t.creadoPor || t.creadoPor === actor) return;
  // "Con OT" y "OT nueva en tu local" son la misma noticia: va una sola (ADR 158).
  if (
    t.estado === 'convertido_en_ot' && t.otId &&
    estado().notificaciones.some((n) => n.usuarioId === t.creadoPor && n.enlace === `/admin/ordenes/${t.otId}` && (n.tipo === 'local.ot_nueva' || n.tipo === 'local.urgencia'))
  ) return;
  notificarDemo(t.empresaId, t.creadoPor, 'ticket.estado', `${ESTADO_TICKET_AVISO[t.estado]}: ${t.titulo}`,
    `${estado().locales.get(t.localId)?.nombre ?? ''} · ${codigoTicket(t.numero)}`, `/admin/tickets/${t.id}`);
}

/** Nombre del local de la OT para el renglón de abajo de los avisos. */
export function localDemo(o: OrdenDemo) {
  return estado().locales.get(o.localId)?.nombre ?? 'Sin local';
}

export function avisarGestoresDemo(o: OrdenDemo, tipo: string, titulo: string, cuerpo: string) {
  for (const u of usuariosConPermiso('ordenes.asignar', o.empresaId, o.localId)) {
    notificarDemo(o.empresaId, u.usuarioId, tipo, titulo, cuerpo, `/admin/ordenes/${o.id}`);
  }
}

/** " · 31/12 a las 10:00" (o " · 31/12" sin hora) si está programada: la lista lo cambia por "hoy" o "mañana". */
function cuandoAviso(o: OrdenDemo) {
  return o.atencion !== 'inmediata' && o.programadaPara
    ? ` · ${esSinHora(o.programadaPara) ? diaMesHoraLatina(o.programadaPara).slice(0, 5) : diaMesHoraLatina(o.programadaPara).replace(' ', ' a las ')}`
    : '';
}

/** Aviso al técnico: recién cuando queda asignado (ADR 029). */
export function avisarTecnicoDemo(o: OrdenDemo, usuarioId: string) {
  const l = estado().locales.get(o.localId);
  const local = [l?.nombre, l?.direccion].filter(Boolean).join(', ');
  const urgente = o.atencion === 'inmediata';
  const cuando = cuandoAviso(o);
  notificarDemo(o.empresaId, usuarioId, urgente ? 'ot.asignada_urgente' : 'ot.asignada',
    urgente ? `Urgente: ${o.titulo}` : `Trabajo nuevo: ${o.titulo}`,
    `${local}${cuando} · ${codigoOt(o.numero)}`, `/admin/ordenes/${o.id}`);
}

export function avisosSolicitudDemo(x: SolicitudDemo, comentario: string | null, actor: string | null) {
  const cod = codigoSolicitud(x.numero);
  const enlace = `/admin/solicitudes/${x.id}`;
  const area = x.areaId ? estado().areasSolicitud.get(x.areaId) : undefined;
  const que = resumenItemsSolicitud(x.items);
  const para = nombreDe(x.paraId) || 'Alguien';
  if (x.estado === 'nueva') {
    avisarConPermisoDemo('solicitudes.aprobar', x.empresaId, x.localId, { tipo: 'solicitud.nueva', titulo: `Pedido nuevo ${cod}`, cuerpo: x.motivo ?? 'Hay que aprobarlo.', enlace }, actor);
    return;
  }
  const miembros = (area?.miembros ?? []).filter((m: string) => estado().usuarios.some((u) => u.usuarioId === m && u.membresias[x.empresaId] && !u.inactivo?.[x.empresaId]));
  const alArea = (tipo: string, queHace: string, permiso: CodigoPermiso) => {
    const titulo = `${x.urgente ? 'Urgente: ' : ''}${queHace}`;
    const cuerpo = `${comentario ?? x.motivo ?? 'Pedido por resolver.'} · ${cod}`;
    if (miembros.length === 0) return avisarConPermisoDemo(permiso, x.empresaId, null, { tipo, titulo, cuerpo, enlace }, actor);
    for (const m of miembros) if (m !== actor) notificarDemo(x.empresaId, m, tipo, titulo, cuerpo, enlace);
  };
  if (x.estado === 'en_panol') alArea('solicitud.panol', `${para} necesita: ${que}`, 'entregas.registrar');
  if (x.estado === 'en_compras') alArea('solicitud.compras', `Para comprar: ${que}`, 'solicitudes.gestionar_area');
  const modo = x.entregaId ? estado().entregas.get(x.entregaId)?.modo : null;
  const que2 = { en_panol: 'Están preparando', en_compras: 'Hay que comprar', para_retirar: 'Está listo para retirar', entregada: 'Entregaron', rechazada: 'Rechazaron', cancelada: 'Se canceló' }[x.estado];
  for (const u of new Set([x.solicitanteId, x.paraId])) {
    // A quien lo recibe ya le llegó el aviso de la entrega; en mano, a quien lo pidió por él le llega cuando firma.
    if (u === actor || (x.estado === 'para_retirar' && (u === x.paraId || modo === 'en_mano'))) continue;
    notificarDemo(x.empresaId, u, x.estado === 'para_retirar' ? 'solicitud.retirar' : 'solicitud.estado',
      `${que2} ${u === x.paraId ? 'tu pedido' : `el pedido para ${para}`}`, `${comentario ?? que} · ${cod}`, enlace);
  }
}
