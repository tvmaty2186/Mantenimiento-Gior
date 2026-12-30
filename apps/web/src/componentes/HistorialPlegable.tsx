'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, History } from 'lucide-react';
import { cx, textos } from '@gior/ui';

/**
 * Historial de una ficha (ADR 162): arranca cerrado y se abre tocando el renglón del título.
 * `resumen` es lo que no puede quedar escondido (por qué se devolvió, si falta una firma): se ve solo mientras está cerrado.
 * `abiertoAlInicio` (ADR 184): donde el historial es lo que se viene a buscar (herramienta, artículo, quién usó el vehículo)
 * arranca abierto y muestra los últimos 5 renglones de la lista (`ol`/`ul`), con "Ver todo (N)".
 */
const LIMITE = 5;

export function HistorialPlegable({
  titulo,
  cantidad,
  resumen,
  prueba,
  abiertoAlInicio = false,
  children,
}: {
  titulo: string;
  cantidad: number;
  resumen?: ReactNode;
  prueba?: string;
  abiertoAlInicio?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const [todo, setTodo] = useState(false);
  const corta = abiertoAlInicio && !todo && cantidad > LIMITE;
  return (
    <section aria-labelledby={`${id}-titulo`} className="hoja flex flex-col" data-prueba={prueba}>
      {/* El toque vale en todo el renglón (after), pero el título es texto común: con letra grande puede ir en dos líneas. */}
      <div className="relative flex min-h-14 items-center gap-2 rounded-[inherit] px-4 py-3 hover:bg-marca-suave sm:gap-3 sm:px-5">
        <History aria-hidden="true" className="size-6 shrink-0 text-marca" />
        <h2 id={`${id}-titulo`} className="min-w-0 flex-1 text-lg font-semibold [overflow-wrap:anywhere] sm:text-xl">{titulo}</h2>
        {cantidad > 0 ? <span className="numeros font-semibold text-texto-2">{cantidad}</span> : null}
        <button
          type="button"
          aria-label={titulo}
          aria-expanded={abierto}
          aria-controls={`${id}-lista`}
          onClick={() => setAbierto((v) => !v)}
          className="-mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-marca after:absolute after:inset-0"
        >
          <ChevronDown aria-hidden="true" className={cx('size-6 transition-transform motion-reduce:transition-none', abierto && 'rotate-180')} />
        </button>
      </div>
      {!abierto && resumen ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-4 sm:px-5">{resumen}</div> : null}
      <div
        id={`${id}-lista`}
        hidden={!abierto}
        className={cx('border-t border-borde p-4 sm:p-5', corta && '[&_ol>li:nth-child(n+6)]:hidden [&_ul>li:nth-child(n+6)]:hidden')}
      >
        {abierto ? children : null}
        {abierto && abiertoAlInicio && cantidad > LIMITE ? (
          <button
            type="button"
            onClick={() => setTodo((v) => !v)}
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4"
          >
            {todo ? textos.oficina.verMenos : textos.oficina.verTodo.replace('{n}', String(cantidad))}
          </button>
        ) : null}
      </div>
    </section>
  );
}
