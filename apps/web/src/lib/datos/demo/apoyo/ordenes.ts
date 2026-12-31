import 'server-only';
import { candidatosDespacho, ESTADOS_OT_ABIERTA, fechaPlan, proximaRealizada } from '@gior/shared';
import type { CodigoPermiso } from '@gior/shared';
import type { Orden } from '@/lib/datos/tipos';
import { diaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { estado } from '../estado';
import type { OrdenDemo, PlanDemo } from '../tipos';
import { avisarGestoresDemo, avisarTecnicoDemo, avisosOtTecnicoDemo, localDemo } from './avisos';
import { codigoOt, nombreUsuario } from './nombres';
import { aCargoDe, esTecnico, permisosDe, puedeEn, usuarioActual } from './permisos';

/** Las OT de un plan con sus días de Argentina (para planes "desde la realizada", ADR 075). */
export function otsDePlan(planId: string) {
  return [...estado().ordenes.values()]
    .filter((o) => o.planId === planId)
    .map((o) => ({
      estado: o.estado,
      programada: o.programadaPara ? diaDe(new Date(o.programadaPara)) : null,
      finalizada: o.finalizadaEn ? diaDe(new Date(o.finalizadaEn)) : null,
    }));
}

/** Como privado.generar_ot_plan(): crea las OT dentro de la anticipación, sin repetir ni crear OT viejas. */
export function generarPlan(p: PlanDemo): number {
  if (!p.activo) return 0;
  const hoy = diaDe(new Date());
  const tope = sumarDias(hoy, p.anticipacionDias);
  let n = p.generadas;
  let creadas = 0;
  if (p.desdeRealizada) {
    // Una sola OT abierta a la vez (ADR 075).
    const ots = otsDePlan(p.id);
    if (ots.some((o) => (ESTADOS_OT_ABIERTA as readonly string[]).includes(o.estado))) return 0;
    const fecha = proximaRealizada(p, ots, hoy);
    if (fecha > tope) return 0;
    if (crearOtPlan(p, fecha, n)) {
      p.generadas = n + 1;
      return 1;
    }
    return 0;
  }
  while (fechaPlan(p.fechaInicio, p.frecuencia, p.cada, n) < hoy && n < p.generadas + 5000) n += 1;
  for (;;) {
    const fecha = fechaPlan(p.fechaInicio, p.frecuencia, p.cada, n);
    if (fecha > tope || creadas >= 60) break;
    if (crearOtPlan(p, fecha, n)) creadas += 1;
    n += 1;
  }
  p.generadas = n;
  return creadas;
}

/** Crea la OT del plan para un día, si no existe (como privado.crear_ot_plan()). */
function crearOtPlan(p: PlanDemo, fecha: string, n: number): boolean {
  const ordenes = estado().ordenes;
  {
    const programadaPara = inicioDia(fecha, p.hora);
    if (![...ordenes.values()].some((o) => o.planId === p.id && o.programadaPara === programadaPara)) {
      const numero = Math.max(0, ...[...ordenes.values()].filter((o) => o.empresaId === p.empresaId).map((o) => o.numero)) + 1;
      const frm = p.formularioId ? estado().formularios.get(p.formularioId) : undefined;
      const id = ordenes.has(`ot-${p.id}-${n}`) ? `ot-${p.id}-${fecha}` : `ot-${p.id}-${n}`;
      const ahora = new Date().toISOString();
      ordenes.set(id, {
        id, empresaId: p.empresaId, localId: p.localId, numero, tipo: 'preventiva', titulo: p.titulo, descripcion: p.descripcion,
        prioridad: p.prioridad, atencion: 'programada', areaId: p.areaId, programadaPara,
        venceEn: new Date(new Date(inicioDia(sumarDias(fecha, p.toleranciaDias + 1), '00:00')).getTime() - 60_000).toISOString(),
        estado: 'nueva', creadoEn: ahora, version: 1, planId: p.id,
        equipos: p.equipoId ? [p.equipoId] : [],
        formularios: frm?.estado === 'publicado' && frm.versionPublicada ? [{ id: frm.id, version: frm.versionPublicada }] : [],
        asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
        historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: null }],
        comentarios: [],
      });
      // ADR 108: si el plan tiene técnico, la OT sale asignada a él (como privado.crear_ot_plan()).
      const o = ordenes.get(id)!;
      if (p.tecnicoId && esTecnico(p.tecnicoId, p.empresaId)) {
        o.asignados = [{ id: p.tecnicoId, principal: true }];
        o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: 'nueva', a: 'asignada', motivo: null, por: null });
        o.estado = 'asignada';
        avisarTecnicoDemo(o, p.tecnicoId);
        avisosOtTecnicoDemo(o, p.tecnicoId, null);
      }
      return true;
    }
    return false;
  }
}

export const proveedorDe = (o: OrdenDemo) => o.proveedores?.find((p) => !p.hasta);

