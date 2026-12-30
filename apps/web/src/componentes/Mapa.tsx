'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Layers, Minus, Plus, Search } from 'lucide-react';
import type { Map as MapaLeaflet } from 'leaflet';
import { Casilla, textos } from '@gior/ui';
import type { TipoSitio } from '@gior/shared';
import { BotonIcono } from './BotonIcono';

/** Clase de punto de interés: un local o un tipo de sitio de la gestión. */
export type ClasePunto = 'local' | TipoSitio;

/** Punto de interés con radio: un local o un sitio de la gestión (que puede tener varios tipos). */
export interface ZonaMapa {
  id: string;
  nombre: string;
  lat: number;
  lng: number;
  radioM: number;
  /** El primero define el color y la letra; con cualquiera encendido en la leyenda, se muestra. */
  clases: ClasePunto[];
  /** Pedidos de asistencia abiertos en el lugar (tickets y OT inmediatas, ADR 089). */
  asistencia?: number;
  /** Tareas programadas sin terminar en el lugar (ADR 089). */
  programadas?: number;
}

/** Persona en el mapa (última posición de un técnico). */
export interface MarcadorMapa {
  id: string;
  nombre: string;
  lat: number;
  lng: number;
  /** Atenuado: la posición es vieja (sin señal). */
  atenuado?: boolean;
  /** Color de su cuadrilla (ADR 155). Sin color, el de los técnicos. */
  color?: string;
}

/**
 * Color y letra de cada clase. Color + letra + nombre en la leyenda: el tipo nunca depende solo del color (doc 11).
 * Colores oscuros con texto blanco (contraste ≥ 4,5:1).
 */
const ESTILO: Record<ClasePunto | 'tecnico', { color: string; letra: string; texto: string; uno: string }> = {
  local: { color: '#2f7a3b', letra: 'L', texto: 'Locales', uno: 'Local' },
  oficina: { color: '#1d6fa5', letra: 'O', texto: 'Oficinas', uno: 'Oficina' },
  taller: { color: '#a1531a', letra: 'T', texto: 'Talleres', uno: 'Taller' },
  deposito: { color: '#6b5b16', letra: 'D', texto: 'Depósitos', uno: 'Depósito' },
  panol: { color: '#0e7490', letra: 'P', texto: 'Pañoles', uno: 'Pañol' },
  otro: { color: '#475569', letra: 'S', texto: 'Otros sitios', uno: 'Otro sitio' },
  tecnico: { color: '#714b67', letra: '', texto: 'Técnicos', uno: 'Técnico' },
};
const ORDEN: Array<ClasePunto | 'tecnico'> = ['tecnico', 'local', 'oficina', 'taller', 'deposito', 'panol', 'otro'];
const TESELAS = process.env.NEXT_PUBLIC_MAPA_TESELAS || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Avisos de un lugar en texto (para la etiqueta y el título del punto). */
function textoAvisos(z: Pick<ZonaMapa, 'asistencia' | 'programadas'>) {
  const partes: string[] = [];
  if (z.asistencia) partes.push(`${textos.etiquetas.pideAsistencia}: ${z.asistencia}`);
  if (z.programadas) partes.push(`${textos.etiquetas.tareasProgramadas}: ${z.programadas}`);
  return partes.join(' · ');
}

/**
 * Mapa (Leaflet + OpenStreetMap, ADR 027). Muestra los puntos de interés (locales, oficinas, talleres, depósitos,
 * pañoles) con su radio, los técnicos y un recorrido. La leyenda permite prender y apagar cada tipo y los nombres.
 * Los controles son botones propios (44 px en celular) y la atribución va abajo como texto.
 */
