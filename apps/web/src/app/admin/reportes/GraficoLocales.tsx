import { textos } from '@gior/ui';
import type { FilaReporteLocal } from '@/lib/reportes';

/** Cuántos locales se dibujan; los demás están en la tabla "Por local". */
const MAXIMO = 12;

const n = (v: number) => v.toLocaleString('es-AR');

/**
 * Barras por local (ADR 187, auditoría hallazgo 19), sin librería: barras de CSS. Barra entera = OT creadas; la parte
 * oscura, las que ya están para validar o validadas. Cada barra tiene su texto (lectores de pantalla) y los números a la
 * vista; la tabla "Por local" de abajo tiene todo el detalle. Se imprime igual.
 */
export function GraficoLocales({ filas }: { filas: FilaReporteLocal[] }) {
  const orden = [...filas].filter((f) => f.creadas > 0).sort((a, b) => b.creadas - a.creadas || a.local.localeCompare(b.local, 'es'));
  const dibujadas = orden.slice(0, MAXIMO);
  const maximo = Math.max(1, ...dibujadas.map((f) => f.creadas));
  return (
    <figure aria-labelledby="grafico-locales" className="hoja flex flex-col gap-4 p-4 sm:p-5 break-inside-avoid-page">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="grafico-locales" className="text-xl font-semibold">{textos.oficina.graficoPorLocal}</h2>
        <p aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-2"><span className="size-3 rounded-sm bg-marca" />{textos.oficina.leyendaTerminadas}</span>
          <span className="inline-flex items-center gap-2"><span className="size-3 rounded-sm bg-marca-suave ring-1 ring-marca" />{textos.oficina.leyendaResto}</span>
        </p>
      </div>
      {dibujadas.length === 0 ? (
        <p className="text-texto-2">{textos.oficina.graficoVacio}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {dibujadas.map((f) => {
            const total = (f.creadas / maximo) * 100;
            const hechas = f.creadas ? (Math.min(f.terminadas, f.creadas) / f.creadas) * 100 : 0;
            const alt = textos.oficina.graficoFila.replace('{local}', f.local).replace('{creadas}', n(f.creadas)).replace('{terminadas}', n(f.terminadas));
            return (
              <li key={f.id} className="grid grid-cols-1 gap-1 sm:grid-cols-[minmax(8rem,16rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
                <span className="sr-only">{alt}</span>
                <span aria-hidden="true" className="truncate font-semibold" title={f.local}>{f.local}</span>
                <span aria-hidden="true" className="flex items-center gap-3">
                  <span className="relative h-6 min-w-1 rounded-sm bg-marca-suave ring-1 ring-inset ring-marca" style={{ width: `${total}%` }}>
                    <span className="absolute inset-y-0 left-0 rounded-l-sm bg-marca" style={{ width: `${hechas}%` }} />
                  </span>
                  <span className="numeros shrink-0 whitespace-nowrap text-sm font-semibold">{`${n(f.terminadas)} / ${n(f.creadas)}`}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <figcaption className="flex flex-col gap-1 text-sm text-texto-2">
        {orden.length > MAXIMO ? <span className="text-texto">{textos.oficina.graficoMas.replace('{n}', n(orden.length - MAXIMO))}</span> : null}
        <span>{textos.oficina.graficoPorLocalAyuda}</span>
      </figcaption>
    </figure>
  );
}
