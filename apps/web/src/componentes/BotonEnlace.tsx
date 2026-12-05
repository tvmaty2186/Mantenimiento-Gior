import Link from 'next/link';
import type { ReactNode } from 'react';
import { clasesBoton, cx, type TamanoBoton, type VarianteBoton } from '@gior/ui';

/** Enlace con aspecto de botón (misma altura, relleno y reglas de texto que `Boton`). */
export function BotonEnlace({
  href,
  icono,
  variante = 'principal',
  tamano = 'normal',
  className,
  children,
}: {
  href: string;
  icono?: ReactNode;
  variante?: VarianteBoton;
  tamano?: TamanoBoton;
  className?: string;
  children: string;
}) {
  return (
    <Link href={href} className={cx(clasesBoton({ variante, tamano }), className)}>
      {icono ? <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">{icono}</span> : null}
      <span>{children}</span>
    </Link>
  );
}
