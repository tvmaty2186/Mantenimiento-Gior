'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, History } from 'lucide-react';
import { cx, textos } from '@gior/ui';

/**
 * Historial de una ficha (ADR 162): arranca cerrado y se abre tocando el renglón del título.
 * `resumen` es lo que no puede quedar escondido (por qué se devolvió, si falta una firma): se ve solo mientras está cerrado.
 */
export function HistorialPlegable({
  titulo,
  cantidad,
  resumen,
  prueba,
  children,
}: {
  titulo: string;
  cantidad: number;
  resumen?: ReactNode;
  prueba?: string;
  children: ReactNode;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  return (
    <section aria-labelledby={`${id}-titulo`} className="hoja flex flex-col" data-prueba={prueba}>
      <h2 className="text-lg font-semibold sm:text-xl">
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls={`${id}-lista`}
          onClick={() => setAbierto((v) => !v)}
          className="flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-[inherit] px-4 sm:gap-3 sm:px-5 py-3 text-left hover:bg-marca-suave"
        >
          <History aria-hidden="true" className="size-6 shrink-0 text-marca max-[359px]:hidden" />
          <span id={`${id}-titulo`} className="min-w-0 flex-1 [overflow-wrap:anywhere]">{titulo}</span>
          {cantidad > 0 ? <span className="numeros text-base font-semibold text-texto-2">{cantidad}</span> : null}
          <ChevronDown aria-hidden="true" className={cx('size-6 shrink-0 text-marca transition-transform motion-reduce:transition-none', abierto && 'rotate-180')} />
          <span className="sr-only">{abierto ? textos.botones.ocultarHistorial : textos.botones.verHistorial}</span>
        </button>
      </h2>
      {!abierto && resumen ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-4 sm:px-5">{resumen}</div> : null}
      <div id={`${id}-lista`} hidden={!abierto} className="border-t border-borde p-4 sm:p-5">
        {abierto ? children : null}
      </div>
    </section>
  );
}