export function Mapa({
  etiqueta,
  zonas = [],
  marcadores = [],
  recorrido = [],
  alto = 'h-[24rem] lg:h-[32rem]',
}: {
  etiqueta: string;
  zonas?: ZonaMapa[];
  marcadores?: MarcadorMapa[];
  recorrido?: Array<[number, number]>;
  alto?: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const presentes = useMemo(() => {
    const clases = new Set<ClasePunto | 'tecnico'>(zonas.flatMap((z) => z.clases));
    if (marcadores.length) clases.add('tecnico');
    return ORDEN.filter((c) => clases.has(c));
  }, [zonas, marcadores]);
  const [ocultas, setOcultas] = useState<Array<ClasePunto | 'tecnico'>>([]);
  const [nombres, setNombres] = useState(false);
  // El mapa queda gris unos segundos mientras bajan las teselas: se avisa (informe de prueba 15/12).
  const [cargado, setCargado] = useState(false);
  const conAsistencia = zonas.some((z) => z.asistencia);
  const conProgramadas = zonas.some((z) => z.programadas);
  const datos = JSON.stringify({ zonas, marcadores, recorrido, ocultas, nombres });
  const primeraVez = useRef(true);

  useEffect(() => {
    let cancelado = false;
    void import('leaflet').then((L) => {
      if (cancelado || !contenedor.current) return;
      const d = JSON.parse(datos) as {
        zonas: ZonaMapa[];
        marcadores: MarcadorMapa[];
        recorrido: Array<[number, number]>;
        ocultas: string[];
        nombres: boolean;
      };
      // Al prender o apagar capas se conserva la vista que eligió la persona.
      const vista = mapa.current && !primeraVez.current ? { centro: mapa.current.getCenter(), zoom: mapa.current.getZoom() } : null;
      mapa.current?.remove();
      const mp = L.map(contenedor.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false });
      mapa.current = mp;
      const capa = L.tileLayer(TESELAS, { maxZoom: 19 }).addTo(mp);
      capa.once('load', () => setCargado(true));
      setTimeout(() => setCargado(true), 8000);
      // Los técnicos van en su propia capa, encima de los locales y sitios (ADR 089).
      mp.createPane('tecnicos').style.zIndex = '640';
      const puntos: Array<[number, number]> = [];
      const etiquetaFija = { permanent: d.nombres, direction: 'top' as const, offset: [0, -12] as [number, number] };
      for (const zona of d.zonas) {
        if (zona.clases.every((c) => d.ocultas.includes(c))) continue;
        const estilo = ESTILO[zona.clases[0] ?? 'otro'];
        L.circle([zona.lat, zona.lng], { radius: zona.radioM, color: estilo.color, weight: 2, fillOpacity: 0.1, interactive: false }).addTo(mp);
        // Avisos (ADR 089): círculo rojo con "!" = pide asistencia; cuadrado azul = tareas programadas.
        const avisos =
          (zona.asistencia ? `<span class="gior-aviso gior-aviso-asistencia">!${zona.asistencia}</span>` : '') +
          (zona.programadas ? `<span class="gior-aviso gior-aviso-programada">${zona.programadas}</span>` : '');
        const html = `<span class="gior-pin"><span class="gior-poi" style="background:${estilo.color}">${zona.clases.map((c) => ESTILO[c].letra).join('')}</span>${avisos}</span>`;
        const detalle = textoAvisos(zona);
        L.marker([zona.lat, zona.lng], {
          icon: L.divIcon({ html, className: '', iconSize: [0, 0] }),
          keyboard: false,
          // Al pasar el mouse dice qué es cada letra (prueba con usuario inexperto: L / O / TP / D no se entendían).
          title: `${zona.nombre} (${zona.clases.map((c) => ESTILO[c].uno).join(', ')})${detalle ? ` – ${detalle}` : ''}`,
          alt: zona.nombre,
          // Los lugares con avisos quedan encima de los demás lugares (pero debajo de los técnicos).
          zIndexOffset: zona.asistencia ? 200 : zona.programadas ? 100 : 0,
        })
          .bindTooltip(escapar(detalle ? `${zona.nombre} – ${detalle}` : zona.nombre), etiquetaFija)
          .addTo(mp);
        puntos.push([zona.lat, zona.lng]);
      }
      if (d.recorrido.length > 1 && !d.ocultas.includes('tecnico')) {
        // Línea gruesa con borde blanco, para que se vea sobre cualquier calle (auditoría de diseño, hallazgo 12).
        L.polyline(d.recorrido, { pane: 'tecnicos', color: '#ffffff', weight: 9, opacity: 0.9, interactive: false }).addTo(mp);
        L.polyline(d.recorrido, { pane: 'tecnicos', color: ESTILO.tecnico.color, weight: 5, opacity: 1, interactive: false }).addTo(mp);
        for (const punto of d.recorrido.slice(1, -1)) {
          L.circleMarker(punto, { pane: 'tecnicos', radius: 3, color: ESTILO.tecnico.color, weight: 1, fillColor: '#ffffff', fillOpacity: 1, interactive: false }).addTo(mp);
        }
        L.circleMarker(d.recorrido[0]!, { pane: 'tecnicos', radius: 7, color: ESTILO.tecnico.color, weight: 3, fillColor: '#ffffff', fillOpacity: 1 }).addTo(mp);
        puntos.push(...d.recorrido);
      }
      if (!d.ocultas.includes('tecnico')) {
        for (const p of d.marcadores) {
          L.circleMarker([p.lat, p.lng], { pane: 'tecnicos', radius: 9, color: '#ffffff', weight: 2, fillColor: p.color ?? ESTILO.tecnico.color, fillOpacity: p.atenuado ? 0.45 : 1 })
            .bindTooltip(escapar(p.nombre), { permanent: true, direction: 'right', offset: [10, 0] })
            .addTo(mp);
          puntos.push([p.lat, p.lng]);
        }
      }
      if (vista) mp.setView(vista.centro, vista.zoom);
      else if (puntos.length === 0) mp.setView([-34.6037, -58.3816], 11);
      else if (puntos.length === 1) mp.setView(puntos[0]!, 16);
      else mp.fitBounds(L.latLngBounds(puntos), { padding: [32, 32], maxZoom: 17 });
      primeraVez.current = false;
    });
    return () => {
      cancelado = true;
    };
  }, [datos]);

  useEffect(
    () => () => {
      mapa.current?.remove();
      mapa.current = null;
    },
    [],
  );

  return (
    <div className="flex flex-col gap-3">
      {/* isolate: las capas de Leaflet (z-index hasta 1000) no pasan por encima del menú ni de la barra de arriba. */}
      <div className="relative isolate">
        <div
          ref={contenedor}
          role="region"
          aria-label={etiqueta}
          className={`${alto} w-full overflow-hidden rounded border border-borde bg-superficie-2`}
        />
        {cargado ? null : (
          <p role="status" className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center text-texto-2">
            {textos.mensajes.cargandoMapa}
          </p>
        )}
        {presentes.length > 0 ? (
          <Capas
            presentes={presentes}
            ocultas={ocultas}
            setOcultas={setOcultas}
            nombres={nombres}
            setNombres={setNombres}
            conAsistencia={conAsistencia}
            conProgramadas={conProgramadas}
          />
        ) : null}
        <div className="absolute right-2 top-2 z-[500] flex flex-col gap-2">
          <BotonIcono etiqueta={textos.botones.acercar} icono={<Plus className="size-5" />} onClick={() => mapa.current?.zoomIn()} />
          <BotonIcono etiqueta={textos.botones.alejar} icono={<Minus className="size-5" />} onClick={() => mapa.current?.zoomOut()} />
        </div>
      </div>
      <p className="text-sm text-texto-2">{textos.mensajes.atribucionMapa}</p>
    </div>
  );
}

