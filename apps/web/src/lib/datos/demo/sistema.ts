import 'server-only';
import { LIMITES_ERROR } from '@gior/shared';
import { ACTOR_BORRADAS, ACTOR_SISTEMA } from '@/lib/datos/tipos';
import type { Cambio, Repositorio } from '@/lib/datos/tipos';
import { inicioDia, sumarDias } from '@/lib/fechas';
import { codigoNumero, POR_PAGINA_HISTORIAL, resumenCambios, tituloRegistro } from '@/lib/historial';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import { huellaDemo } from './inicial/historial';

/** Título y resumen del cambio, con los nombres y códigos de la demo (como contextoHistorial en el repositorio real). */
function describirCambioDemo(x: Cambio): Cambio {
  const e = estado();
  const nombres = new Map(e.usuarios.map((u) => [u.usuarioId, u.nombre]));
  const codigos = new Map<string, string>();
  for (const o of e.ordenes.values()) codigos.set(o.id, codigoNumero('OT', o.numero));
  for (const t of e.tickets.values()) codigos.set(t.id, codigoNumero('TK', t.numero));
  for (const s of e.solicitudes.values()) codigos.set(s.id, codigoNumero('SOL', s.numero));
  for (const en of e.entregas.values()) codigos.set(en.id, codigoNumero('ENT', en.numero));
  return {
    ...x,
    actorNombre: x.actorId ? nombres.get(x.actorId) ?? null : null,
    titulo: tituloRegistro(x.antes, x.despues, { tabla: x.tabla, nombres, codigos }),
    resumen: resumenCambios(x.accion, x.antes, x.despues, x.campos),
  };
}

/** Historial de cambios, preferencias y errores. */
export const sistemaDemo = {
  // ---- Historial de cambios (ADR 042): como la política auditoria_ver.
  async historial(empresaId, f) {
    const u = await usuarioActual();
    if (!u || !(u.esSuperadmin || (await puedeEn(empresaId, 'auditoria.ver')))) return [];
    const desde = inicioDia(f.desde);
    const hasta = inicioDia(sumarDias(f.hasta, 1));
    const actuales = new Set(estado().usuarios.filter((x) => x.membresias[empresaId]).map((x) => x.usuarioId));
    const coincidePersona = (actorId: string | null) =>
      !f.actorId
      || (f.actorId === ACTOR_SISTEMA ? actorId === null : f.actorId === ACTOR_BORRADAS ? !!actorId && !actuales.has(actorId) : actorId === f.actorId);
    return estado()
      .historial.filter((x) => x.empresaId === empresaId && x.creadoEn >= desde && x.creadoEn < hasta
        && (!f.tabla || x.tabla === f.tabla) && coincidePersona(x.actorId))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .slice(((f.pagina ?? 1) - 1) * POR_PAGINA_HISTORIAL, (f.pagina ?? 1) * POR_PAGINA_HISTORIAL + 1)
      .map(({ empresaId: _e, ...x }) => {
        const { antes: _a, despues: _d, ...r } = describirCambioDemo(x);
        return r;
      });
  },

  async cambio(empresaId, id) {
    const u = await usuarioActual();
    if (!u || !(u.esSuperadmin || (await puedeEn(empresaId, 'auditoria.ver')))) return null;
    const x = estado().historial.find((y) => y.id === id && y.empresaId === empresaId);
    if (!x) return null;
    const { empresaId: _e, ...resto } = x;
    return describirCambioDemo(resto);
  },

  async preferencia(clave, empresaId) {
    const u = await usuarioActual();
    return u ? estado().preferencias.get(`${u.usuarioId}|${empresaId ?? ''}|${clave}`) ?? null : null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const u = await usuarioActual();
    if (u) estado().preferencias.set(`${u.usuarioId}|${empresaId ?? ''}|${clave}`, valor);
  },

  async reportarError(r) {
    const mensaje = r.mensaje.slice(0, LIMITES_ERROR.mensaje);
    const huella = huellaDemo(r.origen, mensaje, r.pila);
    const errores = estado().errores;
    let g = [...errores.values()].find((x) => x.huella === huella);
    const ahora = new Date().toISOString();
    if (!g) {
      g = {
        id: `err-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, huella, origen: r.origen, mensaje,
        cantidad: 0, primeraVez: ahora, ultimaVez: ahora, ultimaVersion: null, estado: 'nuevo', issueNumero: null, nota: null,
        version: 1, casos: [],
      };
      errores.set(g.id, g);
    }
    g.cantidad += 1;
    g.ultimaVez = ahora;
    g.ultimaVersion = r.version ?? g.ultimaVersion;
    if (g.estado === 'resuelto') g.estado = 'nuevo';
    if (g.casos.length < 50) {
      g.casos.unshift({
        id: `${g.id}-${g.cantidad}`, mensaje, pila: r.pila, ruta: r.ruta, versionSistema: r.version, dispositivo: r.dispositivo,
        ocurridoEn: r.ocurridoEn ?? ahora,
      });
    }
  },

  async gruposErrores() {
    const u = await usuarioActual();
    if (!u?.esSuperadmin) return [];
    return [...estado().errores.values()]
      .map(({ huella: _h, casos: _c, ...g }) => ({ ...g }))
      .sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez));
  },

  async grupoError(id) {
    const u = await usuarioActual();
    const g = estado().errores.get(id);
    if (!u?.esSuperadmin || !g) return null;
    const { huella: _h, casos, ...grupo } = g;
    return { grupo: { ...grupo }, casos: casos.slice(0, 20).map((c) => ({ ...c })) };
  },

  async cambiarEstadoError(id, d, version) {
    const u = await usuarioActual();
    const g = estado().errores.get(id);
    if (!u?.esSuperadmin || !g) return SIN_PERMISO;
    if (g.version !== version) return CONFLICTO;
    g.estado = d.estado;
    g.nota = d.nota;
    g.issueNumero = d.issueNumero;
    g.version += 1;
    return { ok: true, datos: { version: g.version } };
  },
} satisfies Partial<Repositorio>;
