'use client';

import { useActionState, useTransition, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { crearArea, type EstadoNuevaArea } from './acciones';

export function NuevaArea() {
  const [estado, accion, enviando] = useActionState<EstadoNuevaArea, FormData>(crearArea, {});
  const [, iniciar] = useTransition();
  const e = estado.errores ?? {};
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const datos = new FormData(form);
    iniciar(async () => {
      await accion(datos);
    });
  };
  return (
    <section aria-labelledby="nueva-area" className="rounded-xl border border-borde bg-superficie p-5">
      <h2 id="nueva-area" className="text-xl font-semibold">{textos.botones.nuevaArea}</h2>
      <form onSubmit={enviar} className="mt-4 flex flex-col gap-5" noValidate>
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {estado.ok ? <Alerta tono="exito">{textos.mensajes.areaCreada}</Alerta> : null}
        <div className="flex flex-wrap items-start gap-5">
          <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="min-w-0 flex-1 basis-48">
            <Entrada name="nombre" maxLength={60} placeholder="Por ejemplo: Refrigeración" />
          </Campo>
          <Campo etiqueta={textos.etiquetas.color} error={e.color}>
            <Entrada name="color" type="color" defaultValue="#0284c7" className="w-20 p-1" />
          </Campo>
        </div>
        <div>
          <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
            {textos.botones.crear}
          </Boton>
        </div>
      </form>
    </section>
  );
}
