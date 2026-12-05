'use client';

import { useActionState, useTransition, type FormEvent } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import { trasladarEquipo, type EstadoFormulario } from './acciones';

export function Traslado({
  equipo,
  locales,
}: {
  equipo: { id: string; version: number; localId: string };
  locales: { id: string; nombre: string }[];
}) {
  const [estado, accion, enviando] = useActionState<EstadoFormulario, FormData>(trasladarEquipo, {});
  const [, iniciar] = useTransition();
  const e = estado.errores ?? {};
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const datos = new FormData(form);
    iniciar(() => accion(datos));
  };
  return (
    <section aria-labelledby="trasladar" className="rounded-xl border border-borde bg-superficie p-5">
      <h2 id="trasladar" className="text-xl font-semibold">{textos.titulos.trasladar}</h2>
      <p className="mt-1 text-texto-2">{textos.ayudas.trasladoEquipo}</p>
      <form onSubmit={enviar} className="mt-4 flex flex-col gap-5" noValidate>
        <input type="hidden" name="id" value={equipo.id} />
        <input type="hidden" name="version" value={equipo.version} />
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {estado.ok ? <Alerta tono="exito">{textos.mensajes.equipoTrasladado}</Alerta> : null}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.localDestino} error={e.localDestino}>
            <Selector name="localDestino" defaultValue="">
              <option value="">Elegí un local</option>
              {locales
                .filter((l) => l.id !== equipo.localId)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
            </Selector>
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
