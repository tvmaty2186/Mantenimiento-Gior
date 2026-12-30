import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, HardHat, Inbox, Link2, Pause, PenLine, Wrench, XCircle } from 'lucide-react';
import { cx, type TonoEstado } from '@gior/ui';
import { ESTADO_PORTAL, type EstadoPortal } from '@/lib/portal-pedido';

const ICONO: Record<EstadoPortal, ReactNode> = {
  recibido: <Inbox className="size-5" />,
  asignado: <HardHat className="size-5" />,
  trabajando: <Wrench className="size-5" />,
  pausa: <Pause className="size-5" />,
  firmar: <PenLine className="size-5" />,
  revisar: <AlertTriangle className="size-5" />,
  terminado: <CheckCircle2 className="size-5" />,
  no_se_hara: <XCircle className="size-5" />,
  unido: <Link2 className="size-5" />,
};

const COLOR: Record<TonoEstado, string> = {
  neutro: 'bg-neutro-suave text-neutro',
  info: 'bg-info-suave text-info',
  alerta: 'bg-alerta-suave text-alerta',
  exito: 'bg-exito-suave text-exito',
  peligro: 'bg-peligro-suave text-peligro',
};

/** Círculo de color con el ícono del estado del pedido (ADR 181): se reconoce de un vistazo. */
export function CirculoEstado({ estado, grande = false, ocultarEnChico = false }: { estado: EstadoPortal; grande?: boolean; ocultarEnChico?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'shrink-0 items-center justify-center rounded-full',
        grande ? 'size-12' : 'size-10',
        // En pantallas muy chicas la etiqueta ya trae el ícono: el círculo deja lugar al texto.
        ocultarEnChico ? 'hidden min-[400px]:inline-flex' : 'inline-flex',
        COLOR[ESTADO_PORTAL[estado].tono],
      )}
    >
      {ICONO[estado]}
    </span>
  );
}

/** Etiqueta del estado, con su propio ícono y en palabras del encargado (ADR 181). */
export function EtiquetaEstado({ estado }: { estado: EstadoPortal }) {
  const e = ESTADO_PORTAL[estado];
  return (
    <span className={cx('inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-full px-3 py-0.5 text-sm font-semibold', COLOR[e.tono])}>
      <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-4">{ICONO[estado]}</span>
      {e.texto}
    </span>
  );
}
