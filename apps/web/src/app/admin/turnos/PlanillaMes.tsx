'use client';

import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, Eraser, Filter, Undo2, X } from 'lucide-react';
import { coincideTexto } from '@gior/shared';
import { Alerta, Boton, MenuAutofiltro, cx, filtroActivo, textos, type FiltroColumna } from '@gior/ui';
import type { FichaTurno, TipoTurno } from '@/lib/datos/tipos';
import { diaConAnio } from '@/lib/fechas';
import { inicialDia, letraSobre, textoHorarioFicha } from '@/lib/turnos';
import { asignarFicha } from './acciones';

type Persona = { id: string; nombre: string };
const BORRAR = '__borrar__';
/** Orden y autofiltro de la columna Técnico: quedan guardados en este navegador (doc 11, preferencias). */
const CLAVE_VISTA = 'gior.turnos.planilla.tecnicos';
type Vista = { dir?: 'asc' | 'desc'; filtro?: FiltroColumna };
const pasaFiltro = (nombre: string, f: FiltroColumna | undefined) =>
  !f || ((!f.valores || f.valores.includes(nombre)) && (!f.contiene || coincideTexto(nombre, f.contiene)));
const clave = (usuarioId: string, dia: string) => `${usuarioId}|${dia}`;
/** Sigla de un turno cargado a mano (ADR 183): antes era un "•" sin explicación. */
const SIGLA: Record<TipoTurno, string> = {
  trabajo: textos.estados.siglaTrabajo,
  guardia_activa: textos.estados.siglaGuardiaActiva,
  guardia_pasiva: textos.estados.siglaGuardiaPasiva,
  vacaciones: textos.estados.siglaVacaciones,
  licencia: textos.estados.siglaLicencia,
  franco: textos.estados.siglaFranco,
};
const feriadoDe = (dia: string) => {
  const f = inicialDia(dia).feriado;
  return f ? ` (${textos.etiquetas.feriado.toLowerCase()}: ${f})` : '';
};

function Ficha({ f, className }: { f: Pick<FichaTurno, 'sigla' | 'color'>; className?: string }) {
  return (
    <span
      className={cx('inline-flex min-w-7 items-center justify-center rounded px-0.5 text-sm font-semibold', className)}
      style={{ backgroundColor: f.color, color: letraSobre(f.color) }}
    >
      {f.sigla}
    </span>
  );
}

/**
 * Planilla del mes (ADR 092): una fila por técnico y una columna por día. Se elige una ficha de la paleta
 * y se toca cada día para cargarla; tocar de nuevo con la misma ficha (o con "Borrar") deja el día vacío.
 * Ninguna ficha viene elegida y cada cambio se puede deshacer: antes un clic sin querer cambiaba el turno
 * real de alguien (informe de prueba del 15/12, ADR 103).
 * `celdas` = ficha de cada "persona|día"; `otros` = turnos cargados a mano ese día (se ven en gris).
 */
