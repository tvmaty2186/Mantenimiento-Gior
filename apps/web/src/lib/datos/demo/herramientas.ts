import 'server-only';
import { firmaValida } from '@gior/shared';
import { ordenarACargo, ordenMovimiento, reponerEl } from '@/lib/datos/herramientas';
import type {
  ACargoTecnico, EstadoDevolucion, EstadoHerramienta, Herramienta, HerramientaResumen, Repositorio,
  TipoEntregaHerramienta,
} from '@/lib/datos/tipos';
import { notificarDemo } from './apoyo/avisos';
import { itemsVista } from './apoyo/entregas';
import { movimientoHerrDemo } from './apoyo/herramientas';
import { fechaHoraAr, nombreDe } from './apoyo/nombres';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import type { AsignacionHerrDemo, HerramientaDemo } from './tipos';

// ---- Herramientas (ADR 036): como las funciones de la base.
async function verTodasHerramientasDemo(empresaId: string) {
  return (await puedeEn(empresaId, 'herramientas.ver')) || (await puedeEn(empresaId, 'herramientas.administrar'));
}

/** `soloDe`: el técnico ve la tenencia solo si es suya. */
function aHerramientaResumenDemo(h: HerramientaDemo, soloDe: string | null): HerramientaResumen {
  const a = estado().asignacionesHerr.find((x) => x.herramientaId === h.id && !x.devueltaEn && (!soloDe || x.tecnicoId === soloDe));
  return {
    id: h.id, codigo: h.codigo, nombre: h.nombre, marca: h.marca, nroSerie: h.nroSerie, modalidad: h.modalidad, plazoDias: h.plazoDias,
    estado: h.estado, depositoId: h.depositoId, depositoNombre: h.depositoId ? estado().depositos.get(h.depositoId)?.nombre ?? null : null,
    fotoId: h.fotoId,
    tenencia: a
      ? { asignacionId: a.id, tecnicoId: a.tecnicoId, tecnicoNombre: nombreDe(a.tecnicoId), modalidad: a.modalidad, motivo: a.motivo,
          desde: a.desde, vence: a.vence, confirmada: !!a.confirmadaEn,
          pide: a.pide ?? null, version: a.version }
      : null,
  };
}

const TEXTO_DEVOLUCION_DEMO: Record<EstadoDevolucion, string> = { ok: 'Volvió bien', danada: 'Dañada', incompleta: 'Incompleta', no_devuelta: 'No la devolvió' };

/** Validaciones de privado.entregar_herramienta_base(). */
function revisarEntregaDemo(empresaId: string, id: string, d: { tecnicoId: string; modalidad: TipoEntregaHerramienta; vence: string | null }) {
  const e = estado();
  const h = e.herramientas.get(id);
  if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
  const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
  if (h.estado !== 'disponible') return error(`La herramienta ${h.codigo} no está disponible.`);
  if (h.modalidad !== 'ambas' && h.modalidad !== d.modalidad) return error(`La herramienta ${h.codigo} no se entrega de esa forma.`);
  if (!e.usuarios.some((x) => x.usuarioId === d.tecnicoId && x.membresias[empresaId] && !x.inactivo?.[empresaId])) {
    return error('Elegí una persona activa de la empresa.');
  }
  if (d.modalidad === 'prestamo') {
    const ahora = Date.now();
    const t = d.vence ? new Date(d.vence).getTime() : ahora + h.plazoDias * 86_400_000;
    if (!(t > ahora) || t > ahora + 366 * 86_400_000) return error('La devolución tiene que ser en el próximo año.');
  }
  return null;
}

