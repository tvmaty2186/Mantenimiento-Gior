'use client';

import { useState } from 'react';
import type { VehiculoDelDia, VehiculoEnUso } from '@gior/shared';
import { Alerta, Boton, Campo, Selector, Ventana, textos } from '@gior/ui';
import type { ParaVehiculo } from '@/lib/datos/tipos';

export interface EleccionVehiculo {
  para: ParaVehiculo;
  /** La cuadrilla o el técnico. */
  titulo: string;
  actual: VehiculoEnUso | null;
  /** Quiénes pueden manejar (vacío si anda solo: maneja él). */
  manejan: Array<{ id: string; nombre: string }>;
}

/** Vehículo del día de una cuadrilla o de uno que anda solo (ADR 155). Si lo tiene otro, se avisa antes de sacárselo. */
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
  alListo: (vehiculoId: string | null, para: ParaVehiculo) => void;
}) {
  return (
    <Ventana abierta={eleccion !== null} titulo={eleccion ? `${textos.etiquetas.vehiculo}: ${eleccion.titulo}` : ''} alCerrar={alCerrar}>
      {eleccion ? <Lista eleccion={eleccion} {...resto} /> : null}
    </Ventana>
  );
}

function Lista({
  eleccion: { para, titulo, actual, manejan },
  vehiculos,
  enviando,
  error,
  alListo,
}: {
  eleccion: EleccionVehiculo;
  vehiculos: VehiculoDelDia[];
  enviando: boolean;
  error: string | undefined;
  alListo: (vehiculoId: string | null, para: ParaVehiculo) => void;
}) {
  const [elegido, setElegido] = useState(actual?.id ?? '');
  const [conductor, setConductor] = useState(actual?.conductorId ?? '');
  if (vehiculos.length === 0) {
    return (
      <p className="text-texto-2">
        {textos.mensajes.sinVehiculos} {textos.ayudas.sinVehiculos}
      </p>
    );
  }
  const opciones = [null, ...vehiculos];
  return (
    <div className="flex flex-col gap-4">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <fieldset className="flex max-h-96 flex-col overflow-y-auto rounded border border-borde">
        <legend className="sr-only">{textos.etiquetas.vehiculo}</legend>
        {opciones.map((v) => {
          const deOtro = v?.loTiene && v.loTiene !== titulo ? v.loTiene : null;
          const id = v?.id ?? '';
          return (
            <label key={id} className="flex min-h-12 shrink-0 cursor-pointer items-center gap-3 border-b border-borde px-3 py-2 last:border-b-0 hover:bg-superficie">
              <input type="radio" name="vehiculo" className="size-5 shrink-0 accent-marca" checked={elegido === id} onChange={() => setElegido(id)} />
              <span className="flex min-w-0 flex-1 flex-col [overflow-wrap:anywhere]">
                <span className="font-semibold">{v ? v.nombre : textos.botones.sinVehiculo}</span>
                {v && (v.modelo || v.patente) ? <span className="numeros text-sm text-texto-2">{[v.modelo, v.patente].filter(Boolean).join(' · ')}</span> : null}
                {deOtro ? (
                  <span className="text-sm font-semibold text-alerta">
                    {(elegido === id ? textos.mensajes.loSacaDe : textos.etiquetas.loTiene).replace('{quien}', deOtro)}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </fieldset>
      {elegido && manejan.length > 0 ? (
        <Campo etiqueta={textos.etiquetas.quienManeja}>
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
      <div className="flex justify-end">
        <Boton cargando={enviando} onClick={() => alListo(elegido || null, 'cuadrillaId' in para ? { ...para, conductorId: elegido && conductor ? conductor : null } : para)}>
          {textos.botones.guardarVehiculo}
        </Boton>
      </div>
    </div>
  );
}
