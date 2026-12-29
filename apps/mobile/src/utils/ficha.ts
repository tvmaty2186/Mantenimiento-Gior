import type { EstadoOrden } from '@/utils/ordenes';

/**
 * Lo que el panel muestra de la OT y la app no traía (ADR 138): así el técnico ve la misma información que la
 * oficina. Se guarda en el celular para verla sin señal.
 */
export interface FichaOt {
  atencion: 'programada' | 'inmediata';
  especialidad: string | null;
  creadaEn: string | null;
  iniciadaEn: string | null;
  finalizadaEn: string | null;
  tecnicos: { nombre: string; principal: boolean }[];
  /** Proveedor que va, si va uno (ADR 164). */
  proveedor: string | null;
  /** Puede elegir técnico o proveedor (ADR 165): lo hace en el panel. */
  puedeAsignar: boolean;
  comentarios: { id: string; texto: string; interno: boolean; fecha: string; por: string | null }[];
  archivos: { id: string; nombre: string; esFoto: boolean; esVideo: boolean; fecha: string }[];
  historial: { de: EstadoOrden | null; a: EstadoOrden; motivo: string | null; fecha: string; por: string | null }[];
  /** Pedido del local del que salió la OT (para los mensajes); null si no salió de uno. */
  ticketId: string | null;
  mensajes: { id: string; texto: string; fecha: string; sistema: boolean; mio: boolean; por: string | null }[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aFicha(d: any): FichaOt {
  return {
    atencion: d.atencion === 'inmediata' ? 'inmediata' : 'programada',
    especialidad: d.especialidad ?? null,
    creadaEn: d.creada_en ?? null,
    iniciadaEn: d.iniciada_en ?? null,
    finalizadaEn: d.finalizada_en ?? null,
    tecnicos: d.tecnicos ?? [],
    proveedor: d.proveedor ?? null,
    puedeAsignar: d.puede_asignar === true,
    comentarios: d.comentarios ?? [],
    archivos: (d.archivos ?? []).map((a: { id: string; nombre: string; tipo_mime: string; fecha: string }) => ({
      id: a.id,
      nombre: a.nombre,
      esFoto: String(a.tipo_mime).startsWith('image/'),
      esVideo: String(a.tipo_mime).startsWith('video/'),
      fecha: a.fecha,
    })),
    historial: d.historial ?? [],
    ticketId: d.ticket_id ?? null,
    mensajes: d.mensajes ?? [],
  };
}
