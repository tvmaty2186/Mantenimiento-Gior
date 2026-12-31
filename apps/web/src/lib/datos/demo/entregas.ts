import 'server-only';
import { createHash } from 'node:crypto';
import { firmaValida } from '@gior/shared';
import type { Trazos } from '@gior/shared';
import type { EntregaResumen, Repositorio, Resultado } from '@/lib/datos/tipos';
import { codigoNumero } from '@/lib/historial';
import { avisosSolicitudDemo, notificarDemo } from './apoyo/avisos';
import { itemsVista, resumenItems } from './apoyo/entregas';
import { esperaFirmaDemo, movimientoHerrDemo } from './apoyo/herramientas';
import { codigoSolicitud, nombreDe } from './apoyo/nombres';
import { CONFLICTO, esTecnico, permisosDe, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { depositoParaDemo, recalcularSolicitudDemo } from './apoyo/solicitudes';
import { estado } from './estado';
import type { AsignacionHerrDemo, EntregaDemo } from './tipos';

/** Lo que salió del depósito con una entrega en mano vuelve (al cancelarla o si el técnico no la recibió). */
function devolverStockEntregaDemo(x: EntregaDemo, motivo: string) {
  const e = estado();
  for (const m of e.movimientos.filter((mv) => mv.grupoId === x.id && mv.tipo === 'egreso')) {
    e.movimientos.push({ ...m, id: `mov-${crypto.randomUUID()}`, tipo: 'ingreso', cantidad: -m.cantidad, motivo, creadoEn: new Date().toISOString() });
  }
}

function aEntregaResumen(e: EntregaDemo): EntregaResumen {
  return {
    id: e.id, numero: e.numero, tecnicoId: e.tecnicoId, tecnicoNombre: nombreDe(e.tecnicoId), modo: e.modo, sitioId: e.sitioId,
    sitioNombre: e.sitioId ? (estado().sitios.get(e.sitioId)?.nombre ?? '') : '', estado: e.estado, cantidadItems: e.items.length,
    esperaFirma: esperaFirmaDemo(e), avisadoCercaEn: e.avisadoCercaEn, creadoEn: e.creadoEn, creadoPorNombre: nombreDe(e.creadoPor),
  };
}

/** Como privado.confirmar_herramienta() y privado.rechazar_herramienta() (ADR 159). */
function responderHerramientaDemo(a: AsignacionHerrDemo, usuarioId: string | null, r: { firma: Trazos } | { motivo: string }): Resultado<undefined> & { datos?: undefined } {
  const e = estado();
  const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
  if (!usuarioId || a.tecnicoId !== usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta entrega no es para vos.' };
  if (a.confirmadaEn || a.devueltaEn) return error('La entrega ya está cerrada.');
  const h = e.herramientas.get(a.herramientaId)!;
  const nombre = nombreDe(usuarioId) || 'Técnico';
  const ahora = new Date().toISOString();
  const quien = e.movimientosHerr.filter((m) => m.herramientaId === h.id && m.tipo === 'entrega').at(-1)?.usuarioId ?? '';
  if ('firma' in r) {
    if (!firmaValida(r.firma)) return error('Falta tu firma.');
    Object.assign(a, { confirmadaEn: ahora, version: a.version + 1 });
    movimientoHerrDemo(h, 'recepcion', a.tecnicoId, { nombre, firma: r.firma }, a.motivo, a.vence, usuarioId);
    notificarDemo(a.empresaId, quien, 'entrega.recibida', `${nombre} recibió: ${h.nombre}`, 'Ya la firmó en su app.', `/admin/herramientas/${h.id}`);
    return { ok: true, datos: undefined };
  }
  const motivo = r.motivo.trim().slice(0, 250);
  if (!motivo) return error('Contá qué pasó.');
  Object.assign(a, { rechazadaEn: ahora, devueltaEn: ahora, estadoDevolucion: 'ok', nota: `El técnico no la recibió: ${motivo}`, version: a.version + 1 });
  Object.assign(h, { estado: 'disponible', version: h.version + 1 });
  movimientoHerrDemo(h, 'rechazo', a.tecnicoId, null, motivo, null, usuarioId);
  const s = a.solicitudId ? e.solicitudes.get(a.solicitudId) : undefined;
  if (s && (s.estado === 'en_panol' || s.estado === 'entregada')) {
    Object.assign(s, { estado: 'en_panol', version: s.version + 1 });
    s.historial.push({ estado: 'en_panol', comentario: `Herramienta no recibida: ${h.nombre} (${h.codigo}). ${motivo}`, usuarioId, creadoEn: ahora });
  }
  notificarDemo(a.empresaId, quien, 'entrega.rechazada', `${nombre} no recibió: ${h.nombre}`, motivo, `/admin/herramientas/${h.id}`);
  return { ok: true, datos: undefined };
}

/** Como privado.solicitud_sigue_entrega(): al firmarse o cancelarse una entrega, la solicitud se pone al día (ADR 129). */
function solicitudSigueEntregaDemo(e: EntregaDemo, actor: string | null) {
  if (e.estado === 'pendiente') return;
  const ligadas = estado().entregasSolicitud.filter((l) => l.entregaId === e.id);
  for (const solicitudId of new Set(ligadas.map((l) => l.solicitudId))) {
    const x = estado().solicitudes.get(solicitudId);
    if (!x) continue;
    if (e.estado === 'entregada' && e.modo === 'retiro') {
      // Para retirar con control de stock: sale del depósito al firmar (ADR 096).
      const porArticulo = new Map<string, { depositoId: string; cantidad: number }>();
      for (const l of ligadas) {
        const articuloId = x.items[l.item]?.articuloId;
        if (l.solicitudId !== x.id || !l.depositoId || !articuloId) continue;
        const k = `${articuloId}|${l.depositoId}`;
        porArticulo.set(k, { depositoId: l.depositoId, cantidad: (porArticulo.get(k)?.cantidad ?? 0) + l.cantidad });
      }
      for (const [k, v] of porArticulo) {
        estado().movimientos.push({
          id: `mov-${crypto.randomUUID()}`, grupoId: e.id, empresaId: x.empresaId, articuloId: k.split('|')[0]!, depositoId: v.depositoId, tipo: 'egreso', cantidad: -v.cantidad,
          motivo: `Entrega ${e.numero} (${codigoSolicitud(x.numero)})`, otId: null, registradoPor: actor ?? e.creadoPor, creadoEn: new Date().toISOString(),
        });
      }
    }
    if (!['en_panol', 'en_compras', 'para_retirar'].includes(x.estado)) continue;
    const cambio = recalcularSolicitudDemo(x);
    const cod = codigoNumero('ENT', e.numero);
    x.historial.push({ estado: x.estado, comentario: e.estado === 'cancelada' ? `Entrega ${cod} cancelada: ${e.motivoCancelacion ?? ''}` : `Entrega ${cod} recibida.`,
      usuarioId: actor, creadoEn: new Date().toISOString() });
    if (cambio) avisosSolicitudDemo(x, null, actor);
  }
}

/** Entregas a técnicos. */
export const entregasDemo = {
  async entregas(empresaId) {
    const u = await usuarioActual();
    const p = await permisosDe(empresaId);
    const todas = p['entregas.registrar'] === 'empresa' || p['entregas.ver'] === 'empresa';
    if (!todas && !p['entregas.ver']) return [];
    return [...estado().entregas.values()]
      .filter((x) => x.empresaId === empresaId && (todas || x.tecnicoId === u?.usuarioId))
      .sort((a, b) => b.numero - a.numero)
      .map(aEntregaResumen);
  },

  async entrega(empresaId, id) {
    if (!(await this.entregas(empresaId)).some((x) => x.id === id)) return null;
    const x = estado().entregas.get(id)!;
    const recepcion = x.recepcion ? (({ entregadoPor, ...r }) => ({ ...r, entregadoPorNombre: nombreDe(entregadoPor) }))(x.recepcion) : null;
    return {
      ...aEntregaResumen(x), nota: x.nota, items: itemsVista(x.items), entregadaEn: x.entregadaEn,
      motivoCancelacion: x.motivoCancelacion, recepcion, version: x.version,
    };
  },

  async guardarEntrega(empresaId, id, d, version) {
    // Como public.guardar_entrega_programada().
    if (!(await puedeEn(empresaId, 'entregas.registrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    const e = estado();
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.items.length < 1 || d.items.length > 50) return error('Cargá entre 1 y 50 cosas para entregar.');
    if (id && e.entregasSolicitud.some((l) => l.entregaId === id)) return error('Esta entrega es de una solicitud: cancelala y prepará otra desde la solicitud.');
    if (!esTecnico(d.tecnicoId, empresaId)) return error('Elegí un técnico de la empresa.');
    const sitio = e.sitios.get(d.sitioId);
    if (!sitio || sitio.empresaId !== empresaId || !sitio.activo) return error('Elegí un sitio activo de la empresa.');
    for (const i of d.items) {
      const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
      if (i.articuloId && (!a || a.empresaId !== empresaId || !a.activo)) return error('Elegí artículos activos de la empresa.');
      if (!i.articuloId && !i.descripcion?.trim()) return error('Cada renglón lleva un artículo o una descripción.');
      if (!(i.cantidad > 0)) return error('La cantidad tiene que ser mayor que cero.');
    }
    const items = d.items.map((i) => ({ ...i, descripcion: i.articuloId ? null : i.descripcion!.trim(), observaciones: i.observaciones?.trim().slice(0, 120).trim() || null, cantidad: Math.round(i.cantidad * 100) / 100 }));
    const u = await usuarioActual();
    if (id === null) {
      const numero = Math.max(0, ...[...e.entregas.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
      const nuevo = `ent-${crypto.randomUUID()}`;
      e.entregas.set(nuevo, {
        id: nuevo, empresaId, numero, tecnicoId: d.tecnicoId, modo: 'retiro', sitioId: d.sitioId, depositoId: null, nota: d.nota, estado: 'pendiente', items,
        avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn: new Date().toISOString(),
        creadoPor: u?.usuarioId ?? '', version: 1,
      });
      notificarDemo(empresaId, d.tecnicoId, 'entrega.asignada', 'Tu pedido está listo para retirar',
        `En ${sitio.nombre}: ${resumenItems(items)}. Cuando lo tengas, firmalo.`, `/admin/entregas/${nuevo}`);
      return { ok: true, datos: { id: nuevo } };
    }
    const x = e.entregas.get(id);
    if (!x || x.empresaId !== empresaId) return error('La entrega no existe.');
    if (x.estado !== 'pendiente') return error('La entrega ya está cerrada.');
    if (x.modo === 'en_mano' || x.dadaEn) return error('Una entrega que ya se dio no se modifica: cancelala y cargala de nuevo.');
    if (x.version !== version) return CONFLICTO;
    Object.assign(x, { tecnicoId: d.tecnicoId, sitioId: d.sitioId, nota: d.nota, items, version: x.version + 1 });
    return { ok: true, datos: { id } };
  },

  async cancelarEntrega(empresaId, id, motivo, version) {
    if (!(await puedeEn(empresaId, 'entregas.registrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    const x = estado().entregas.get(id);
    if (!x || x.empresaId !== empresaId) return SIN_PERMISO;
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'La entrega ya está cerrada.' };
    if (!motivo.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Contá el motivo.' };
    if (x.version !== version) return CONFLICTO;
    Object.assign(x, { estado: 'cancelada', motivoCancelacion: motivo.trim().slice(0, 300), version: x.version + 1 });
    devolverStockEntregaDemo(x, `Entrega ${x.numero} cancelada`);
    solicitudSigueEntregaDemo(x, (await usuarioActual())?.usuarioId ?? null);
    notificarDemo(empresaId, x.tecnicoId, 'entrega.cancelada', 'Se canceló una entrega', `Entrega ${x.numero}: ${motivo.trim().slice(0, 200)}`, `/admin/entregas/${x.id}`);
    return { ok: true, datos: undefined };
  },

  async registrarEntregaEnMano(empresaId, d) {
    // Como public.registrar_entrega_en_mano() (ADR 083).
    if (!(await puedeEn(empresaId, 'entregas.registrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    const e = estado();
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.items.length < 1 || d.items.length > 50) return error('Cargá entre 1 y 50 cosas para entregar.');
    if (!esTecnico(d.tecnicoId, empresaId)) return error('Elegí un técnico de la empresa.');
    for (const i of d.items) {
      const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
      if (i.articuloId && (!a || a.empresaId !== empresaId || !a.activo)) return error('Elegí artículos activos de la empresa.');
      if (!i.articuloId && !i.descripcion?.trim()) return error('Cada renglón lleva un artículo o una descripción.');
      if (!(i.cantidad > 0)) return error('La cantidad tiene que ser mayor que cero.');
    }
    const items = d.items.map((i) => ({ ...i, descripcion: i.articuloId ? null : i.descripcion!.trim(), observaciones: i.observaciones?.trim().slice(0, 120).trim() || null, cantidad: Math.round(i.cantidad * 100) / 100 }));
    const usaStock = e.empresas.find((x) => x.id === empresaId)?.usaStock ?? false;
    const conArticulos = items.filter((i) => i.articuloId);
    // Sin elegir, el depósito que tiene (ADR 169).
    const depositoId = usaStock ? d.depositoId ?? depositoParaDemo(empresaId, items)?.id ?? null : null;
    const u = await usuarioActual();
    const numero = Math.max(0, ...[...e.entregas.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
    const nuevo = `ent-${crypto.randomUUID()}`;
    const dep = depositoId ? e.depositos.get(depositoId) : undefined;
    if (depositoId && (!dep || dep.empresaId !== empresaId)) return error('Elegí un depósito activo de la empresa.');
    if (dep && conArticulos.length > 0) {
      // Aunque el sistema diga que no alcanza: el saldo queda en negativo hasta que se carga el ingreso.
      const porArticulo = new Map<string, number>();
      for (const i of conArticulos) porArticulo.set(i.articuloId!, (porArticulo.get(i.articuloId!) ?? 0) + i.cantidad);
      for (const [articuloId, cantidad] of porArticulo) {
        e.movimientos.push({
          id: `mov-${crypto.randomUUID()}`, grupoId: nuevo, empresaId, articuloId, depositoId: dep.id, tipo: 'egreso', cantidad: -cantidad,
          motivo: `Entrega ${numero} a ${nombreDe(d.tecnicoId)}`, otId: null, registradoPor: u?.usuarioId ?? '', creadoEn: new Date().toISOString(),
        });
      }
    }
    e.entregas.set(nuevo, {
      id: nuevo, empresaId, numero, tecnicoId: d.tecnicoId, modo: 'en_mano', sitioId: null, depositoId, nota: d.nota, estado: 'pendiente', items,
      avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn: new Date().toISOString(),
      creadoPor: u?.usuarioId ?? '', version: 1,
    });
    notificarDemo(empresaId, d.tecnicoId, 'entrega.para_confirmar', `${nombreDe(u?.usuarioId ?? '') || 'El pañol'} te entregó: ${resumenItems(items)}`,
      'Confirmá que lo recibiste y firmá.', `/admin/entregas/${nuevo}`);
    return { ok: true, datos: { id: nuevo } };
  },

  async confirmarEntrega(empresaId, id, firma) {
    // Como public.confirmar_entrega(): solo el técnico de la entrega, con su firma.
    const u = await usuarioActual();
    const herr = estado().asignacionesHerr.find((a) => a.id === id && a.empresaId === empresaId);
    if (herr) return responderHerramientaDemo(herr, u?.usuarioId ?? null, { firma });
    const x = estado().entregas.get(id);
    if (!u || !x || x.empresaId !== empresaId || x.tecnicoId !== u.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta entrega no es para vos.' };
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'La entrega ya está cerrada.' };
    if (!firmaValida(firma)) return { ok: false, codigo: 'validacion', mensaje: 'Falta tu firma.' };
    const ahora = new Date().toISOString();
    const nombre = nombreDe(u.usuarioId) || 'Técnico';
    const hash = createHash('sha256').update(JSON.stringify([id, x.tecnicoId, nombre, firma, false, x.items])).digest('hex');
    x.recepcion = { nombreRecibe: nombre, firma, firmaEscrita: false, horaServidor: ahora, entregadoPor: x.dadaPor ?? x.creadoPor, hash };
    Object.assign(x, { estado: 'entregada', entregadaEn: ahora, version: x.version + 1 });
    solicitudSigueEntregaDemo(x, u.usuarioId);
    notificarDemo(empresaId, x.dadaPor ?? x.creadoPor, 'entrega.recibida', `${nombre} recibió la entrega ${x.numero}`, '', `/admin/entregas/${x.id}`);
    return { ok: true, datos: undefined };
  },

  async rechazarEntrega(empresaId, id, motivo) {
    // Como public.rechazar_entrega(): se cancela, vuelve el stock y se avisa a quien la registró.
    const u = await usuarioActual();
    const herr = estado().asignacionesHerr.find((a) => a.id === id && a.empresaId === empresaId);
    if (herr) return responderHerramientaDemo(herr, u?.usuarioId ?? null, { motivo });
    const x = estado().entregas.get(id);
    if (!u || !x || x.empresaId !== empresaId || x.tecnicoId !== u.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta entrega no es para vos.' };
    if (!esperaFirmaDemo(x)) return { ok: false, codigo: 'validacion', mensaje: 'La entrega ya está cerrada.' };
    const m = motivo.trim().slice(0, 250);
    if (!m) return { ok: false, codigo: 'validacion', mensaje: 'Contá qué pasó.' };
    Object.assign(x, { estado: 'cancelada', motivoCancelacion: `El técnico no la recibió: ${m}`, version: x.version + 1 });
    devolverStockEntregaDemo(x, `Entrega ${x.numero} no recibida`);
    solicitudSigueEntregaDemo(x, u.usuarioId);
    notificarDemo(empresaId, x.dadaPor ?? x.creadoPor, 'entrega.rechazada', `${nombreDe(x.tecnicoId) || 'El técnico'} no recibió la entrega ${x.numero}`, m, `/admin/entregas/${x.id}`);
    return { ok: true, datos: undefined };
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