export function aOrden(o: OrdenDemo): Orden {
  const { empresaId: _e, historial: _h, comentarios: _c, proveedores: _p, equipos, formularios, asignados, ...resto } = o;
  const ordenados = [...asignados].sort((a, b) => Number(b.principal) - Number(a.principal));
  return {
    ...resto,
    localNombre: estado().locales.get(o.localId)?.nombre ?? '',
    areaNombre: o.areaId ? estado().areas.get(o.areaId)?.nombre ?? null : null,
    tecnicos: ordenados.map((a) => nombreUsuario(a.id)),
    tecnicoIds: ordenados.map((a) => a.id),
    proveedor: proveedorDe(o)?.nombre ?? null,
    asignados: ordenados.map((a) => ({ ...a, nombre: nombreUsuario(a.id) })),
    equipos: equipos.flatMap((id) => {
      const e = estado().equipos.get(id);
      return e ? [{ id, codigo: e.codigo, nombre: e.nombre }] : [];
    }),
    formularios: formularios.map((f) => ({ ...f, nombre: estado().formularios.get(f.id)?.nombre ?? '' })),
  };
}

export async function puedeEnOrden(o: OrdenDemo, permiso: CodigoPermiso): Promise<boolean> {
  if (await puedeEn(o.empresaId, permiso, o.localId)) return true;
  const u = await usuarioActual();
  const alcance = (await permisosDe(o.empresaId))[permiso];
  if (!!alcance && !!u && o.asignados.some((a) => a.id === u.usuarioId)) return true;
  // ADR 132: para ver, también las OT de sus técnicos a cargo (como privado.propietario_ot).
  return alcance === 'locales_asignados' && permiso.endsWith('.ver') && o.asignados.some((a) => aCargoDe(u, o.empresaId).includes(a.id));
}

/** Como privado.candidatos_despacho(). */
function candidatosDemo(o: Pick<OrdenDemo, 'empresaId' | 'localId' | 'areaId' | 'atencion' | 'programadaPara'>) {
  const e = estado();
  const momento = o.atencion === 'inmediata' || !o.programadaPara ? new Date() : new Date(o.programadaPara);
  const turnosEmpresa = [...e.turnos.values()].filter((t) => t.empresaId === o.empresaId);
  const usaTurnos = turnosEmpresa.some(
    (t) => Date.parse(t.fin) > momento.getTime() - 30 * 86400_000 && Date.parse(t.inicio) < momento.getTime() + 30 * 86400_000,
  );
  const local = e.locales.get(o.localId);
  const tecnicos = e.usuarios
    .filter((u) => esTecnico(u.usuarioId, o.empresaId))
    .map((u) => {
      const perfil = e.perfiles.get(`${o.empresaId}|${u.usuarioId}`);
      const ultima = e.posiciones.filter((p) => p.empresaId === o.empresaId && p.usuarioId === u.usuarioId && !p.simulada).at(-1);
      return {
        id: u.usuarioId,
        especialidades: perfil?.especialidades ?? [],
        locales: perfil?.locales ?? [],
        turnos: turnosEmpresa.filter((t) => t.usuarioId === u.usuarioId),
        ultimaPosicion: ultima ? { lat: ultima.lat, lng: ultima.lng, en: ultima.registradaEn } : null,
        carga: [...e.ordenes.values()].filter(
          (x) => x.empresaId === o.empresaId && ['asignada', 'en_curso', 'pausada', 'devuelta'].includes(x.estado)
            && x.asignados.some((a) => a.id === u.usuarioId),
        ).length,
      };
    });
  return candidatosDespacho(
    tecnicos,
    { localId: o.localId, areaId: o.areaId, atencion: o.atencion, momento, local: local?.lat != null && local.lng != null ? { lat: local.lat, lng: local.lng } : null },
    usaTurnos,
  );
}

/** Como privado.despachar_ot(): automático asigna; si no hay nadie o es manual e inmediata, avisa a la gestión. */
export function despacharDemo(o: OrdenDemo) {
  if (o.estado !== 'nueva' || o.asignados.length > 0) return;
  const cod = codigoOt(o.numero);
  if ((estado().despacho.get(o.empresaId)?.modo ?? 'manual') === 'manual') {
    if (o.atencion === 'inmediata') {
      avisarGestoresDemo(o, 'ot.inmediata', `Urgente para asignar: ${o.titulo}`, `${localDemo(o)}. Todavía no tiene técnico. · ${cod}`);
    }
    return;
  }
  const c = candidatosDemo(o).find((x) => x.apto);
  if (!c) {
    avisarGestoresDemo(o, 'ot.sin_tecnico', `Sin técnico disponible: ${o.titulo}`, `${localDemo(o)}. Asignala a mano. · ${cod}`);
    return;
  }
  const ahora = new Date().toISOString();
  o.asignados = [{ id: c.id, principal: true }];
  o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: 'nueva', a: 'asignada', motivo: null, por: 'Sistema' });
  o.estado = 'asignada';
  o.version += 1;
  o.asignacionAutomatica = {
    usuarioId: c.id, cobertura: c.cobertura, turno: c.turno, distanciaM: c.distanciaM === null ? null : Math.round(c.distanciaM), carga: c.carga, en: ahora,
  };
  avisarTecnicoDemo(o, c.id);
  avisosOtTecnicoDemo(o, c.id, null);
}
