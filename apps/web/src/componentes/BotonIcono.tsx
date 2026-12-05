import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '@gior/ui';

/**
 * Botón cuadrado solo con ícono (44 × 44 en celular, 40 × 40 en escritorio).
 * Siempre lleva `etiqueta`: es lo que lee el lector de pantalla y lo que aparece al pasar el mouse.
 */
export function BotonIcono({
  etiqueta,
  icono,
  peligro = false,
  className,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  etiqueta: string;
  icono: ReactNode;
  peligro?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      className={cx(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-borde bg-fondo sm:size-10',
        peligro ? 'text-peligro hover:bg-peligro-suave' : 'text-texto hover:bg-superficie-2',
        'disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="inline-flex size-5 items-center justify-center">
        {icono}
      </span>
    </button>
  );
}
