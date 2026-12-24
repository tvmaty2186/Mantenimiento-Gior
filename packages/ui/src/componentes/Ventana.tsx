'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cx } from '../cx';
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
  ancha = false,
  cabecera,
  children,
}: {
  abierta: boolean;
  titulo: string;
  alCerrar: () => void;
  /** Para fichas: ocupa hasta 60rem. */
  ancha?: boolean;
  /** Franja de color arriba, con el dibujo y los datos cortos al lado del título. */
  cabecera?: { antes?: ReactNode; abajo?: ReactNode };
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
      className={cx(
        ancha ? 'w-[min(60rem,calc(100vw-2rem))]' : 'w-[min(32rem,calc(100vw-2rem))]',
        'm-auto max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border border-borde bg-fondo p-0 text-texto shadow-xl backdrop:bg-black/50',
      )}
    >
      {abierta ? (
        <div className="flex flex-col gap-4 p-5">
          <div className={cx('flex justify-between gap-3', cabecera ? '-mx-5 -mt-5 items-center bg-marca px-5 py-4 text-sobre-marca' : 'items-start')}>
            <div className="flex min-w-0 items-center gap-4">
              {cabecera?.antes}
              <div className="min-w-0">
                <h2 id={idTitulo} className="min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">{titulo}</h2>
                {cabecera?.abajo}
              </div>
            </div>
            <button
              type="button"
              onClick={alCerrar}
              aria-label={textos.botones.cerrar}
              title={textos.botones.cerrar}
              className={cx(
                '-m-2 flex size-11 shrink-0 items-center justify-center rounded',
                cabecera ? 'text-sobre-marca hover:bg-marca-hover' : 'text-texto-2 hover:bg-superficie hover:text-texto',
              )}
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
