import 'server-only';
import { resumenItems as resumenItemsSolicitud } from '@/lib/datos/solicitudes';
import type { EstadoSolicitud, ItemEntrega, Pedido, Repositorio, Resultado, SolicitudResumen } from '@/lib/datos/tipos';
import { avisosSolicitudDemo, notificarDemo, otroApruebaDemo } from './apoyo/avisos';
import { saldoDemo, usaStockDemo } from './apoyo/entregas';
import { esperaFirmaDemo } from './apoyo/herramientas';
import { codigoSolicitud, nombreDe, redondo } from './apoyo/nombres';
import { CONFLICTO, permisosDe, puedeEn, SIN_PERMISO, tienePermisoDemo, usuarioActual } from './apoyo/permisos';
import {
  cantidadesSolicitudDemo, depositoParaDemo, liberarReservasDemo, recalcularSolicitudDemo, reservadaDemo,
  reservarSolicitudDemo,
} from './apoyo/solicitudes';
import { estado } from './estado';
import { repositorioDemo } from './index';
import type { EntregaDemo, ItemSolicitudDemo, SolicitudDemo } from './tipos';

/** "Cinta aisladora: 4 u; Precintos x100: 4 paq" (como privado.texto_cantidades). */
const textoCantidades = (items: Array<{ descripcion: string; cantidad: number; unidad: string }>) =>
  items.map((i) => `${i.descripcion}: ${i.cantidad.toLocaleString('es-AR', { maximumFractionDigits: 2 })} ${i.unidad}`).join('; ');

/** Como privado.destino_solicitud(): el área del tipo; la falta de stock no lo manda a compras (ADR 169). */
function destinoSolicitudDemo(x: SolicitudDemo): { estado: EstadoSolicitud; areaId: string | null } {
  const e = estado();
  const areas = [...e.areasSolicitud.values()].filter((a) => a.empresaId === x.empresaId && a.activo);
  const tipo = x.tipoId ? e.tiposSolicitud.get(x.tipoId) : undefined;
  const delTipo = areas.find((a) => a.id === tipo?.areaId);
  const entrega = delTipo ?? areas.find((a) => a.funcion === 'entrega') ?? null;
  if (entrega?.funcion === 'compras') return { estado: 'en_compras', areaId: entrega.id };
  return { estado: 'en_panol', areaId: entrega?.id ?? null };
}

/** Como privado.mover_solicitud(): cambia estado y área, reserva o libera, deja historial y avisa. */
function moverSolicitudDemo(x: SolicitudDemo, nuevo: EstadoSolicitud, areaId: string | null, comentario: string | null, actor: string | null) {
  Object.assign(x, { estado: nuevo, areaId, version: x.version + 1 });
  if (nuevo === 'en_panol') reservarSolicitudDemo(x);
  if (['en_compras', 'rechazada', 'cancelada'].includes(nuevo)) liberarReservasDemo(x);
  x.historial.push({ estado: nuevo, comentario, usuarioId: actor, creadoEn: new Date().toISOString() });
  avisosSolicitudDemo(x, comentario, actor);
}

async function puedeVerSolicitudDemo(x: SolicitudDemo, usuarioId: string) {
  return x.solicitanteId === usuarioId || x.paraId === usuarioId || tienePermisoDemo(x.empresaId, 'solicitudes.ver', x.localId, x.paraId);
}

function aSolicitudResumenDemo(x: SolicitudDemo): SolicitudResumen {
  return {
    id: x.id, numero: x.numero, categoria: x.categoria,
    tipoId: x.tipoId, tipoNombre: x.tipoId ? estado().tiposSolicitud.get(x.tipoId)?.nombre ?? null : null,
    areaId: x.areaId, areaNombre: x.areaId ? estado().areasSolicitud.get(x.areaId)?.nombre ?? null : null,
    solicitanteId: x.solicitanteId, solicitanteNombre: nombreDe(x.solicitanteId),
    paraId: x.paraId, paraNombre: nombreDe(x.paraId), localId: x.localId,
    localNombre: x.localId ? estado().locales.get(x.localId)?.nombre ?? null : null,
    urgente: x.urgente, estado: x.estado, resumen: resumenItemsSolicitud(x.items), creadoEn: x.creadoEn,
  };
}

