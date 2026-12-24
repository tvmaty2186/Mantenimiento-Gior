'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Pencil, Plus, X } from 'lucide-react';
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
  /** `alTocar` recibe lo escrito en Buscar, para usarlo como nombre de lo nuevo. */
  crear?: { texto: string; alTocar: (buscado: string) => void };
  /**
   * Lápiz y tacho en cada opción (ADR 091): editar o eliminar sin salir. Solo se pasa si el usuario puede.
   * Con el teclado: F2 edita la opción marcada.
   */
  /** Lápiz en cada opción para editarla. Borrar NO se hace desde una lista (un toque sin querer borraba un local o un técnico). */
  gestionar?: { editar: (opcion: OpcionDesplegable) => void };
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
  gestionar,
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
  const [nombreCampo, setNombreCampo] = useState('');
  const [activa, setActiva] = useState(0);
  const [haciaArriba, setHaciaArriba] = useState(false);
  const [altoMaximo, setAltoMaximo] = useState<number | undefined>(undefined);
  const [verElegidas, setVerElegidas] = useState(false);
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

  // La lista nunca sale de la pantalla ni queda bajo una barra fija (doc 11 §4.5): se abre del lado con más lugar y
  // se achica a ese lugar. Si no hay lugar de ningún lado (letra grande, celular), primero centra el campo.
  useLayoutEffect(() => {
    if (!abierto || !boton.current) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const lugar = () => {
      const r = boton.current!.getBoundingClientRect();
      return { abajo: window.innerHeight - r.bottom - 8, arriba: r.top - bordeBarrasFijas() - 8 };
    };
    const medir = () => {
      if (!boton.current) return;
      const deseado = Math.min(24 * rem, window.innerHeight * 0.7);
      const { abajo, arriba } = lugar();
      const arribaMejor = abajo < deseado && arriba > abajo;
      setHaciaArriba(arribaMejor);
      setAltoMaximo(Math.max(Math.min(deseado, arribaMejor ? arriba : abajo), 6 * rem));
    };
    const { abajo, arriba } = lugar();
    if (Math.max(abajo, arriba) < Math.min(24 * rem, window.innerHeight * 0.7, 14 * rem)) boton.current.scrollIntoView({ block: 'center' });
    medir();
    // En pantallas táctiles no se abre el teclado solo (tapaba la mitad de la lista). Sin desplazar la página.
    if (window.matchMedia('(pointer: fine)').matches) entrada.current?.focus({ preventScroll: true });
    window.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    return () => {
      window.removeEventListener('scroll', medir);
      window.removeEventListener('resize', medir);
    };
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

  // Múltiple (ADR 122): "Seleccionar todos" suma todas las opciones a la vista (las que deja el buscador);
  // si ya están todas, el mismo botón dice "Quitar todos" y las saca.
  const todasElegidas = visibles.length > 0 && visibles.every((o) => valor.includes(o.id));
  const elegirTodas = () => {
    const ids = visibles.map((o) => o.id);
    alCambiar(todasElegidas ? valor.filter((v) => !ids.includes(v)) : [...valor, ...ids.filter((v) => !valor.includes(v))]);
  };

  const tocarCrear = () => {
    const buscado = busqueda.trim();
    cerrar(false);
    crear?.alTocar(buscado);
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
    } else if (gestionar && activa < visibles.length && e.key === 'F2') {
      e.preventDefault();
      const o = visibles[activa]!;
      cerrar(false);
      gestionar.editar(o);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
    } else if (e.key === 'Tab') {
      cerrar(false);
    }
  };

  // En múltiple el campo dice cuántas hay ("Todos (66)" si están todas); los nombres van en las etiquetas de abajo.
  const todas = elegidas.length > 1 && elegidas.length === opciones.length;
  const resumen = multiple
    ? elegidas.length === 0
      ? null
      : todas
        ? `${textos.etiquetas.todos} (${elegidas.length})`
        : `${textos.etiquetas.elegiste} ${elegidas.length}`
    : (elegidas[0]?.nombre ?? null);
  // ADR 126: con muchas elegidas, las etiquetas llenaban la pantalla. Se ven las primeras y "+N más"; al tocarlo,
  // todas en un cuadro de alto fijo con desplazamiento, y "Ver menos".
  const muchas = elegidas.length > MAX_ETIQUETAS;
  const aLaVista = muchas && !verElegidas ? elegidas.slice(0, MAX_ETIQUETAS - 1) : elegidas;
  const vaciable = !multiple && opcional && elegidas.length > 0 && !disabled;
  const soloOtros = grupos.length > 0 && grupos[0]!.clave === 'otros';

  const mostrado = resumen ?? textoVacio ?? (multiple ? textos.etiquetas.elegirVarias : textos.etiquetas.elegirUna);

  let posicion = -1;

  return (
    <div ref={raiz} className="relative flex min-w-0 flex-col gap-2">
      {valor.map((v) => (
        <input key={v} type="hidden" name={name} value={v} />
      ))}
      <div className="flex min-w-0 items-center gap-1">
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
          onClick={() => {
            if (abierto) return cerrar();
            // El buscador se anuncia "Buscar en <campo>" (prueba con usuario inexperto).
            setNombreCampo(boton.current?.labels?.[0]?.textContent?.trim() ?? '');
            setAbierto(true);
          }}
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
        {vaciable ? (
          <button
            type="button"
            onClick={() => alCambiar([])}
            aria-label={`${textos.botones.quitar} ${elegidas[0]!.nombre}`}
            title={`${textos.botones.quitar} ${elegidas[0]!.nombre}`}
            className="flex size-11 shrink-0 items-center justify-center rounded text-texto-2 hover:bg-superficie hover:text-texto sm:size-10"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </div>

      {multiple && elegidas.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-2">
          <ul
            aria-label={textos.etiquetas.elegidas}
            className={cx('flex flex-wrap gap-2', muchas && verElegidas && 'max-h-48 overflow-y-auto rounded border border-borde p-2')}
          >
            {aLaVista.map((o) => (
              <li key={o.id} className="flex h-11 max-w-full items-center rounded-full bg-marca-suave pl-3 text-sm font-semibold text-texto sm:h-8">
                <span className="truncate" title={o.nombre}>
                  {o.nombre}
                </span>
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
            {muchas && !verElegidas ? (
              <li className="flex">
                <button
                  type="button"
                  data-ver-elegidas
                  aria-expanded={false}
                  onClick={() => setVerElegidas(true)}
                  className="flex h-11 items-center whitespace-nowrap rounded-full border border-borde px-3 text-sm font-semibold text-marca hover:bg-superficie sm:h-8"
                >
                  {textos.botones.nMas.replace('{n}', String(elegidas.length - aLaVista.length))}
                </button>
              </li>
            ) : null}
          </ul>
          {muchas && verElegidas ? (
            <button
              type="button"
              data-ver-elegidas
              aria-expanded
              onClick={() => setVerElegidas(false)}
              className="flex min-h-11 items-center self-start whitespace-nowrap rounded px-2 text-sm font-semibold text-marca hover:bg-superficie sm:min-h-8"
            >
              {textos.botones.verMenos}
            </button>
          ) : null}
        </div>
      ) : null}

      {abierto ? (
        <div
          data-flotante
          style={altoMaximo ? { maxHeight: altoMaximo } : undefined}
          className={cx(
            'absolute inset-x-0 z-40 flex flex-col overflow-hidden rounded border border-borde bg-fondo shadow-lg',
            haciaArriba ? 'bottom-full mb-1' : 'top-11 mt-1 sm:top-10',
          )}
        >
          <div className="shrink-0 border-b border-borde p-2">
            <input
              ref={entrada}
              type="search"
              role="combobox"
              aria-label={nombreCampo ? `${textos.etiquetas.buscarEn} ${nombreCampo}` : textos.etiquetas.buscar}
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
            {multiple && visibles.length > 1 ? (
              <button
                type="button"
                data-todos
                onPointerDown={(e) => e.preventDefault()}
                onClick={elegirTodas}
                className="mt-2 flex min-h-11 items-center gap-2 whitespace-nowrap rounded px-2 font-semibold text-marca hover:bg-superficie sm:min-h-10"
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'flex size-5 shrink-0 items-center justify-center rounded border-2',
                    todasElegidas ? 'border-marca bg-marca text-sobre-marca' : 'border-borde-campo',
                  )}
                >
                  {todasElegidas ? <Check className="size-3.5" strokeWidth={3} /> : null}
                </span>
                {todasElegidas ? textos.botones.quitarTodos : textos.botones.seleccionarTodos}
              </button>
            ) : null}
          </div>
          <ul
            id={idLista}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            aria-label={textos.etiquetas.opciones}
            className="min-h-0 flex-1 overflow-y-auto py-1"
          >
            {grupos.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-texto-2">
                {textos.mensajes.sinOpciones}
              </li>
            ) : (
              <>
                {soloOtros ? (
                  <li role="presentation" className="px-3 pb-1 pt-2 text-sm text-texto-2">
                    <span className="font-semibold">{textos.etiquetas.sugeridos}:</span> {textos.mensajes.nadieSugerido}
                  </li>
                ) : null}
                {grupos.map((g) => (
                  <li key={g.clave ?? 'todas'} role="presentation">
                    {g.clave ? (
                      <p role="presentation" className="px-3 pb-1 pt-2 text-sm font-semibold text-texto-2">
                        {g.clave === 'sugeridos' ? textos.etiquetas.sugeridos : textos.etiquetas.otros}
                      </p>
                    ) : null}
                    <ul
                      role="group"
                      aria-label={g.clave ? (g.clave === 'sugeridos' ? textos.etiquetas.sugeridos : textos.etiquetas.otros) : undefined}
                    >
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
                            className={cx('flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2 sm:min-h-10', i === activa && 'bg-superficie')}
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
                            {o.imagen ? (
                              <img src={o.imagen} alt="" loading="lazy" className="size-11 shrink-0 rounded border border-borde bg-superficie object-cover" />
                            ) : null}
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="font-semibold [overflow-wrap:anywhere]">{o.nombre}</span>
                              {o.motivos?.length ? <span className="text-sm text-texto-2">{o.motivos.join(' · ')}</span> : null}
                            </span>
                            {gestionar ? (
                              // Fuera del árbol accesible (una opción no puede tener botones adentro): el teclado usa F2.
                              <span aria-hidden="true" className="-my-2 -mr-2 flex shrink-0">
                                {([['editar', Pencil, textos.botones.editar]] as const).map(([accion, Icono, texto]) => (
                                  <span
                                    key={accion}
                                    data-gestion={accion}
                                    title={`${texto} ${o.nombre}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      cerrar(false);
                                      gestionar[accion](o);
                                    }}
                                    className="flex size-11 items-center justify-center rounded text-texto-2 hover:bg-superficie-2 hover:text-marca sm:size-10"
                                  >
                                    <Icono className="size-4" />
                                  </span>
                                ))}
                              </span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </>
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

/** Más de estas elegidas: se ven las primeras y "+N más" (ADR 126). */
const MAX_ETIQUETAS = 5;

/** Borde inferior de las barras fijas de arriba (`data-barra-fija`), para que la lista no quede debajo. */
function bordeBarrasFijas(): number {
  let borde = 0;
  document.querySelectorAll<HTMLElement>('[data-barra-fija]').forEach((el) => {
    const pos = getComputedStyle(el).position;
    const r = el.getBoundingClientRect();
    if ((pos === 'sticky' || pos === 'fixed') && r.top <= 1) borde = Math.max(borde, r.bottom);
  });
  return borde;
}
