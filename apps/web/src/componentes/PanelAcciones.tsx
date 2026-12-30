'use client';

import { useId, useState, type ReactNode } from 'react';
import { cx } from '@gior/ui';

export interface AccionPanel {
  id: string;
  titulo: string;
  icono?: ReactNode;
  contenido: ReactNode;
}

/**
 * Las acciones de una ficha en un solo lugar (ADR 184): una fila de solapas y, abajo, el formulario de la elegida,
 * con su único botón. Antes se apilaban 4 formularios con sus botones y no quedaba claro qué guardaba cada uno.
 */
export function PanelAcciones({ titulo, acciones, inicial }: { titulo: string; acciones: AccionPanel[]; inicial?: string }) {
  const id = useId();
  const [elegida, setElegida] = useState(acciones.some((a) => a.id === inicial) ? inicial! : acciones[0]?.id);
  if (acciones.length === 0) return null;
  const actual = acciones.find((a) => a.id === elegida) ?? acciones[0]!;
  return (
    <section aria-labelledby={`${id}-titulo`} className="hoja flex flex-col">
      <h2 id={`${id}-titulo`} className="px-5 pt-5 text-xl font-semibold">{titulo}</h2>
      <div role="tablist" aria-labelledby={`${id}-titulo`} className="flex flex-wrap gap-2 border-b border-borde px-5 pb-3 pt-3">
        {acciones.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`${id}-${a.id}`}
            aria-selected={a.id === actual.id}
            aria-controls={`${id}-panel`}
            onClick={() => setElegida(a.id)}
            className={cx(
              'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md border px-4 font-semibold sm:min-h-10',
              a.id === actual.id ? 'border-marca bg-marca text-sobre-marca' : 'border-borde bg-fondo text-texto hover:bg-marca-suave',
            )}
          >
            {a.icono}
            {a.titulo}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${actual.id}`} className="p-5">
        {/* Región con el nombre de la acción: se encuentra igual que cuando cada formulario era su propia hoja. */}
        <section aria-label={actual.titulo}>{actual.contenido}</section>
      </div>
    </section>
  );
}
