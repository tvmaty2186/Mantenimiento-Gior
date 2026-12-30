'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Desplegable, cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { ESTADOS_ORDEN, PRIORIDADES_ORDEN, type EstadoOrden, type OrdenAgenda, type PrioridadOrden } from '@/lib/datos/tipos';
import {
  FILTROS_VACIOS, SIN_ASIGNAR, atrasadasAntes, cantidadFiltros, filtrarAgenda, moverFecha, opcionesFiltros, resumenEstados,
  sinFecha, tituloVista, type FiltrosAgenda, type Opcion, type VistaAgenda,
} from '@/lib/agenda';
import { diaDe } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';
import { ZonaArrastre } from './Arrastre';
import {
  IconoEstado, Referencias, TarjetaOt, VistaDia, VistaMes, VistaPorTecnico, VistaSemana, type DatosVista, type TurnosPorDia,
} from './Vistas';

const CLAVE = 'agenda:preferencias';
const url = (vista: VistaAgenda, fecha: string) => `/admin/agenda?vista=${vista}&fecha=${fecha}`;

export interface PropsAlmanaque {
  vista: VistaAgenda;
  fecha: string;
  hoy: string;
  ahora: number;
  dias: string[];
  ordenes: OrdenAgenda[];
  general: boolean;
  mueve: boolean;
  turnos: TurnosPorDia;
  base: { locales: Opcion[]; tecnicos: Opcion[]; areas: Opcion[]; tiposEquipo: string[] };
  filtrosIniciales: FiltrosAgenda;
  porTecnicoInicial: boolean;
}

