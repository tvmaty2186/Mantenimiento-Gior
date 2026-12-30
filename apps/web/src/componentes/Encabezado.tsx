import type { ReactNode } from 'react';
import { MenuMas } from './MenuMas';

/**
 * Título de página con ayuda opcional y acciones a la derecha (abajo en celular).
 * En el celular (ADR 187, auditoría de diseño hallazgo 9) la descripción no se muestra y lo de `mas` (las acciones que no
 * son la principal) va en un menú "Más ▾", así la lista empieza en la primera pantalla. En la computadora, todo a la vista.
 */
export function Encabezado({ titulo, ayuda, acciones, mas }: { titulo: string; ayuda?: ReactNode; acciones?: ReactNode; mas?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{titulo}</h1>
        {ayuda ? <p className="mt-1 hidden max-w-3xl text-texto-2 sm:block">{ayuda}</p> : null}
      </div>
      {acciones || mas ? (
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {acciones}
          {mas ? (
            <>
              <div className="contents max-sm:hidden">{mas}</div>
              <MenuMas className="sm:hidden">{mas}</MenuMas>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
