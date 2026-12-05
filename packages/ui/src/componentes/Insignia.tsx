import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Info, XCircle } from 'lucide-react';
import { cx } from '../cx';

export type TonoEstado = 'exito' | 'alerta' | 'peligro' | 'info' | 'neutro';

const TONOS: Record<TonoEstado, { clases: string; icono: ReactNode }> = {
  exito: { clases: 'bg-exito-suave text-exito', icono: <CheckCircle2 className="size-4" /> },
  alerta: { clases: 'bg-alerta-suave text-alerta', icono: <AlertTriangle className="size-4" /> },
  peligro: { clases: 'bg-peligro-suave text-peligro', icono: <XCircle className="size-4" /> },
  info: { clases: 'bg-info-suave text-info', icono: <Info className="size-4" /> },
  neutro: { clases: 'bg-neutro-suave text-neutro', icono: <Circle className="size-4" /> },
};

/** Estado = color + ícono + texto (nunca solo color). Texto ≤ 16 caracteres, una línea. */
export function Insignia({ tono = 'neutro', children }: { tono?: TonoEstado; children: string }) {
  const t = TONOS[tono];
  return (
    <span
      className={cx(
        'inline-flex h-7 max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold',
        t.clases,
      )}
    >
      <span aria-hidden="true" className="inline-flex shrink-0">{t.icono}</span>
      <span className="truncate" title={children}>{children}</span>
    </span>
  );
}
