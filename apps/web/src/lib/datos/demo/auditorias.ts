import 'server-only';
import type {
  AuditoriaResumen, CodigoError, ProgramaAuditoria, Repositorio, RespuestaAuditoriaResumen, TipoAuditoria,
} from '@/lib/datos/tipos';
import { gestionaAuditoriasDemo, proximaAuditoriaDemo } from './apoyo/auditorias';
import { avisarConPermisoDemo, notificarDemo } from './apoyo/avisos';
import { fechaCorta, nombreDe } from './apoyo/nombres';
import { alcanceDemo, CONFLICTO, puedeEn, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import type { AuditoriaDemo, ItemAudDemo, RespuestaAudDemo } from './tipos';

function aAuditoriaResumen(a: AuditoriaDemo): AuditoriaResumen {
  const r = [...estado().respuestasAud.values()].filter((x) => x.auditoriaId === a.id);
  return {
    id: a.id, tipo: a.tipo, mensaje: a.mensaje, origen: a.origen, venceEn: a.venceEn, creadoEn: a.creadoEn,
    creadoPorNombre: a.creadoPor ? nombreDe(a.creadoPor) || null : null, total: r.length,
    enviadas: r.filter((x) => x.estado !== 'pendiente').length, revisadas: r.filter((x) => x.estado === 'revisada').length,
  };
}

const itemsDeRespuesta = (respuestaId: string) => [...estado().itemsAud.values()].filter((i) => i.respuestaId === respuestaId);

function aRespuestaResumenDemo(r: RespuestaAudDemo): RespuestaAuditoriaResumen {
  const a = estado().auditorias.get(r.auditoriaId)!;
  const items = itemsDeRespuesta(r.id);
  return {
    id: r.id, auditoriaId: r.auditoriaId, tipo: r.tipo, mensaje: a.mensaje, tecnicoId: r.tecnicoId, tecnicoNombre: nombreDe(r.tecnicoId),
    estado: r.estado, venceEn: a.venceEn, enviadaEn: r.enviadaEn, cantidadItems: items.length,
    observados: items.filter((i) => i.revision === 'observada').length,
  };
}

/** Como privado.respuesta_propia_pendiente. */
async function respuestaPropiaPendiente(empresaId: string, respuestaId: string): Promise<RespuestaAudDemo | { ok: false; codigo: CodigoError; mensaje: string }> {
  const u = await usuarioActual();
  const r = estado().respuestasAud.get(respuestaId);
  if (!u || !r || r.empresaId !== empresaId || r.tecnicoId !== u.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta auditoría no es tuya.' };
  if (r.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Esta auditoría ya se envió.' };
  return r;
}

/** Auditorías de herramientas. */
export const auditoriasDemo = {
  // ---- Auditorías de herramientas (ADR 041): mismas reglas que las funciones de la base.
  async tecnicosAuditoria(empresaId) {
    const u = await usuarioActual();
    if (!u || !(u.membresias[empresaId] || u.esSuperadmin)) return [];
    return estado()
      .usuarios.filter((x) => alcanceDemo(x, empresaId, 'ordenes.ejecutar') === 'propio')
      .map((x) => ({ id: x.usuarioId, nombre: x.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async auditorias(empresaId) {
    if (!(await gestionaAuditoriasDemo(empresaId))) return [];
    return [...estado().auditorias.values()]
      .filter((a) => a.empresaId === empresaId)
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .map(aAuditoriaResumen);
  },

  async auditoria(empresaId, id) {
    const a = estado().auditorias.get(id);
    if (!a || a.empresaId !== empresaId || !(await gestionaAuditoriasDemo(empresaId))) return null;
    const respuestas = [...estado().respuestasAud.values()]
      .filter((r) => r.auditoriaId === id)
      .map(aRespuestaResumenDemo)
      .sort((x, y) => x.tecnicoNombre.localeCompare(y.tecnicoNombre, 'es'));
    return { auditoria: aAuditoriaResumen(a), respuestas };
  },

  async misAuditorias(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    return [...estado().respuestasAud.values()]
      .filter((r) => r.empresaId === empresaId && r.tecnicoId === u.usuarioId)
      .map(aRespuestaResumenDemo)
      .sort((a, b) => b.venceEn.localeCompare(a.venceEn));
  },

  async respuestaAuditoria(empresaId, id) {
    const u = await usuarioActual();
    const r = estado().respuestasAud.get(id);
    if (!u || !r || r.empresaId !== empresaId) return null;
    if (r.tecnicoId !== u.usuarioId && !(await gestionaAuditoriasDemo(empresaId))) return null;
    const items = itemsDeRespuesta(id).sort((a, b) => Number(a.esNueva) - Number(b.esNueva) || a.descripcion.localeCompare(b.descripcion, 'es'));
    const anterior = (i: ItemAudDemo) => {
      if (i.declaradaId) return estado().declaradas.get(i.declaradaId)?.fotoId ?? null;
      if (!i.herramientaId) return null;
      const previos = [...estado().itemsAud.values()]
        .filter((x) => x.herramientaId === i.herramientaId && x.respuestaId !== id && x.revision === 'aceptada' && x.fotoId)
        .sort((a, b) => (b.respondidoEn ?? '').localeCompare(a.respondidoEn ?? ''));
      return previos[0]?.fotoId ?? null;
    };
    return {
      ...aRespuestaResumenDemo(r), lat: r.lat, lng: r.lng, precisionM: r.precisionM, revisadaEn: r.revisadaEn,
      items: items.map(({ empresaId: _e, respuestaId: _r, ...i }) => ({
        ...i, prestadaANombre: i.prestadaA ? nombreDe(i.prestadaA) || null : null, fotoAnteriorId: anterior({ ...i, empresaId: _e, respuestaId: _r }),
      })),
    };
  },

  async prestamosPorConfirmar(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    return [...estado().itemsAud.values()]
      .filter((i) => i.empresaId === empresaId && i.prestadaA === u.usuarioId && i.confirmacionPrestamo === 'pendiente'
        && estado().respuestasAud.get(i.respuestaId)?.estado !== 'pendiente')
      .map((i) => ({
        itemId: i.id, descripcion: i.descripcion, deNombre: nombreDe(estado().respuestasAud.get(i.respuestaId)!.tecnicoId),
        fotoId: i.fotoId, respondidoEn: i.respondidoEn,
      }));
  },

  async crearAuditoria(empresaId, d) {
    const u = await usuarioActual();
    if (!u || !(await puedeEn(empresaId, 'herramientas.auditar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para enviar auditorías.' };
    }
    const tecnicos = [...new Set(d.tecnicos)];
    if (tecnicos.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Elegí al menos un técnico.' };
    if (!(new Date(d.venceEn).getTime() >= Date.now() + 24 * 3600_000)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El plazo tiene que ser de 24 horas como mínimo.' };
    }
    if (tecnicos.some((t) => !estado().usuarios.find((x) => x.usuarioId === t)?.membresias[empresaId])) {
      return { ok: false, codigo: 'validacion', mensaje: 'Uno de los técnicos no es de la empresa.' };
    }
    // Como la base (ADR 048): inicial si el técnico no tiene lista de herramientas, control si ya la tiene.
    const conLista = new Set(tecnicos.filter((t) =>
      estado().asignacionesHerr.some((x) => x.empresaId === empresaId && x.tecnicoId === t && !x.devueltaEn)
      || [...estado().declaradas.values()].some((x) => x.empresaId === empresaId && x.tecnicoId === t && x.situacion === 'activa')));
    const id = `aud-${crypto.randomUUID()}`;
    const creadoEn = new Date().toISOString();
    estado().auditorias.set(id, {
      id, empresaId, tipo: conLista.size === tecnicos.length ? 'control' : conLista.size === 0 ? 'inicial' : 'mixta', mensaje: d.mensaje?.trim() || null, origen: 'manual', programaId: null, venceEn: d.venceEn, creadoEn, creadoPor: u.usuarioId,
    });
    for (const t of tecnicos) {
      const tipo: TipoAuditoria = conLista.has(t) ? 'control' : 'inicial';
      const respuestaId = `resp-${crypto.randomUUID()}`;
      estado().respuestasAud.set(respuestaId, {
        id: respuestaId, empresaId, auditoriaId: id, tecnicoId: t, tipo, estado: 'pendiente', enviadaEn: null, lat: null, lng: null,
        precisionM: null, revisadaEn: null, version: 1,
      });
      if (tipo === 'control') {
        const base = { empresaId, respuestaId, esNueva: false, estado: null, situacion: null, prestadaA: null, confirmacionPrestamo: null,
          fotoId: null, respondidoEn: null, lat: null, lng: null, revision: null, notaRevision: null, version: 1 } as const;
        for (const a of estado().asignacionesHerr.filter((x) => x.empresaId === empresaId && x.tecnicoId === t && !x.devueltaEn)) {
          const h = estado().herramientas.get(a.herramientaId)!;
          const itemId = `it-${crypto.randomUUID()}`;
          estado().itemsAud.set(itemId, { ...base, id: itemId, herramientaId: h.id, declaradaId: null, descripcion: `${h.codigo} · ${h.nombre}`, modalidad: a.modalidad });
        }
        for (const dd of [...estado().declaradas.values()].filter((x) => x.empresaId === empresaId && x.tecnicoId === t && x.situacion === 'activa')) {
          const itemId = `it-${crypto.randomUUID()}`;
          estado().itemsAud.set(itemId, { ...base, id: itemId, herramientaId: null, declaradaId: dd.id, descripcion: dd.descripcion, modalidad: dd.modalidad });
        }
      }
      notificarDemo(empresaId, t, 'auditoria.recibida', tipo === 'inicial' ? 'Cargá las herramientas que tenés' : 'Auditoría de tus herramientas',
        `Tenés tiempo hasta el ${fechaCorta(d.venceEn)}.`, `/admin/auditorias/respuesta/${respuestaId}`);
    }
    return { ok: true, datos: { id } };
  },

  async agregarItemAuditoria(empresaId, respuestaId, descripcion, modalidad) {
    const r = await respuestaPropiaPendiente(empresaId, respuestaId);
    if ('ok' in r) return r;
    const texto = descripcion.trim();
    if (texto.length < 2 || texto.length > 120) return { ok: false, codigo: 'validacion', mensaje: 'Escribí qué herramienta es.' };
    if (modalidad !== 'asignacion' && modalidad !== 'prestamo') return { ok: false, codigo: 'validacion', mensaje: 'Elegí si es asignada o prestada.' };
    const id = `it-${crypto.randomUUID()}`;
    estado().itemsAud.set(id, {
      id, empresaId, respuestaId, descripcion: texto, esNueva: true, herramientaId: null, declaradaId: null, modalidad, estado: null,
      situacion: null, prestadaA: null, confirmacionPrestamo: null, fotoId: null, respondidoEn: null, lat: null, lng: null,
      revision: null, notaRevision: null, version: 1,
    });
    return { ok: true, datos: { id } };
  },

  async quitarItemAuditoria(empresaId, itemId) {
    const i = estado().itemsAud.get(itemId);
    if (!i) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta auditoría no es tuya.' };
    const r = await respuestaPropiaPendiente(empresaId, i.respuestaId);
    if ('ok' in r) return r;
    if (!i.esNueva) return { ok: false, codigo: 'validacion', mensaje: 'Solo se quitan las que agregaste vos.' };
    estado().itemsAud.delete(itemId);
    return { ok: true, datos: null };
  },

  async responderItemAuditoria(empresaId, itemId, d, version) {
    const i = estado().itemsAud.get(itemId);
    if (!i) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta auditoría no es tuya.' };
    const r = await respuestaPropiaPendiente(empresaId, i.respuestaId);
    if ('ok' in r) return r;
    if (i.version !== version) return CONFLICTO;
    if (!['bien', 'danada', 'incompleta'].includes(d.estado)) return { ok: false, codigo: 'validacion', mensaje: 'Elegí cómo está la herramienta.' };
    if (!['la_tengo', 'perdida', 'prestada'].includes(d.situacion)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí si la tenés, la perdiste o la prestaste.' };
    }
    if (d.situacion === 'prestada' && (!d.prestadaA || d.prestadaA === r.tecnicoId
      || !estado().usuarios.find((x) => x.usuarioId === d.prestadaA)?.membresias[empresaId])) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí a qué técnico se la prestaste.' };
    }
    if (d.fotoId) {
      const f = estado().archivos.get(d.fotoId);
      if (!f || f.entidad !== 'auditoria_item' || f.entidadId !== i.id || !f.tipoMime.startsWith('image/')) {
        return { ok: false, codigo: 'validacion', mensaje: 'La foto no es de esta herramienta.' };
      }
    }
    if (d.situacion !== 'perdida' && !(d.fotoId ?? i.fotoId)) return { ok: false, codigo: 'validacion', mensaje: 'Sacale una foto a la herramienta.' };
    Object.assign(i, {
      estado: d.estado, situacion: d.situacion, prestadaA: d.situacion === 'prestada' ? d.prestadaA : null,
      confirmacionPrestamo: d.situacion === 'prestada' ? 'pendiente' : null, fotoId: d.fotoId ?? i.fotoId,
      respondidoEn: new Date().toISOString(), lat: d.lat, lng: d.lng, version: i.version + 1,
    });
    // La última foto de la auditoría es la foto de la herramienta (ADR 163).
    const herr = i.herramientaId ? estado().herramientas.get(i.herramientaId) : undefined;
    if (herr && d.fotoId && herr.fotoId !== d.fotoId) Object.assign(herr, { fotoId: d.fotoId, version: herr.version + 1 });
    return { ok: true, datos: null };
  },

  async enviarAuditoria(empresaId, respuestaId, ubicacion) {
    const r = await respuestaPropiaPendiente(empresaId, respuestaId);
    if ('ok' in r) return r;
    const items = itemsDeRespuesta(r.id);
    if (items.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Cargá al menos una herramienta.' };
    if (items.some((i) => !i.situacion)) return { ok: false, codigo: 'validacion', mensaje: 'Te faltan herramientas por completar.' };
    Object.assign(r, {
      estado: 'enviada', enviadaEn: new Date().toISOString(), lat: ubicacion?.lat ?? null, lng: ubicacion?.lng ?? null,
      precisionM: ubicacion?.precision ?? null, version: r.version + 1,
    });
    const nombre = nombreDe(r.tecnicoId) || 'Un técnico';
    avisarConPermisoDemo('herramientas.administrar', empresaId, null, {
      tipo: 'auditoria.respondida', titulo: `${nombre} respondió la auditoría`, cuerpo: 'Revisá las fotos y confirmá las diferencias.',
      enlace: `/admin/auditorias/respuesta/${r.id}`,
    }, r.tecnicoId);
    for (const i of items.filter((x) => x.situacion === 'prestada')) {
      notificarDemo(empresaId, i.prestadaA, 'auditoria.prestamo', `${nombre} dice que te prestó una herramienta`,
        `${i.descripcion}. Confirmá si la tenés.`, '/admin/auditorias');
    }
    return { ok: true, datos: null };
  },

  async confirmarPrestamoAuditoria(empresaId, itemId, laTengo) {
    const u = await usuarioActual();
    const i = estado().itemsAud.get(itemId);
    if (!u || !i || i.empresaId !== empresaId || i.prestadaA !== u.usuarioId) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No te prestaron esta herramienta.' };
    }
    if (i.confirmacionPrestamo !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Ya lo confirmaste.' };
    Object.assign(i, { confirmacionPrestamo: laTengo ? 'confirmada' : 'rechazada', version: i.version + 1 });
    return { ok: true, datos: null };
  },

  async revisarItemAuditoria(empresaId, itemId, resultado, nota, version) {
    const u = await usuarioActual();
    const i = estado().itemsAud.get(itemId);
    if (!u || !i || i.empresaId !== empresaId || !(await puedeEn(empresaId, 'herramientas.administrar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para revisar auditorías.' };
    }
    const r = estado().respuestasAud.get(i.respuestaId)!;
    if (r.estado === 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'El técnico todavía no la envió.' };
    if (i.version !== version) return CONFLICTO;
    if (resultado !== 'aceptada' && resultado !== 'observada') return { ok: false, codigo: 'validacion', mensaje: 'Elegí aceptar u observar.' };
    if (resultado === 'observada' && !nota?.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Escribí qué hay que corregir.' };
    const duenio = i.situacion === 'prestada' && i.confirmacionPrestamo === 'confirmada' ? i.prestadaA! : r.tecnicoId;
    if (resultado === 'aceptada' && i.revision !== 'aceptada') {
      if (i.esNueva && i.situacion !== 'perdida') {
        const id = `dec-${crypto.randomUUID()}`;
        estado().declaradas.set(id, {
          id, empresaId, tecnicoId: duenio, descripcion: i.descripcion, modalidad: i.modalidad ?? 'asignacion', estado: i.estado ?? 'bien',
          situacion: 'activa', fotoId: i.fotoId, version: 1,
        });
        Object.assign(i, { declaradaId: id, esNueva: false });
      } else if (i.declaradaId) {
        const dd = estado().declaradas.get(i.declaradaId);
        if (dd) {
          Object.assign(dd, {
            estado: i.estado ?? dd.estado, situacion: i.situacion === 'perdida' ? 'perdida' : 'activa',
            tecnicoId: i.situacion === 'prestada' && i.confirmacionPrestamo === 'confirmada' ? i.prestadaA! : dd.tecnicoId,
            fotoId: i.fotoId ?? dd.fotoId,
          });
        }
      }
    }
    Object.assign(i, { revision: resultado, notaRevision: nota?.trim() || null, version: i.version + 1 });
    if (r.estado !== 'revisada' && itemsDeRespuesta(r.id).every((x) => x.revision)) {
      Object.assign(r, { estado: 'revisada', revisadaEn: new Date().toISOString(), version: r.version + 1 });
      notificarDemo(empresaId, r.tecnicoId, 'auditoria.revisada', 'Revisaron tu auditoría de herramientas',
        itemsDeRespuesta(r.id).some((x) => x.revision === 'observada') ? 'Hay herramientas observadas: mirá las notas.' : 'Todo en orden.',
        `/admin/auditorias/respuesta/${r.id}`);
    }
    return { ok: true, datos: null };
  },

  async programasAuditoria(empresaId) {
    if (!(await gestionaAuditoriasDemo(empresaId))) return [];
    return [...estado().programasAud.values()]
      .filter((p) => p.empresaId === empresaId)
      .map(({ empresaId: _e, ...p }) => p)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarProgramaAuditoria(empresaId, id, d, version) {
    if (!(await gestionaAuditoriasDemo(empresaId))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta auditoría programada.' };
    const nombre = d.nombre.trim();
    if (nombre.length < 2 || nombre.length > 80) return { ok: false, codigo: 'validacion', mensaje: 'Escribí un nombre de 2 a 80 letras.' };
    if (!(d.porMes >= 1 && d.porMes <= 8)) return { ok: false, codigo: 'validacion', mensaje: 'Elegí de 1 a 8 auditorías por mes.' };
    if (!(d.horaDesde >= 0 && d.horaHasta <= 24 && d.horaHasta > d.horaDesde)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La hora de fin tiene que ser después de la de inicio.' };
    }
    if (!(d.plazoHoras >= 24 && d.plazoHoras <= 168)) return { ok: false, codigo: 'validacion', mensaje: 'El plazo va de 24 a 168 horas.' };
    const proxima = (p: ProgramaAuditoria | null) =>
      !d.activo ? null
        : p && p.proximaEn && p.porMes === d.porMes && p.horaDesde === d.horaDesde && p.horaHasta === d.horaHasta && p.activo
          ? p.proximaEn : proximaAuditoriaDemo(Date.now(), d.porMes, d.horaDesde, d.horaHasta);
    if (id === null) {
      const nuevo = `prog-${crypto.randomUUID()}`;
      estado().programasAud.set(nuevo, { ...d, nombre, id: nuevo, empresaId, proximaEn: proxima(null), version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const p = estado().programasAud.get(id);
    if (!p || p.empresaId !== empresaId) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta auditoría programada.' };
    if (p.version !== version) return CONFLICTO;
    Object.assign(p, { ...d, nombre, proximaEn: proxima(p), version: p.version + 1 });
    return { ok: true, datos: { id } };
  },
} satisfies Partial<Repositorio>;