/** Cuerpo de privado.entregar_herramienta_base(): ya validado con revisarEntregaDemo(). */
function entregarUnaDemo(empresaId: string, id: string, d: { tecnicoId: string; modalidad: TipoEntregaHerramienta; vence: string | null; motivo: string | null },
  usuarioId: string, avisar: boolean): AsignacionHerrDemo {
  const e = estado();
  const h = e.herramientas.get(id)!;
  const ahora = Date.now();
  const vence = d.modalidad === 'prestamo' ? new Date(d.vence ? new Date(d.vence).getTime() : ahora + h.plazoDias * 86_400_000).toISOString() : null;
  const motivo = d.motivo?.trim().slice(0, 300) || null;
  const a: AsignacionHerrDemo = {
    id: `asg-${crypto.randomUUID()}`, empresaId, herramientaId: id, tecnicoId: d.tecnicoId, modalidad: d.modalidad, motivo,
    desde: new Date(ahora).toISOString(), vence, devueltaEn: null, estadoDevolucion: null, nota: null, confirmadaEn: null, version: 1,
  };
  e.asignacionesHerr.push(a);
  Object.assign(h, { estado: d.modalidad === 'prestamo' ? 'prestada' : 'asignada', version: h.version + 1 });
  movimientoHerrDemo(h, 'entrega', d.tecnicoId, null, motivo, vence, usuarioId, false, a.id);
  if (avisar) {
    notificarDemo(empresaId, d.tecnicoId, 'herramienta.entregada',
      `${d.modalidad === 'prestamo' ? 'Te prestaron' : 'Tenés a cargo'}: ${h.nombre}`,
      `Confirmá que la recibiste y firmá. ${vence ? `Devolvela antes del ${fechaHoraAr(vence)}.` : 'Queda a tu cargo hasta que la devuelvas.'}`, `/admin/herramientas/${id}`);
  }
  return a;
}

/** Como las reglas de public.deshacer_devolucion(): la última devolución, en 24 h, sin firma y sin nada después. */
function devolucionDeshacibleDemo(h: HerramientaDemo): Herramienta['devolucionDeshacible'] {
  const e = estado();
  const movs = e.movimientosHerr.filter((m) => m.herramientaId === h.id);
  const ult = [...movs].reverse().find((m) => m.tipo === 'devolucion');
  const a = ult?.asignacionId ? e.asignacionesHerr.find((x) => x.id === ult.asignacionId) : undefined;
  if (!ult || !a?.devueltaEn || !a.estadoDevolucion || a.rechazadaEn || a.devolucionFirmadaEn) return null;
  if (Date.now() - new Date(a.devueltaEn).getTime() > 24 * 3_600_000) return null;
  if (movs.some((m) => m.horaServidor >= a.devueltaEn! && m.asignacionId !== a.id)) return null;
  if (e.asignacionesHerr.some((x) => x.herramientaId === h.id && !x.devueltaEn)) return null;
  return { asignacionId: a.id, tecnicoNombre: nombreDe(a.tecnicoId), como: a.estadoDevolucion };
}

