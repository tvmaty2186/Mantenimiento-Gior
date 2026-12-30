import type { ReactNode } from 'react';

/** Título de página con ayuda opcional y acciones a la derecha (abajo en celular). */
export function Encabezado({ titulo, ayuda, acciones }: { titulo: string; ayuda?: ReactNode; acciones?: ReactNode }) {
  return (
    // En el celular, todo más compacto para que el contenido empiece antes (auditoría de diseño, hallazgo 9).
    <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{titulo}</h1>
        {ayuda ? <p className="mt-1 max-w-3xl text-sm text-texto-2 sm:text-base">{ayuda}</p> : null}
      </div>
      {acciones ? <div className="flex flex-wrap gap-2 sm:gap-3">{acciones}</div> : null}
    </div>
  );
}
