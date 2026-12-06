'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { cx } from '../../cx';
import { textos } from '../../textos/es-AR';
import { agrupar, alternar, buscar, type OpcionDesplegable } from './logica';

export interface DesplegableProps {
  /** Nombre del campo: se envía un valor por cada opción elegida (como las casillas). */
  name: string;
  opciones: OpcionDesplegable[];
  /** Ids elegidos (controlado). */
  valor: string[];
  alCambiar: (ids: string[]) => void;
  /** Opción múltiple: se eligen varias y quedan a la vista como etiquetas con ✕. */
  multiple?: boolean;
  /** Opción única que se puede dejar vacía: tocar la elegida la quita. */
  opcional?: boolean;
  /** Texto cuando no hay nada elegido. */
  textoVacio?: string;
  /** Última opción de la lista: "+ Crear …". Solo se pasa si el usuario tiene permiso para crear. */
  crear?: { texto: string; alTocar: () => void };
  disabled?: boolean;
  /** Los pone `Campo` (etiqueta, ayuda y error). */
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

/**
 * Lista desplegable con buscador, opción única o múltiple, grupos "Sugeridos" / "Otros" con el motivo de cada
 * opción, y "+ Crear …" al final (ADR 058). La lista abierta es una capa flotante que no empuja ni tapa el diseño:
 * los nombres y motivos pueden ocupar 2 líneas *dentro de la lista* (doc 11 §4.2); el valor elegido, en el campo,
 * termina en "…" si no entra.
 */
export function Desplegable({
  name,
  opciones,
  valor,
  alCambiar,
  multiple = false,
  opcional = false,
  textoVacio,
  crear,
  disabled,
  id,
  'aria-describedby': describe,
  'aria-invalid': invalido,
}: DesplegableProps) {
  const propio = useId();
  const idCampo = id ?? propio;
  const idLista = `${idCampo}-lista`;
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [activa, setActiva] = useState(0);
  const [haciaArriba, setHaciaArriba] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const entrada = useRef<HTMLInputElement>(null);

  const grupos = useMemo(() => agrupar(buscar(opciones, busqueda)), [opciones, busqueda]);
  const visibles = grupos.flatMap((g) => g.opciones);
  const elegidas = valor.map((v) => opciones.find((o) => o.id === v)).filter((o): o is OpcionDesplegable => !!o);
  // La opción "Crear" es la última posición navegable con el teclado.
  const total = visibles.length + (crear ? 1 : 0);

  const cerrar = (devolverFoco = true) => {
    setAbierto(false);
    setBusqueda('');
    if (devolverFoco) boton.current?.focus();
  };

  // Abre hacia arriba si abajo no entra y arriba hay más lugar (nunca sale de la pantalla, doc 11 §4.5).
  useLayoutEffect(() => {
    if (!abierto || !raiz.current) return;
    const r = raiz.current.getBoundingClientRect();
    const abajo = window.innerHeight - r.bottom;
    setHaciaArriba(abajo < 320 && r.top > abajo);
    entrada.current?.focus();
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) cerrar(false);
    };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  useEffect(() => setActiva(0), [busqueda]);

  useEffect(() => {
    document.getElementById(`${idLista}-${activa}`)?.scrollIntoView({ block: 'nearest' });
  }, [activa, idLista]);

  const elegir = (opcion: OpcionDesplegable) => {
    alCambiar(alternar(valor, opcion.id, multiple, opcional));
    if (!multiple) cerrar();
  };

  const tocarCrear = () => {
    cerrar(false);
    crear?.alTocar();
  };

  const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiva((a) => (total ? (a + 1) % total : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiva((a) => (total ? (a - 1 + total) % total : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activa < visibles.length) elegir(visibles[activa]!);
      else if (crear) tocarCrear();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
    } else if (e.key === 'Tab') {
      cerrar(false);
    }
  };

  const resumen = multiple
    ? elegidas.length === 0
      ? null
      : elegidas.length === 1
        ? elegidas[0]!.nombre
        : `${elegidas.length} ${textos.etiquetas.elegidas}`
    : (elegidas[0]?.nombre ?? null);

  const mostrado = resumen ?? textoVacio ?? (multiple ? textos.etiquetas.elegirVarias : textos.etiquetas.elegirUna);

  let posicion = -1;

  return (
    <div ref={raiz} className="relative flex min-w-0 flex-col gap-2">
      {valor.map((v) => (
        <input key={v} type="hidden" name={name} value={v} />
      ))}
      <button
        ref={boton}
        id={idCampo}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? idLista : undefined}
        aria-describedby={describe}
        aria-invalid={invalido}
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
        className={cx(
          'flex h-11 w-full min-w-0 items-center gap-2 rounded border border-borde-campo bg-fondo pl-3 pr-2 text-left text-base sm:h-10',
          'aria-[invalid=true]:border-2 aria-[invalid=true]:border-peligro disabled:cursor-not-allowed disabled:bg-superficie-2',
        )}
      >
        {/* Con "…" si no entra (renglones angostos, texto agrandado): el texto completo queda en el title. */}
        <span className={cx('min-w-0 flex-1 truncate', resumen ? 'text-texto' : 'text-texto-2')} title={mostrado}>
          {mostrado}
        </span>
        <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-texto-2 transition-transform', abierto && 'rotate-180')} />
      </button>

      {multiple && elegidas.length > 0 ? (
        <ul aria-label={textos.etiquetas.elegidas} className="flex flex-wrap gap-2">
          {elegidas.map((o) => (
            <li key={o.id} className="flex h-11 max-w-full items-center rounded-full bg-marca-suave pl-3 text-sm font-semibold text-texto sm:h-8">
              <span className="truncate" title={o.nombre}>{o.nombre}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => alCambiar(valor.filter((x) => x !== o.id))}
                aria-label={`${textos.botones.quitar} ${o.nombre}`}
                title={`${textos.botones.quitar} ${o.nombre}`}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-texto-2 hover:text-texto sm:size-8"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {abierto ? (
        <div
          data-flotante
          className={cx(
            'absolute inset-x-0 z-40 flex max-h-[min(24rem,70vh)] flex-col overflow-hidden rounded border border-borde bg-fondo shadow-lg',
            haciaArriba ? 'bottom-full mb-1' : 'top-11 mt-1 sm:top-10',
          )}
        >
          <div className="shrink-0 border-b border-borde p-2">
            <input
              ref={entrada}
              type="search"
              role="combobox"
              aria-label={textos.etiquetas.buscar}
              aria-expanded
              aria-controls={idLista}
              aria-autocomplete="list"
              aria-activedescendant={total ? `${idLista}-${activa}` : undefined}
              placeholder={textos.etiquetas.buscar}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={teclas}
              className="block h-11 w-full min-w-0 rounded border border-borde-campo bg-fondo px-3 text-base text-texto placeholder:text-texto-2 sm:h-10"
            />
          </div>
          <ul id={idLista} role="listbox" aria-multiselectable={multiple || undefined} aria-label={textos.etiquetas.opciones} className="min-h-0 flex-1 overflow-y-auto py-1">
            {grupos.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-texto-2">{textos.mensajes.sinOpciones}</li>
            ) : (
              grupos.map((g) => (
                <li key={g.clave ?? 'todas'} role="presentation">
                  {g.clave ? (
                    <p role="presentation" className="px-3 pb-1 pt-2 text-sm font-semibold text-texto-2">
                      {g.clave === 'sugeridos' ? textos.etiquetas.sugeridos : textos.etiquetas.otros}
                    </p>
                  ) : null}
                  <ul role="group" aria-label={g.clave ? (g.clave === 'sugeridos' ? textos.etiquetas.sugeridos : textos.etiquetas.otros) : undefined}>
                    {g.opciones.map((o) => {
                      posicion += 1;
                      const i = posicion;
                      const elegida = valor.includes(o.id);
                      return (
                        <li
                          key={o.id}
                          id={`${idLista}-${i}`}
                          role="option"
                          aria-selected={elegida}
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => elegir(o)}
                          onPointerMove={() => setActiva(i)}
                          className={cx(
                            'flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2 sm:min-h-10',
                            i === activa && 'bg-superficie',
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cx(
                              'mt-0.5 flex size-5 shrink-0 items-center justify-center border-2',
                              multiple ? 'rounded' : 'rounded-full',
                              elegida ? 'border-marca bg-marca text-sobre-marca' : 'border-borde-campo',
                            )}
                          >
                            {elegida ? <Check className="size-3.5" strokeWidth={3} /> : null}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="font-semibold [overflow-wrap:anywhere]">{o.nombre}</span>
                            {o.motivos?.length ? (
                              <span className="text-sm text-texto-2">{o.motivos.join(' · ')}</span>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))
            )}
          </ul>
          {crear ? (
            <div className="shrink-0 border-t border-borde p-1">
              <button
                type="button"
                id={`${idLista}-${visibles.length}`}
                onPointerDown={(e) => e.preventDefault()}
                onClick={tocarCrear}
                onPointerMove={() => setActiva(visibles.length)}
                className={cx(
                  'flex min-h-11 w-full items-center gap-2 whitespace-nowrap rounded px-3 font-semibold text-marca hover:bg-superficie sm:min-h-10',
                  activa === visibles.length && 'bg-superficie',
                )}
              >
                <Plus aria-hidden="true" className="size-5 shrink-0" />
                <span className="truncate">{crear.texto}</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
