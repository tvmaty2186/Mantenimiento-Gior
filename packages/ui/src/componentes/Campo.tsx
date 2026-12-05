'use client';

import {
  cloneElement,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { AlertCircle } from 'lucide-react';
import { cx } from '../cx';

interface CampoProps {
  /** Etiqueta siempre visible, arriba del campo, en una línea (≤ 32 caracteres). */
  etiqueta: string;
  /** Explicación adicional debajo del campo. */
  ayuda?: string;
  /** Mensaje de error: qué pasó y cómo corregirlo. */
  error?: string | undefined;
  opcional?: boolean;
  className?: string;
  /** Un único control (Entrada, Selector…). Recibe id y aria-* automáticamente. */
  children: ReactElement;
}

export function Campo({ etiqueta, ayuda, error, opcional, className, children }: CampoProps) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  const describe = [ayuda ? idAyuda : null, error ? idError : null].filter(Boolean).join(' ') || undefined;

  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        id,
        'aria-describedby': describe,
        'aria-invalid': error ? true : undefined,
      })
    : children;

  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="whitespace-nowrap text-base font-semibold text-texto">
        {etiqueta}
        {opcional ? <span className="font-normal text-texto-2"> (opcional)</span> : null}
      </label>
      {control}
      {ayuda ? (
        <p id={idAyuda} className="text-sm text-texto-2">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={idError} role="alert" className="flex items-start gap-1.5 text-sm font-semibold text-peligro">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

const BASE_CONTROL =
  'block w-full min-w-0 rounded-lg border border-borde-campo bg-fondo px-3 text-base text-texto ' +
  'placeholder:text-texto-2 aria-[invalid=true]:border-peligro aria-[invalid=true]:border-2 ' +
  'disabled:cursor-not-allowed disabled:bg-superficie-2';

export function Entrada({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(BASE_CONTROL, 'h-11 sm:h-10', className)} {...props} />;
}

export function Selector({
  className,
  compacto = false,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { compacto?: boolean; children: ReactNode }) {
  return (
    <select
      className={cx(BASE_CONTROL, 'pr-8', compacto ? 'h-11 sm:h-9 text-sm sm:text-base' : 'h-11 sm:h-10', className)}
      {...props}
    >
      {children}
    </select>
  );
}
