'use client';

import { ArrowRightLeft } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { ElegirConAlta } from '@/componentes/crear/DesplegableConAlta';
import { useEnvio } from '@/componentes/useEnvio';
import { trasladarEquipo, type EstadoFormulario } from './acciones';

export function Traslado({
  equipo,
  locales,
}: {
  equipo: { id: string; version: number; localId: string };
  locales: { id: string; nombre: string }[];
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoFormulario>(trasladarEquipo, {});
  const e = estado.errores ?? {};
  return (
    <section aria-labelledby="trasladar" className="hoja p-5">
      <h2 id="trasladar" className="text-xl font-semibold">{textos.titulos.trasladar}</h2>
      <p className="mt-1 text-texto-2">{textos.ayudas.trasladoEquipo}</p>
      <form onSubmit={enviar} className="mt-4 flex flex-col gap-5" noValidate>
        <input type="hidden" name="id" value={equipo.id} />
        <input type="hidden" name="version" value={equipo.version} />
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {estado.ok ? <Alerta tono="exito">{textos.mensajes.equipoTrasladado}</Alerta> : null}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.localDestino} error={e.localDestino}>
            <ElegirConAlta alta="local" name="localDestino" opciones={locales.filter((l) => l.id !== equipo.localId)} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.motivo} error={e.motivo}>
            <Entrada name="motivo" maxLength={250} placeholder="Por ejemplo: remodelación del local" />
          </Campo>
        </div>
        <div>
          <Boton type="submit" variante="secundario" icono={<ArrowRightLeft className="size-5" />} cargando={enviando}>
            {textos.botones.trasladar}
          </Boton>
        </div>
      </form>
    </section>
  );
}
