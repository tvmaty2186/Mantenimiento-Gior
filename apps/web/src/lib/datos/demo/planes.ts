import 'server-only';
import { fechaPlan, proximaRealizada } from '@gior/shared';
import type { Plan, Repositorio } from '@/lib/datos/tipos';
import { diaDe } from '@/lib/fechas';
import { nombreDe } from './apoyo/nombres';
import { generarPlan, otsDePlan } from './apoyo/ordenes';
import { CONFLICTO, esTecnico, puedeEn, SIN_PERMISO } from './apoyo/permisos';
import { estado } from './estado';
import type { PlanDemo } from './tipos';

function aPlan(p: PlanDemo): Plan {
  const { empresaId: _e, ...resto } = p;
  const e = estado();
  return {
    ...resto,
    localNombre: e.locales.get(p.localId)?.nombre ?? '',
    equipoNombre: p.equipoId ? e.equipos.get(p.equipoId)?.nombre ?? null : null,
    areaNombre: p.areaId ? e.areas.get(p.areaId)?.nombre ?? null : null,
    formularioNombre: p.formularioId ? e.formularios.get(p.formularioId)?.nombre ?? null : null,
    tecnicoId: p.tecnicoId ?? null,
    tecnicoNombre: p.tecnicoId ? nombreDe(p.tecnicoId) || null : null,
    proximaFecha: p.desdeRealizada
      ? proximaRealizada(p, otsDePlan(p.id), diaDe(new Date()))
      : fechaPlan(p.fechaInicio, p.frecuencia, p.cada, p.generadas),
  };
}

/** Planes preventivos. */
export const planesDemo = {
  async planes(empresaId) {
    const lista: Plan[] = [];
    const administra = await puedeEn(empresaId, 'planes.administrar');
    for (const p of estado().planes.values()) {
      if (p.empresaId !== empresaId) continue;
      if (!administra && !(await puedeEn(empresaId, 'planes.ver', p.localId))) continue;
      lista.push(aPlan(p));
    }
    return lista.sort((a, b) => Number(b.activo) - Number(a.activo) || a.proximaFecha.localeCompare(b.proximaFecha));
  },

  async plan(empresaId, id) {
    const p = estado().planes.get(id);
    if (!p || p.empresaId !== empresaId) return null;
    if (!(await puedeEn(empresaId, 'planes.administrar')) && !(await puedeEn(empresaId, 'planes.ver', p.localId))) return null;
    return aPlan(p);
  },

  async guardarPlan(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'planes.administrar'))) return SIN_PERMISO;
    const e = estado();
    if (e.locales.get(datos.localId)?.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del plan.' };
    if (datos.equipoId && e.equipos.get(datos.equipoId)?.localId !== datos.localId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local del plan.' };
    }
    if (datos.areaId && e.areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'La especialidad no pertenece a la empresa del plan.' };
    }
    if (datos.formularioId) {
      const f = e.formularios.get(datos.formularioId);
      if (!f || f.empresaId !== empresaId || f.estado !== 'publicado') {
        return { ok: false, codigo: 'validacion', mensaje: 'El formulario tiene que ser uno publicado de la empresa.' };
      }
    }
    if (datos.tecnicoId && !esTecnico(datos.tecnicoId, empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La persona elegida no es técnico de esta empresa.' };
    }
    if (id === null) {
      const nuevo = `plan-${crypto.randomUUID()}`;
      e.planes.set(nuevo, { ...datos, id: nuevo, empresaId, generadas: 0, version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const p = e.planes.get(id);
    if (!p || p.empresaId !== empresaId) return SIN_PERMISO;
    if (p.version !== version) return CONFLICTO;
    // Como validar_plan(): si cambia la regla, se vuelve a contar desde el nuevo inicio.
    const cambiaRegla = p.fechaInicio !== datos.fechaInicio || p.frecuencia !== datos.frecuencia || p.cada !== datos.cada
      || p.desdeRealizada !== datos.desdeRealizada;
    Object.assign(p, datos, { generadas: cambiaRegla ? 0 : p.generadas, version: p.version + 1 });
    return { ok: true, datos: { id } };
  },

  async crearPlanes(empresaId, lista) {
    if (!(await puedeEn(empresaId, 'planes.administrar'))) return SIN_PERMISO;
    const e = estado();
    // Primero se valida todo (como el insert único de Supabase: todos o ninguno).
    for (const datos of lista) {
      if (e.locales.get(datos.localId)?.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del plan.' };
      if (datos.equipoId && e.equipos.get(datos.equipoId)?.localId !== datos.localId) {
        return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local del plan.' };
      }
      if (datos.formularioId) {
        const f = e.formularios.get(datos.formularioId);
        if (!f || f.empresaId !== empresaId || f.estado !== 'publicado') {
          return { ok: false, codigo: 'validacion', mensaje: 'El formulario tiene que ser uno publicado de la empresa.' };
        }
      }
      if (datos.tecnicoId && !esTecnico(datos.tecnicoId, empresaId)) {
        return { ok: false, codigo: 'validacion', mensaje: 'La persona elegida no es técnico de esta empresa.' };
      }
    }
    for (const datos of lista) {
      const nuevo = `plan-${crypto.randomUUID()}`;
      e.planes.set(nuevo, { ...datos, id: nuevo, empresaId, generadas: 0, version: 1 });
    }
    return { ok: true, datos: { creados: lista.length } };
  },

  async generarPreventivas(empresaId) {
    if (!(await puedeEn(empresaId, 'planes.administrar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para generar las órdenes preventivas.' };
    }
    let creadas = 0;
    for (const p of estado().planes.values()) if (p.empresaId === empresaId) creadas += generarPlan(p);
    return { ok: true, datos: { creadas } };
  },
} satisfies Partial<Repositorio>;
