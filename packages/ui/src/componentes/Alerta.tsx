import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cx } from '../cx';
import type { TonoEstado } from './Insignia';

const ICONOS: Record<Exclude<TonoEstado, 'neutro'>, ReactNode> = {
  exito: <CheckCircle2 className="size-5" />,
  alerta: <AlertTriangle className="size-5" />,
  peligro: <XCircle className="size-5" />,
  info: <Info className="size-5" />,
};

const CLASES: Record<Exclude<TonoEstado, 'neutro'>, string> = {
  exito: 'border-exito bg-exito-suave',
  alerta: 'border-alerta bg-alerta-suave',
  peligro: 'border-peligro bg-peligro-suave',
  info: 'border-info bg-info-suave',
};

const COLOR_ICONO: Record<Exclude<TonoEstado, 'neutro'>, string> = {
  exito: 'text-exito',
  alerta: 'text-alerta',
  peligro: 'text-peligro',
  info: 'text-info',
};

/** Mensaje en la página. Empuja el contenido: nunca lo tapa. */
export function Alerta({
  tono = 'info',
  titulo,
  children,
  className,
}: {
  tono?: Exclude<TonoEstado, 'neutro'>;
  titulo?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tono === 'peligro' ? 'alert' : 'status'}
      data-cartel={tono}
      className={cx('flex items-start gap-3 rounded-lg border-l-4 p-4 text-texto', CLASES[tono], className)}
    >
      <span aria-hidden="true" className={cx('mt-0.5 shrink-0', COLOR_ICONO[tono])}>{ICONOS[tono]}</span>
      <div className="min-w-0">
        {titulo ? <p className="font-semibold">{titulo}</p> : null}
        {children ? <div className="text-base">{children}</div> : null}
      </div>
    </div>
  );
}
