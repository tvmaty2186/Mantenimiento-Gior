import 'server-only';
import type { Repositorio, Turno } from '@/lib/datos/tipos';
import { notificarDemo } from './apoyo/avisos';
import { nombreUsuario } from './apoyo/nombres';
import { aCargoDe, CONFLICTO, esTecnico, permisosDe, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { publicadosDemo } from './apoyo/turnos';
import { estado } from './estado';
import { horarioFicha } from './inicial/turnos';
import type { TurnoDemo } from './tipos';

const claveTurnoDemo = (t: TurnoDemo) => [t.usuarioId, t.inicio, t.fin, t.tipo, t.fichaId ?? '', t.fecha ?? '', t.nota ?? '', t.areaId ?? ''].join('|');

/** Los turnos que difieren entre el borrador y lo publicado (altas y bajas), como en la base. */
function diferenciaTurnosDemo(empresaId: string): TurnoDemo[] {
  const borrador = [...estado().turnos.values()].filter((t) => t.empresaId === empresaId);
  const publicados = [...publicadosDemo().values()].filter((t) => t.empresaId === empresaId);
  const b = new Set(borrador.map(claveTurnoDemo));
  const p = new Set(publicados.map(claveTurnoDemo));
  return [...borrador.filter((t) => !p.has(claveTurnoDemo(t))), ...publicados.filter((t) => !b.has(claveTurnoDemo(t)))];
}

/** Día argentino AAAA-MM-DD de un instante. */
function diaDeDemo(iso: string): string {
  return new Date(Date.parse(iso) - 3 * 3600_000).toISOString().slice(0, 10);
}

function aTurno(t: TurnoDemo): Turno {
  const { empresaId: _e, ...resto } = t;
  return {
    ...resto,
    usuarioNombre: nombreUsuario(t.usuarioId),
    areaNombre: t.areaId ? estado().areas.get(t.areaId)?.nombre ?? null : null,
  };
}

/** Técnicos, personal y turnos. */
export const turnosDemo = {
  async tecnicos(empresaId) {
    const alcance = (await permisosDe(empresaId))['ordenes.ver'];
    if (!alcance) return [];
    // ADR 132: quien no ve toda la empresa y tiene técnicos a cargo, ve los suyos.
    const mios = alcance === 'empresa' ? [] : aCargoDe(await usuarioActual(), empresaId);
    return estado()
      .usuarios.filter((u) => esTecnico(u.usuarioId, empresaId) && (mios.length === 0 || mios.includes(u.usuarioId)))
      .map((u) => ({ id: u.usuarioId, nombre: u.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async personal(empresaId) {
    const u = await usuarioActual();
    const p = await permisosDe(empresaId);
    const todos = !!(p['tecnicos.ver'] || p['tecnicos.administrar'] || p['turnos.ver'] === 'empresa' || p['turnos.editar']);
    return estado()
      .usuarios.filter((x) => x.membresias[empresaId] && (todos || x.usuarioId === u?.usuarioId))
      .map((x) => ({ id: x.usuarioId, nombre: x.nombre, esTecnico: esTecnico(x.usuarioId, empresaId) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async tecnicosDetalle(empresaId) {
    const u = await usuarioActual();
    const p = await permisosDe(empresaId);
    const todos = !!(p['tecnicos.ver'] || p['tecnicos.administrar'] || p['ordenes.asignar'] === 'empresa' || p['turnos.ver'] === 'empresa');
    const suyos = aCargoDe(u, empresaId);
    return estado()
      .usuarios.filter((x) => esTecnico(x.usuarioId, empresaId) && (todos || x.usuarioId === u?.usuarioId || suyos.includes(x.usuarioId)))
      .map((x) => {
        const perfil = estado().perfiles.get(`${empresaId}|${x.usuarioId}`);
        return { id: x.usuarioId, nombre: x.nombre, especialidades: [...(perfil?.especialidades ?? [])], locales: [...(perfil?.locales ?? [])] };
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarPerfilTecnico(empresaId, usuarioId, especialidades, locales) {
    if (!(await puedeEn(empresaId, 'tecnicos.administrar'))) return SIN_PERMISO;
    if (!esTecnico(usuarioId, empresaId)) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es técnico de la empresa.' };
    const e = estado();
    if (especialidades.some((id) => e.areas.get(id)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Alguna especialidad no es de la empresa.' };
    }
    if (locales.some((id) => e.locales.get(id)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Algún local no es de la empresa.' };
    }
    e.perfiles.set(`${empresaId}|${usuarioId}`, { especialidades: [...new Set(especialidades)], locales: [...new Set(locales)] });
    return { ok: true };
  },

  async turnos(empresaId, desde, hasta, usuarioId) {
    const u = await usuarioActual();
    const alcance = (await permisosDe(empresaId))['turnos.ver'];
    if (!alcance || !u) return [];
    const ini = Date.parse(desde);
    const fin = Date.parse(hasta);
    // Quien ve toda la empresa ve el borrador; el resto, lo publicado (ADR 147).
    const fuente = alcance === 'empresa' ? estado().turnos : publicadosDemo();
    return [...fuente.values()]
      .filter((t) => t.empresaId === empresaId && (alcance === 'empresa' || t.usuarioId === u.usuarioId))
      .filter((t) => usuarioId === undefined || t.usuarioId === usuarioId)
      .filter((t) => Date.parse(t.inicio) < fin && Date.parse(t.fin) > ini)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map(aTurno);
  },

  async turno(empresaId, id) {
    const u = await usuarioActual();
    const t = estado().turnos.get(id);
    const alcance = (await permisosDe(empresaId))['turnos.ver'];
    if (!t || t.empresaId !== empresaId || !alcance || !u) return null;
    if (alcance !== 'empresa' && t.usuarioId !== u.usuarioId) return null;
    return aTurno(t);
  },

  async guardarTurno(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const previo = id ? e.turnos.get(id) : undefined;
    if (id && (!previo || previo.empresaId !== empresaId)) return SIN_PERMISO;
    if (previo && previo.version !== version) return CONFLICTO;
    const validacion = (mensaje: string) => ({ ok: false, codigo: 'validacion', mensaje }) as const;
    if (Date.parse(datos.fin) <= Date.parse(datos.inicio)) return validacion('El fin tiene que ser después del inicio.');
    if (!e.usuarios.find((x) => x.usuarioId === datos.usuarioId)?.membresias[empresaId]) {
      return validacion('La persona no es de la empresa.');
    }
    const pisa = [...e.turnos.values()].some(
      (t) =>
        t.empresaId === empresaId && t.usuarioId === datos.usuarioId && t.id !== id &&
        Date.parse(t.inicio) < Date.parse(datos.fin) && Date.parse(t.fin) > Date.parse(datos.inicio) &&
        !((t.tipo === 'franco' && datos.tipo === 'guardia_pasiva') || (t.tipo === 'guardia_pasiva' && datos.tipo === 'franco')),
    );
    if (pisa) return validacion('Ese horario se pisa con otro turno de la misma persona.');
    const nuevoId = id ?? `turno-${crypto.randomUUID()}`;
    e.turnos.set(nuevoId, { ...datos, id: nuevoId, empresaId, version: (previo?.version ?? 0) + 1 });
    return { ok: true, datos: { id: nuevoId } };
  },

  async borrarTurno(empresaId, id) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const t = estado().turnos.get(id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    estado().turnos.delete(id);
    return { ok: true };
  },

  async fichasTurno(empresaId) {
    if (!(await permisosDe(empresaId))['turnos.ver']) return [];
    return [...estado().fichasTurno.values()]
      .filter((f) => f.empresaId === empresaId)
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'))
      .map(({ empresaId: _e, ...f }) => f);
  },

  async guardarFichaTurno(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const previo = id ? e.fichasTurno.get(id) : undefined;
    if (id && (!previo || previo.empresaId !== empresaId)) return SIN_PERMISO;
    if (previo && previo.version !== version) return CONFLICTO;
    const repetida = [...e.fichasTurno.values()].some((f) => f.empresaId === empresaId && f.id !== id && f.nombre.toLowerCase() === datos.nombre.toLowerCase());
    if (repetida) return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una ficha con ese nombre.' };
    const nuevoId = id ?? `ficha-${crypto.randomUUID()}`;
    const orden = previo?.orden ?? Math.max(0, ...[...e.fichasTurno.values()].filter((f) => f.empresaId === empresaId).map((f) => f.orden)) + 1;
    e.fichasTurno.set(nuevoId, { ...datos, id: nuevoId, empresaId, orden, version: (previo?.version ?? 0) + 1 });
    return { ok: true, datos: { id: nuevoId } };
  },

  async asignarFichaTurno(empresaId, usuarioId, fecha, fichaId) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const validacion = (mensaje: string) => ({ ok: false, codigo: 'validacion', mensaje }) as const;
    const ficha = fichaId ? e.fichasTurno.get(fichaId) : null;
    if (fichaId && (!ficha || ficha.empresaId !== empresaId || !ficha.activo)) return validacion('Esa ficha no existe o está dada de baja.');
    if (!e.usuarios.find((x) => x.usuarioId === usuarioId)?.membresias[empresaId]) return validacion('La persona no es de la empresa.');
    const anterior = [...e.turnos.values()].find((t) => t.empresaId === empresaId && t.usuarioId === usuarioId && t.fecha === fecha);
    if (!ficha) {
      if (anterior) e.turnos.delete(anterior.id);
      return { ok: true };
    }
    const { inicio, fin } = horarioFicha(fecha, ficha);
    const pisa = [...e.turnos.values()].some(
      (t) =>
        t.empresaId === empresaId && t.usuarioId === usuarioId && t.id !== anterior?.id &&
        !(t.fecha && t.fecha !== fecha) &&
        Date.parse(t.inicio) < Date.parse(fin) && Date.parse(t.fin) > Date.parse(inicio) &&
        !((t.tipo === 'franco' && ficha.tipo === 'guardia_pasiva') || (t.tipo === 'guardia_pasiva' && ficha.tipo === 'franco')),
    );
    if (pisa) return validacion('Ese horario se pisa con otro turno de la misma persona.');
    if (anterior) e.turnos.delete(anterior.id);
    const id = `celda-${crypto.randomUUID()}`;
    e.turnos.set(id, { id, empresaId, usuarioId, tipo: ficha.tipo, areaId: null, nota: null, version: 1, inicio, fin, fichaId: ficha.id, fecha });
    return { ok: true };
  },

  async turnosPorPublicar(empresaId) {
    const e = estado();
    const d = diferenciaTurnosDemo(empresaId);
    const ultima = e.publicacionesTurnos.filter((p) => p.empresaId === empresaId).at(-1) ?? null;
    return {
      cambios: d.length,
      personas: new Set(d.map((t) => t.usuarioId)).size,
      ultima: ultima?.en ?? null,
      ultimaPor: ultima?.por ? nombreUsuario(ultima.por) : null,
    };
  },

  async publicarTurnos(empresaId) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const yo = (await usuarioActual())?.usuarioId ?? null;
    const d = diferenciaTurnosDemo(empresaId);
    const hoy = diaDeDemo(new Date().toISOString());
    const personas = new Set(d.map((t) => t.usuarioId));
    const publicados = publicadosDemo();
    const teniaFuturos = (u: string) => [...publicados.values()].some((t) => t.empresaId === empresaId && t.usuarioId === u && diaDeDemo(t.inicio) >= hoy);
    const avisar = [...new Set(d.filter((t) => diaDeDemo(t.inicio) >= hoy).map((t) => t.usuarioId))].filter((u) => u !== yo);
    const titulos = new Map(avisar.map((u) => [u, teniaFuturos(u) ? 'Cambiaron tus turnos' : 'Ya están tus turnos']));
    for (const [id, t] of [...publicados]) if (t.empresaId === empresaId) publicados.delete(id);
    for (const t of e.turnos.values()) if (t.empresaId === empresaId) publicados.set(t.id, { ...t });
    e.publicacionesTurnos.push({ empresaId, en: new Date().toISOString(), por: yo });
    for (const u of avisar) {
      const dias = [...new Set(d.filter((t) => t.usuarioId === u && diaDeDemo(t.inicio) >= hoy).map((t) => diaDeDemo(t.inicio)))].sort();
      notificarDemo(empresaId, u, 'turnos.publicados', titulos.get(u)!, `Revisá ${dias.length === 1 ? 'el día' : `los ${dias.length} días`} desde el ${dias[0]!.slice(8, 10)}/${dias[0]!.slice(5, 7)} en Mis turnos.`, '/admin/turnos');
    }
    return { ok: true, datos: { cambios: d.length, personas: personas.size } };
  },
} satisfies Partial<Repositorio>;
