'use client';

import { useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, textos } from '@gior/ui';
import { crearArea, type EstadoNuevaArea } from '@/app/admin/areas/acciones';
import { useEnvio } from './useEnvio';

interface Opcion {
  id: string;
  nombre: string;
}

/** Formulario de la ventana "Nueva especialidad": el mismo alta que la pantalla Especialidades. */
export function NuevaEspecialidad({
  alCrear,
  alCancelar,
  nombreInicial = '',
}: {
  alCrear: (area: Opcion) => void;
  alCancelar: () => void;
  /** Lo que se escribió en Buscar antes de tocar "+ Nueva especialidad". */
  nombreInicial?: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoNuevaArea>(crearArea, {});
  const e = estado.errores ?? {};
  useEffect(() => {
    if (estado.creada) alCrear(estado.creada);
    // Solo cuando llega una especialidad nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.creada]);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="flex flex-wrap items-start gap-5">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="min-w-0 flex-1 basis-48">
          <Entrada name="nombre" maxLength={60} placeholder="Por ejemplo: Refrigeración" defaultValue={nombreInicial} autoFocus />
        </Campo>
        <Campo etiqueta={textos.etiquetas.color} error={e.color}>
          <Entrada name="color" type="color" defaultValue="#0284c7" className="w-20 p-1" />
        </Campo>
      </div>
      <GrupoBotones>
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.crear}
        </Boton>
        <Boton type="button" variante="secundario" onClick={alCancelar}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
