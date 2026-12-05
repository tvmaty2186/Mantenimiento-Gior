import type { ReactNode } from 'react';
import { cx } from '../cx';

/**
 * Agrupa acciones. En pantallas chicas se apilan a ancho completo (la principal queda abajo,
 * cerca del pulgar); si en pantallas grandes no entran, pasan a la línea siguiente.
 * Nunca se achican ni se superponen (doc 11 §4.1).
 */
export function GrupoBotones({
  children,
  alinear = 'fin',
  className,
}: {
  children: ReactNode;
  alinear?: 'inicio' | 'fin';
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap',
        '[&>*]:w-full sm:[&>*]:w-auto',
        alinear === 'fin' ? 'sm:justify-end' : 'sm:justify-start',
        className,
      )}
    >
      {children}
    </div>
  );
}
