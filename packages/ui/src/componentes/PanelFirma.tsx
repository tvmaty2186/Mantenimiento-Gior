'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { LIENZO_FIRMA, aLienzo, cantidadPuntos, trazosAPath, type Trazos } from '@gior/shared';
import { Boton } from './Boton';
import { cx } from '../cx';

/**
 * Recuadro para firmar con el dedo, el lápiz o el mouse (ADR 023). Guarda los trazos en un campo oculto
 * (`name`) como JSON en el lienzo fijo de 600 × 200. No reemplaza la firma escrita: la pantalla que lo usa
 * ofrece también "firmar con el nombre" para quien no puede dibujar.
 */
export function PanelFirma({
  name,
  etiqueta,
  textoBorrar,
  error,
  deshabilitado = false,
  grande = false,
}: {
  name: string;
  /** Nombre accesible del recuadro (ej.: "Firma del encargado"). */
  etiqueta: string;
  textoBorrar: string;
  error?: string;
  deshabilitado?: boolean;
  /**
   * Recuadro alto (~200 px) a todo el ancho, para firmar con el dedo en el celular (portal, ADR 181). Los trazos se
   * siguen guardando en el lienzo de 600 × 200: el recuadro se estira y la línea mantiene su grosor.
   */
  grande?: boolean;
}) {
  const [trazos, setTrazos] = useState<Trazos>([]);
  const dibujando = useRef(false);
  const svg = useRef<SVGSVGElement>(null);

  const punto = (e: PointerEvent<SVGSVGElement>) => {
    const r = svg.current!.getBoundingClientRect();
    return aLienzo(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  };
  const empezar = (e: PointerEvent<SVGSVGElement>) => {
    if (deshabilitado) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dibujando.current = true;
    setTrazos((t) => (t.length >= 60 ? t : [...t, [punto(e)]]));
  };
  const mover = (e: PointerEvent<SVGSVGElement>) => {
    if (!dibujando.current) return;
    const p = punto(e);
    setTrazos((t) => {
      const ultimo = t[t.length - 1];
      if (!ultimo || ultimo.length >= 2000 || cantidadPuntos(t) >= 6000) return t;
      const previo = ultimo[ultimo.length - 1]!;
      if (previo[0] === p[0] && previo[1] === p[1]) return t;
      return [...t.slice(0, -1), [...ultimo, p]];
    });
  };
  const terminar = () => {
    dibujando.current = false;
  };

  const idError = `${name}-error`;
  return (
    <div className="flex flex-col gap-2">
      <svg
        ref={svg}
        role="img"
        aria-label={etiqueta}
        aria-describedby={error ? idError : undefined}
        viewBox={`0 0 ${LIENZO_FIRMA.ancho} ${LIENZO_FIRMA.alto}`}
        preserveAspectRatio={grande ? 'none' : undefined}
        tabIndex={grande ? -1 : undefined}
        className={cx(
          'w-full touch-none select-none rounded border-2 border-dashed bg-fondo',
          grande ? 'h-52 sm:h-56' : 'aspect-[3/1] max-w-xl',
          error ? 'border-peligro' : 'border-borde-campo',
          deshabilitado ? 'opacity-50' : 'cursor-crosshair',
        )}
        onPointerDown={empezar}
        onPointerMove={mover}
        onPointerUp={terminar}
        onPointerCancel={terminar}
      >
        <line x1="30" y1="160" x2="570" y2="160" className="stroke-borde" strokeWidth="2" vectorEffect={grande ? 'non-scaling-stroke' : undefined} />
        <path
          d={trazosAPath(trazos)}
          fill="none"
          className="stroke-texto"
          strokeWidth={grande ? 3 : 4}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect={grande ? 'non-scaling-stroke' : undefined}
        />
      </svg>
      <input type="hidden" name={name} value={trazos.length ? JSON.stringify(trazos) : ''} />
      {error ? (
        <p id={idError} role="alert" data-error-campo="" className="text-sm font-semibold text-peligro">
          {error}
        </p>
      ) : null}
      <div>
        <Boton
          type="button"
          variante="secundario"
          tamano="compacto"
          icono={<Eraser className="size-5" />}
          onClick={() => setTrazos([])}
          disabled={deshabilitado || trazos.length === 0}
        >
          {textoBorrar}
        </Boton>
      </div>
    </div>
  );
}

/** Muestra una firma guardada (solo lectura). */
export function VerFirma({ trazos, etiqueta }: { trazos: Trazos; etiqueta: string }) {
  return (
    <svg
      role="img"
      aria-label={etiqueta}
      viewBox={`0 0 ${LIENZO_FIRMA.ancho} ${LIENZO_FIRMA.alto}`}
      className="aspect-[3/1] w-full max-w-sm rounded border border-borde bg-fondo"
    >
      <path d={trazosAPath(trazos)} fill="none" className="stroke-texto" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
