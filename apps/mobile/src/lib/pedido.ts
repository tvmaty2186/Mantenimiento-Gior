import type { Peligro, Sintoma } from '@gior/shared';
import { supabase } from './supabase';
import { fallo } from './datos';

/** Lo que mandó el local para la OT (ADR 137): lo que contó, el contacto, fotos y videos. */
export interface PedidoDeOt {
  numero: number;
  /** Lo reportó un técnico, no el local (ADR 202). */
  deTecnico: boolean;
  descripcion: string | null;
  sintomas: Sintoma[];
  peligros: Peligro[];
  funciona: string | null;
  afectaVenta: string | null;
  desde: string | null;
  horario: string | null;
  horarioDetalle: string | null;
  contactoNombre: string | null;
  contactoTelefono: string | null;
  archivos: { id: string; nombre: string; esVideo: boolean }[];
}

/** El pedido que dio origen a la OT, si salió de uno y el técnico la ve; si no, null. */
export async function pedidoDeOt(otId: string): Promise<PedidoDeOt | null> {
  const { data, error } = await supabase.rpc('pedido_de_ot', { p_ot: otId });
  if (error) fallo(error);
  if (!data) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = data as any;
  return {
    numero: Number(d.numero),
    deTecnico: d.tipo === 'tecnico',
    descripcion: d.descripcion ?? null,
    sintomas: d.sintomas ?? [],
    peligros: d.peligros ?? [],
    funciona: d.funciona ?? null,
    afectaVenta: d.afecta_venta ?? null,
    desde: d.desde ?? null,
    horario: d.horario ?? null,
    horarioDetalle: d.horario_detalle ?? null,
    contactoNombre: d.contacto_nombre ?? null,
    contactoTelefono: d.contacto_telefono ?? null,
    archivos: (d.archivos ?? []).map((a: { id: string; nombre: string; tipo_mime: string }) => ({
      id: a.id,
      nombre: a.nombre,
      esVideo: String(a.tipo_mime).startsWith('video/'),
    })),
  };
}

/** Dirección temporal para ver una foto (1 minuto) o un video (10 minutos, se baja de a partes mientras se mira). */
export async function urlArchivoPedido(id: string, esVideo: boolean): Promise<string | null> {
  const { data } = await supabase.from('archivos').select('ruta').eq('id', id).maybeSingle();
  if (!data) return null;
  const { data: firmada } = await supabase.storage.from('archivos').createSignedUrl(data.ruta as string, esVideo ? 600 : 60);
  return firmada?.signedUrl ?? null;
}
