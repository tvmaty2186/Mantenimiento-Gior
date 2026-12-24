'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Map as MapaLeaflet, Marker } from 'leaflet';
import { textos } from '@gior/ui';
import { BotonIcono } from './BotonIcono';

const TESELAS = process.env.NEXT_PUBLIC_MAPA_TESELAS || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const PIN = '<span class="gior-pin"><span class="gior-poi" style="background:#b42318">●</span></span>';

const numero = (t: string) => {
  const n = Number(t.replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) ? n : null;
};

/**
 * Marcar un lugar tocando el mapa (informe de prueba 16/12: "escribir latitud y longitud es imposible").
 * Tocar pone la marca; también se puede arrastrar. Las cajas de Latitud y Longitud siguen y se llenan solas.
 */
export function ElegirEnMapa({ lat, lng, alCambiar }: { lat: string; lng: string; alCambiar: (lat: string, lng: string) => void }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const marca = useRef<Marker | null>(null);
  const aviso = useRef(alCambiar);
  aviso.current = alCambiar;
  const [cargado, setCargado] = useState(false);
  const [listo, setListo] = useState(false);
  const la = numero(lat);
  const ln = numero(lng);
  const valido = la !== null && ln !== null && Math.abs(la) <= 90 && Math.abs(ln) <= 180;

  useEffect(() => {
    let cancelado = false;
    void import('leaflet').then((L) => {
      if (cancelado || !contenedor.current || mapa.current) return;
      const mp = L.map(contenedor.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false });
      mapa.current = mp;
      const capa = L.tileLayer(TESELAS, { maxZoom: 19 }).addTo(mp);
      capa.once('load', () => setCargado(true));
      setTimeout(() => setCargado(true), 8000);
      mp.setView([-34.6037, -58.3816], 11);
      const poner = (p: { lat: number; lng: number }) => aviso.current(p.lat.toFixed(6), p.lng.toFixed(6));
      mp.on('click', (ev) => poner(ev.latlng));
      marca.current = L.marker([0, 0], { icon: L.divIcon({ html: PIN, className: '', iconSize: [0, 0] }), draggable: true, keyboard: false, title: textos.etiquetas.lugarMarcado });
      marca.current.on('dragend', () => marca.current && poner(marca.current.getLatLng()));
      setListo(true);
    });
    return () => {
      cancelado = true;
    };
  }, []);

  // Dibuja la marca con lo que haya en Latitud y Longitud (escrito, tocado o de "Usar mi ubicación").
  useEffect(() => {
    const mp = mapa.current;
    const m = marca.current;
    if (!listo || !mp || !m) return;
    if (!valido) {
      m.remove();
      return;
    }
    const yaEstaba = mp.hasLayer(m);
    m.setLatLng([la!, ln!]).addTo(mp);
    if (!yaEstaba) mp.setView([la!, ln!], 16);
    else if (!mp.getBounds().contains([la!, ln!])) mp.panTo([la!, ln!]);
  }, [listo, la, ln, valido]);

  useEffect(
    () => () => {
      mapa.current?.remove();
      mapa.current = null;
    },
    [],
  );

  return (
    <div className="flex flex-col gap-2">
      <p className="text-texto-2">{textos.ayudas.tocaElMapa}</p>
      {/* isolate: las capas de Leaflet (z-index hasta 1000) no pasan por encima del menú ni de la barra de arriba. */}
      <div className="relative isolate">
        <div ref={contenedor} role="region" aria-label={textos.etiquetas.marcarEnMapa} className="h-72 w-full overflow-hidden rounded border border-borde bg-superficie-2 lg:h-80" />
        {cargado ? null : (
          <p role="status" className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center text-texto-2">
            {textos.mensajes.cargandoMapa}
          </p>
        )}
        <div className="absolute right-2 top-2 z-[500] flex flex-col gap-2">
          <BotonIcono etiqueta={textos.botones.acercar} icono={<Plus className="size-5" />} onClick={() => mapa.current?.zoomIn()} />
          <BotonIcono etiqueta={textos.botones.alejar} icono={<Minus className="size-5" />} onClick={() => mapa.current?.zoomOut()} />
        </div>
      </div>
      <p className="text-sm text-texto-2">{textos.mensajes.atribucionMapa}</p>
    </div>
  );
}
