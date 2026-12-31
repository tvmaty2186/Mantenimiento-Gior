import 'server-only';
import { AVISOS_PARA_SABER } from '@gior/shared';
import { unirRepetidos } from '@/lib/avisos-lista';
import type { Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir } from './comun';

/** Avisos. */
export const avisosSupabase = {
  async avisosSinLeer(empresaId) {
    const sb = await clienteServidor();
    // RLS ya limita a los avisos del usuario. Un aviso por hecho, como en la lista (ADR 182).
    const { data, error } = await sb
      .from('notificaciones')
      .select('id, tipo, entidad_id, creado_en')
      .eq('empresa_id', empresaId)
      .is('leida_en', null)
      .limit(500);
    if (error) throw error;
    return unirRepetidos(
      (data ?? []).map((f: any) => ({
        id: f.id, tipo: f.tipo, titulo: '', cuerpo: null, enlace: null, entidadId: f.entidad_id ?? null, leida: false, creadoEn: f.creado_en,
      })),
    ).length;
  },

  async notificaciones(empresaId, grupo) {
    const sb = await clienteServidor();
    let q = sb
      .from('notificaciones')
      .select('id, tipo, titulo, cuerpo, enlace, entidad_id, leida_en, creado_en')
      .eq('empresa_id', empresaId)
      .order('creado_en', { ascending: false })
      .limit(100);
    if (grupo === 'saber') q = q.in('tipo', AVISOS_PARA_SABER);
    if (grupo === 'hacer') q = q.not('tipo', 'in', `(${AVISOS_PARA_SABER.join(',')})`);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((f: any) => ({
      id: f.id,
      tipo: f.tipo,
      titulo: f.titulo,
      cuerpo: f.cuerpo,
      enlace: f.enlace,
      entidadId: f.entidad_id ?? null,
      leida: f.leida_en !== null,
      creadoEn: f.creado_en,
    }));
  },

  async leerNotificaciones(empresaId, ids, grupo) {
    const sb = await clienteServidor();
    // La política solo deja tocar las propias. version no se manda: no hace falta bloqueo optimista para "leída".
    let q = sb.from('notificaciones').update({ leida_en: new Date().toISOString() }).eq('empresa_id', empresaId).is('leida_en', null);
    if (ids) q = q.in('id', ids);
    if (grupo === 'saber') q = q.in('tipo', AVISOS_PARA_SABER);
    if (grupo === 'hacer') q = q.not('tipo', 'in', `(${AVISOS_PARA_SABER.join(',')})`);
    const { error } = await q;
    if (error) throw error;
  },

  async preferenciasAvisos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('preferencias_avisos').select('tipo, activo').eq('empresa_id', empresaId);
    if (error) throw error;
    return Object.fromEntries((data ?? []).map((f: { tipo: string; activo: boolean }) => [f.tipo, f.activo]));
  },

  async guardarPreferenciasAvisos(empresaId, valores) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_preferencias_avisos', { p_empresa: empresaId, p_valores: valores });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async clavePublicaAvisosWeb() {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('clave_publica_avisos_web');
    if (error) return null;
    return typeof data === 'string' && data ? data : null;
  },

  async registrarSuscripcionWeb(empresaId, s) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('registrar_suscripcion_web', { p_empresa: empresaId, p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth });
    if (error) return traducir(error);
    return { ok: true };
  },

  async quitarSuscripcionWeb(endpoint) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_suscripcion_web', { p_endpoint: endpoint });
    if (error) return traducir(error);
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
