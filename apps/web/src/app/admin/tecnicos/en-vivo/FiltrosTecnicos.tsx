'use client';

import { useCallback, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Filter } from 'lucide-react';
import { Boton, MenuAutofiltro, cx, filtroActivo, textos, type ColumnaLogica, type FiltroColumna, type OrdenColumna } from '@gior/ui';

export interface VistaLista {
  orden: OrdenColumna[];
  filtros: Record<string, FiltroColumna>;
}
export type ColumnaLista<F> = ColumnaLogica<F> & { titulo: string; valores: string[] };

/** Ordenar y filtrar la lista de técnicos con el mismo menú que las tablas: un botón por dato. */
export function FiltrosTecnicos<F>({
  columnas,
  vista,
  alCambiar,
  alAbrir,
  visibles,
  total,
}: {
  columnas: ColumnaLista<F>[];
  vista: VistaLista;
  alCambiar: (v: VistaLista) => void;
  /** Mientras el menú está abierto la pantalla no se renueva sola. */
  alAbrir: (abierto: boolean) => void;
  visibles: number;
  total: number;
}) {
  const [abierto, setAbierto] = useState<{ id: string; ancla: HTMLElement } | null>(null);
  const cerrar = useCallback(() => {
    abierto?.ancla.focus();
    setAbierto(null);
    alAbrir(false);
  }, [abierto, alAbrir]);
  const col = columnas.find((c) => c.id === abierto?.id);
  const filtrado = Object.values(vista.filtros).some(filtroActivo);

  return (
    <div className="flex flex-col gap-1 border-b border-borde px-1 pb-2">
      <div className="flex flex-wrap gap-1.5">
        {columnas.map((c) => {
          const activo = filtroActivo(vista.filtros[c.id]);
          const dir = vista.orden.find((o) => o.id === c.id)?.dir;
          const Icono = dir === 'asc' ? ArrowUp : ArrowDown;
          return (
            <button
              key={c.id}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={abierto?.id === c.id}
              aria-label={`${textos.etiquetas.ordenarYFiltrar} ${c.titulo}${activo ? ' (filtrado)' : ''}`}
              onClick={(e) => {
                if (abierto?.id === c.id) return cerrar();
                setAbierto({ id: c.id, ancla: e.currentTarget });
                alAbrir(true);
              }}
              className={cx(
                'inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded border px-2 text-sm font-semibold sm:min-h-9',
                activo ? 'border-marca bg-marca text-sobre-marca' : 'border-borde-campo bg-fondo text-texto hover:bg-superficie',
              )}
            >
              {c.titulo}
              {dir ? <Icono aria-hidden="true" className={cx('size-4', !activo && 'text-marca')} /> : null}
              {activo ? <Filter aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
            </button>
          );
        })}
      </div>
      {filtrado ? (
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <p className="numeros text-sm text-texto-2" aria-live="polite">
            {textos.etiquetas.mostrandoDe.replace('{n}', String(visibles)).replace('{total}', String(total))}
          </p>
          <Boton variante="terciario" tamano="compacto" onClick={() => alCambiar({ ...vista, filtros: {} })}>
            {textos.botones.borrarFiltros}
          </Boton>
        </div>
      ) : null}
      {abierto && col ? (
        <MenuAutofiltro
          key={col.id}
          col={col}
          ancla={abierto.ancla}
          valores={col.valores}
          filtro={vista.filtros[col.id]}
          ordenable
          dir={vista.orden.find((o) => o.id === col.id)?.dir}
          alCerrar={cerrar}
          alFijarOrden={(dir) => alCambiar({ ...vista, orden: dir ? [{ id: col.id, dir }] : [] })}
          alFiltrar={(f) => {
            const { [col.id]: _anterior, ...resto } = vista.filtros;
            alCambiar({ ...vista, filtros: f ? { ...resto, [col.id]: f } : resto });
          }}
        />
      ) : null}
    </div>
  );
}
