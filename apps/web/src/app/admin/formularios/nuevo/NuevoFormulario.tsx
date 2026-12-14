'use client';

import { useActionState, useTransition, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, textos } from '@gior/ui';
import { ElegirConAlta } from '@/componentes/crear/DesplegableConAlta';
import { crearFormulario, type EstadoNuevoFormulario } from '../acciones';

export function NuevoFormulario({
  areas,
  volver = null,
  nombre = '',
}: {
  areas: Array<{ id: string; nombre: string }>;
  /** Creado desde la lista de un plan o una OT (ADR 086): al publicarlo se vuelve ahí. */
  volver?: string | null;
  nombre?: string;
}) {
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
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5 hoja p-5">
      {volver ? <input type="hidden" name="volver" value={volver} /> : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
        <Entrada name="nombre" defaultValue={nombre} maxLength={120} placeholder="Por ejemplo: Control de cámara frigorífica" />
      </Campo>
      <Campo etiqueta={textos.etiquetas.descripcion} error={e.descripcion} opcional>
        <AreaTexto name="descripcion" maxLength={500} />
      </Campo>
      <Campo etiqueta={textos.etiquetas.area} error={e.areaId} opcional>
        <ElegirConAlta alta="especialidad" name="areaId" opcional opciones={areas} />
      </Campo>
      <div>
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.crearFormulario}
        </Boton>
      </div>
    </form>
  );
}
