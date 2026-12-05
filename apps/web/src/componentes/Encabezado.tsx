import type { ReactNode } from 'react';

/** Título de página con ayuda opcional y acciones a la derecha (abajo en celular). */
export function Encabezado({ titulo, ayuda, acciones }: { titulo: string; ayuda?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{titulo}</h1>
        {ayuda ? <p className="mt-1 max-w-3xl text-texto-2">{ayuda}</p> : null}
      </div>
      {acciones ? <div className="flex flex-wrap gap-3">{acciones}</div> : null}
    </div>
  );
}