export function PlanillaMes({
  dias,
  hoy,
  personas,
  fichas,
  celdas: iniciales,
  otros,
  editable,
  encabezado,
}: {
  /** Título del mes y botones de meses: van en la parte de arriba que queda fija al bajar. */
  encabezado?: ReactNode;
  dias: string[];
  hoy: string;
  personas: Persona[];
  fichas: FichaTurno[];
  celdas: Record<string, string>;
  otros: Record<string, { texto: string; tipo: TipoTurno }>;
  editable: boolean;
}) {
  const activas = fichas.filter((f) => f.activo);
  const porId = new Map(fichas.map((f) => [f.id, f]));
  const [elegida, setElegida] = useState<string | null>(null);
  const [celdas, setCeldas] = useState(iniciales);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<{
    usuarioId: string;
    dia: string;
    antes: string | null;
    texto: string;
  } | null>(null);
  const [, iniciar] = useTransition();
  const nombreDe = (id: string) => personas.find((p) => p.id === id)?.nombre ?? '';
  const [vista, setVista] = useState<Vista>({});
  const [filtroAbierto, setFiltroAbierto] = useState(false);
  const botonFiltro = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try {
      const v = localStorage.getItem(CLAVE_VISTA);
      if (v) setVista(JSON.parse(v) as Vista);
    } catch {
      // Sin preferencias guardadas: la vista de siempre.
    }
  }, []);
  const cambiarVista = (v: Vista) => {
    setVista(v);
    try {
      localStorage.setItem(CLAVE_VISTA, JSON.stringify(v));
    } catch {
      // Sin almacenamiento: dura hasta recargar.
    }
  };
  const nombres = useMemo(() => [...new Set(personas.map((p) => p.nombre))].sort((a, b) => a.localeCompare(b, 'es')), [personas]);
  const visibles = useMemo(() => {
    const lista = personas.filter((p) => pasaFiltro(p.nombre, vista.filtro));
    if (vista.dir) lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') * (vista.dir === 'asc' ? 1 : -1));
    return lista;
  }, [personas, vista]);
  // Lo inmovilizado va justo debajo de la barra de arriba, que en pantallas medianas y grandes también queda fija.
  const [topeFijo, setTopeFijo] = useState(0);
  const bloqueFijo = useRef<HTMLDivElement>(null);
  const [altoBloque, setAltoBloque] = useState(0);
  useEffect(() => {
    const barra = document.querySelector<HTMLElement>('[data-barra-fija]');
    if (!barra) return;
    const medir = () => {
      setTopeFijo(getComputedStyle(barra).position === 'sticky' ? barra.offsetHeight : 0);
      setAltoBloque(bloqueFijo.current?.offsetHeight ?? 0);
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(barra);
    if (bloqueFijo.current) obs.observe(bloqueFijo.current);
    window.addEventListener('resize', medir);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);
  const filtrado = filtroActivo(vista.filtro);
  const IconoOrden = vista.dir === 'asc' ? ArrowUp : vista.dir === 'desc' ? ArrowDown : ArrowUpDown;
  const ordenSiguiente = vista.dir === 'asc' ? 'desc' : vista.dir === 'desc' ? undefined : 'asc';

  const poner = (usuarioId: string, dia: string, nueva: string | null, deshaciendo: boolean) => {
    const k = clave(usuarioId, dia);
    const antes = celdas[k] ?? null;
    if (nueva === antes) return;
    setError(null);
    setAviso(null);
    setUltimo(
      deshaciendo
        ? null
        : {
            usuarioId,
            dia,
            antes,
            texto: `${nombreDe(usuarioId)}, ${diaConAnio(dia)}`,
          },
    );
    setCeldas((c) => {
      const copia = { ...c };
      if (nueva) copia[k] = nueva;
      else delete copia[k];
      return copia;
    });
    iniciar(async () => {
      const r = await asignarFicha(usuarioId, dia, nueva);
      if (!r.ok) {
        setError(r.mensaje ?? textos.mensajes.errorInesperado);
        setUltimo(null);
        setCeldas((c) => {
          const copia = { ...c };
          if (antes) copia[k] = antes;
          else delete copia[k];
          return copia;
        });
      }
    });
  };

  const tocar = (usuarioId: string, dia: string) => {
    if (!elegida) {
      setAviso(textos.mensajes.elegiFicha);
      return;
    }
    const antes = celdas[clave(usuarioId, dia)] ?? null;
    poner(usuarioId, dia, elegida === BORRAR || elegida === antes ? null : elegida, false);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Inmovilizado (pedido del dueño, 21/12): el mes, las fichas y el último cambio quedan a la vista al bajar. */}
      <div
        ref={bloqueFijo}
        data-prueba="planilla-arriba"
        style={{ top: topeFijo }}
        className="sticky z-30 -mx-4 flex flex-col gap-3 border-b border-borde bg-superficie px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
      >
        {encabezado}
        {editable ? (
          activas.length === 0 ? (
            <Alerta tono="info">{textos.mensajes.sinFichas}</Alerta>
          ) : (
            <div
              role="group"
              aria-label={textos.titulos.fichasTurno}
              className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
            >
              {activas.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={elegida === f.id}
                  onClick={() => setElegida(f.id)}
                  className={cx(
                    'flex min-h-11 min-w-0 items-center gap-2 rounded-md border px-3 py-1 text-left text-sm',
                    elegida === f.id ? 'border-marca bg-marca-suave ring-2 ring-marca' : 'border-borde bg-fondo hover:bg-superficie',
                  )}
                >
                  {elegida === f.id ? <Check aria-hidden className="size-4 shrink-0 text-marca" /> : null}
                  <Ficha f={f} />
                  {/* En el celular, solo el nombre (en una línea); el horario, desde la tableta. */}
                  <span className="flex min-w-0 gap-2">
                    <span className="truncate font-semibold" title={`${f.nombre} · ${textoHorarioFicha(f)}`}>
                      {f.nombre}
                    </span>
                    <span className="numeros hidden whitespace-nowrap text-texto-2 sm:inline">{textoHorarioFicha(f)}</span>
                  </span>
                </button>
              ))}
              <button
                type="button"
                aria-pressed={elegida === BORRAR}
                onClick={() => setElegida(BORRAR)}
                className={cx(
                  'flex min-h-11 items-center gap-2 rounded-md border bg-fondo px-3 py-1 text-sm font-semibold',
                  elegida === BORRAR ? 'border-marca ring-2 ring-marca' : 'border-borde hover:bg-superficie',
                )}
              >
                <Eraser className="size-5" aria-hidden />
                {textos.botones.borrarCelda}
              </button>
            </div>
          )
        ) : null}
        {editable && elegida ? (
          <p role="status" className="flex flex-wrap items-center gap-2 font-semibold">
            {elegida === BORRAR ? (
              <Eraser className="size-5" aria-hidden />
            ) : porId.get(elegida) ? (
              <Ficha f={porId.get(elegida)!} />
            ) : null}
            {textos.etiquetas.pintandoCon.replace('{ficha}', elegida === BORRAR ? textos.botones.borrarCelda : (porId.get(elegida)?.nombre ?? ''))}
            <Boton variante="terciario" tamano="compacto" icono={<X className="size-4" />} onClick={() => setElegida(null)}>
              {textos.botones.dejarDePintar}
            </Boton>
          </p>
        ) : null}
        {error ? <Alerta tono="peligro">{error}</Alerta> : null}
        {aviso ? <Alerta tono="info">{aviso}</Alerta> : null}
        {ultimo ? (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-borde bg-superficie px-3 py-2">
            <span>{`${textos.mensajes.turnoCambiado} ${ultimo.texto}.`}</span>
            <Boton
              variante="secundario"
              icono={<Undo2 className="size-5" />}
              onClick={() => poner(ultimo.usuarioId, ultimo.dia, ultimo.antes, true)}
            >
              {textos.botones.deshacer}
            </Boton>
          </div>
        ) : null}
      </div>

      {/* La planilla entra justo debajo de lo inmovilizado; adentro se mueve con los días y los nombres fijos. */}
      <div
        className="relative w-full overflow-auto rounded-md border border-borde bg-fondo"
        style={{ maxHeight: `max(16rem, calc(100dvh - ${topeFijo + altoBloque + 16}px))` }}
      >
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{textos.titulos.turnos}</caption>
          <thead>
            <tr>
              <th
                scope="col"
                aria-sort={vista.dir === 'asc' ? 'ascending' : vista.dir === 'desc' ? 'descending' : 'none'}
                className="sticky left-0 top-0 z-30 min-w-40 border-b border-r border-borde bg-fondo px-1 py-1 text-left"
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => cambiarVista({ ...vista, dir: ordenSiguiente })}
                    title={`Ordenar por ${textos.etiquetas.tecnico}`}
                    className="inline-flex h-11 min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap rounded px-1 text-left sm:h-8"
                  >
                    <span>{textos.etiquetas.tecnico}</span>
                    <IconoOrden aria-hidden className={cx('size-4 shrink-0', vista.dir ? 'text-marca' : 'text-texto-2')} />
                  </button>
                  <button
                    ref={botonFiltro}
                    type="button"
                    onClick={() => setFiltroAbierto((a) => !a)}
                    aria-haspopup="dialog"
                    aria-expanded={filtroAbierto}
                    aria-label={`Autofiltro de ${textos.etiquetas.tecnico}${filtrado ? ' (filtrado)' : ''}`}
                    className={cx(
                      'inline-flex size-11 shrink-0 items-center justify-center rounded border sm:size-7',
                      filtrado ? 'border-marca bg-marca text-sobre-marca' : 'border-borde-campo bg-fondo text-texto',
                    )}
                  >
                    {filtrado ? <Filter aria-hidden className="size-4" /> : <ChevronDown aria-hidden className="size-4" />}
                  </button>
                </div>
                {filtroAbierto ? (
                  <MenuAutofiltro
                    col={{ titulo: textos.etiquetas.tecnico }}
                    ancla={botonFiltro.current}
                    valores={nombres}
                    filtro={vista.filtro}
                    ordenable
                    dir={vista.dir}
                    alCerrar={() => {
                      setFiltroAbierto(false);
                      botonFiltro.current?.focus();
                    }}
                    alFijarOrden={(dir) => cambiarVista({ ...vista, dir: dir ?? undefined })}
                    alFiltrar={(filtro) => cambiarVista({ ...vista, filtro })}
                  />
                ) : null}
              </th>
              {dias.map((d) => {
                const { inicial, finDeSemana, feriado } = inicialDia(d);
                return (
                  <th
                    key={d}
                    scope="col"
                    aria-label={feriado ? `${diaConAnio(d)}, ${textos.etiquetas.feriado}: ${feriado}` : diaConAnio(d)}
                    title={feriado ? `${textos.etiquetas.feriado}: ${feriado}` : undefined}
                    className={cx(
                      'numeros sticky top-0 z-20 min-w-8 border-b border-r border-borde px-0.5 py-1 text-center font-semibold',
                      // Un solo fondo: cx no resuelve choques y "hoy" un sábado quedaba blanco sobre gris.
                      d === hoy
                        ? 'bg-marca text-fondo'
                        : feriado
                          ? 'bg-alerta-suave'
                          : finDeSemana
                            ? 'bg-superficie'
                            : 'bg-fondo',
                    )}
                  >
                    <span className="block">{Number(d.slice(8))}</span>
                    <span className={cx('block text-xs', d === hoy ? 'text-fondo' : 'text-texto-2')}>
                      {feriado ? textos.etiquetas.feriadoCorto : inicial}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={dias.length + 1} className="px-3 py-4 text-texto-2">
                  {textos.mensajes.sinResultados}
                </td>
              </tr>
            ) : null}
            {visibles.map((p) => (
              <tr key={p.id}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 min-w-32 border-b border-r border-borde bg-fondo px-2 py-1 text-left font-semibold"
                >
                  {p.nombre}
                </th>
                {dias.map((d) => {
                  const k = clave(p.id, d);
                  const f = celdas[k] ? porId.get(celdas[k]) : undefined;
                  const otro = otros[k];
                  const descripcion = f ? `${f.nombre} (${textoHorarioFicha(f)})` : (otro?.texto ?? 'vacío');
                  const etiqueta = `${p.nombre}, ${diaConAnio(d)}${feriadoDe(d)}: ${descripcion}`;
                  const contenido = f ? (
                    <Ficha f={f} />
                  ) : otro ? (
                    <span className="inline-flex min-w-7 justify-center rounded border border-dashed border-texto-2 bg-fondo px-0.5 text-xs font-semibold" aria-hidden>
                      {SIGLA[otro.tipo]}
                    </span>
                  ) : null;
                  const info = inicialDia(d);
                  const fondo =
                    d === hoy ? 'bg-marca-suave' : info.feriado ? 'bg-alerta-suave' : info.finDeSemana ? 'bg-superficie' : '';
                  return (
                    <td key={d} className={cx('border-b border-r border-borde p-0 text-center', fondo)}>
                      {editable ? (
                        <button
                          type="button"
                          aria-label={etiqueta}
                          title={descripcion}
                          onClick={() => tocar(p.id, d)}
                          className="flex h-10 w-full min-w-8 items-center justify-center hover:bg-marca-suave focus-visible:outline-2"
                        >
                          {contenido}
                        </button>
                      ) : (
                        <span className="flex h-10 items-center justify-center" title={descripcion}>
                          {contenido}
                          <span className="sr-only">{etiqueta}</span>
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-texto-2">
        <span className="sm:hidden">{textos.ayudas.deslizaDias} </span>
        {textos.ayudas.leyendaPlanilla}
      </p>
    </div>
  );
}
