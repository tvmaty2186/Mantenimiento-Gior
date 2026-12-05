'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Map as MapaLeaflet } from 'leaflet';
import { textos } from '@gior/ui';
import { BotonIcono } from './BotonIcono';

/** Zona con radio: un sitio de la gestión o un local. */
export interface ZonaMapa {
  id: string;
  nombre: string;
  lat: number;
  lng: number;
  radioM: number;
  clase?: 'sitio' | 'local';
}

/** Persona en el mapa (última posición de un técnico). */
export interface MarcadorMapa {
  id: string;
  nombre: string;
  lat: number;
  lng: number;
  /** Atenuado: la posición es vieja (sin señal). */
  atenuado?: boolean;
}

// Colores con contraste ≥ 3:1 sobre el mapa claro (doc 11).
const COLOR = { sitio: '#0e7490', local: '#2f7a3b', tecnico: '#714b67', recorrido: '#714b67' } as const;
const TESELAS = process.env.NEXT_PUBLIC_MAPA_TESELAS || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/**
 * Mapa (Leaflet + OpenStreetMap, ADR 027). Los controles son botones propios (44 px en celular) y la atribución
 * va abajo como texto. Todo lo que muestra el mapa también está en una tabla o lista en la misma pantalla.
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
  const datos = JSON.stringify({ zonas, marcadores, recorrido });

  useEffect(() => {
    let cancelado = false;
    void import('leaflet').then((L) => {
      if (cancelado || !contenedor.current) return;
      const { zonas: z, marcadores: m, recorrido: r } = JSON.parse(datos) as {
        zonas: ZonaMapa[];
        marcadores: MarcadorMapa[];
        recorrido: Array<[number, number]>;
      };
      mapa.current?.remove();
      const mp = L.map(contenedor.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false });
      mapa.current = mp;
      L.tileLayer(TESELAS, { maxZoom: 19 }).addTo(mp);
      const puntos: Array<[number, number]> = [];
      for (const zona of z) {
        const color = COLOR[zona.clase ?? 'sitio'];
        L.circle([zona.lat, zona.lng], { radius: zona.radioM, color, weight: 2, fillOpacity: 0.12 })
          .bindTooltip(zona.nombre)
          .addTo(mp);
        L.circleMarker([zona.lat, zona.lng], { radius: 5, color, weight: 2, fillOpacity: 1 }).bindTooltip(zona.nombre).addTo(mp);
        puntos.push([zona.lat, zona.lng]);
      }
      if (r.length > 1) {
        L.polyline(r, { color: COLOR.recorrido, weight: 3, opacity: 0.8 }).addTo(mp);
        L.circleMarker(r[0]!, { radius: 6, color: COLOR.recorrido, weight: 2, fillColor: '#ffffff', fillOpacity: 1 }).addTo(mp);
        puntos.push(...r);
      }
      for (const p of m) {
        L.circleMarker([p.lat, p.lng], {
          radius: 9,
          color: '#ffffff',
          weight: 2,
          fillColor: COLOR.tecnico,
          fillOpacity: p.atenuado ? 0.45 : 1,
        })
          .bindTooltip(p.nombre, { permanent: true, direction: 'right', offset: [10, 0] })
          .addTo(mp);
        puntos.push([p.lat, p.lng]);
      }
      if (puntos.length === 0) mp.setView([-34.6037, -58.3816], 11);
      else if (puntos.length === 1) mp.setView(puntos[0]!, 16);
      else mp.fitBounds(L.latLngBounds(puntos), { padding: [32, 32], maxZoom: 17 });
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, [datos]);

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <div
          ref={contenedor}
          role="region"
          aria-label={etiqueta}
          className={`${alto} w-full overflow-hidden rounded border border-borde bg-superficie-2`}
        />
        <div className="absolute right-2 top-2 z-[500] flex flex-col gap-2">
          <BotonIcono etiqueta={textos.botones.acercar} icono={<Plus className="size-5" />} onClick={() => mapa.current?.zoomIn()} />
          <BotonIcono etiqueta={textos.botones.alejar} icono={<Minus className="size-5" />} onClick={() => mapa.current?.zoomOut()} />
        </div>
      </div>
      <p className="text-sm text-texto-2">{textos.mensajes.atribucionMapa}</p>
    </div>
  );
}
