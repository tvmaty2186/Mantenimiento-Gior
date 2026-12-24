'use client';

import { useEffect, useState } from 'react';
import { MapPinPlus, Save } from 'lucide-react';
import { TIPOS_SITIO } from '@gior/shared';
import { Alerta, Boton, Campo, Casilla, Entrada, GrupoBotones, textos } from '@gior/ui';
import type { Sitio } from '@/lib/datos/tipos';
import { TIPO_SITIO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarSitio, type EstadoSitio } from './acciones';
import { ElegirEnMapa } from '@/componentes/ElegirEnMapa';

interface EnVentana {
  alCrear: (sitio: { id: string; nombre: string }) => void;
  alCancelar: () => void;
  /** Lo que se escribió en Buscar antes de tocar "+ Nuevo sitio". */
  nombreInicial?: string;
}

/** Alta y edición de un sitio. Con `enVentana`, es el alta desde la lista de otra planilla (ADR 058). */
export function FormularioSitio({ sitio, enVentana }: { sitio?: Sitio; enVentana?: EnVentana }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSitio>(guardarSitio, {});
  const e = estado.errores ?? {};
  const [lat, setLat] = useState(sitio?.lat?.toString() ?? '');
  const [lng, setLng] = useState(sitio?.lng?.toString() ?? '');
  useEffect(() => {
    if (estado.creado) enVentana?.alCrear(estado.creado);
    // Solo cuando llega un sitio nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.creado]);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {sitio ? (
        <>
          <input type="hidden" name="id" value={sitio.id} />
          <input type="hidden" name="version" value={sitio.version} />
        </>
      ) : null}
      {enVentana ? <input type="hidden" name="enVentana" value="si" /> : null}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={80} defaultValue={sitio?.nombre ?? enVentana?.nombreInicial ?? ''} autoFocus={!!enVentana} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.direccion} opcional error={e.direccion}>
          <Entrada name="direccion" maxLength={200} defaultValue={sitio?.direccion ?? ''} autoComplete="street-address" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.radio} ayuda={textos.ayudas.radioSitio} error={e.radioM}>
          <Entrada name="radioM" type="number" inputMode="numeric" min={20} max={2000} defaultValue={sitio?.radioM ?? 100} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.latitud} error={e.lat}>
          <Entrada name="lat" inputMode="decimal" value={lat} onChange={(ev) => setLat(ev.target.value)} placeholder="-34.603700" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.longitud} error={e.lng}>
          <Entrada name="lng" inputMode="decimal" value={lng} onChange={(ev) => setLng(ev.target.value)} placeholder="-58.381600" />
        </Campo>
      </div>
      {enVentana ? null : <ElegirEnMapa lat={lat} lng={lng} alCambiar={(a, b) => { setLat(a); setLng(b); }} />}
      <fieldset className="flex flex-col gap-2" aria-describedby={e.tipos ? 'error-tipos' : undefined}>
        <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.tipos}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {TIPOS_SITIO.map((t) => (
            <Casilla key={t} name="tipos" value={t} etiqueta={TIPO_SITIO[t]} defaultChecked={sitio?.tipos.includes(t) ?? false} />
          ))}
        </div>
        {e.tipos ? (
          <p id="error-tipos" data-error-campo="" className="text-sm font-semibold text-peligro">
            {e.tipos}
          </p>
        ) : null}
      </fieldset>
      <Casilla name="activo" value="si" etiqueta={textos.etiquetas.activo} defaultChecked={sitio?.activo ?? true} />
      <GrupoBotones>
        <Boton type="submit" icono={sitio ? <Save className="size-5" /> : <MapPinPlus className="size-5" />} cargando={enviando}>
          {sitio ? textos.botones.guardar : enVentana ? textos.botones.crear : textos.botones.crearSitio}
        </Boton>
        {enVentana ? (
          <Boton type="button" variante="secundario" onClick={enVentana.alCancelar}>
            {textos.botones.cancelar}
          </Boton>
        ) : null}
      </GrupoBotones>
    </form>
  );
}
