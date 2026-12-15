import Link from '@/componentes/Enlace';
import type { ReactNode } from 'react';
import { clasesBoton, cx, type TamanoBoton, type VarianteBoton } from '@gior/ui';

/** Enlace con aspecto de botón (misma altura, relleno y reglas de texto que `Boton`). */
export function BotonEnlace({
  href,
  icono,
  variante = 'principal',
  tamano = 'normal',
  className,
  externo = false,
  descarga = false,
  etiquetaAccesible,
  actual = false,
  children,
}: {
  href: string;
  icono?: ReactNode;
  variante?: VarianteBoton;
  tamano?: TamanoBoton;
  className?: string;
  /** Abre otra página (fuera del panel) en una pestaña nueva. */
  externo?: boolean;
  /** Baja un archivo (ruta del servidor): enlace común, sin precarga de Next. */
  descarga?: boolean;
  /** Nombre completo para lectores de pantalla cuando el texto visible es corto ("Ver"). */
  etiquetaAccesible?: string;
  /** Es la página en la que se está (aria-current). */
  actual?: boolean;
  children: string;
}) {
  const contenido = (
    <>
      {icono ? <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">{icono}</span> : null}
      <span>{children}</span>
    </>
  );
  const clases = cx(clasesBoton({ variante, tamano }), className);
  if (descarga) {
    return (
      <a href={href} download className={clases}>
        {contenido}
      </a>
    );
  }
  return externo ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={clases} aria-label={etiquetaAccesible}>
      {contenido}
    </a>
  ) : (
    <Link href={href} className={clases} aria-current={actual ? 'page' : undefined}>
      {contenido}
    </Link>
  );
}
