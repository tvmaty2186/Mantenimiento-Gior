'use client';

import { MapPinPlus, Save } from 'lucide-react';
import { TIPOS_SITIO } from '@gior/shared';
import { Alerta, Boton, Campo, Casilla, Entrada, textos } from '@gior/ui';
import type { Sitio } from '@/lib/datos/tipos';
import { TIPO_SITIO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarSitio, type EstadoSitio } from './acciones';

export function FormularioSitio({ sitio }: { sitio?: Sitio }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSitio>(guardarSitio, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {sitio ? (
        <>
          <input type="hidden" name="id" value={sitio.id} />
          <input type="hidden" name="version" value={sitio.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={80} defaultValue={sitio?.nombre ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.direccion} opcional error={e.direccion}>
          <Entrada name="direccion" maxLength={200} defaultValue={sitio?.direccion ?? ''} autoComplete="street-address" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.radio} ayuda={textos.ayudas.radioSitio} error={e.radioM}>
          <Entrada name="radioM" type="number" inputMode="numeric" min={20} max={2000} defaultValue={sitio?.radioM ?? 100} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.latitud} error={e.lat}>
          <Entrada name="lat" inputMode="decimal" defaultValue={sitio?.lat ?? ''} placeholder="-34.603700" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.longitud} error={e.lng}>
          <Entrada name="lng" inputMode="decimal" defaultValue={sitio?.lng ?? ''} placeholder="-58.381600" />
        </Campo>
      </div>
      <fieldset className="flex flex-col gap-2" aria-describedby={e.tipos ? 'error-tipos' : undefined}>
        <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.tipos}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {TIPOS_SITIO.map((t) => (
            <Casilla key={t} name="tipos" value={t} etiqueta={TIPO_SITIO[t]} defaultChecked={sitio?.tipos.includes(t) ?? false} />
          ))}
        </div>
        {e.tipos ? (
          <p id="error-tipos" className="text-sm font-semibold text-peligro">
            {e.tipos}
          </p>
        ) : null}
      </fieldset>
      <Casilla name="activo" value="si" etiqueta={textos.etiquetas.activo} defaultChecked={sitio?.activo ?? true} />
      <div>
        <Boton type="submit" icono={sitio ? <Save className="size-5" /> : <MapPinPlus className="size-5" />} cargando={enviando}>
          {sitio ? textos.botones.guardar : textos.botones.nuevoSitio}
        </Boton>
      </div>
    </form>
  );
}
