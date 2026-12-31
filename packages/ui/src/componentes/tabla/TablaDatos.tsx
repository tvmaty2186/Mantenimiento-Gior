'use client';

import { coincideTexto } from '@gior/shared';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as KeyboardEventReact,
  type PointerEvent as PointerEventReact,
  type ReactNode,
} from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Eye, EyeOff, Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { cx } from '../../cx';
import { textos } from '../../textos/es-AR';
import { Boton } from '../Boton';
import { Casilla } from '../Campo';
import { HojaInferior } from '../HojaInferior';
import { Desplegable } from '../desplegable/Desplegable';
import {
  adaptarPreferencias,
  alternarOrden,
  anchoAutomatico,
  anchoMinimo,
  buscarFilas,
  filtrar,
  filtroActivo,
  LIMITES_ANCHO,
  ordenar,
  textoDe,
  valoresDistintos,
  VACIAS,
  type ColumnaLogica,
  type FiltroColumna,
  type OrdenColumna,
  type PreferenciasTabla,
  type TipoColumna,
  columnasVisibles,
} from './logica';

export interface Columna<F> extends ColumnaLogica<F> {
  /** Título en una línea, ≤ 32 caracteres. */
  titulo: string;
  /** Contenido personalizado de la celda (por defecto, el texto). */
  celda?: (fila: F) => ReactNode;
  /** Ancho de referencia para la medición automática cuando la celda no es texto (p. ej. un selector). */
  anchoContenido?: number;
  anchoMin?: number;
  anchoMax?: number;
  /** Fija la columna a la izquierda al desplazarse horizontalmente (solo la primera). */
  fija?: boolean;
  /** Dato de segunda línea: queda guardado hasta tocar "Ver más columnas" (ADR 158). */
  secundaria?: boolean;
  ordenable?: boolean;
  filtrable?: boolean;
  alinear?: 'izquierda' | 'derecha' | 'centro';
}

export interface TablaDatosProps<F> {
  /** Nombre accesible de la tabla. */
  etiqueta: string;
  columnas: readonly Columna<F>[];
  filas: readonly F[];
  idFila: (fila: F) => string;
  preferencias?: PreferenciasTabla | undefined;
  /** Se llama (con demora) cada vez que el usuario cambia la vista: se guarda en sus preferencias. */
  alCambiarPreferencias?: (p: PreferenciasTabla) => void;
  /** Clases por fila (p. ej. resaltar filas modificadas). */
  claseFila?: (fila: F) => string | undefined;
  /** Clic derecho sobre una fila (ADR 154): abre el menú de la pantalla en vez del del navegador. */
  alMenuFila?: (fila: F, punto: { x: number; y: number }) => void;
  /** Filas de agrupación: se muestra un subtítulo cuando cambia el valor (solo sin orden manual). */
  grupo?: (fila: F) => string;
  densidad?: 'comoda' | 'compacta';
  alturaMaxima?: string;
  /**
   * Lo inactivo / dado de baja (ADR 103): se muestra en gris y queda oculto hasta tocar "Ver inactivos".
   * Así un equipo de baja no parece "Operativo" ni un artículo inactivo "Sin stock".
   */
  inactiva?: (fila: F) => boolean;
  /** Sin el buscador de arriba (listas muy cortas). */
  sinBuscador?: boolean;
  /**
   * Cuántas filas se dibujan de entrada (ADR 184). Con más, al final aparece "Mostrar N más" y "Mostrar todas": con
   * cientos de equipos la página no se traba. La búsqueda y los filtros siempre recorren todas.
   */
  porPagina?: number;
}

/** En pantallas angostas (celular) la tabla se dibuja como tarjetas (informe de prueba del 15/12). */
const CONSULTA_ANGOSTA = '(max-width: 639px)';
function useAngosto() {
  return useSyncExternalStore(
    (avisar) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const m = window.matchMedia(CONSULTA_ANGOSTA);
      m.addEventListener('change', avisar);
      return () => m.removeEventListener('change', avisar);
    },
    () => (typeof window !== 'undefined' && !!window.matchMedia ? window.matchMedia(CONSULTA_ANGOSTA).matches : false),
    () => false,
  );
}

const ALINEAR = { izquierda: 'text-left', derecha: 'text-right', centro: 'text-center' } as const;
const DEMORA_GUARDADO_MS = 400;

function alineacionPorTipo(tipo: TipoColumna | undefined): 'izquierda' | 'derecha' | 'centro' {
  return tipo === 'numero' ? 'derecha' : tipo === 'estado' || tipo === 'si_no' ? 'centro' : 'izquierda';
}

/** Mide texto con la misma fuente que la tabla (para el ancho automático). */
function crearMedidor(elemento: HTMLElement | null) {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const ctx = canvas?.getContext('2d') ?? null;
  const estilo = elemento ? getComputedStyle(elemento) : null;
  const fuenteBase = estilo ? `${estilo.fontSize} ${estilo.fontFamily}` : '16px sans-serif';
  return (texto: string, negrita = false) => {
    if (!ctx) return texto.length * 9;
    ctx.font = `${negrita ? '600 ' : ''}${fuenteBase}`;
    return ctx.measureText(texto).width;
  };
}

