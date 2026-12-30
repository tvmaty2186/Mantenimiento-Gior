'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import { eliminarRecorrida } from '../acciones';

/** Quien empezó la recorrida, mientras no la terminó ni envió el formulario, la puede eliminar (ADR 115). */
export function EliminarRecorrida({ ordenId, version }: { ordenId: string; version: number }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <section aria-labelledby="eliminar-recorrida" className="hoja flex flex-col gap-3 p-5">
      <h2 id="eliminar-recorrida" className="text-xl font-semibold">{textos.titulos.eliminarRecorrida}</h2>
      {abierto ? (
        <div className="flex flex-col gap-3" role="group" aria-label={textos.botones.eliminarRecorrida}>
          {error ? <Alerta tono="peligro">{error}</Alerta> : <Alerta tono="alerta">{textos.mensajes.confirmarEliminarRecorrida}</Alerta>}
          <GrupoBotones alinear="inicio">
            {error ? null : (
              <Boton
                type="button"
                variante="peligro"
                icono={<Trash2 className="size-5" />}
                cargando={enviando}
                onClick={() =>
                  iniciar(async () => {
                    const r = await eliminarRecorrida(ordenId, version);
                    if (r) setError(r.mensaje);
                  })
                }
              >
                {textos.botones.siEliminar}
              </Boton>
            )}
            <Boton type="button" variante="secundario" onClick={() => { setAbierto(false); setError(null); }}>
              {textos.botones.dejarComoEsta}
            </Boton>
          </GrupoBotones>
        </div>
      ) : (
        <>
          <p className="text-texto-2">{textos.ayudas.eliminarRecorrida}</p>
          <GrupoBotones alinear="inicio">
            <Boton type="button" variante="peligro" icono={<Trash2 className="size-5" />} onClick={() => setAbierto(true)}>
              {textos.botones.eliminarRecorrida}
            </Boton>
          </GrupoBotones>
        </>
      )}
    </section>
  );
}