/** Herramientas y préstamos. */
export const herramientasDemo = {
  async herramientas(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await verTodasHerramientasDemo(empresaId);
    const e = estado();
    return [...e.herramientas.values()]
      .filter((h) => h.empresaId === empresaId
        && (todas || e.asignacionesHerr.some((a) => a.herramientaId === h.id && a.tecnicoId === u.usuarioId)))
      .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'))
      .map((h) => aHerramientaResumenDemo(h, todas ? null : u.usuarioId));
  },

  async herramienta(empresaId, id) {
    const u = await usuarioActual();
    const h = estado().herramientas.get(id);
    if (!u || !h || h.empresaId !== empresaId) return null;
    const todas = await verTodasHerramientasDemo(empresaId);
    if (!todas && !estado().asignacionesHerr.some((a) => a.herramientaId === id && a.tecnicoId === u.usuarioId)) return null;
    const { empresaId: _e, ...datos } = h;
    return {
      ...aHerramientaResumenDemo(h, todas ? null : u.usuarioId),
      notas: datos.notas,
      version: datos.version,
      fotoOrigen: (() => {
        const f = h.fotoId ? estado().archivos.get(h.fotoId) : undefined;
        return f ? { auditoria: f.entidad === 'auditoria_item', fecha: f.creadoEn } : null;
      })(),
      historial: estado()
        .movimientosHerr.filter((m) => m.herramientaId === id && (todas || m.tecnicoId === u.usuarioId))
        .sort((a, b) => b.horaServidor.localeCompare(a.horaServidor) || ordenMovimiento(b.tipo) - ordenMovimiento(a.tipo))
        .map(({ empresaId: _x, herramientaId: _h, tecnicoId, usuarioId, depositoId, asignacionId: _a, ...m }) => ({
          ...m, depositoNombre: depositoId ? estado().depositos.get(depositoId)?.nombre ?? null : null, tecnicoNombre: tecnicoId ? nombreDe(tecnicoId) : null, usuarioNombre: nombreDe(usuarioId),
        })),
      devolucionDeshacible: todas ? devolucionDeshacibleDemo(h) : null,
      ultimaAuditoria: (() => {
        const i = [...estado().itemsAud.values()].filter((x) => x.herramientaId === id && x.respondidoEn)
          .sort((a, b) => b.respondidoEn!.localeCompare(a.respondidoEn!))[0];
        return i ? { estado: i.estado, situacion: i.situacion, fecha: i.respondidoEn! } : null;
      })(),
    };
  },

  async guardarHerramienta(empresaId, id, d, version) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar herramientas.' };
    const e = estado();
    const codigo = d.codigo.toUpperCase();
    if ([...e.herramientas.values()].some((h) => h.empresaId === empresaId && h.codigo === codigo && h.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una herramienta con ese código.' };
    }
    if (id === null) {
      const nuevo = `her-${crypto.randomUUID()}`;
      const lugar = d.depositoId ? e.depositos.get(d.depositoId) : null;
      if (d.depositoId && (!lugar || lugar.empresaId !== empresaId || !lugar.activo || lugar.tipo === 'movil_tecnico')) {
        return { ok: false, codigo: 'validacion', mensaje: 'Elegí un pañol, depósito o taller activo de la empresa.' };
      }
      e.herramientas.set(nuevo, { id: nuevo, empresaId, ...d, codigo, modalidad: 'ambas', plazoDias: 7, estado: 'disponible', version: 1, fotoId: null });
      return { ok: true, datos: { id: nuevo } };
    }
    const h = e.herramientas.get(id);
    if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
    if (h.version !== version) return CONFLICTO;
    const { depositoId: _lugar, ...propios } = d;
    Object.assign(h, { ...propios, codigo, version: h.version + 1 });
    return { ok: true, datos: { id } };
  },

  async entregarHerramienta(empresaId, id, d) {
    // Como public.entregar_herramienta().
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para entregar herramientas.' };
    const problema = revisarEntregaDemo(empresaId, id, d);
    if (problema) return problema;
    const u = await usuarioActual();
    entregarUnaDemo(empresaId, id, d, u?.usuarioId ?? '', true);
    return { ok: true, datos: undefined };
  },

  async entregarHerramientas(empresaId, d) {
    // Como public.entregar_herramientas() (ADR 184): todas o ninguna.
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para entregar herramientas.' };
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.herramientaIds.length === 0) return error('Agregá al menos una herramienta.');
    if (d.herramientaIds.length > 50) return error('Entregá hasta 50 herramientas por vez.');
    if (new Set(d.herramientaIds).size !== d.herramientaIds.length) return error('Hay una herramienta repetida en la lista.');
    if (d.firma && !firmaValida(d.firma)) return error('Falta la firma del técnico.');
    for (const id of d.herramientaIds) {
      const problema = revisarEntregaDemo(empresaId, id, d);
      if (problema) return problema;
    }
    const u = await usuarioActual();
    const quien = u?.usuarioId ?? '';
    const nombre = nombreDe(d.tecnicoId) || 'Técnico';
    for (const id of d.herramientaIds) {
      const a = entregarUnaDemo(empresaId, id, d, quien, !d.firma);
      if (d.firma) {
        a.confirmadaEn = new Date().toISOString();
        a.version += 1;
        movimientoHerrDemo(estado().herramientas.get(id)!, 'recepcion', d.tecnicoId, { nombre, firma: d.firma },
          `Firmó en el mostrador.${a.motivo ? ` ${a.motivo}` : ''}`.slice(0, 300), a.vence, quien, false, a.id);
      }
    }
    if (d.firma) {
      const n = d.herramientaIds.length;
      notificarDemo(empresaId, d.tecnicoId, 'entrega.recibida', `Firmaste en el pañol: ${n} ${n === 1 ? 'herramienta' : 'herramientas'}`,
        d.herramientaIds.map((id) => estado().herramientas.get(id)!.nombre).join(', '), '/admin/herramientas/a-cargo');
    }
    return { ok: true, datos: { cantidad: d.herramientaIds.length } };
  },

  async deshacerDevolucion(empresaId, asignacionId) {
    // Como public.deshacer_devolucion() (ADR 184).
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para recibir herramientas.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    const h = e.herramientas.get(a.herramientaId)!;
    const d = devolucionDeshacibleDemo(h);
    if (!d || d.asignacionId !== a.id) return { ok: false, codigo: 'validacion', mensaje: 'Esta devolución ya no se puede deshacer.' };
    const como = a.estadoDevolucion!;
    const nota = a.nota;
    Object.assign(a, { devueltaEn: null, estadoDevolucion: null, nota: null, version: a.version + 1 });
    Object.assign(h, { estado: a.modalidad === 'prestamo' ? 'prestada' : 'asignada', version: h.version + 1 });
    for (const m of e.movimientosHerr) if (m.asignacionId === a.id && m.tipo === 'devolucion') m.esperaFirma = false;
    const u = await usuarioActual();
    movimientoHerrDemo(h, 'devolucion_anulada', a.tecnicoId, null, `Se deshizo: ${TEXTO_DEVOLUCION_DEMO[como]}${nota ? `. ${nota}` : ''}`.slice(0, 300),
      a.vence, u?.usuarioId ?? '', false, a.id);
    return { ok: true, datos: undefined };
  },

  async devolverHerramienta(empresaId, asignacionId, d) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para recibir herramientas.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (a.devueltaEn) return error('Esa herramienta ya se devolvió.');
    const nota = d.nota?.trim().slice(0, 300) || null;
    if (d.estado !== 'ok' && !nota) return error('Contá qué le pasó.');
    if (d.firma) {
      if (!firmaValida(d.firma)) return error('Falta la firma del técnico.');
      if (!a.confirmadaEn) return error('Nunca firmó que la recibió: registrá la devolución sin firma.');
      if (d.estado === 'no_devuelta') return error('Si no la devolvió, no hay nada para firmar.');
    }
    const h = e.herramientas.get(a.herramientaId)!;
    const nuevo: EstadoHerramienta = d.estado === 'ok' ? 'disponible' : d.estado === 'no_devuelta' ? 'extraviada' : 'en_reparacion';
    const ahora = new Date().toISOString();
    Object.assign(a, { devueltaEn: ahora, estadoDevolucion: d.estado, nota, version: a.version + 1 });
    Object.assign(h, { estado: nuevo, version: h.version + 1 });
    const u = await usuarioActual();
    const espera = d.estado !== 'no_devuelta' && !!a.confirmadaEn && !d.firma;
    movimientoHerrDemo(h, 'devolucion', a.tecnicoId, null, nota, null, u?.usuarioId ?? '', espera, a.id);
    if (d.firma) {
      a.devolucionFirmadaEn = ahora;
      movimientoHerrDemo(h, 'firma_devolucion', a.tecnicoId, { nombre: nombreDe(a.tecnicoId) || 'Técnico', firma: d.firma },
        `Firmó en el mostrador. ${TEXTO_DEVOLUCION_DEMO[d.estado]}${nota ? `. ${nota}` : ''}`.slice(0, 300), null, u?.usuarioId ?? '', false, a.id);
    }
    if (espera) {
      notificarDemo(empresaId, a.tecnicoId, 'herramienta.devuelta', `Devolviste: ${h.nombre}`, 'Revisá cómo quedó y firmá en tu app.', `/admin/herramientas/${h.id}`);
    }
    return { ok: true, datos: { estado: nuevo } };
  },

  async extenderPrestamo(empresaId, asignacionId, vence, motivo) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para extender préstamos.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    if (a.devueltaEn || a.modalidad !== 'prestamo') return { ok: false, codigo: 'validacion', mensaje: 'Solo se extiende un préstamo abierto.' };
    const t = new Date(vence).getTime();
    if (!(t > Date.now()) || t <= new Date(a.vence!).getTime() || t > Date.now() + 366 * 86_400_000) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí una fecha posterior a la actual.' };
    }
    a.vence = new Date(t).toISOString();
    a.pide = null;
    a.version += 1;
    const h = e.herramientas.get(a.herramientaId)!;
    const u = await usuarioActual();
    movimientoHerrDemo(h, 'extension', a.tecnicoId, null, motivo?.trim().slice(0, 300) || null, a.vence, u?.usuarioId ?? '');
    notificarDemo(empresaId, a.tecnicoId, 'herramienta.entregada', `Préstamo extendido: ${h.nombre}`,
      `Devolvela antes del ${fechaHoraAr(a.vence)}.`, `/admin/herramientas/${h.id}`);
    return { ok: true, datos: undefined };
  },

  async responderMasDias(empresaId, asignacionId, dar, comentario) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para extender préstamos.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    if (!a.pide || a.devueltaEn) return { ok: false, codigo: 'validacion', mensaje: 'Ese pedido ya se contestó.' };
    const c = comentario?.trim().slice(0, 200) || null;
    if (dar) return this.extenderPrestamo(empresaId, asignacionId, a.pide.hasta, ['Pidió más días', a.pide.motivo, c].filter(Boolean).join('. '));
    a.pide = null;
    a.version += 1;
    const h = e.herramientas.get(a.herramientaId)!;
    notificarDemo(empresaId, a.tecnicoId, 'herramienta.plazo_negado', `No hay más días: ${h.nombre}`,
      `Devolvela antes del ${fechaHoraAr(a.vence!)}.${c ? ` ${c}` : ''}`, `/admin/herramientas/${h.id}`);
    return { ok: true, datos: undefined };
  },

  async cambiarEstadoHerramienta(empresaId, id, nuevo, comentario, version) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar herramientas.' };
    const h = estado().herramientas.get(id);
    if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
    if (h.version !== version) return CONFLICTO;
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (h.estado === 'asignada' || h.estado === 'prestada') return error('Primero registrá la devolución.');
    if (!['disponible', 'en_reparacion', 'baja', 'extraviada'].includes(nuevo) || nuevo === h.estado) return error('Elegí otro estado.');
    const c = comentario?.trim().slice(0, 300) || null;
    if (nuevo !== 'disponible' && !c) return error('Contá el motivo.');
    Object.assign(h, { estado: nuevo, version: h.version + 1 });
    movimientoHerrDemo(h, 'estado', null, null, c, null, (await usuarioActual())?.usuarioId ?? '');
    return { ok: true, datos: undefined };
  },

  async moverHerramienta(empresaId, id, depositoId, comentario, version) {
    // Como public.mover_herramienta().
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar herramientas.' };
    const e = estado();
    const h = e.herramientas.get(id);
    if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
    if (h.version !== version) return CONFLICTO;
    if (h.estado === 'asignada' || h.estado === 'prestada') return { ok: false, codigo: 'validacion', mensaje: 'Primero registrá la devolución.' };
    if (depositoId === h.depositoId) return { ok: false, codigo: 'validacion', mensaje: 'Elegí otro lugar.' };
    const lugar = e.depositos.get(depositoId);
    if (!lugar || lugar.empresaId !== empresaId || !lugar.activo || lugar.tipo === 'movil_tecnico') {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí un pañol, depósito o taller activo de la empresa.' };
    }
    Object.assign(h, { depositoId, version: h.version + 1 });
    movimientoHerrDemo(h, 'traslado', null, null, comentario?.trim().slice(0, 300) || null, null, (await usuarioActual())?.usuarioId ?? '');
    return { ok: true, datos: undefined };
  },

  async aCargo(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await verTodasHerramientasDemo(empresaId);
    const e = estado();
    const porTecnico = new Map<string, ACargoTecnico>();
    const de = (id: string) => {
      if (!porTecnico.has(id)) porTecnico.set(id, { tecnicoId: id, tecnicoNombre: nombreDe(id), herramientas: [], recibido: [] });
      return porTecnico.get(id)!;
    };
    for (const a of e.asignacionesHerr) {
      if (a.empresaId !== empresaId || a.devueltaEn || (!todas && a.tecnicoId !== u.usuarioId)) continue;
      de(a.tecnicoId).herramientas.push(aHerramientaResumenDemo(e.herramientas.get(a.herramientaId)!, null));
    }
    const verEntregas = await puedeEn(empresaId, 'entregas.ver') || await puedeEn(empresaId, 'entregas.registrar');
    for (const x of e.entregas.values()) {
      if (x.empresaId !== empresaId || x.estado !== 'entregada' || (!verEntregas && x.tecnicoId !== u.usuarioId)) continue;
      if (!todas && x.tecnicoId !== u.usuarioId) continue;
      for (const i of itemsVista(x.items)) {
        if (i.categoria !== 'epp' && i.categoria !== 'ropa') continue;
        de(x.tecnicoId).recibido.push({ nombre: i.nombre, categoria: i.categoria, cantidad: i.cantidad, unidad: i.unidad, fecha: x.entregadaEn ?? x.creadoEn, entregaId: x.id,
          reponerEl: reponerEl(x.entregadaEn ?? x.creadoEn, i.articuloId ? e.articulos.get(i.articuloId)?.reposicionDias ?? null : null),
        });
      }
    }
    return ordenarACargo([...porTecnico.values()]);
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