/** Pedidos de materiales. */
export const solicitudesDemo = {
  async solicitud(empresaId, id) {
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId || !(await puedeVerSolicitudDemo(x, u.usuarioId))) return null;
    return {
      ...aSolicitudResumenDemo(x), motivo: x.motivo, otId: x.otId ?? null, entregaId: x.entregaId,
      tarea: (() => {
        const t = estado().tareasDiarias.find((y) => y.id === x.tareaId);
        return t ? { id: t.id, fecha: t.fecha, descripcion: t.descripcion, usuarioId: t.usuarioId } : null;
      })(),
      items: (() => {
        const c = cantidadesSolicitudDemo(x);
        return x.items.map((i, n) => ({ ...i, id: `${x.id}:${n}`, reservada: reservadaDemo(x, n), entregada: c[n]!.entregada, enCamino: c[n]!.enCamino }));
      })(),
      entregas: [...new Set(estado().entregasSolicitud.filter((l) => l.solicitudId === x.id).map((l) => l.entregaId))]
        .map((id) => estado().entregas.get(id)!)
        .filter(Boolean)
        .sort((a, b) => a.numero - b.numero)
        .map((e) => ({
          id: e.id, numero: e.numero, modo: e.modo, estado: e.estado, esperaFirma: esperaFirmaDemo(e), creadoEn: e.creadoEn,
          items: estado().entregasSolicitud.filter((l) => l.solicitudId === x.id && l.entregaId === e.id).map((l) => ({ itemId: `${x.id}:${l.item}`, cantidad: l.cantidad })),
        })),
      historial: x.historial.map((h) => ({ estado: h.estado, comentario: h.comentario, usuarioNombre: h.usuarioId ? nombreDe(h.usuarioId) : '', creadoEn: h.creadoEn })),
      herramientas: estado().asignacionesHerr.filter((a) => a.solicitudId === x.id && !a.rechazadaEn).map((a) => {
        const h = estado().herramientas.get(a.herramientaId);
        return {
          asignacionId: a.id, herramientaId: a.herramientaId, codigo: h?.codigo ?? '', nombre: h?.nombre ?? '',
          modalidad: a.modalidad, vence: a.vence, confirmada: !!a.confirmadaEn, devuelta: !!a.devueltaEn,
        };
      }),
      version: x.version,
    };
  },

  async pedidosDeOt(empresaId, otId) {
    const u = await usuarioActual();
    if (!u) return [];
    const suyos: SolicitudDemo[] = [];
    for (const x of estado().solicitudes.values())
      if (x.empresaId === empresaId && x.otId === otId && (await puedeVerSolicitudDemo(x, u.usuarioId))) suyos.push(x);
    return suyos
      .sort((a, b) => a.numero - b.numero)
      .map((x) => ({
        id: x.id, numero: x.numero, estado: x.estado, urgente: x.urgente,
        items: x.items.map((i, n) => ({ id: `${x.id}-${n}`, descripcion: i.descripcion, observaciones: i.observaciones, unidad: i.unidad, cantidad: i.cantidad })),
      }));
  },

  async puedoAprobarSolicitud(empresaId, id) {
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId || x.estado !== 'nueva') return false;
    if (!(await puedeEn(empresaId, 'solicitudes.aprobar', x.localId))) return false;
    return u.usuarioId !== x.solicitanteId || !otroApruebaDemo(x);
  },

  async catalogoSolicitudes(empresaId) {
    const p = await permisosDe(empresaId);
    if (!p['solicitudes.crear'] && !p['solicitudes.ver']) return [];
    return [...estado().articulos.values()]
      .filter((a) => a.empresaId === empresaId && a.activo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((a) => ({ id: a.id, codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, unidad: a.unidad, fotoId: a.fotoId }));
  },

  async crearSolicitud(empresaId, d) {
    // Como public.crear_solicitud_v2() (ADR 096).
    const u = await usuarioActual();
    if (!u) return SIN_PERMISO;
    const para = d.paraId ?? u.usuarioId;
    const tipo = estado().tiposSolicitud.get(d.tipoId);
    if (!tipo || tipo.empresaId !== empresaId || !tipo.activo) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un tipo de pedido activo.' };
    if (tipo.requiereLocal && !d.localId) return { ok: false, codigo: 'validacion', mensaje: 'Este tipo de pedido lleva el local.' };
    if (!(await tienePermisoDemo(empresaId, 'solicitudes.crear', d.localId, para))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para pedir esto.' };
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    const e = estado();
    if (!e.usuarios.some((x) => x.usuarioId === para && x.membresias[empresaId] && !x.inactivo?.[empresaId])) return error('Elegí una persona de la empresa.');
    if (d.localId && e.locales.get(d.localId)?.empresaId !== empresaId) return error('El local no es de la empresa.');
    if (d.items.length < 1 || d.items.length > 30) return error('Cargá entre 1 y 30 renglones.');
    const items: ItemSolicitudDemo[] = [];
    for (const i of d.items) {
      const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
      if (i.articuloId && (!a || a.empresaId !== empresaId || !a.activo)) return error('Elegí artículos activos de la empresa.');
      if (!a && !i.descripcion?.trim()) return error('Cada renglón lleva un artículo o una descripción.');
      if (!(i.cantidad > 0)) return error('La cantidad tiene que ser mayor que cero.');
      items.push({ articuloId: a?.id ?? null, descripcion: a?.nombre ?? i.descripcion!.trim().slice(0, 120),
        observaciones: i.observaciones?.trim().slice(0, 120).trim() || null, unidad: a?.unidad ?? 'u',
        cantidad: Math.round(i.cantidad * 100) / 100, talle: i.talle?.trim().slice(0, 10) || null, reservada: 0 });
    }
    const numero = Math.max(0, ...[...e.solicitudes.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
    const id = `sol-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    const x: SolicitudDemo = {
      id, empresaId, numero, categoria: tipo.categoria, tipoId: tipo.id, areaId: null, depositoId: null,
      solicitanteId: u.usuarioId, paraId: para, localId: d.localId, urgente: d.urgente,
      motivo: d.motivo?.trim().slice(0, 500) || null, estado: 'nueva', entregaId: null, items,
      historial: [{ estado: 'nueva', comentario: null, usuarioId: u.usuarioId, creadoEn: ahora }], creadoEn: ahora, version: 1,
    };
    e.solicitudes.set(id, x);
    if (tipo.requiereAprobacion) avisosSolicitudDemo(x, null, u.usuarioId);
    else {
      const d2 = destinoSolicitudDemo(x);
      moverSolicitudDemo(x, d2.estado, d2.areaId, null, u.usuarioId);
    }
    return { ok: true, datos: { id } };
  },

  async cambiarEstadoSolicitud(empresaId, id, accion, comentario, version) {
    // Como public.cambiar_estado_solicitud().
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId || !(await puedeVerSolicitudDemo(x, u.usuarioId))) return { ok: false, codigo: 'sin_permiso', mensaje: 'La solicitud no existe.' };
    if (x.version !== version) return CONFLICTO;
    const aprueba = await puedeEn(empresaId, 'solicitudes.aprobar', x.localId);
    const compras = await puedeEn(empresaId, 'solicitudes.gestionar_area');
    const panol = await puedeEn(empresaId, 'entregas.registrar');
    const propia = [x.solicitanteId, x.paraId].includes(u.usuarioId);
    const abierta = !['entregada', 'rechazada', 'cancelada'].includes(x.estado);
    const propiaPedida = x.solicitanteId === u.usuarioId;
    if (accion === 'aprobar' && x.estado === 'nueva' && aprueba && propiaPedida && otroApruebaDemo(x)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'La pediste vos: la tiene que aprobar otra persona.' };
    }
    const ok = {
      aprobar: x.estado === 'nueva' && aprueba,
      rechazar: (x.estado === 'nueva' && aprueba) || (x.estado === 'en_compras' && compras) || (['en_compras', 'en_panol'].includes(x.estado) && (panol || aprueba)),
      cancelar: ['nueva', 'en_compras', 'en_panol'].includes(x.estado) && (propia || panol || aprueba),
      a_compras: x.estado === 'en_panol' && panol,
      a_panol: x.estado === 'en_compras' && compras,
      comentar: abierta && (propia || aprueba || compras || panol),
    }[accion];
    if (!ok) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés hacer esto con la solicitud en este momento.' };
    const c = comentario?.trim().slice(0, 500) || null;
    if (['rechazar', 'comentar'].includes(accion) && !c) return { ok: false, codigo: 'validacion', mensaje: 'Escribí un comentario.' };
    if (accion === 'comentar') {
      x.historial.push({ estado: x.estado, comentario: c, usuarioId: u.usuarioId, creadoEn: new Date().toISOString() });
      return { ok: true, datos: { estado: x.estado } };
    }
    const areas = [...estado().areasSolicitud.values()].filter((a) => a.empresaId === empresaId && a.activo);
    const tipo = x.tipoId ? estado().tiposSolicitud.get(x.tipoId) : undefined;
    const destino: { estado: EstadoSolicitud; areaId: string | null } =
      accion === 'aprobar' ? destinoSolicitudDemo(x)
      : accion === 'a_compras' ? { estado: 'en_compras', areaId: areas.find((a) => a.funcion === 'compras')?.id ?? null }
      : accion === 'a_panol' ? {
          estado: 'en_panol',
          areaId: areas.find((a) => a.id === tipo?.areaId && a.funcion === 'entrega')?.id ?? areas.find((a) => a.funcion === 'entrega')?.id ?? null,
        }
      : { estado: accion === 'rechazar' ? 'rechazada' : 'cancelada', areaId: x.areaId };
    moverSolicitudDemo(x, destino.estado, destino.areaId, c, u.usuarioId);
    return { ok: true, datos: { estado: destino.estado } };
  },

  async prepararEntregaSolicitud(empresaId, id, d) {
    // Como public.entregar_solicitud() (ADR 129): todo lo que falta o lo elegido; para retirar (sale al firmar) o en mano (sale ahora).
    const x = estado().solicitudes.get(id);
    if (!(await puedeEn(empresaId, 'entregas.registrar')) || !x || x.empresaId !== empresaId) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    }
    if (x.version !== d.version) return CONFLICTO;
    if (!['en_panol', 'en_compras', 'para_retirar'].includes(x.estado)) return { ok: false, codigo: 'validacion', mensaje: 'Este pedido ya no se puede entregar.' };
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    const indice = (itemId: string) => (itemId.startsWith(`${x.id}:`) ? Number(itemId.slice(x.id.length + 1)) : -1);
    if (d.items) {
      if (d.items.some((i) => !x.items[indice(i.itemId)])) return error('Elegí renglones de esta solicitud.');
      if (new Set(d.items.map((i) => i.itemId)).size !== d.items.length) return error('Cada renglón va una sola vez.');
    }
    const c = cantidadesSolicitudDemo(x);
    const elegidos = x.items.map((i, n) => {
      const pedido = d.items ? d.items.find((e) => indice(e.itemId) === n)?.cantidad ?? 0 : c[n]!.falta;
      return { n, i, cantidad: redondo(pedido), falta: c[n]!.falta, descripcion: `${i.descripcion}${i.talle ? ` (talle ${i.talle})` : ''}` };
    });
    if (elegidos.some((e) => e.cantidad < 0)) return error('La cantidad no puede ser negativa.');
    const demas = elegidos.find((e) => e.cantidad > e.falta);
    if (demas) return error(`De ${demas.descripcion} falta entregar ${demas.falta.toLocaleString('es-AR', { maximumFractionDigits: 2 })}.`);
    const salen = elegidos.filter((e) => e.cantidad > 0);
    if (salen.length === 0) return error('No queda nada para entregar: poné cuánto sale de cada renglón.');
    const conStock = usaStockDemo(empresaId) && salen.some((e) => e.i.articuloId);
    // Sin elegir: el depósito que tiene y el lugar de ese depósito (ADR 169).
    const dep = d.depositoId ? estado().depositos.get(d.depositoId) : conStock ? depositoParaDemo(empresaId, salen.map((e) => ({ articuloId: e.i.articuloId, cantidad: e.cantidad }))) : null;
    if (conStock && d.depositoId && (!dep || dep.empresaId !== empresaId || !dep.activo)) return error('Elegí un depósito activo de la empresa.');
    const nota = d.nota?.trim() || codigoSolicitud(x.numero);
    const items = salen.map((e) => ({
      articuloId: e.i.articuloId, descripcion: e.i.articuloId ? null : e.descripcion, observaciones: e.i.observaciones,
      categoria: (x.categoria === 'compra' ? 'otro' : x.categoria) as ItemEntrega['categoria'], cantidad: e.cantidad,
    }));
    let r: Resultado<{ id: string }>;
    if (d.modo === 'en_mano') {
      // Libera la reserva antes, así el saldo del depósito alcanza para lo que se entrega (después se vuelve a reservar).
      liberarReservasDemo(x);
      r = await repositorioDemo.registrarEntregaEnMano(empresaId, { tecnicoId: x.paraId, depositoId: conStock ? dep?.id ?? null : null, nota, items });
      if (!r.ok) reservarSolicitudDemo(x);
    } else {
      const lugares = [...estado().sitios.values()].filter((s) => s.empresaId === empresaId && s.activo);
      const sitioId = d.sitioId ?? lugares.find((s) => s.id === dep?.sitioId)?.id ?? lugares.find((s) => s.tipos.includes('panol'))?.id
        ?? lugares.find((s) => s.tipos.includes('deposito'))?.id ?? lugares[0]?.id;
      if (!sitioId) return error('Elegí dónde retira.');
      r = await repositorioDemo.guardarEntrega(empresaId, null, { tecnicoId: x.paraId, sitioId, nota, items }, null);
    }
    if (!r.ok) return r;
    for (const e of salen) {
      estado().entregasSolicitud.push({ solicitudId: x.id, item: e.n, entregaId: r.datos.id, cantidad: e.cantidad,
        depositoId: conStock && d.modo === 'retiro' && e.i.articuloId ? dep?.id ?? null : null });
    }
    const u = await usuarioActual();
    const actor = u?.usuarioId ?? null;
    const cambio = recalcularSolicitudDemo(x);
    const faltan = cantidadesSolicitudDemo(x).map((q, n) => ({ descripcion: x.items[n]!.descripcion, cantidad: q.falta, unidad: x.items[n]!.unidad })).filter((q) => q.cantidad > 0);
    const texto = `${d.modo === 'en_mano' ? 'Entregado' : 'Listo para retirar'}: ${textoCantidades(salen.map((e) => ({ descripcion: e.descripcion, cantidad: e.cantidad, unidad: e.i.unidad })))}.`
      + (faltan.length ? ` Falta: ${textoCantidades(faltan)}.` : '') + (d.nota?.trim() ? ` ${d.nota.trim()}` : '');
    x.historial.push({ estado: x.estado, comentario: texto.slice(0, 500), usuarioId: actor, creadoEn: new Date().toISOString() });
    if (cambio) avisosSolicitudDemo(x, null, actor);
    else if (x.solicitanteId !== x.paraId && x.solicitanteId !== actor) {
      notificarDemo(x.empresaId, x.solicitanteId, 'solicitud.estado', `Entregaron una parte del pedido ${codigoSolicitud(x.numero)}`, texto.slice(0, 300), `/admin/solicitudes/${x.id}`);
    }
    return { ok: true, datos: { entregaId: r.datos.id } };
  },

  async pedidos(empresaId, cerrados) {
    // Como public.pedidos() (ADR 169).
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    const e = estado();
    const cerrada = (x: EstadoSolicitud) => ['entregada', 'rechazada', 'cancelada'].includes(x);
    const panol = await puedeEn(empresaId, 'entregas.registrar');
    const veStock = usaStockDemo(empresaId) && (panol || (await puedeEn(empresaId, 'stock.ver')));
    const enDepositos = (articuloId: string) =>
      [...e.depositos.values()].filter((d) => d.activo && d.tipo !== 'movil_tecnico').reduce((t, d) => t + saldoDemo(articuloId, d.id), 0);
    const pendiente = (x: EntregaDemo) => ({ id: x.id, version: x.version, modo: x.modo, dada: esperaFirmaDemo(x),
      sitioNombre: x.sitioId ? e.sitios.get(x.sitioId)?.nombre ?? null : null, creadoEn: x.dadaEn ?? x.creadoEn });
    const lista: Pedido[] = [];
    for (const x of e.solicitudes.values()) {
      if (x.empresaId !== empresaId || cerrada(x.estado) !== cerrados || !(await puedeVerSolicitudDemo(x, u.usuarioId))) continue;
      const c = cantidadesSolicitudDemo(x);
      const suyas = [...new Set(e.entregasSolicitud.filter((l) => l.solicitudId === x.id).map((l) => l.entregaId))];
      lista.push({
        clase: 'pedido', id: x.id, numero: x.numero, estado: x.estado, version: x.version, categoria: x.categoria,
        tipoNombre: x.tipoId ? e.tiposSolicitud.get(x.tipoId)?.nombre ?? null : null, urgente: x.urgente, motivo: x.motivo, creadoEn: x.creadoEn,
        paraId: x.paraId, paraNombre: nombreDe(x.paraId) || 'Sin nombre', localNombre: x.localId ? e.locales.get(x.localId)?.nombre ?? null : null,
        solicitanteId: x.solicitanteId, puedoAprobar: await repositorioDemo.puedoAprobarSolicitud(empresaId, x.id),
        items: x.items.map((i, n) => ({
          id: `${x.id}:${n}`, articuloId: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, unidad: i.unidad, talle: i.talle,
          fotoId: i.articuloId ? e.articulos.get(i.articuloId)?.fotoId ?? null : null, cantidad: i.cantidad, entregada: c[n]!.entregada, enCamino: c[n]!.enCamino,
          stock: !cerrados && veStock && i.articuloId ? enDepositos(i.articuloId) : null,
        })),
        pendientes: suyas.map((id) => e.entregas.get(id)!).filter((y) => y?.estado === 'pendiente').map(pendiente),
      });
    }
    const dePedidos = new Set([...e.entregasSolicitud.map((l) => l.entregaId), ...[...e.solicitudes.values()].map((x) => x.entregaId)]);
    for (const { id } of await repositorioDemo.entregas(empresaId)) {
      const x = e.entregas.get(id)!;
      if (dePedidos.has(id) || (x.estado !== 'pendiente') !== cerrados) continue;
      lista.push({
        clase: 'entrega', id, numero: x.numero, estado: x.estado === 'pendiente' ? 'para_retirar' : x.estado, version: x.version, categoria: null, tipoNombre: null,
        urgente: false, motivo: x.nota, creadoEn: x.creadoEn, paraId: x.tecnicoId, paraNombre: nombreDe(x.tecnicoId) || 'Sin nombre', localNombre: null,
        solicitanteId: null, puedoAprobar: false,
        items: x.items.map((i, n) => {
          const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
          return { id: `${id}:${n}`, articuloId: i.articuloId, descripcion: a?.nombre ?? i.descripcion ?? '', observaciones: i.observaciones, unidad: a?.unidad ?? 'u', talle: null,
            fotoId: a?.fotoId ?? null, cantidad: i.cantidad, entregada: x.estado === 'entregada' ? i.cantidad : 0, enCamino: x.estado === 'pendiente' ? i.cantidad : 0, stock: null };
        }),
        pendientes: x.estado === 'pendiente' ? [pendiente(x)] : [],
      });
    }
    return lista.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  },

  async tiposSolicitud(empresaId) {
    if (!(await usuarioActual())?.membresias[empresaId]) return [];
    return [...estado().tiposSolicitud.values()]
      .filter((t) => t.empresaId === empresaId)
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'))
      .map(({ empresaId: _e, orden: _o, ...t }) => ({ ...t }));
  },

  async areasSolicitud(empresaId) {
    if (!(await usuarioActual())?.membresias[empresaId]) return [];
    return [...estado().areasSolicitud.values()]
      .filter((a) => a.empresaId === empresaId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map(({ empresaId: _e, ...a }) => ({ ...a, miembros: [...a.miembros] }));
  },

  async guardarAreaSolicitud(empresaId, d) {
    // Como public.guardar_area_solicitud().
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const e = estado();
    const nombre = d.nombre.trim();
    if (nombre.length < 1 || nombre.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if ([...e.areasSolicitud.values()].some((a) => a.empresaId === empresaId && a.id !== d.id && a.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un área con ese nombre.' };
    }
    const miembros = [...new Set(d.miembros)];
    if (!miembros.every((m) => e.usuarios.some((u) => u.usuarioId === m && u.membresias[empresaId] && !u.inactivo?.[empresaId]))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí personas activas de la empresa.' };
    }
    if (!d.id) {
      const id = `area-sol-${crypto.randomUUID()}`;
      e.areasSolicitud.set(id, { id, empresaId, nombre, funcion: d.funcion, activo: d.activo, miembros, version: 1 });
      return { ok: true, datos: { id } };
    }
    const a = e.areasSolicitud.get(d.id);
    if (!a || a.empresaId !== empresaId) return SIN_PERMISO;
    if (a.version !== d.version) return CONFLICTO;
    Object.assign(a, { nombre, funcion: d.funcion, activo: d.activo, miembros, version: a.version + 1 });
    return { ok: true, datos: { id: a.id } };
  },

  async guardarTipoSolicitud(empresaId, d) {
    // Como public.guardar_tipo_solicitud().
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const e = estado();
    const nombre = d.nombre.trim();
    if (nombre.length < 1 || nombre.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if ([...e.tiposSolicitud.values()].some((t) => t.empresaId === empresaId && t.id !== d.id && t.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un tipo de pedido con ese nombre.' };
    }
    const area = e.areasSolicitud.get(d.areaId);
    if (!area || area.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un área de la empresa.' };
    const datos = { nombre, categoria: d.categoria, requiereAprobacion: d.requiereAprobacion, requiereLocal: d.requiereLocal, areaId: d.areaId, activo: d.activo };
    if (!d.id) {
      const id = `tipo-sol-${crypto.randomUUID()}`;
      const orden = Math.max(0, ...[...e.tiposSolicitud.values()].filter((t) => t.empresaId === empresaId).map((t) => t.orden)) + 1;
      e.tiposSolicitud.set(id, { id, empresaId, ...datos, orden, version: 1 });
      return { ok: true, datos: { id } };
    }
    const t = e.tiposSolicitud.get(d.id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    if (t.version !== d.version) return CONFLICTO;
    Object.assign(t, { ...datos, version: t.version + 1 });
    return { ok: true, datos: { id: t.id } };
  },

  async entregarHerramientaSolicitud(empresaId, id, d) {
    // Como public.entregar_herramienta_solicitud() (ADR 097).
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId
      || !(await puedeEn(empresaId, 'entregas.registrar')) || !(await puedeEn(empresaId, 'herramientas.administrar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para entregar herramientas.' };
    }
    if (x.version !== d.version) return CONFLICTO;
    if (x.estado !== 'en_panol' && x.estado !== 'en_compras') return { ok: false, codigo: 'validacion', mensaje: 'La solicitud no está en el pañol.' };
    const h = estado().herramientas.get(d.herramientaId);
    if (!h || h.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'Elegí una herramienta de la empresa.' };
    const r = await repositorioDemo.entregarHerramienta(empresaId, h.id, {
      tecnicoId: x.paraId, modalidad: d.modalidad, vence: d.vence, motivo: codigoSolicitud(x.numero),
    });
    if (!r.ok) return r;
    const e = estado();
    const ultima = e.asignacionesHerr[e.asignacionesHerr.length - 1];
    if (ultima) ultima.solicitudId = x.id;
    const hechas = e.asignacionesHerr.filter((a) => a.solicitudId === x.id && !a.rechazadaEn).length;
    const faltan = Math.max(Math.ceil(x.items.reduce((t, i) => t + i.cantidad, 0)), 1) - hechas;
    const texto = `Herramienta entregada: ${h.nombre} (${h.codigo}).`;
    if (faltan <= 0) {
      liberarReservasDemo(x);
      Object.assign(x, { estado: 'entregada', version: x.version + 1 });
      x.historial.push({ estado: 'entregada', comentario: texto, usuarioId: u.usuarioId, creadoEn: new Date().toISOString() });
      avisosSolicitudDemo(x, null, u.usuarioId);
    } else {
      x.version += 1;
      x.historial.push({
        estado: x.estado, comentario: `${texto} ${faltan === 1 ? 'Falta 1.' : `Faltan ${faltan}.`}`, usuarioId: u.usuarioId, creadoEn: new Date().toISOString(),
      });
    }
    return { ok: true, datos: { estado: x.estado } };
  },
} satisfies Partial<Repositorio>;
