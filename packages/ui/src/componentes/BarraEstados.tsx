import { Check } from 'lucide-react';
import { cx } from '../cx';

export interface PasoEstado {
  id: string;
  /** Texto del estado: ≤ 16 caracteres (doc 11). */
  texto: string;
}

/**
 * Barra de estados al estilo Odoo: los pasos del flujo en flechas, con el actual resaltado.
 * Los pasos ya hechos llevan un tilde (no se depende solo del color). En celular muestra solo
 * el paso actual con "Paso n de m" para no amontonar.
 */
export function BarraEstados({ pasos, actual, etiqueta }: { pasos: PasoEstado[]; actual: string; etiqueta: string }) {
  const indice = pasos.findIndex((p) => p.id === actual);
  const pasoActual = pasos[indice];
  return (
    <nav aria-label={etiqueta}>
      {pasoActual ? (
        <p className="text-sm text-texto-2 sm:hidden">
          Paso {indice + 1} de {pasos.length}:{' '}
          <strong className="font-semibold text-marca">{pasoActual.texto}</strong>
        </p>
      ) : null}
      <ol className="hidden flex-wrap gap-y-1 sm:flex">
        {pasos.map((p, i) => {
          const hecho = indice >= 0 && i < indice;
          const esActual = i === indice;
          return (
            <li
              key={p.id}
              aria-current={esActual ? 'step' : undefined}
              className={cx(
                'flex h-9 items-center gap-1.5 whitespace-nowrap pl-6 pr-4 text-sm first:rounded-l first:pl-4',
                '[clip-path:polygon(0_0,calc(100%-12px)_0,100%_50%,calc(100%-12px)_100%,0_100%,12px_50%)]',
                'first:[clip-path:polygon(0_0,calc(100%-12px)_0,100%_50%,calc(100%-12px)_100%,0_100%)]',
                '-ml-2 first:ml-0',
                esActual ? 'bg-marca font-semibold text-sobre-marca' : 'bg-superficie-2 text-texto-2',
              )}
            >
              {hecho ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
              {p.texto}
              {hecho ? <span className="sr-only"> (hecho)</span> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
