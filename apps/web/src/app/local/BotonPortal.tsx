import type { ReactNode } from 'react';
import Link from '@/componentes/Enlace';

/**
 * Botón del inicio del portal (ADR 128): ícono de color, nombre, una línea de detalle y burbuja roja con lo
 * pendiente. Grande y fácil de tocar en el celular. Íconos blancos sobre fondos oscuros: contraste ≥ 4,5:1.
 */
export function BotonPortal({
  href,
  icono,
  fondo,
  titulo,
  detalle,
  burbuja = 0,
  etiquetaBurbuja,
}: {
  href: string;
  icono: ReactNode;
  /** Color de fondo del ícono (#rrggbb). */
  fondo: string;
  titulo: string;
  detalle: string;
  burbuja?: number;
  /** Qué cuenta la burbuja, para lectores de pantalla. */
  etiquetaBurbuja?: string;
}) {
  return (
    <li className="min-w-0">
      <Link
        href={href}
        className="hoja relative flex h-full min-h-28 flex-col gap-2 p-4 hover:bg-superficie-2 focus-visible:outline-2"
        aria-label={burbuja > 0 && etiquetaBurbuja ? `${titulo}: ${detalle}. ${etiquetaBurbuja}` : `${titulo}: ${detalle}`}
      >
        <span aria-hidden="true" className="inline-flex size-11 items-center justify-center rounded-lg text-white" style={{ backgroundColor: fondo }}>
          {icono}
        </span>
        <span className="font-semibold leading-tight [overflow-wrap:anywhere]">{titulo}</span>
        <span className="text-sm leading-snug text-texto-2 [overflow-wrap:anywhere]">{detalle}</span>
        {burbuja > 0 ? (
          <span
            aria-hidden="true"
            className="numeros absolute right-3 top-3 inline-flex min-w-6 items-center justify-center rounded-full bg-peligro px-1.5 text-sm font-bold text-fondo"
          >
            {burbuja > 99 ? '99+' : burbuja}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
