'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { textos } from '../textos/es-AR';

/**
 * Hoja que sube desde abajo (doc 11 §14.5, ADR 187): en el celular, para "Filtrar y ordenar" una lista. Es un diálogo
 * modal nativo: foco atrapado, Escape la cierra y tocar el fondo oscuro también. `pie` queda fijo abajo (el botón de
 * ver los resultados), lo demás se desplaza.
 */
export function HojaInferior({
  abierta,
  titulo,
  alCerrar,
  pie,
  children,
}: {
  abierta: boolean;
  titulo: string;
  alCerrar: () => void;
  pie?: ReactNode;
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
      // Tocar afuera (el fondo es el propio <dialog>) la cierra.
      onClick={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-borde bg-fondo p-0 text-texto shadow-xl backdrop:bg-black/50 sm:m-auto sm:max-w-lg sm:rounded-lg"
    >
      {abierta ? (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-borde px-5 py-3">
            <h2 id={idTitulo} className="min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">{titulo}</h2>
            <button
              type="button"
              onClick={alCerrar}
              aria-label={textos.botones.cerrar}
              title={textos.botones.cerrar}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded text-texto-2 hover:bg-superficie hover:text-texto"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">{children}</div>
          {pie ? <div className="flex flex-wrap items-center justify-end gap-3 border-t border-borde px-5 py-3">{pie}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
