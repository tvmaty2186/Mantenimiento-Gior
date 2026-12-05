'use client';

import { useActionState, useTransition, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import { crearFormulario, type EstadoNuevoFormulario } from '../acciones';

export function NuevoFormulario({ areas }: { areas: Array<{ id: string; nombre: string }> }) {
  const [estado, accion, enviando] = useActionState<EstadoNuevoFormulario, FormData>(crearFormulario, {});
  const [, iniciar] = useTransition();
  const e = estado.errores ?? {};
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const datos = new FormData(ev.currentTarget);
    iniciar(async () => {
      await accion(datos);
    });
  };
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5 rounded-xl border border-borde bg-superficie p-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
        <Entrada name="nombre" maxLength={120} placeholder="Por ejemplo: Control de cámara frigorífica" />
      </Campo>
      <Campo etiqueta={textos.etiquetas.descripcion} error={e.descripcion} opcional>
        <AreaTexto name="descripcion" maxLength={500} />
      </Campo>
      <Campo etiqueta={textos.etiquetas.area} error={e.areaId} opcional>
        <Selector name="areaId" defaultValue="">
          <option value="">—</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </Selector>
      </Campo>
      <div>
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.crearFormulario}
        </Boton>
      </div>
    </form>
  );
}
