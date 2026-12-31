import 'server-only';
import { todosLosCampos } from '@gior/shared';
import type { DefinicionFormulario, EquipoRelevado, TareaRelevada, Valores } from '@gior/shared';
import type {
  DatosFormulario, DatosTicket, EstadoOrden, Formulario, FormularioOrden, FormularioResumen, Repositorio,
  RespuestaFormulario, TicketRelevado, VersionFormulario,
} from '@/lib/datos/tipos';
import { avisarConPermisoDemo } from './apoyo/avisos';
import { nombreTipoEquipo } from './apoyo/locales';
import { codigoOt, codigoTicket } from './apoyo/nombres';
import { aOrden, puedeEnOrden } from './apoyo/ordenes';
import { CONFLICTO, permisosDe, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { puedeVerTicket, ticketAlDespachoDemo } from './apoyo/tickets';
import { estado } from './estado';
import type { FormularioDemo, OrdenDemo, TicketDemo } from './tipos';

/** Uso del formulario (ADR 051): los tipos de equipo solo valen para uso 'equipo'. */
function usoDe(d: DatosFormulario) {
  const uso = d.uso ?? 'general';
  return { uso, tiposEquipo: uso === 'equipo' ? [...(d.tiposEquipo ?? [])] : [] };
}

/** Como privado.validar_tipos_formulario() (ADR 111): tipos de la lista, con su nombre y sin repetir. */
function tiposFormulario(empresaId: string, tipos: string[], anteriores: string[] = []): string[] | null {
  const lista: string[] = [];
  for (const x of tipos) {
    const nombre = nombreTipoEquipo(empresaId, x) ?? (anteriores.includes(x) ? x : null);
    if (!nombre) return null;
    if (!lista.includes(nombre)) lista.push(nombre);
  }
  return lista;
}

function aFormulario(f: FormularioDemo): Formulario {
  const { empresaId: _e, versiones: _v, ...resto } = f;
  return {
    ...structuredClone(resto),
    areaNombre: f.areaId ? estado().areas.get(f.areaId)?.nombre ?? null : null,
    cantidadCampos: todosLosCampos(f.borrador).length,
  };
}

/** Como privado.ticket_al_despacho(): en automático, un ticket con especialidad pasa solo a OT. */
/** Al enviar una recorrida: un ticket por tarea y por equipo que no anda (como privado.procesar_relevamiento – ADR 114). */
function procesarRelevamientoDemo(o: OrdenDemo, respuestaId: string, def: DefinicionFormulario, valores: Valores, actor: string) {
  const e = estado();
  const nuevo = (origenItem: string, datos: DatosTicket) => {
    const ya = [...e.tickets.values()].some((t) => t.respuestaId === respuestaId && t.origenItem === origenItem);
    if (ya) return;
    const numero = Math.max(0, ...[...e.tickets.values()].filter((t) => t.empresaId === o.empresaId).map((t) => t.numero)) + 1;
    const id = `tk-${crypto.randomUUID()}`;
    const tk: TicketDemo = {
      ...datos, id, numero, empresaId: o.empresaId, estado: 'abierto', creadoEn: new Date().toISOString(), creadoPor: actor,
      atencion: 'programada', otId: null, motivo: null, unidoAId: null, resueltoEn: null, version: 1, mensajes: [],
      respuestaId, origenItem, tipo: 'tecnico', haceFalta: null, reportadoEnOtId: null,
    };
    e.tickets.set(id, tk);
    avisarConPermisoDemo('tickets.gestionar', o.empresaId, tk.localId, {
      tipo: 'ticket.nuevo',
      titulo: `Ticket nuevo: ${tk.titulo}`,
      cuerpo: `${e.locales.get(tk.localId)?.nombre ?? ''} · ${codigoTicket(numero)}`, enlace: `/admin/tickets/${id}`,
    }, actor);
    ticketAlDespachoDemo(tk);
  };
  const pie = `\n\nRelevado en ${codigoOt(o.numero)} · ${o.titulo}`;
  for (const campo of todosLosCampos(def)) {
    const v = valores[campo.id];
    if (!Array.isArray(v)) continue;
    if (campo.tipo === 'tareas') {
      for (const t of v as TareaRelevada[]) {
        const area = t.especialidad_id && e.areas.get(t.especialidad_id)?.empresaId === o.empresaId ? t.especialidad_id : null;
        nuevo(`${campo.id}:${t.id}`, {
          localId: o.localId, equipoId: null, areaId: area, titulo: t.descripcion.trim().slice(0, 120),
          descripcion: t.descripcion.trim() + pie, urgencia: t.urgencia,
        });
      }
    } else if (campo.tipo === 'equipos_local') {
      const cfg = campo.config as { crear_tickets?: boolean; marcar_fuera_de_servicio?: boolean } | undefined;
      for (const r of v as EquipoRelevado[]) {
        const eq = e.equipos.get(r.equipo_id);
        if (!eq || eq.localId !== o.localId) continue;
        if (cfg?.crear_tickets !== false) {
          nuevo(`${campo.id}:${eq.id}`, {
            localId: o.localId, equipoId: eq.id, areaId: eq.areaId, titulo: `Fuera de servicio: ${eq.nombre}`.slice(0, 120),
            descripcion: (r.detalle?.trim() || 'El equipo no funciona.') + pie, urgencia: 'alta',
          });
        }
        if (cfg?.marcar_fuera_de_servicio !== false && (eq.estado === 'operativo' || eq.estado === 'con_falla')) eq.estado = 'fuera_de_servicio';
      }
    }
  }
}

/** Formularios, respuestas y recorridas. */
export const formulariosDemo = {
  async formularios(empresaId): Promise<FormularioResumen[]> {
    if (!(await puedeEn(empresaId, 'formularios.ver'))) return [];
    return [...estado().formularios.values()]
      .filter((f) => f.empresaId === empresaId)
      .map((f) => {
        const { borrador: _b, ...resumen } = aFormulario(f);
        return resumen;
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async formulario(empresaId, id) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.ver'))) return null;
    return aFormulario(f);
  },

  async crearFormulario(empresaId, datos, definicion) {
    if (!(await puedeEn(empresaId, 'formularios.editar'))) return SIN_PERMISO;
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa del formulario.' };
    }
    const uso = usoDe(datos);
    const tiposEquipo = tiposFormulario(empresaId, uso.tiposEquipo);
    if (!tiposEquipo) return { ok: false, codigo: 'validacion', mensaje: 'Elegí tipos de equipo de la lista.' };
    const id = `frm-${crypto.randomUUID()}`;
    estado().formularios.set(id, {
      ...datos, ...uso, tiposEquipo, id, empresaId, estado: 'borrador', versionPublicada: null, cambiosSinPublicar: true,
      actualizadoEn: new Date().toISOString(), version: 1, borrador: structuredClone(definicion), versiones: [],
    });
    return { ok: true, datos: { id } };
  },

  async guardarFormulario(empresaId, id, datos, definicion, version) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.editar'))) return SIN_PERMISO;
    if (f.version !== version) return CONFLICTO;
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa del formulario.' };
    }
    const uso = usoDe(datos);
    const tiposEquipo = tiposFormulario(empresaId, uso.tiposEquipo, f.tiposEquipo ?? []);
    if (!tiposEquipo) return { ok: false, codigo: 'validacion', mensaje: 'Elegí tipos de equipo de la lista.' };
    const cambio = JSON.stringify(f.borrador) !== JSON.stringify(definicion);
    Object.assign(f, datos, uso, { tiposEquipo }, {
      borrador: structuredClone(definicion),
      cambiosSinPublicar: f.cambiosSinPublicar || cambio,
      actualizadoEn: new Date().toISOString(),
      version: f.version + 1,
    });
    return { ok: true, datos: { version: f.version } };
  },

  async publicarFormulario(empresaId, id, version) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.publicar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para publicar este formulario.' };
    }
    if (f.version !== version) return CONFLICTO;
    if (todosLosCampos(f.borrador).length === 0) {
      return { ok: false, codigo: 'validacion', mensaje: 'No se puede publicar un formulario sin preguntas.' };
    }
    if (f.versionPublicada !== null && !f.cambiosSinPublicar && f.estado === 'publicado') {
      return { ok: false, codigo: 'validacion', mensaje: 'No hay cambios para publicar.' };
    }
    const numero = (f.versionPublicada ?? 0) + 1;
    f.versiones.push({ numero, publicadaEn: new Date().toISOString(), definicion: structuredClone(f.borrador) });
    Object.assign(f, { estado: 'publicado', versionPublicada: numero, cambiosSinPublicar: false, version: f.version + 1 });
    return { ok: true, datos: { numero } };
  },

  async archivarFormulario(empresaId, id, version, archivar) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.publicar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para archivar este formulario.' };
    }
    if (f.version !== version) return CONFLICTO;
    f.estado = archivar ? 'archivado' : f.versionPublicada === null ? 'borrador' : 'publicado';
    f.version += 1;
    return { ok: true };
  },

  async versionesFormulario(empresaId, id): Promise<VersionFormulario[]> {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.ver'))) return [];
    return f.versiones
      .map((v) => ({ numero: v.numero, publicadaEn: v.publicadaEn, cantidadCampos: todosLosCampos(v.definicion).length }))
      .reverse();
  },

  async usosFormulario(empresaId, formularioId) {
    const planes = (await this.planes(empresaId))
      .filter((p) => p.formularioId === formularioId)
      .map((p) => ({ id: p.id, titulo: p.titulo, localNombre: p.localNombre, equipoNombre: p.equipoNombre, activo: p.activo }));
    const abiertas: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
    const ordenes = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId || !abiertas.includes(o.estado) || !o.formularios.some((f) => f.id === formularioId)) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const r = aOrden(o);
      ordenes.push({ id: r.id, numero: r.numero, titulo: r.titulo, localNombre: r.localNombre, estado: r.estado });
    }
    return { planes, ordenes: ordenes.sort((x, y) => y.numero - x.numero).slice(0, 200) };
  },

  async formulariosOrden(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return o.formularios.flatMap((f): FormularioOrden[] => {
      const frm = estado().formularios.get(f.id);
      const v = frm?.versiones.find((x) => x.numero === f.version);
      if (!frm || !v) return [];
      const r = estado().respuestas.get(`${o.id}|${f.id}`);
      const respuesta: RespuestaFormulario | null = r
        ? { id: r.id, estado: r.estado, valores: structuredClone(r.valores), noConforme: r.noConforme, camposNoConformes: [...r.camposNoConformes],
            enviadaEn: r.enviadaEn, enviadaPor: r.enviadaPor, actualizadoEn: r.actualizadoEn, version: r.version }
        : null;
      return [{ id: `${o.id}|${f.id}`, formularioId: f.id, nombre: frm.nombre, versionNumero: v.numero, definicion: structuredClone(v.definicion), respuesta }];
    });
  },

  async guardarRespuesta(empresaId, otFormularioId, datos, enviar, version) {
    const [otId, formId] = otFormularioId.split('|');
    const o = estado().ordenes.get(otId ?? '');
    if (!o || o.empresaId !== empresaId || !o.formularios.some((f) => f.id === formId) || !(await puedeEnOrden(o, 'ordenes.ver'))) {
      return SIN_PERMISO;
    }
    const u = await usuarioActual();
    if (!u || !o.asignados.some((a) => a.id === u.usuarioId) || !(await puedeEnOrden(o, 'ordenes.ejecutar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo un técnico asignado puede completar los formularios de la OT.' };
    }
    if (o.estado !== 'en_curso') return { ok: false, codigo: 'validacion', mensaje: 'Los formularios se completan con la OT en curso.' };
    const actual = estado().respuestas.get(otFormularioId);
    if (actual?.estado === 'enviada') return { ok: false, codigo: 'validacion', mensaje: 'Este formulario ya se envió.' };
    if ((actual?.version ?? null) !== version) return CONFLICTO;
    const ahora = new Date().toISOString();
    const nueva = {
      id: actual?.id ?? crypto.randomUUID(),
      estado: enviar ? ('enviada' as const) : ('borrador' as const),
      valores: structuredClone(datos.valores) as Valores,
      noConforme: datos.noConforme,
      camposNoConformes: [...datos.camposNoConformes],
      enviadaEn: enviar ? ahora : null,
      enviadaPor: enviar ? u.nombre : null,
      enviadaPorId: enviar ? u.usuarioId : null,
      actualizadoEn: ahora,
      version: (actual?.version ?? 0) + 1,
    };
    estado().respuestas.set(otFormularioId, nueva);
    if (enviar) {
      const frm = estado().formularios.get(formId ?? '');
      const def = frm?.versiones.find((v) => v.numero === o.formularios.find((f) => f.id === formId)?.version)?.definicion;
      if (def) procesarRelevamientoDemo(o, nueva.id, def, nueva.valores, u.usuarioId);
    }
    return { ok: true, datos: { version: nueva.version } };
  },

  async formulariosRecorrida(empresaId) {
    const p = await permisosDe(empresaId);
    if (!p['recorridas.iniciar']) return [];
    return [...estado().formularios.values()]
      .filter((f) => f.empresaId === empresaId && f.estado === 'publicado' && f.uso === 'local')
      .map((f) => ({ id: f.id, nombre: f.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async eliminarRecorrida(empresaId, ordenId, version) {
    const o = estado().ordenes.get(ordenId);
    const u = await usuarioActual();
    if (!o || o.empresaId !== empresaId || !u || o.origen !== 'recorrida' || o.creadoPor !== u.usuarioId) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo quien empezó la recorrida la puede eliminar.' };
    }
    if (o.version !== version) return CONFLICTO;
    if (!['nueva', 'asignada', 'en_curso', 'pausada'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La recorrida ya terminó: no se puede eliminar.' };
    }
    const claves = o.formularios.map((f) => `${o.id}|${f.id}`);
    if (claves.some((k) => estado().respuestas.get(k)?.estado === 'enviada')) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya enviaste el formulario y salieron tickets: no se puede eliminar.' };
    }
    for (const k of claves) estado().respuestas.delete(k);
    const ahora = new Date().toISOString();
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: 'cancelada', motivo: 'Recorrida eliminada por quien la empezó.', por: u.nombre });
    o.estado = 'cancelada';
    o.version += 1;
    return { ok: true };
  },

  async iniciarRecorrida(empresaId, localId, formularioId) {
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId || !(await puedeEn(empresaId, 'recorridas.iniciar', localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer recorridas en este local.' };
    }
    if (!(await permisosDe(empresaId))['ordenes.ejecutar']) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'Tu rol no puede completar órdenes de trabajo. Pedile a un gerente que lo habilite.' };
    }
    const f = estado().formularios.get(formularioId);
    if (!f || f.empresaId !== empresaId || f.estado !== 'publicado' || !f.versionPublicada) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí un formulario publicado.' };
    }
    const u = (await usuarioActual())!;
    const numero = Math.max(0, ...[...estado().ordenes.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
    const id = `ot-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    estado().ordenes.set(id, {
      id, empresaId, localId, numero, tipo: 'preventiva', estado: 'en_curso', atencion: 'programada',
      titulo: `Recorrida: ${local.nombre}`.slice(0, 120), descripcion: 'Recorrida general del local.', prioridad: 'media',
      areaId: null, programadaPara: null, venceEn: null, creadoEn: ahora, version: 1,
      equipos: [], formularios: [{ id: f.id, version: f.versionPublicada }], asignados: [{ id: u.usuarioId, principal: true }],
      iniciadaEn: ahora, finalizadaEn: null, validadaEn: null,
      historial: [
        { id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: u.nombre },
        { id: crypto.randomUUID(), fecha: ahora, de: 'nueva', a: 'en_curso', motivo: 'Recorrida iniciada por quien la hace.', por: u.nombre },
      ],
      comentarios: [], origen: 'recorrida', creadoPor: u.usuarioId,
    } as OrdenDemo);
    return { ok: true, datos: { id } };
  },

  async ticketsRelevados(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    const respuestas = new Set(
      [...estado().respuestas.entries()].filter(([k]) => k.startsWith(`${ordenId}|`)).map(([, r]) => r.id),
    );
    const lista: TicketRelevado[] = [];
    for (const t of estado().tickets.values()) {
      if (t.respuestaId && respuestas.has(t.respuestaId) && (await puedeVerTicket(t))) {
        lista.push({
          id: t.id, numero: t.numero, titulo: t.titulo, estado: t.estado,
          equipoNombre: t.equipoId ? (estado().equipos.get(t.equipoId)?.nombre ?? null) : null,
        });
      }
    }
    return lista.sort((a, b) => a.numero - b.numero);
  },

  // Como el insert en ot_formularios con privado.validar_vinculo_ot() (ADR 158).
  async agregarFormulariosOrden(empresaId, ordenId, formularioIds) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', o.localId))) return SIN_PERMISO;
    if (o.estado !== 'nueva' && o.estado !== 'asignada') {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede cambiar una OT que todavía no empezó.' };
    }
    for (const f of formularioIds) {
      const x = estado().formularios.get(f);
      if (!x || x.empresaId !== empresaId || x.estado !== 'publicado' || !x.versionPublicada) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se pueden usar formularios publicados de la empresa.' };
      }
      if (!o.formularios.some((y) => y.id === f)) o.formularios.push({ id: f, version: x.versionPublicada });
    }
    return { ok: true };
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
