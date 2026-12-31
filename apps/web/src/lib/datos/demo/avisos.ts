import 'server-only';
import { unirRepetidos } from '@/lib/avisos-lista';
import type { Repositorio } from '@/lib/datos/tipos';
import { paraSaber } from './apoyo/avisos';
import { SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';

/** Avisos. */
export const avisosDemo = {
  async avisosSinLeer(empresaId) {
    // Un aviso por hecho, como en la lista (ADR 182).
    return unirRepetidos((await this.notificaciones(empresaId)).filter((n) => !n.leida)).length;
  },

  async notificaciones(empresaId, grupo) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    return estado().notificaciones
      .filter((n) => n.empresaId === empresaId && n.usuarioId === u.usuarioId && (!grupo || paraSaber(n.tipo) === (grupo === 'saber')))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .slice(0, 100)
      .map(({ empresaId: _e, usuarioId: _u, ...n }) => ({ ...n }));
  },

  async leerNotificaciones(empresaId, ids, grupo) {
    const u = await usuarioActual();
    for (const n of estado().notificaciones) {
      if (n.empresaId === empresaId && n.usuarioId === u?.usuarioId && (!ids || ids.includes(n.id)) && (!grupo || paraSaber(n.tipo) === (grupo === 'saber'))) n.leida = true;
    }
  },

  async preferenciasAvisos(empresaId) {
    const u = await usuarioActual();
    const prefijo = `${empresaId}|${u?.usuarioId}|`;
    return Object.fromEntries([...estado().avisos].filter(([k]) => k.startsWith(prefijo)).map(([k, v]) => [k.slice(prefijo.length), v]));
  },

  async guardarPreferenciasAvisos(empresaId, valores) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return SIN_PERMISO;
    for (const [tipo, activo] of Object.entries(valores)) {
      if (!/^[a-z_]+\.[a-z_]+$/.test(tipo) || typeof activo !== 'boolean') return { ok: false, codigo: 'validacion', mensaje: 'Formato inválido.' };
    }
    for (const [tipo, activo] of Object.entries(valores)) estado().avisos.set(`${empresaId}|${u.usuarioId}|${tipo}`, activo);
    return { ok: true, datos: undefined };
  },

  async clavePublicaAvisosWeb() {
    // En la demostración no hay servicio de avisos web.
    return null;
  },

  async registrarSuscripcionWeb(empresaId) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return SIN_PERMISO;
    return { ok: true };
  },

  async quitarSuscripcionWeb() {
    return { ok: true };
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
