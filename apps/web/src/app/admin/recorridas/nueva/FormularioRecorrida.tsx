'use client';

import { useActionState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Alerta, Boton, Campo, GrupoBotones, Selector, textos } from '@gior/ui';
import { empezarRecorrida, type EstadoRecorrida } from '../acciones';

export function FormularioRecorrida({
  locales,
  formularios,
}: {
  locales: Array<{ id: string; nombre: string }>;
  formularios: Array<{ id: string; nombre: string }>;
}) {
  const [estado, accion, enviando] = useActionState<EstadoRecorrida, FormData>(empezarRecorrida, {});
  return (
    <form action={accion} className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.local} error={estado.errores?.local}>
          <Selector name="local" defaultValue={locales.length === 1 ? locales[0]!.id : ''}>
            <option value="">{textos.etiquetas.elegir}</option>
            {locales.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.formulario} error={estado.errores?.formulario}>
          <Selector name="formulario" defaultValue={formularios.length === 1 ? formularios[0]!.id : ''}>
            <option value="">{textos.etiquetas.elegir}</option>
            {formularios.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <GrupoBotones alinear="inicio">
        <Boton type="submit" icono={<ClipboardList className="size-5" />} cargando={enviando}>
          {textos.botones.empezarRecorrida}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
