'use client';

import { ClipboardList } from 'lucide-react';
import { Alerta, Boton, Campo, GrupoBotones, textos } from '@gior/ui';
import { ElegirUno } from '@/componentes/ElegirUno';
import { useEnvio } from '@/componentes/useEnvio';
import { empezarRecorrida, type EstadoRecorrida } from '../acciones';

export function FormularioRecorrida({
  locales,
  formularios,
}: {
  locales: Array<{ id: string; nombre: string }>;
  formularios: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoRecorrida>(empezarRecorrida, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.local} error={estado.errores?.local}>
          <ElegirUno name="local" opciones={locales} inicial={locales.length === 1 ? locales[0]!.id : ''} textoVacio={textos.etiquetas.elegirUna} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.formulario} error={estado.errores?.formulario}>
          <ElegirUno name="formulario" opciones={formularios} inicial={formularios.length === 1 ? formularios[0]!.id : ''} textoVacio={textos.etiquetas.elegirUna} />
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
