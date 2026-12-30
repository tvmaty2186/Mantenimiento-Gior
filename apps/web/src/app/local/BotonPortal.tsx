import type { ReactNode } from 'react';
import Link from '@/componentes/Enlace';
import { ChevronRight } from 'lucide-react';
import { cx } from '@gior/ui';

/**
 * Acceso del inicio del portal (ADR 128, renglón desde el ADR 181): ícono en el color de la marca, nombre, una
 * línea de detalle y, si hay algo pendiente, un número. Rojo solo para lo urgente (equipos con problemas).
 */
export function BotonPortal({
  href,
  icono,
  titulo,
  detalle,
  burbuja = 0,
  urgente = false,
  etiquetaBurbuja,
}: {
  href: string;
  icono: ReactNode;
  titulo: string;
  detalle: string;
  burbuja?: number;
  /** El número va en rojo (algo que no anda). Si no, en el color de la marca. */
  urgente?: boolean;
  /** Qué cuenta la burbuja, para lectores de pantalla. */
  etiquetaBurbuja?: string;
}) {
  return (
    <li className="min-w-0">
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-superficie-2 focus-visible:outline-2"
        aria-label={burbuja > 0 && etiquetaBurbuja ? `${titulo}: ${detalle}. ${etiquetaBurbuja}` : `${titulo}: ${detalle}`}
      >
        <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca">
          {icono}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold leading-tight [overflow-wrap:anywhere]">{titulo}</span>
          <span className="text-sm leading-snug text-texto-2 [overflow-wrap:anywhere]">{detalle}</span>
        </span>
        {burbuja > 0 ? (
          <span
            aria-hidden="true"
            className={cx(
              'numeros inline-flex min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-sm font-bold',
              urgente ? 'bg-peligro text-fondo' : 'bg-marca text-sobre-marca',
            )}
          >
            {burbuja > 99 ? '99+' : burbuja}
          </span>
        ) : null}
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
      </Link>
    </li>
  );
}