/** Almanaque de OT (ADR 127): mes, semana o día, con estados, filtros y búsqueda. Filtra en el navegador, sin recargar. */
export function Almanaque(p: PropsAlmanaque) {
  const [filtros, setFiltros] = useState<FiltrosAgenda>(p.filtrosIniciales);
  const [abierto, setAbierto] = useState(cantidadFiltros(p.filtrosIniciales) > 0);
  const [porTecnico, setPorTecnico] = useState(p.porTecnicoInicial);
  const cambiar = <K extends keyof FiltrosAgenda>(k: K, v: FiltrosAgenda[K]) => setFiltros((f) => ({ ...f, [k]: v }));

  // Preferencias guardadas (doc 11): vista, filtros y "Por técnico". Lo buscado no se guarda (es de un momento).
  const guardar = JSON.stringify({ vista: p.vista, filtros: { ...filtros, texto: '' }, porTecnico });
  const primera = useRef(guardar);
  useEffect(() => {
    if (primera.current === guardar) return;
    primera.current = guardar;
    void guardarPreferencia(CLAVE, JSON.parse(guardar));
  }, [guardar]);

  const opciones = useMemo(() => opcionesFiltros(p.ordenes, p.base), [p.ordenes, p.base]);
  const filtradas = useMemo(() => filtrarAgenda(p.ordenes, filtros, p.ahora), [p.ordenes, filtros, p.ahora]);
  // Para contar por estado no se aplica el filtro de estado (así se ven todos los botones).
  const sinEstado = useMemo(() => filtrarAgenda(p.ordenes, { ...filtros, estados: [] }, p.ahora), [p.ordenes, filtros, p.ahora]);
  const desde = p.dias[0]!;
  const hasta = p.dias[p.dias.length - 1]!;
  const enRango = (o: OrdenAgenda) => !!o.programadaPara && diaDe(o.programadaPara) >= desde && diaDe(o.programadaPara) <= hasta;
  const visibles = filtradas.filter(enRango);
  const conteo = resumenEstados(sinEstado.filter(enRango));
  const atrasadas = atrasadasAntes(filtradas, desde);
  const sinDia = sinFecha(filtradas);
  const n = cantidadFiltros(filtros);
  const hayFiltros = n > 0 || filtros.texto.trim() !== '';

  const datos: DatosVista = { dias: p.dias, hoy: p.hoy, ahora: p.ahora, ordenes: visibles, general: p.general, fecha: p.fecha, turnos: p.turnos };
  const anterior = { mes: textos.botones.mesAnterior, semana: textos.botones.semanaAnterior, dia: textos.botones.diaAnterior }[p.vista];
  const siguiente = { mes: textos.botones.mesSiguiente, semana: textos.botones.semanaSiguiente, dia: textos.botones.diaSiguiente }[p.vista];
  const tecnicos = [
    ...(p.general ? [{ id: SIN_ASIGNAR, nombre: textos.etiquetas.sinAsignar }] : []),
    ...opciones.tecnicos,
  ];

  return (
    <ZonaArrastre activo={p.mueve}>
      <section aria-labelledby="periodo" className="flex flex-col gap-4">
        {/* Navegación: período y vista */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={url(p.vista, moverFecha(p.vista, p.fecha, -1))} aria-label={anterior} title={anterior} className={clasesIcono}>
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Link>
            <Link href={url(p.vista, p.hoy)} className={clasesHoy}>
              <CalendarDays aria-hidden="true" className="size-5" />
              <span>{textos.botones.hoy}</span>
            </Link>
            <Link href={url(p.vista, moverFecha(p.vista, p.fecha, 1))} aria-label={siguiente} title={siguiente} className={clasesIcono}>
              <ChevronRight aria-hidden="true" className="size-5" />
            </Link>
            <h2 id="periodo" className="numeros text-xl font-semibold first-letter:uppercase">{tituloVista(p.vista, p.fecha)}</h2>
          </div>
          <nav aria-label={textos.etiquetas.vistaAgenda} className="inline-flex rounded-md border border-borde bg-fondo p-0.5">
            {(['mes', 'semana', 'dia'] as const).map((v) => (
              <Link
                key={v}
                href={url(v, p.fecha)}
                aria-current={v === p.vista ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center rounded px-4 font-semibold sm:min-h-9',
                  v === p.vista ? 'bg-marca text-sobre-marca' : 'text-texto hover:bg-superficie-2',
                )}
              >
                {{ mes: textos.botones.vistaMes, semana: textos.botones.vistaSemana, dia: textos.botones.vistaDia }[v]}
              </Link>
            ))}
          </nav>
        </div>

        {/* Búsqueda y filtros */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-60">
            <label htmlFor="buscar-agenda" className="sr-only">{textos.etiquetas.buscarAgenda}</label>
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-2" />
            <input
              id="buscar-agenda"
              type="search"
              value={filtros.texto}
              onChange={(e) => cambiar('texto', e.target.value)}
              placeholder={textos.etiquetas.buscarAgenda}
              className="h-11 w-full rounded border border-borde-campo bg-fondo pr-3 pl-10 text-base sm:h-10"
            />
          </div>
          <Boton
            variante={abierto ? 'principal' : 'secundario'}
            icono={<SlidersHorizontal className="size-5" />}
            onClick={() => setAbierto((a) => !a)}
            aria-expanded={abierto}
            aria-controls="filtros-agenda"
          >
            {n > 0 ? `${textos.botones.filtrosAgenda} (${n})` : textos.botones.filtrosAgenda}
          </Boton>
          {hayFiltros ? (
            <Boton variante="secundario" icono={<X className="size-5" />} onClick={() => setFiltros(FILTROS_VACIOS)}>
              {textos.botones.borrarFiltros}
            </Boton>
          ) : null}
          {p.general && p.vista === 'semana' ? (
            <Boton variante="secundario" className="hidden md:inline-flex" onClick={() => setPorTecnico((x) => !x)} aria-pressed={porTecnico}>
              {porTecnico ? textos.botones.agendaPorDia : textos.botones.agendaPorTecnico}
            </Boton>
          ) : null}
        </div>

        {abierto ? (
          <div id="filtros-agenda" className="hoja grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <Campo etiqueta={textos.etiquetas.local}>
              <Desplegable name="local" multiple opciones={opciones.locales} valor={filtros.locales} alCambiar={(v) => cambiar('locales', v)} textoVacio={textos.etiquetas.todos} />
            </Campo>
            {p.general ? (
              <Campo etiqueta={textos.etiquetas.tecnico}>
                <Desplegable name="tecnico" multiple opciones={tecnicos} valor={filtros.tecnicos} alCambiar={(v) => cambiar('tecnicos', v)} textoVacio={textos.etiquetas.todos} />
              </Campo>
            ) : null}
            <Campo etiqueta={textos.etiquetas.tipoEquipo}>
              <Desplegable name="tipo-equipo" multiple opciones={opciones.tiposEquipo} valor={filtros.tiposEquipo} alCambiar={(v) => cambiar('tiposEquipo', v)} textoVacio={textos.etiquetas.todos} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.equipo}>
              <Desplegable name="equipo" multiple opciones={opciones.equipos} valor={filtros.equipos} alCambiar={(v) => cambiar('equipos', v)} textoVacio={textos.etiquetas.todos} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.estado}>
              <Desplegable
                name="estado"
                multiple
                opciones={ESTADOS_ORDEN.map((e) => ({ id: e, nombre: ESTADO_ORDEN[e].texto }))}
                valor={filtros.estados}
                alCambiar={(v) => cambiar('estados', v as EstadoOrden[])}
                textoVacio={textos.etiquetas.todos}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.prioridad}>
              <Desplegable
                name="prioridad"
                multiple
                opciones={PRIORIDADES_ORDEN.map((x) => ({ id: x, nombre: PRIORIDAD_ORDEN[x].texto }))}
                valor={filtros.prioridades}
                alCambiar={(v) => cambiar('prioridades', v as PrioridadOrden[])}
                textoVacio={textos.etiquetas.todos}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.tipo}>
              <Desplegable
                name="tipo"
                multiple
                opciones={[
                  { id: 'preventiva', nombre: textos.estados.preventiva },
                  { id: 'correctiva', nombre: textos.estados.correctiva },
                ]}
                valor={filtros.tipos}
                alCambiar={(v) => cambiar('tipos', v as FiltrosAgenda['tipos'])}
                textoVacio={textos.etiquetas.todos}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.area}>
              <Desplegable name="especialidad" multiple opciones={opciones.areas} valor={filtros.areas} alCambiar={(v) => cambiar('areas', v)} textoVacio={textos.etiquetas.todos} />
            </Campo>
            <Casilla etiqueta={textos.etiquetas.soloDemoradas} checked={filtros.soloDemoradas} onChange={(e) => cambiar('soloDemoradas', e.target.checked)} />
            <Casilla etiqueta={textos.etiquetas.ocultarCerradas} checked={filtros.ocultarCerradas} onChange={(e) => cambiar('ocultarCerradas', e.target.checked)} />
          </div>
        ) : null}

        {/* Estado de las OT del período: tocar uno filtra por ese estado */}
        <div className="flex flex-wrap items-center gap-2" aria-label={textos.etiquetas.estado} role="group">
          <span className="numeros font-semibold">{visibles.length} OT</span>
          {ESTADOS_ORDEN.filter((e) => conteo[e]).map((e) => {
            const activo = filtros.estados.includes(e);
            return (
              <button
                key={e}
                type="button"
                aria-pressed={activo}
                onClick={() => cambiar('estados', activo ? filtros.estados.filter((x) => x !== e) : [...filtros.estados, e])}
                className={cx(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold sm:min-h-8',
                  activo ? 'border-marca bg-marca text-sobre-marca' : 'border-borde bg-fondo hover:bg-superficie-2',
                )}
              >
                <IconoEstado estado={e} />
                <span>{ESTADO_ORDEN[e].texto}</span>
                <span className="numeros">{conteo[e]}</span>
              </button>
            );
          })}
        </div>

        {p.mueve ? <p className="hidden text-sm text-texto-2 md:block">{textos.ayudas.agendaArrastrar}</p> : null}
        {visibles.length === 0 ? (
          <Alerta tono="info">{hayFiltros ? textos.mensajes.sinOrdenesFiltros : textos.mensajes.sinOrdenesPeriodo}</Alerta>
        ) : null}

        {p.vista === 'mes' ? <VistaMes key={p.fecha.slice(0, 7)} {...datos} /> : null}
        {p.vista === 'semana' ? (
          p.general && porTecnico ? (
            <>
              <div className="hidden md:block"><VistaPorTecnico {...datos} /></div>
              <div className="md:hidden"><VistaSemana {...datos} /></div>
            </>
          ) : (
            <VistaSemana {...datos} />
          )
        ) : null}
        {p.vista === 'dia' ? <VistaDia {...datos} /> : null}
        <Referencias />
      </section>

      {atrasadas.length || sinDia.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {atrasadas.length ? (
            <section aria-labelledby="atrasadas" className="hoja flex flex-col gap-3 p-4">
              <div>
                <h2 id="atrasadas" className="text-xl font-semibold">{textos.titulos.atrasadasAntes} ({atrasadas.length})</h2>
                <p className="text-sm text-texto-2">{textos.ayudas.atrasadasAntes}</p>
              </div>
              <ListaCorta ordenes={atrasadas} render={(o) => <TarjetaOt key={o.id} o={o} ahora={p.ahora} conFecha detalle />} />
            </section>
          ) : null}
          {sinDia.length ? (
            <section aria-labelledby="sin-fecha" className="hoja flex flex-col gap-3 p-4">
              <div>
                <h2 id="sin-fecha" className="text-xl font-semibold">{textos.titulos.sinFecha} ({sinDia.length})</h2>
                {p.mueve ? <p className="text-sm text-texto-2">{textos.ayudas.agendaSinFechaLista}</p> : null}
              </div>
              <ListaCorta ordenes={sinDia} render={(o) => <TarjetaOt key={o.id} o={o} ahora={p.ahora} detalle />} />
            </section>
          ) : null}
        </div>
      ) : null}
    </ZonaArrastre>
  );
}

const PRIMERAS = 8;

/** Las primeras 8 y "Ver todas (N)": una lista larga de atrasadas no tapa el almanaque. */
function ListaCorta({ ordenes, render }: { ordenes: OrdenAgenda[]; render: (o: OrdenAgenda) => ReactNode }) {
  const [todas, setTodas] = useState(false);
  const lista = todas ? ordenes : ordenes.slice(0, PRIMERAS);
  return (
    <div className="flex flex-col gap-2">
      {lista.map(render)}
      {ordenes.length > PRIMERAS ? (
        <Boton variante="secundario" className="self-start" onClick={() => setTodas((x) => !x)} aria-expanded={todas}>
          {todas ? textos.botones.verMenos : `${textos.botones.verTodas} (${ordenes.length})`}
        </Boton>
      ) : null}
    </div>
  );
}

const clasesIcono =
  'inline-flex size-11 shrink-0 items-center justify-center rounded border border-borde bg-fondo text-texto hover:bg-superficie-2 sm:size-10';
const clasesHoy =
  'inline-flex h-11 shrink-0 items-center gap-2 rounded border border-borde bg-fondo px-4 font-semibold text-texto hover:bg-superficie-2 sm:h-10';