type Capa = ClasePunto | 'tecnico';

/**
 * "Capas ▾" sobre el mapa (ADR 187, auditoría hallazgo 12): qué se ve (técnicos, locales, sitios, nombres) y qué es cada
 * letra y cada aviso. Con buscador, como toda lista para elegir; Escape o tocar afuera lo cierran.
 */
function Capas({
  presentes,
  ocultas,
  setOcultas,
  nombres,
  setNombres,
  conAsistencia,
  conProgramadas,
}: {
  presentes: Capa[];
  ocultas: Capa[];
  setOcultas: (f: (o: Capa[]) => Capa[]) => void;
  nombres: boolean;
  setNombres: (v: boolean) => void;
  conAsistencia: boolean;
  conProgramadas: boolean;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [buscado, setBuscado] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Al cerrar, lo buscado se borra: la próxima vez se ven todas las capas.
    if (!abierto) {
      setBuscado('');
      return;
    }
    const fuera = (e: PointerEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    caja.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);
  const q = buscado.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  const pasa = (t: string) => !q || t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().includes(q);
  const apagadas = ocultas.filter((c) => presentes.includes(c)).length;
  return (
    <div ref={caja} className="absolute left-2 top-2 z-[500] max-w-[calc(100%-4.5rem)]">
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        onClick={() => setAbierto((a) => !a)}
        className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded border border-borde-campo bg-fondo px-3 font-semibold text-texto shadow hover:bg-superficie"
      >
        <Layers aria-hidden className="size-5" />
        {apagadas > 0 ? `${textos.oficina.capas} (${presentes.length - apagadas}/${presentes.length})` : textos.oficina.capas}
        <ChevronDown aria-hidden className={`size-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>
      {abierto ? (
        <div id={id} data-flotante="" className="mt-1 flex w-72 max-w-[calc(100vw-3rem)] flex-col gap-2 rounded border border-borde bg-fondo p-3 text-texto shadow-lg">
          <label className="relative flex items-center">
            <span className="sr-only">{textos.oficina.buscarEnMenu}</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-texto-2" />
            <input
              type="search"
              value={buscado}
              onChange={(e) => setBuscado(e.target.value)}
              placeholder={textos.oficina.buscarEnMenu}
              className="h-11 w-full rounded border border-borde-campo bg-fondo pl-9 pr-3"
            />
          </label>
          <fieldset aria-label={textos.etiquetas.mostrarEnMapa} className="flex flex-col">
            {presentes.filter((c) => pasa(ESTILO[c].texto)).map((c) => (
              <span key={c} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={c === 'tecnico' ? 'size-4 shrink-0 rounded-full border-2 border-white shadow' : 'gior-poi shrink-0'}
                  style={{ background: ESTILO[c].color }}
                >
                  {ESTILO[c].letra}
                </span>
                <Casilla
                  etiqueta={ESTILO[c].texto}
                  checked={!ocultas.includes(c)}
                  onChange={(e) => setOcultas((o) => (e.target.checked ? o.filter((x) => x !== c) : [...o, c]))}
                />
              </span>
            ))}
            {pasa(textos.etiquetas.verNombres) ? (
              <Casilla etiqueta={textos.etiquetas.verNombres} checked={nombres} onChange={(e) => setNombres(e.target.checked)} />
            ) : null}
          </fieldset>
          {conAsistencia || conProgramadas ? (
            <p className="flex flex-col gap-1 border-t border-borde pt-2 text-sm">
              {conAsistencia ? (
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="gior-aviso gior-aviso-asistencia">!</span>
                  {textos.etiquetas.pideAsistencia}
                </span>
              ) : null}
              {conProgramadas ? (
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="gior-aviso gior-aviso-programada">1</span>
                  {textos.etiquetas.tareasProgramadas}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