/**
 * Tabla del sistema (doc 11 §14): ordenar y autofiltro en cada título, ancho automático y
 * ajustable (arrastrar o doble clic), encabezado y primera columna fijos, preferencias guardadas.
 */
export function TablaDatos<F>({
  etiqueta,
  columnas,
  filas,
  idFila,
  preferencias,
  alCambiarPreferencias,
  claseFila,
  alMenuFila,
  grupo,
  densidad = 'comoda',
  alturaMaxima = '70vh',
  inactiva,
  sinBuscador = false,
  porPagina,
}: TablaDatosProps<F>) {
  const angosto = useAngosto();
  const [busqueda, setBusqueda] = useState('');
  const idsColumnas = useMemo(() => columnas.map((c) => c.id), [columnas]);
  const [prefs, setPrefs] = useState<PreferenciasTabla>(() => adaptarPreferencias(preferencias, idsColumnas));
  const [anchosAuto, setAnchosAuto] = useState<Record<string, number>>({});
  const [anchosTitulo, setAnchosTitulo] = useState<Record<string, number>>({});
  const [escala, setEscala] = useState(1);
  const [filtroAbierto, setFiltroAbierto] = useState<string | null>(null);
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const tablaRef = useRef<HTMLTableElement>(null);
  const primerRender = useRef(true);

  // Guardado automático de preferencias (con demora para no guardar en cada movimiento).
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    if (!alCambiarPreferencias) return;
    const t = setTimeout(() => alCambiarPreferencias(prefs), DEMORA_GUARDADO_MS);
    return () => clearTimeout(t);
  }, [prefs, alCambiarPreferencias]);

  // Ancho automático según contenido (se recalcula si cambian columnas o datos).
  const calcularAnchos = useCallback(() => {
    const medir = crearMedidor(tablaRef.current);
    // Letra agrandada por la persona: los íconos y rellenos (en rem) crecen en la misma proporción.
    const esc = typeof document !== 'undefined' ? parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1 : 1;
    const muestra = filas.slice(0, 200);
    const auto: Record<string, number> = {};
    const titulos: Record<string, number> = {};
    for (const col of columnas) {
      const anchoTitulo = medir(col.titulo, true);
      titulos[col.id] = anchoTitulo;
      const contenido = col.anchoContenido !== undefined
        ? [col.anchoContenido * esc]
        : muestra.map((f) => medir(textoDe(col, f)));
      auto[col.id] = anchoAutomatico({
        anchoTitulo,
        anchosContenido: contenido,
        tipo: col.tipo ?? 'texto',
        min: col.anchoMin,
        max: col.anchoMax,
        escala: esc,
      });
    }
    setAnchosAuto(auto);
    setAnchosTitulo(titulos);
    setEscala(esc);
  }, [columnas, filas]);

  useLayoutEffect(() => {
    calcularAnchos();
    // Recalcular cuando la fuente termina de cargar.
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(calcularAnchos);
    }
  }, [calcularAnchos]);

  // Un ancho guardado nunca deja el título amontonado (por ejemplo, si después se agrandó la letra).
  const anchoDe = (col: Columna<F>) => {
    const base = prefs.anchos?.[col.id] ?? anchosAuto[col.id] ?? col.anchoMin ?? LIMITES_ANCHO[col.tipo ?? 'texto'].min;
    const titulo = anchosTitulo[col.id];
    return titulo === undefined ? base : Math.max(base, anchoMinimo(titulo, col.anchoMin, escala));
  };

  const orden = useMemo(() => prefs.orden ?? [], [prefs.orden]);
  const filtros = useMemo(() => prefs.filtros ?? {}, [prefs.filtros]);
  const verInactivos = prefs.verInactivos ?? false;
  const cantidadInactivas = useMemo(() => (inactiva ? filas.filter(inactiva).length : 0), [filas, inactiva]);
  const filasBase = useMemo(
    () => (inactiva && !verInactivos ? filas.filter((f) => !inactiva(f)) : filas),
    [filas, inactiva, verInactivos],
  );
  const filasVisibles = useMemo(
    () => ordenar(filtrar(buscarFilas(filasBase, columnas, busqueda), columnas, filtros), columnas, orden),
    [filasBase, columnas, filtros, orden, busqueda],
  );
  const filtrosActivos = Object.entries(filtros).filter(([, f]) => filtroActivo(f));
  // De a partes (ADR 184): en el celular, menos (cada tarjeta es alta). Al buscar o filtrar se vuelve al principio.
  const pagina = porPagina ?? (angosto ? 50 : 200);
  const [limite, setLimite] = useState<number | null>(pagina);
  const claveVista = `${busqueda}|${JSON.stringify(filtros)}|${verInactivos}|${pagina}`;
  const [vistaAnterior, setVistaAnterior] = useState(claveVista);
  if (vistaAnterior !== claveVista) {
    setVistaAnterior(claveVista);
    setLimite(pagina);
  }
  const filasDibujadas = limite === null || filasVisibles.length <= limite ? filasVisibles : filasVisibles.slice(0, limite);
  const faltan = filasVisibles.length - filasDibujadas.length;

  const actualizar = (cambio: (p: PreferenciasTabla) => PreferenciasTabla) => setPrefs((p) => cambio(p));

  const fijarFiltro = (id: string, f: FiltroColumna | undefined) =>
    actualizar((p) => {
      const nuevos = { ...(p.filtros ?? {}) };
      if (f && filtroActivo(f)) nuevos[id] = f;
      else delete nuevos[id];
      return { ...p, filtros: nuevos };
    });

  const fijarAncho = (id: string, ancho: number) =>
    actualizar((p) => ({ ...p, anchos: { ...(p.anchos ?? {}), [id]: Math.round(ancho) } }));

  const ajustarAlContenido = (id: string) =>
    actualizar((p) => {
      const anchos = { ...(p.anchos ?? {}) };
      delete anchos[id];
      return { ...p, anchos };
    });

  // Sin filtros ni búsqueda no se habla de filtros (ADR 158).
  const textoVacio =
    filasBase.length > 0 ? textos.mensajes.sinResultados : cantidadInactivas > 0 ? textos.mensajes.soloInactivos : textos.mensajes.listaVacia;
  const vistas = columnasVisibles(columnas, prefs);
  const guardadas = columnas.some((c) => c.secundaria);
  const anchoTotal = vistas.reduce((s, c) => s + anchoDe(c), 0);
  const altoFila = densidad === 'compacta' ? 'h-11 sm:h-10' : 'h-12';
  const ordenManual = orden.length > 0;
  // Lo que cambió la persona en la vista (para el número del botón del celular).
  const cambiosVista = filtrosActivos.length + (ordenManual ? 1 : 0);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Barra: resultado, filtros activos y acciones de la vista */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {sinBuscador ? null : (
          <label className="relative flex w-full min-w-0 items-center sm:w-72">
            <span className="sr-only">{textos.etiquetas.buscarEnLista}</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-5 text-texto-2" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder={textos.etiquetas.buscarEnLista}
              className="h-11 w-full min-w-0 rounded border border-borde-campo bg-fondo pl-10 pr-3 text-base text-texto placeholder:text-texto-2/70 sm:h-10"
            />
          </label>
        )}
        <p className="numeros whitespace-nowrap text-sm text-texto-2" aria-live="polite">
          Mostrando {filasVisibles.length.toLocaleString('es-AR')} de {filasBase.length.toLocaleString('es-AR')}
        </p>
        {angosto ? (
          // En el celular, filtros, orden y datos de la tarjeta van en una hoja inferior (doc 11 §14.5, ADR 187).
          <Boton
            variante="secundario"
            tamano="compacto"
            className="ml-auto"
            aria-haspopup="dialog"
            icono={<SlidersHorizontal className="size-4" />}
            onClick={() => setHojaAbierta(true)}
          >
            {cambiosVista > 0 ? textos.oficina.filtrarYOrdenarN.replace('{n}', String(cambiosVista)) : textos.oficina.filtrarYOrdenar}
          </Boton>
        ) : null}
        <ul className="flex min-w-0 flex-wrap gap-2" aria-label="Filtros activos">
          {filtrosActivos.map(([id, f]) => {
            const col = columnas.find((c) => c.id === id);
            if (!col) return null;
            const detalle = f.contiene ? `contiene “${f.contiene}”` : `${f.valores?.length ?? 0} valores`;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => fijarFiltro(id, undefined)}
                  className="inline-flex h-11 max-w-[280px] items-center gap-2 whitespace-nowrap rounded-full border border-marca bg-marca-suave px-3 text-sm text-texto sm:h-8"
                  aria-label={`Quitar filtro de ${col.titulo}`}
                >
                  <span className="truncate">{col.titulo}: {detalle}</span>
                  <X aria-hidden="true" className="size-4 shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
        {angosto ? null : (
        <div className="ml-auto flex flex-wrap gap-2">
          {cantidadInactivas > 0 ? (
            <Boton
              variante="terciario"
              tamano="compacto"
              aria-pressed={verInactivos}
              icono={verInactivos ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              onClick={() => actualizar((p) => ({ ...p, verInactivos: !verInactivos }))}
            >
              {verInactivos ? textos.botones.ocultarInactivos : `${textos.botones.verInactivos} (${cantidadInactivas})`}
            </Boton>
          ) : null}
          {guardadas ? (
            <Boton
              variante="terciario"
              tamano="compacto"
              aria-pressed={prefs.verTodas ?? false}
              onClick={() => actualizar((p) => ({ ...p, verTodas: !p.verTodas }))}
            >
              {angosto
                ? prefs.verTodas ? textos.botones.verMenosDatos : textos.botones.verMasDatos
                : prefs.verTodas ? textos.botones.verMenosColumnas : textos.botones.verMasColumnas}
            </Boton>
          ) : null}
          {filtrosActivos.length > 0 ? (
            <Boton variante="terciario" tamano="compacto" onClick={() => actualizar((p) => ({ ...p, filtros: {} }))}>
              {textos.botones.borrarFiltros}
            </Boton>
          ) : null}
          {/* En tarjetas (celular) no hay columnas que ajustar (auditoría de diseño, hallazgo 9). */}
          {angosto ? null : (
            <Boton
              variante="terciario"
              tamano="compacto"
              onClick={() => actualizar((p) => ({ ...p, anchos: {} }))}
              title="Ajusta cada columna a su contenido"
            >
              {textos.botones.ajustarColumnas}
            </Boton>
          )}
          <Boton variante="terciario" tamano="compacto" onClick={() => setPrefs({ version: 1 })}>
            {textos.botones.restablecerVista}
          </Boton>
        </div>
        )}
      </div>
      {angosto ? (
        <HojaFiltrarOrdenar
          abierta={hojaAbierta}
          alCerrar={() => setHojaAbierta(false)}
          columnas={columnas}
          filas={filasBase}
          prefs={prefs}
          resultados={filasVisibles.length}
          guardadas={guardadas}
          cantidadInactivas={cantidadInactivas}
          actualizar={actualizar}
          fijarFiltro={fijarFiltro}
          alRestablecer={() => setPrefs({ version: 1 })}
        />
      ) : null}

      {angosto ? (
        <Tarjetas filas={filasDibujadas} columnas={vistas} idFila={idFila} inactiva={inactiva} etiqueta={etiqueta} textoVacio={textoVacio} />
      ) : (
      <div
        className="relative min-w-0 overflow-auto rounded border border-borde"
        style={{ maxHeight: alturaMaxima }}
        tabIndex={0}
        role="region"
        aria-label={etiqueta}
      >
        <table
          ref={tablaRef}
          className="table-fixed border-separate border-spacing-0 text-base"
          style={{ width: anchoTotal, minWidth: '100%' }}
        >
          <colgroup>
            {vistas.map((c) => (
              <col key={c.id} style={{ width: anchoDe(c) }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {vistas.map((col, i) => (
                <Encabezado
                  key={col.id}
                  col={col}
                  fija={!!col.fija && i === 0}
                  orden={orden}
                  filtro={filtros[col.id]}
                  abierto={filtroAbierto === col.id}
                  alAbrir={(abrir) => setFiltroAbierto(abrir ? col.id : null)}
                  alOrdenar={(multiple) => actualizar((p) => ({ ...p, orden: alternarOrden(p.orden ?? [], col.id, multiple) }))}
                  alFijarOrden={(dir) => actualizar((p) => ({ ...p, orden: dir ? [{ id: col.id, dir }] : (p.orden ?? []).filter((o) => o.id !== col.id) }))}
                  alFiltrar={(f) => fijarFiltro(col.id, f)}
                  valores={valoresDistintos(filas, col)}
                  ancho={anchoDe(col)}
                  anchoMinimo={anchoMinimo(anchosTitulo[col.id] ?? col.titulo.length * 9, col.anchoMin, escala)}
                  alRedimensionar={(a) => fijarAncho(col.id, a)}
                  alAjustar={() => ajustarAlContenido(col.id)}
                  ajustarTexto={prefs.ajustarTexto?.includes(col.id) ?? false}
                  alAjustarTexto={(si) =>
                    actualizar((p) => {
                      const lista = new Set(p.ajustarTexto ?? []);
                      if (si) lista.add(col.id);
                      else lista.delete(col.id);
                      return { ...p, ajustarTexto: [...lista] };
                    })
                  }
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {filasVisibles.length === 0 ? (
              <tr>
                <td colSpan={vistas.length} className="px-3 py-8 text-center text-texto-2">
                  {textoVacio}
                </td>
              </tr>
            ) : null}
            {filasDibujadas.map((fila, indice) => {
              const g = grupo && !ordenManual ? grupo(fila) : undefined;
              const gAnterior = grupo && !ordenManual && indice > 0 ? grupo(filasDibujadas[indice - 1] as F) : undefined;
              return (
                <FilaConGrupo
                  key={idFila(fila)}
                  grupo={g !== undefined && g !== gAnterior ? g : undefined}
                  columnas={vistas.length}
                >
                  <tr
                    className={cx('group', claseFila?.(fila), inactiva?.(fila) && 'text-texto-2')}
                    onContextMenu={
                      alMenuFila
                        ? (e) => {
                            e.preventDefault();
                            alMenuFila(fila, { x: e.clientX, y: e.clientY });
                          }
                        : undefined
                    }
                  >
                    {vistas.map((col, i) => {
                      const ajustar = prefs.ajustarTexto?.includes(col.id) ?? false;
                      const texto = textoDe(col, fila);
                      return (
                        <td
                          key={col.id}
                          className={cx(
                            'border-b border-borde bg-fondo px-3 align-middle group-hover:bg-superficie',
                            altoFila,
                            ALINEAR[col.alinear ?? alineacionPorTipo(col.tipo)],
                            col.tipo === 'numero' && 'numeros',
                            col.fija && i === 0 && 'sticky left-0 z-10 border-r',
                            ajustar ? 'whitespace-normal break-words py-2' : 'truncate whitespace-nowrap',
                          )}
                          title={!ajustar && texto ? texto : undefined}
                        >
                          {col.celda ? col.celda(fila) : texto}
                        </td>
                      );
                    })}
                  </tr>
                </FilaConGrupo>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      {faltan > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="numeros text-sm text-texto-2">
            {textos.mensajes.filasDibujadas.replace('{n}', filasDibujadas.length.toLocaleString('es-AR')).replace('{total}', filasVisibles.length.toLocaleString('es-AR'))}
          </p>
          <Boton variante="secundario" tamano="compacto" onClick={() => setLimite((l) => (l ?? pagina) + pagina)}>
            {textos.botones.mostrarMas.replace('{n}', String(Math.min(pagina, faltan)))}
          </Boton>
          <Boton variante="terciario" tamano="compacto" onClick={() => setLimite(null)}>
            {textos.botones.mostrarTodas}
          </Boton>
        </div>
      ) : null}
    </div>
  );
}

/**
 * La misma lista en tarjetas, para el celular: arriba lo de la primera columna (con su enlace) y abajo cada dato
 * con su título. Lo vacío no se muestra. El estado queda siempre a la vista.
 */
function Tarjetas<F>({
  filas,
  columnas,
  idFila,
  inactiva,
  etiqueta,
  textoVacio,
}: {
  filas: readonly F[];
  columnas: readonly Columna<F>[];
  idFila: (fila: F) => string;
  inactiva: ((fila: F) => boolean) | undefined;
  etiqueta: string;
  textoVacio: string;
}) {
  if (filas.length === 0) return <p className="rounded border border-borde px-3 py-8 text-center text-texto-2">{textoVacio}</p>;
  const [primera, ...resto] = columnas;
  const estados = resto.filter((c) => c.tipo === 'estado');
  const otras = resto.filter((c) => c.tipo !== 'estado' && c.id !== 'acciones');
  const acciones = resto.find((c) => c.id === 'acciones');
  return (
    <ul aria-label={etiqueta} className="flex flex-col gap-2">
      {filas.map((fila) => (
        <li
          key={idFila(fila)}
          className={cx(
            // Toda la tarjeta abre la ficha (ADR 184): el enlace de la primera columna se estira sobre la tarjeta y lo
            // demás que se toca (otros enlaces, acciones) queda por encima.
            'relative flex flex-col gap-2 rounded border border-borde bg-fondo p-3 has-[[data-tarjeta-principal]_a:hover]:border-marca',
            '[&_[data-tarjeta-principal]_a]:after:absolute [&_[data-tarjeta-principal]_a]:after:inset-0 [&_[data-tarjeta-principal]_a]:after:content-[""]',
            '[&_dd_a]:relative [&_dd_a]:z-10 [&_dd_button]:relative [&_dd_button]:z-10',
            inactiva?.(fila) && 'text-texto-2',
          )}
        >
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div data-tarjeta-principal="" className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{primera ? (primera.celda ? primera.celda(fila) : textoDe(primera, fila)) : null}</div>
            {estados.length ? (
              <div className="flex shrink-0 flex-col items-end gap-1">
                {estados.map((c) => (
                  <span key={c.id}>{c.celda ? c.celda(fila) : textoDe(c, fila)}</span>
                ))}
              </div>
            ) : null}
          </div>
          <dl className="grid grid-cols-[fit-content(45%)_1fr] gap-x-3 gap-y-1 text-sm">
            {otras.map((c) => {
              const texto = textoDe(c, fila);
              if (!texto) return null;
              return (
                <div key={c.id} className="contents">
                  <dt className="text-texto-2">{c.titulo}</dt>
                  <dd className="min-w-0 [overflow-wrap:anywhere]">{c.celda ? c.celda(fila) : texto}</dd>
                </div>
              );
            })}
          </dl>
          {acciones?.celda ? <div className="relative z-10 flex justify-end">{acciones.celda(fila)}</div> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * "Filtrar y ordenar" del celular (doc 11 §14.5, ADR 187): las mismas opciones del autofiltro en una hoja inferior.
 * Cada cambio se aplica al momento (la lista de atrás ya muestra el resultado); el botón de abajo dice cuántos quedan.
 */
function HojaFiltrarOrdenar<F>({
  abierta,
  alCerrar,
  columnas,
  filas,
  prefs,
  resultados,
  guardadas,
  cantidadInactivas,
  actualizar,
  fijarFiltro,
  alRestablecer,
}: {
  abierta: boolean;
  alCerrar: () => void;
  columnas: readonly Columna<F>[];
  filas: readonly F[];
  prefs: PreferenciasTabla;
  resultados: number;
  guardadas: boolean;
  cantidadInactivas: number;
  actualizar: (cambio: (p: PreferenciasTabla) => PreferenciasTabla) => void;
  fijarFiltro: (id: string, f: FiltroColumna | undefined) => void;
  alRestablecer: () => void;
}) {
  const ordenables = columnas.filter((c) => c.ordenable !== false && c.id !== 'acciones');
  const filtrables = columnas.filter((c) => c.filtrable !== false && c.id !== 'acciones');
  const primero = prefs.orden?.[0];
  const hayFiltros = Object.values(prefs.filtros ?? {}).some((f) => filtroActivo(f));
  return (
    <HojaInferior
      abierta={abierta}
      titulo={textos.oficina.filtrarYOrdenar}
      alCerrar={alCerrar}
      pie={
        <>
          {hayFiltros ? (
            <Boton variante="terciario" tamano="compacto" onClick={() => actualizar((p) => ({ ...p, filtros: {} }))}>
              {textos.botones.borrarFiltros}
            </Boton>
          ) : null}
          <Boton variante="terciario" tamano="compacto" onClick={alRestablecer}>
            {textos.botones.restablecerVista}
          </Boton>
          <Boton onClick={alCerrar}>
            {resultados === 1 ? textos.oficina.verUnResultado : textos.oficina.verResultados.replace('{n}', resultados.toLocaleString('es-AR'))}
          </Boton>
        </>
      }
    >
      {ordenables.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold">{textos.oficina.ordenarPor}</legend>
          <Desplegable
            aria-label={textos.oficina.ordenarPor}
            suelta
            opcional
            textoVacio={textos.oficina.comoViene}
            opciones={ordenables.map((c) => ({ id: c.id, nombre: c.titulo }))}
            valor={primero ? [primero.id] : []}
            alCambiar={(ids) => actualizar((p) => ({ ...p, orden: ids[0] ? [{ id: ids[0], dir: primero?.dir ?? 'asc' }] : [] }))}
          />
          {primero ? (
            <div className="flex flex-col">
              {(['asc', 'desc'] as const).map((d) => (
                <label key={d} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name="direccion-orden"
                    checked={primero.dir === d}
                    onChange={() => actualizar((p) => ({ ...p, orden: [{ id: primero.id, dir: d }] }))}
                    className="size-5 shrink-0 accent-marca"
                  />
                  <span>{d === 'asc' ? textos.oficina.deMenorAMayor : textos.oficina.deMayorAMenor}</span>
                </label>
              ))}
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {filtrables.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-semibold">{textos.oficina.filtrarPor}</legend>
          {filtrables.map((c) => {
            const valores = valoresDistintos(filas, c);
            if (valores.length < 2 && !filtroActivo(prefs.filtros?.[c.id])) return null;
            const actual = prefs.filtros?.[c.id];
            return (
              <div key={c.id} className="flex flex-col gap-1">
                <span className="text-sm font-semibold">{c.titulo}</span>
                <Desplegable
                  aria-label={c.titulo}
                  suelta
                  multiple
                  textoVacio={textos.oficina.todosLosValores}
                  opciones={valores.map((v) => ({ id: v, nombre: v }))}
                  valor={actual?.valores ?? []}
                  alCambiar={(ids) => fijarFiltro(c.id, ids.length ? { valores: ids, ...(actual?.contiene ? { contiene: actual.contiene } : {}) } : actual?.contiene ? { contiene: actual.contiene } : undefined)}
                />
              </div>
            );
          })}
        </fieldset>
      ) : null}

      {guardadas || cantidadInactivas > 0 ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-semibold">{textos.oficina.datosDeTarjeta}</legend>
          {guardadas ? (
            <Casilla
              etiqueta={textos.oficina.verTodosLosDatos}
              checked={prefs.verTodas ?? false}
              onChange={(e) => actualizar((p) => ({ ...p, verTodas: e.target.checked }))}
            />
          ) : null}
          {cantidadInactivas > 0 ? (
            <Casilla
              etiqueta={textos.oficina.verInactivosN.replace('{n}', String(cantidadInactivas))}
              checked={prefs.verInactivos ?? false}
              onChange={(e) => actualizar((p) => ({ ...p, verInactivos: e.target.checked }))}
            />
          ) : null}
        </fieldset>
      ) : null}
    </HojaInferior>
  );
}

function FilaConGrupo({ grupo, columnas, children }: { grupo: string | undefined; columnas: number; children: ReactNode }) {
  return (
    <>
      {grupo !== undefined ? (
        <tr>
          <th
            colSpan={columnas}
            scope="colgroup"
            className="h-10 border-b border-borde bg-superficie-2 px-3 text-left text-sm font-semibold text-texto"
          >
            <span className="sticky left-3">{grupo}</span>
          </th>
        </tr>
      ) : null}
      {children}
    </>
  );
}

interface EncabezadoProps<F> {
  col: Columna<F>;
  fija: boolean;
  orden: readonly OrdenColumna[];
  filtro: FiltroColumna | undefined;
  abierto: boolean;
  alAbrir: (abrir: boolean) => void;
  alOrdenar: (multiple: boolean) => void;
  alFijarOrden: (dir: 'asc' | 'desc' | null) => void;
  alFiltrar: (f: FiltroColumna | undefined) => void;
  valores: string[];
  ancho: number;
  anchoMinimo: number;
  alRedimensionar: (ancho: number) => void;
  alAjustar: () => void;
  ajustarTexto: boolean;
  alAjustarTexto: (si: boolean) => void;
}

function Encabezado<F>(p: EncabezadoProps<F>) {
  const { col } = p;
  const botonFiltroRef = useRef<HTMLButtonElement>(null);
  const indiceOrden = p.orden.findIndex((o) => o.id === col.id);
  const dir = indiceOrden >= 0 ? p.orden[indiceOrden]?.dir : undefined;
  const ordenable = col.ordenable !== false;
  const filtrable = col.filtrable !== false;
  const activo = filtroActivo(p.filtro);
  const ariaSort = dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none';

  // Redimensionar arrastrando el borde
  const inicio = useRef<{ x: number; ancho: number } | null>(null);
  const alPresionar = (e: PointerEventReact<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    inicio.current = { x: e.clientX, ancho: p.ancho };
  };
  const alMover = (e: PointerEventReact<HTMLDivElement>) => {
    if (!inicio.current) return;
    p.alRedimensionar(Math.max(p.anchoMinimo, inicio.current.ancho + e.clientX - inicio.current.x));
  };
  const alSoltar = () => {
    inicio.current = null;
  };
  const alTeclaBorde = (e: KeyboardEventReact<HTMLDivElement>) => {
    const paso = e.shiftKey ? 40 : 10;
    if (e.key === 'ArrowRight') p.alRedimensionar(p.ancho + paso);
    else if (e.key === 'ArrowLeft') p.alRedimensionar(Math.max(p.anchoMinimo, p.ancho - paso));
    else if (e.key === 'Enter') p.alAjustar();
    else return;
    e.preventDefault();
  };

  const IconoOrden = dir === 'asc' ? ArrowUp : dir === 'desc' ? ArrowDown : ArrowUpDown;

  return (
    <th
      scope="col"
      aria-sort={ordenable ? ariaSort : undefined}
      className={cx(
        'sticky top-0 z-20 border-b-2 border-borde-campo bg-superficie-2 p-0 text-left align-middle font-semibold',
        p.fija && 'left-0 z-30 border-r',
      )}
    >
      <div className="flex h-11 items-center gap-1 pl-3 pr-3 sm:h-10">
        {ordenable ? (
          <button
            type="button"
            onClick={(e) => p.alOrdenar(e.shiftKey)}
            className="inline-flex h-11 min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap rounded text-left sm:h-8"
            title={`Ordenar por ${col.titulo} (Mayús + clic para ordenar por varias columnas)`}
          >
            <span className="truncate">{col.titulo}</span>
            <span aria-hidden="true" className={cx('inline-flex shrink-0 items-center', dir ? 'text-marca' : 'text-texto-2')}>
              <IconoOrden className="size-4" />
              {dir && p.orden.length > 1 ? <span className="numeros text-xs">{indiceOrden + 1}</span> : null}
            </span>
          </button>
        ) : (
          <span className="min-w-0 flex-1 truncate whitespace-nowrap">{col.titulo}</span>
        )}
        {filtrable ? (
          <button
            ref={botonFiltroRef}
            type="button"
            onClick={() => p.alAbrir(!p.abierto)}
            aria-haspopup="dialog"
            aria-expanded={p.abierto}
            aria-label={`Autofiltro de ${col.titulo}${activo ? ' (filtrado)' : ''}`}
            className={cx(
              'inline-flex size-11 shrink-0 items-center justify-center rounded border sm:size-7',
              activo ? 'border-marca bg-marca text-sobre-marca' : 'border-borde-campo bg-fondo text-texto',
            )}
          >
            {activo ? <Filter aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
          </button>
        ) : null}
      </div>
      {/* Borde para redimensionar: arrastrar, doble clic para ajustar, flechas con teclado */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Ancho de ${col.titulo}`}
        aria-valuenow={Math.round(p.ancho)}
        aria-valuemin={Math.round(p.anchoMinimo)}
        tabIndex={0}
        onPointerDown={alPresionar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onDoubleClick={p.alAjustar}
        onKeyDown={alTeclaBorde}
        title="Arrastrá para cambiar el ancho. Doble clic: ajustar al contenido."
        className="absolute right-0 top-0 h-full w-2 cursor-col-resize touch-none hover:bg-marca focus-visible:bg-marca"
      />
      {p.abierto && filtrable ? (
        <MenuAutofiltro
          col={col}
          ancla={botonFiltroRef.current}
          valores={p.valores}
          filtro={p.filtro}
          ordenable={ordenable}
          dir={dir}
          alCerrar={() => {
            p.alAbrir(false);
            botonFiltroRef.current?.focus();
          }}
          alFijarOrden={p.alFijarOrden}
          alFiltrar={p.alFiltrar}
          ajustarTexto={p.ajustarTexto}
          alAjustarTexto={p.alAjustarTexto}
        />
      ) : null}
    </th>
  );
}

/** Autofiltro estilo Excel (ordenar, contiene, lista de valores). Se exporta para tablas propias (planilla de turnos). */
export function MenuAutofiltro<F>({
  col,
  ancla,
  valores,
  filtro,
  ordenable,
  dir,
  alCerrar,
  alFijarOrden,
  alFiltrar,
  ajustarTexto,
  alAjustarTexto,
}: {
  col: Pick<Columna<F>, 'titulo' | 'tipo'>;
  ancla: HTMLElement | null;
  valores: string[];
  filtro: FiltroColumna | undefined;
  ordenable: boolean;
  dir: 'asc' | 'desc' | undefined;
  alCerrar: () => void;
  alFijarOrden: (dir: 'asc' | 'desc' | null) => void;
  alFiltrar: (f: FiltroColumna | undefined) => void;
  /** Sin esto no aparece "Ajustar texto en la columna". */
  ajustarTexto?: boolean;
  alAjustarTexto?: (si: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [busqueda, setBusqueda] = useState('');
  const [contiene, setContiene] = useState(filtro?.contiene ?? '');
  const [elegidos, setElegidos] = useState<Set<string>>(() => new Set(filtro?.valores ?? valores));
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const ANCHO = 300;

  // Posición fija debajo del botón, sin salir de la pantalla.
  useLayoutEffect(() => {
    if (!ancla) return;
    const r = ancla.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - ANCHO, window.innerWidth - ANCHO - 8));
    const altoMenu = ref.current?.offsetHeight ?? 420;
    const top = r.bottom + 4 + altoMenu > window.innerHeight ? Math.max(8, r.top - altoMenu - 4) : r.bottom + 4;
    setPos({ top, left });
  }, [ancla]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar();
    const alClic = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !ancla?.contains(e.target as Node)) alCerrar();
    };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('mousedown', alClic);
    ref.current?.querySelector<HTMLElement>('input, button')?.focus();
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('mousedown', alClic);
    };
  }, [alCerrar, ancla]);

  const visibles = valores.filter((v) => coincideTexto(v, busqueda));
  const todos = visibles.every((v) => elegidos.has(v));

  const aplicar = () => {
    const f: FiltroColumna = {};
    if (elegidos.size !== valores.length) f.valores = valores.filter((v) => elegidos.has(v));
    if (contiene.trim()) f.contiene = contiene.trim();
    alFiltrar(filtroActivo(f) ? f : undefined);
    alCerrar();
  };

  const esTexto = (col.tipo ?? 'texto') === 'texto';

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Autofiltro de ${col.titulo}`}
      className="fixed z-50 flex max-h-[min(480px,80vh)] flex-col gap-3 overflow-auto rounded border border-borde-campo bg-fondo p-3 text-base font-normal shadow-xl"
      style={{ width: ANCHO, top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
    >
      {ordenable ? (
        <div className="flex flex-col gap-1">
          <BotonMenu activo={dir === 'asc'} onClick={() => { alFijarOrden('asc'); alCerrar(); }}>
            <ArrowUp aria-hidden="true" className="size-4 shrink-0" /> {textos.botones.ordenarAsc}
          </BotonMenu>
          <BotonMenu activo={dir === 'desc'} onClick={() => { alFijarOrden('desc'); alCerrar(); }}>
            <ArrowDown aria-hidden="true" className="size-4 shrink-0" /> {textos.botones.ordenarDesc}
          </BotonMenu>
          {dir ? (
            <BotonMenu onClick={() => { alFijarOrden(null); alCerrar(); }}>
              <X aria-hidden="true" className="size-4 shrink-0" /> {textos.botones.quitarOrden}
            </BotonMenu>
          ) : null}
        </div>
      ) : null}


      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold">{textos.etiquetas.buscar}</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="h-11 rounded border border-borde-campo bg-fondo px-3 sm:h-10"
          />
        </label>
        <ul className="flex max-h-56 flex-col overflow-auto rounded border border-borde">
          <li>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 font-semibold hover:bg-superficie sm:min-h-9">
              <input
                type="checkbox"
                className="size-5 shrink-0"
                checked={todos}
                onChange={() =>
                  setElegidos((s) => {
                    const n = new Set(s);
                    for (const v of visibles) {
                      if (todos) n.delete(v);
                      else n.add(v);
                    }
                    return n;
                  })
                }
              />
              <span>{textos.botones.seleccionarTodo}</span>
            </label>
          </li>
          {visibles.map((v) => (
            <li key={v}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 hover:bg-superficie sm:min-h-9">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={elegidos.has(v)}
                  onChange={() =>
                    setElegidos((s) => {
                      const n = new Set(s);
                      if (n.has(v)) n.delete(v);
                      else n.add(v);
                      return n;
                    })
                  }
                />
                <span className={cx('min-w-0 break-words', v === VACIAS && 'italic text-texto-2')}>{v}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      {/* Un solo cuadro arriba (ADR 184): "Contiene" queda en Más opciones. */}
      {esTexto ? (
        <details open={!!filtro?.contiene} className="rounded border border-borde">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold sm:min-h-9">{textos.botones.masOpciones}</summary>
          <label className="flex flex-col gap-1 border-t border-borde p-3">
            <span className="text-sm font-semibold">{textos.etiquetas.contiene}</span>
            <input
              value={contiene}
              onChange={(e) => setContiene(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && aplicar()}
              className="h-11 rounded border border-borde-campo bg-fondo px-3 sm:h-10"
            />
          </label>
        </details>
      ) : null}

      {esTexto && alAjustarTexto ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 shrink-0" checked={!!ajustarTexto} onChange={(e) => alAjustarTexto(e.target.checked)} />
          <span>Ajustar texto en la columna</span>
        </label>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" tamano="compacto" onClick={() => { alFiltrar(undefined); alCerrar(); }}>
          {textos.botones.borrarFiltros}
        </Boton>
        <Boton tamano="compacto" onClick={aplicar}>
          {textos.botones.aplicar}
        </Boton>
      </div>
    </div>
  );
}

function BotonMenu({ activo, onClick, children }: { activo?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex h-11 items-center gap-2 whitespace-nowrap rounded px-3 text-left hover:bg-superficie sm:h-9',
        activo && 'font-semibold text-marca',
      )}
    >
      {children}
    </button>
  );
}
