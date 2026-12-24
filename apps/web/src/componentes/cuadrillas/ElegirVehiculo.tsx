'use client';

import { useState } from 'react';
import type { VehiculoDelDia, VehiculoEnUso } from '@gior/shared';
import { Alerta, Boton, Campo, Selector, Ventana, textos } from '@gior/ui';

export interface EleccionVehiculo {
  /** La cuadrilla o el técnico. */
  titulo: string;
  actual: VehiculoEnUso | null;
  /** Quiénes lo pueden llevar: los de la cuadrilla, o solo él. */
  manejan: Array<{ id: string; nombre: string }>;
}

/** Darle un vehículo a alguien (ADR 156): queda a su nombre cuando lo recibe en la app. Si lo tiene otro, se avisa. */
export function ElegirVehiculo({
  eleccion,
  alCerrar,
  ...resto
}: {
  eleccion: EleccionVehiculo | null;
  vehiculos: VehiculoDelDia[];
  enviando: boolean;
  error: string | undefined;
  alCerrar: () => void;
  alListo: (vehiculoId: string | null, usuarioId: string) => void;
}) {
  return (
    <Ventana abierta={eleccion !== null} titulo={eleccion ? `${textos.etiquetas.vehiculo}: ${eleccion.titulo}` : ''} alCerrar={alCerrar}>
      {eleccion ? <Lista eleccion={eleccion} {...resto} /> : null}
    </Ventana>
  );
}

function Lista({
  eleccion: { actual, manejan },
  vehiculos,
  enviando,
  error,
  alListo,
}: {
  eleccion: EleccionVehiculo;
  vehiculos: VehiculoDelDia[];
  enviando: boolean;
  error: string | undefined;
  alListo: (vehiculoId: string | null, usuarioId: string) => void;
}) {
  const [elegido, setElegido] = useState(actual?.id ?? '');
  const [conductor, setConductor] = useState(actual?.conductorId ?? (manejan.length === 1 ? manejan[0]!.id : ''))
  const [falta, setFalta] = useState(false);
  if (vehiculos.length === 0) {
    return (
      <p className="text-texto-2">
        {textos.mensajes.sinVehiculos} {textos.ayudas.sinVehiculos}
      </p>
    );
  }
  // Sin vehículo solo tiene sentido si ahora hay uno.
  const opciones = [...(actual ? [null] : []), ...vehiculos];
  return (
    <div className="flex flex-col gap-4">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <fieldset className="flex max-h-96 flex-col overflow-y-auto rounded border border-borde">
        <legend className="sr-only">{textos.etiquetas.vehiculo}</legend>
        {opciones.map((v) => {
          const deOtro = v?.loTiene && v.loTieneId !== conductor ? v.loTiene : null;
          const id = v?.id ?? '';
          return (
            <label key={id} className="flex min-h-12 shrink-0 cursor-pointer items-center gap-3 border-b border-borde px-3 py-2 last:border-b-0 hover:bg-superficie">
              <input type="radio" name="vehiculo" className="size-5 shrink-0 accent-marca" checked={elegido === id} onChange={() => setElegido(id)} />
              <span className="flex min-w-0 flex-1 flex-col [overflow-wrap:anywhere]">
                <span className="font-semibold">{v ? v.nombre : textos.botones.sinVehiculo}</span>
                {v && (v.modelo || v.patente) ? <span className="numeros text-sm text-texto-2">{[v.modelo, v.patente].filter(Boolean).join(' · ')}</span> : null}
                {deOtro ? (
                  <span className="text-sm font-semibold text-alerta">
                    {textos.etiquetas.loTiene.replace('{quien}', deOtro)}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </fieldset>
      {elegido && manejan.length > 1 ? (
        <Campo etiqueta={textos.vehiculos.quienLoLleva} error={falta && !conductor ? textos.vehiculos.elegiQuien : undefined}>
          <Selector value={conductor} onChange={(e) => setConductor(e.target.value)}>
            <option value="">{textos.etiquetas.sinDefinir}</option>
            {manejan.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      ) : null}
      {elegido ? <p className="text-sm text-texto-2">{textos.vehiculos.cambiaAlRecibir}</p> : null}
      <div className="flex justify-end">
        <Boton
          cargando={enviando}
          disabled={!elegido && !actual}
          onClick={() => (elegido && !conductor ? setFalta(true) : alListo(elegido || null, conductor))}
        >
          {elegido ? textos.vehiculos.dar : textos.vehiculos.dejarLibre}
        </Boton>
      </div>
    </div>
  );
}
