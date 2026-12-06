'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { textos } from '../textos/es-AR';

/**
 * Ventana chica encima de la pantalla (diálogo modal nativo): foco atrapado, Escape cierra y se ve el fondo oscurecido.
 * Va FUERA del `<form>` de la página (como hermano), así puede tener su propio formulario adentro
 * (ej.: "Nueva especialidad" desde la ficha del técnico, ADR 058) sin perder lo que ya se cargó.
 */
export function Ventana({
  abierta,
  titulo,
  alCerrar,
  children,
}: {
  abierta: boolean;
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border border-borde bg-fondo p-0 text-texto shadow-xl backdrop:bg-black/50"
    >
      {abierta ? (
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id={idTitulo} className="min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">{titulo}</h2>
            <button
              type="button"
              onClick={alCerrar}
              aria-label={textos.botones.cerrar}
              title={textos.botones.cerrar}
              className="-m-2 flex size-11 shrink-0 items-center justify-center rounded text-texto-2 hover:bg-superficie hover:text-texto"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
