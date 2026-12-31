import 'server-only';
import { createHash } from 'node:crypto';
import { firmaValida } from '@gior/shared';
import type { CodigoPermiso } from '@gior/shared';
import type { EstadoOrden, OrdenAgenda, OrdenResumen, OtParaConformidad, Repositorio } from '@/lib/datos/tipos';
import { avisarTecnicoDemo, avisosOtCreadaDemo, avisosOtEstadoDemo, avisosOtTecnicoDemo, avisoTicketEstadoDemo } from './apoyo/avisos';
import { aOrden, despacharDemo, generarPlan, proveedorDe, puedeEnOrden } from './apoyo/ordenes';
import { aCargoDe, CONFLICTO, esTecnico, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { mensajeSistema } from './apoyo/tickets';
import { estado } from './estado';

/** Transiciones del doc 07 §1 y el permiso que pide cada una. */
function permisoTransicion(de: EstadoOrden, a: EstadoOrden): CodigoPermiso | null {
  if (['asignada', 'pausada', 'devuelta'].includes(de) && a === 'en_curso') return 'ordenes.ejecutar';
  if (de === 'en_curso' && (a === 'pausada' || a === 'finalizada')) return 'ordenes.ejecutar';
  if (de === 'finalizada' && (a === 'validada' || a === 'devuelta')) return 'ordenes.validar';
  if ((de === 'nueva' || de === 'asignada') && a === 'cancelada') return 'ordenes.crear';
  return null;
}
const opcionesCrearOrden = { sinDespacho: false };

/** Órdenes de trabajo y conformidades. */
export const ordenesDemo = {
  async ordenes(empresaId, filtro = {}): Promise<OrdenResumen[]> {
    const visibles: OrdenResumen[] = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      if (filtro.localId && o.localId !== filtro.localId) continue;
      if (filtro.equipoId && !o.equipos.includes(filtro.equipoId)) continue;
      if (filtro.planId && o.planId !== filtro.planId) continue;
      if (filtro.estados && !filtro.estados.includes(o.estado)) continue;
      if (filtro.tipo && o.tipo !== filtro.tipo) continue;
      if (filtro.programadasDesde && !(o.programadaPara && Date.parse(o.programadaPara) >= Date.parse(filtro.programadasDesde))) continue;
      if (filtro.programadasHasta && !(o.programadaPara && Date.parse(o.programadaPara) < Date.parse(filtro.programadasHasta))) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const { equipos: _e, formularios: _f, asignados: _a, validadaEn: _v, ...r } = aOrden(o);
      if (filtro.creadasDesde && r.creadoEn < filtro.creadasDesde) continue;
      if (filtro.creadasHasta && r.creadoEn >= filtro.creadasHasta) continue;
      visibles.push(r);
    }
    return visibles.sort((a, b) => b.numero - a.numero);
  },

  async ultimasRecorridas(empresaId) {
    const salida: Record<string, string> = {};
    for (const o of await this.ordenes(empresaId)) {
      if (o.origen !== 'recorrida' || o.estado === 'cancelada') continue;
      if (!salida[o.localId] || o.creadoEn > salida[o.localId]!) salida[o.localId] = o.creadoEn;
    }
    return salida;
  },

  async ultimasTerminadas(empresaId) {
    const salida: Record<string, string> = {};
    for (const o of await this.ordenes(empresaId)) {
      if (!o.finalizadaEn || o.estado === 'cancelada') continue;
      for (const t of o.tecnicoIds) if (!salida[t] || o.finalizadaEn > salida[t]!) salida[t] = o.finalizadaEn;
    }
    return salida;
  },

  async ordenesAgenda(empresaId, desde, hasta): Promise<OrdenAgenda[]> {
    const abiertas: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
    const visibles: OrdenAgenda[] = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      const p = o.programadaPara ? Date.parse(o.programadaPara) : null;
      const enRango = p !== null && p >= Date.parse(desde) && p < Date.parse(hasta);
      const atrasada = p !== null && p < Date.parse(desde) && abiertas.includes(o.estado);
      const sinFecha = p === null && abiertas.includes(o.estado);
      if (!enRango && !atrasada && !sinFecha) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const { formularios: _f, asignados: _a, validadaEn: _v, equipos: _e, ...r } = aOrden(o);
      const equipos = o.equipos.flatMap((id) => {
        const e = estado().equipos.get(id);
        return e ? [{ id, codigo: e.codigo, nombre: e.nombre, tipo: e.tipo }] : [];
      });
      visibles.push({ ...r, equipos });
    }
    return visibles.sort((a, b) => (a.programadaPara ?? '').localeCompare(b.programadaPara ?? '') || a.numero - b.numero);
  },

  async orden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    return aOrden(o);
  },

  async crearOrden(empresaId, localId, datos, equipos, formularios) {
    if (!(await puedeEn(empresaId, 'ordenes.crear', localId))) return SIN_PERMISO;
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa de la OT.' };
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa de la OT.' };
    }
    if (equipos.some((e) => estado().equipos.get(e)?.localId !== localId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local de la OT.' };
    }
    const forms: Array<{ id: string; version: number }> = [];
    for (const f of formularios) {
      const x = estado().formularios.get(f);
      if (!x || x.empresaId !== empresaId || x.estado !== 'publicado' || !x.versionPublicada) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se pueden usar formularios publicados de la empresa.' };
      }
      forms.push({ id: f, version: x.versionPublicada });
    }
    const numero = Math.max(0, ...[...estado().ordenes.values()].filter((o) => o.empresaId === empresaId).map((o) => o.numero)) + 1;
    const id = `ot-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    const u = await usuarioActual();
    estado().ordenes.set(id, {
      ...datos, atencion: datos.atencion ?? 'programada', id, empresaId, localId, numero, tipo: 'correctiva', estado: 'nueva', creadoEn: ahora, version: 1,
      equipos: [...new Set(equipos)], formularios: forms, asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
      historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: u?.nombre ?? null }],
      comentarios: [],
    });
    avisosOtCreadaDemo(estado().ordenes.get(id)!, u?.usuarioId ?? null);
    if (!opcionesCrearOrden.sinDespacho) despacharDemo(estado().ordenes.get(id)!);
    return { ok: true, datos: { id } };
  },

  async guardarOrden(empresaId, id, datos, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', o.localId))) return SIN_PERMISO;
    if (o.version !== version) return CONFLICTO;
    if (o.estado === 'validada' || o.estado === 'cancelada') {
      return { ok: false, codigo: 'validacion', mensaje: 'Una OT validada o cancelada ya no se puede modificar.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa de la OT.' };
    }
    Object.assign(o, datos, { version: o.version + 1 });
    return { ok: true, datos: { version: o.version } };
  },

  async asignarTecnicos(empresaId, id, tecnicos, principal, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para asignar técnicos a esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    const lista = [...new Set(tecnicos)];
    if (!['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se pueden cambiar los técnicos.' };
    }
    const conProveedor = !!proveedorDe(o);
    if ((o.estado === 'pausada' || o.estado === 'devuelta') && lista.length === 0 && !conProveedor) {
      return { ok: false, codigo: 'validacion', mensaje: 'Una OT empezada tiene que tener al menos un técnico.' };
    }
    if (lista.some((t) => !esTecnico(t, empresaId))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Una de las personas elegidas no puede ejecutar órdenes en esta empresa.' };
    }
    // En sus locales (supervisor regional): solo sus técnicos a cargo o él mismo (ADR 165).
    if (!(await puedeEn(empresaId, 'ordenes.asignar'))) {
      const yo = await usuarioActual();
      const suyos = [yo?.usuarioId, ...aCargoDe(yo, empresaId)];
      const previos = o.asignados.map((a) => a.id);
      if ([...lista, ...previos].some((t) => lista.includes(t) !== previos.includes(t) && !suyos.includes(t))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo podés asignar o sacar a tus técnicos a cargo.' };
      }
    }
    if (principal && !lista.includes(principal)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El técnico principal tiene que estar entre los asignados.' };
    }
    const p = principal ?? lista[0];
    const antes = new Set(o.asignados.map((a) => a.id));
    o.asignados = lista.map((t) => ({ id: t, principal: t === p }));
    const actor = (await usuarioActual())?.usuarioId ?? null;
    for (const t of lista) {
      if (antes.has(t)) continue;
      avisarTecnicoDemo(o, t);
      avisosOtTecnicoDemo(o, t, actor);
    }
    const nuevo: EstadoOrden =
      o.estado === 'nueva' && lista.length > 0 ? 'asignada' : o.estado === 'asignada' && lista.length === 0 && !conProveedor ? 'nueva' : o.estado;
    if (nuevo !== o.estado) {
      const u = await usuarioActual();
      o.historial.push({ id: crypto.randomUUID(), fecha: new Date().toISOString(), de: o.estado, a: nuevo, motivo: null, por: u?.nombre ?? null });
      o.estado = nuevo;
    }
    o.version += 1;
    return { ok: true, datos: { version: o.version } };
  },

  async cambiarEstadoOrden(empresaId, id, nuevo, motivo, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return SIN_PERMISO;
    if (o.version !== version) return CONFLICTO;
    const permiso = permisoTransicion(o.estado, nuevo);
    if (!permiso) return { ok: false, codigo: 'validacion', mensaje: 'Este cambio de estado no está permitido.' };
    const u = await usuarioActual();
    if (permiso === 'ordenes.ejecutar') {
      if (!u || !o.asignados.some((a) => a.id === u.usuarioId) || !(await puedeEnOrden(o, permiso))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo un técnico asignado puede ejecutar esta OT.' };
      }
    } else if (!(await puedeEn(empresaId, permiso, o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer este cambio en la OT.' };
    }
    const m = motivo?.trim() || null;
    if (['pausada', 'devuelta', 'cancelada'].includes(nuevo) && (!m || m.length < 3)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Contá el motivo (al menos 3 letras).' };
    }
    // Como privado.exigir_formularios_enviados() y privado.reabrir_respuestas_ot() (ADR 019).
    const respuestas = estado().respuestas;
    if (nuevo === 'finalizada' && o.formularios.some((f) => respuestas.get(`${o.id}|${f.id}`)?.estado !== 'enviada')) {
      return { ok: false, codigo: 'validacion', mensaje: 'Completá y enviá los formularios de la OT antes de finalizarla.' };
    }
    if (nuevo === 'devuelta') {
      for (const f of o.formularios) {
        const r = respuestas.get(`${o.id}|${f.id}`);
        if (r?.estado === 'enviada') Object.assign(r, { estado: 'borrador', enviadaEn: null, enviadaPor: null, enviadaPorId: null, version: r.version + 1 });
      }
    }
    const ahora = new Date().toISOString();
    if (nuevo === 'en_curso') o.iniciadaEn ??= ahora;
    if (nuevo === 'finalizada') o.finalizadaEn = ahora;
    if (nuevo === 'devuelta') o.finalizadaEn = null;
    if (nuevo === 'validada') o.validadaEn = ahora;
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: nuevo, motivo: m, por: u?.nombre ?? null });
    o.estado = nuevo;
    o.version += 1;
    avisosOtEstadoDemo(o, nuevo, u?.usuarioId ?? null);
    // Plan "desde la realizada": al terminar o cancelar sale la siguiente (como privado.ot_plan_terminada()).
    const delPlan = o.planId ? estado().planes.get(o.planId) : undefined;
    if (delPlan?.desdeRealizada && (nuevo === 'finalizada' || nuevo === 'cancelada')) generarPlan(delPlan);
    // El ticket sigue a su OT (como privado.ot_a_ticket()).
    const deLaOt = nuevo === 'validada' || nuevo === 'cancelada'
      ? [...estado().tickets.values()].filter((x) => x.otId === o.id && x.estado === 'convertido_en_ot')
      : [];
    for (const t of deLaOt) {
      t.estado = nuevo === 'validada' ? 'resuelto' : 'en_revision';
      t.resueltoEn = nuevo === 'validada' ? ahora : null;
      if (nuevo === 'cancelada') t.otId = null;
      t.version += 1;
      avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
      mensajeSistema(t, nuevo === 'validada' ? 'Resuelto: la OT se terminó y se validó' : 'La OT se canceló: el ticket vuelve a revisión', u?.usuarioId ?? null);
      // Equipo de una recorrida reparado: vuelve a operativo (como privado.equipo_reparado()).
      const eq = t.respuestaId && t.equipoId ? estado().equipos.get(t.equipoId) : undefined;
      if (nuevo === 'validada' && eq?.estado === 'fuera_de_servicio') eq.estado = 'operativo';
    }
    return { ok: true, datos: { version: o.version } };
  },

  async historialOrden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return [...o.historial].reverse();
  },

  async cierreOrden(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    const c = estado().cierres.get(ordenId);
    if (!c) return null;
    const { empresaId: _e, ...cierre } = c;
    return cierre;
  },

  async conformidades(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId) return [];
    if (!(await puedeEnOrden(o, 'ordenes.ver')) && !(await puedeEn(empresaId, 'tickets.firmar_conformidad', o.localId))) return [];
    return [...estado().conformidades.values()]
      .filter((c) => c.otId === ordenId)
      .sort((a, b) => b.horaServidor.localeCompare(a.horaServidor))
      .map(({ empresaId: _e, otId: _o, registradoPor, ...c }) => ({
        ...c,
        registradoPorNombre: estado().usuarios.find((u) => u.usuarioId === registradoPor)?.nombre ?? '',
      }));
  },

  async otParaConformidad(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId) return null;
    const encargado = await puedeEn(empresaId, 'tickets.firmar_conformidad', o.localId);
    if (!encargado && !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    const u = await usuarioActual();
    const tecnico = !!u && o.asignados.some((a) => a.id === u.usuarioId) && (await puedeEnOrden(o, 'ordenes.ejecutar'));
    const puedeFirmar: OtParaConformidad['puedeFirmar'] =
      (o.estado === 'en_curso' || o.estado === 'finalizada') && (encargado || (tecnico && o.estado === 'en_curso'));
    return { numero: o.numero, titulo: o.titulo, estado: o.estado, puedeFirmar };
  },

  async firmarConformidad(empresaId, ordenId, datos) {
    const o = estado().ordenes.get(ordenId);
    const u = await usuarioActual();
    if (!o || o.empresaId !== empresaId || !u) return SIN_PERMISO;
    // Como public.firmar_conformidad().
    const encargado = await puedeEn(empresaId, 'tickets.firmar_conformidad', o.localId);
    const tecnico = o.asignados.some((a) => a.id === u.usuarioId) && (await puedeEnOrden(o, 'ordenes.ejecutar'));
    if (!encargado && !tecnico) return SIN_PERMISO;
    if (!(o.estado === 'en_curso' || (encargado && o.estado === 'finalizada'))) {
      return { ok: false, codigo: 'validacion', mensaje: 'La conformidad se firma con la OT en curso o recién finalizada.' };
    }
    const firma = datos.firmaEscrita ? null : datos.firma;
    if (!datos.firmaEscrita && !firmaValida(firma)) return { ok: false, codigo: 'validacion', mensaje: 'Dibujá la firma en el recuadro.' };
    if (datos.nombre.trim().length < 2) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre de quien firma.' };
    if (!datos.conforme && (datos.comentario ?? '').trim().length < 3) {
      return { ok: false, codigo: 'validacion', mensaje: 'Contá qué quedó mal.' };
    }
    const id = `conf-${crypto.randomUUID()}`;
    const horaServidor = new Date().toISOString();
    const hash = createHash('sha256')
      .update([id, o.id, datos.nombre, datos.cargo, datos.conforme, datos.calificacion, datos.comentario, JSON.stringify(firma), datos.firmaEscrita, u.usuarioId, horaServidor].join('|'))
      .digest('hex');
    estado().conformidades.set(id, {
      ...datos, firma, id, empresaId, otId: o.id, firmanteUsuarioId: encargado ? u.usuarioId : null,
      registradoPor: u.usuarioId, estadoOt: o.estado, horaServidor, hash,
    });
    return { ok: true, datos: { id } };
  },

  // Como public.trabajo_de_ordenes() (ADR 158).
  async trabajoDeOrdenes(empresaId, desde, hasta) {
    const r: Record<string, number> = {};
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId || o.creadoEn < desde || o.creadoEn >= hasta) continue;
      if ((o.estado !== 'finalizada' && o.estado !== 'validada') || !(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const ms = o.historial.reduce(
        (t, h, i) => (h.a === 'en_curso' && o.historial[i + 1] ? t + Math.max(0, Date.parse(o.historial[i + 1]!.fecha) - Date.parse(h.fecha)) : t),
        0,
      );
      if (o.historial.some((h) => h.a === 'en_curso')) r[o.id] = Math.round(ms / 60_000);
    }
    return r;
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
