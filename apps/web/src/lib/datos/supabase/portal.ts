import 'server-only';
import type { Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';

/** Portal de los locales. */
export const portalSupabase = {
  async visitaDelPedido(empresaId, ticketId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('visita_del_pedido', { p_ticket: ticketId });
    if (error) throw error;
    const f = (data as any[] | null)?.[0];
    if (!f) return null;
    return {
      otNumero: Number(f.ot_numero),
      estado: f.estado,
      programadaPara: f.programada_para,
      iniciadaEn: f.iniciada_en,
      finalizadaEn: f.finalizada_en,
      tecnicos: (f.tecnicos as string[] | null)?.filter(Boolean) ?? [],
    };
  },

  async contactosDelPedido(_empresaId, ticketId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('contactos_del_pedido', { p_ticket: ticketId });
    if (error) throw error;
    return ((data as any[] | null) ?? []).map((f) => ({ id: f.usuario_id, nombre: f.nombre || 'Sin nombre', telefono: f.telefono, referente: !!f.referente }));
  },

  async tecnicosDelLocal(_empresaId, localId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('tecnicos_del_local', { p_local: localId });
    if (error) throw error;
    return ((data as any[] | null) ?? []).map((f) => ({
      id: f.usuario_id,
      nombre: f.nombre || 'Sin nombre',
      telefono: f.telefono ?? null,
      referente: !!f.referente,
      especialidades: (f.especialidades as string[] | null) ?? [],
      estado: f.estado,
      turno: f.turno ?? null,
      horario: f.horario ?? null,
      desde: f.desde ?? null,
    }));
  },

  async proximasVisitasLocal(_empresaId, localId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('proximas_visitas_local', { p_local: localId });
    if (error) throw error;
    return ((data as any[] | null) ?? []).map((f) => ({
      otId: f.ot_id,
      otNumero: Number(f.ot_numero),
      titulo: f.titulo,
      tipo: f.tipo,
      estado: f.estado,
      programadaPara: f.programada_para ?? null,
      iniciadaEn: f.iniciada_en ?? null,
      tecnicos: (f.tecnicos as string[] | null)?.filter(Boolean) ?? [],
    }));
  },
} satisfies Partial<Repositorio>;
