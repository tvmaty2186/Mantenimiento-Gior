'use client';

import { useActionState, useState, useTransition, type FormEvent } from 'react';
import { CheckCircle2, Crosshair, ExternalLink, MapPinOff, Save } from 'lucide-react';
import {
  Alerta,
  Boton,
  Campo,
  Casilla,
  Entrada,
  GrupoBotones,
  Insignia,
  clasesBoton,
  textos,
} from '@gior/ui';
import { formatoCuit } from '@gior/shared';
import type { Local } from '@/lib/datos/tipos';
import { cuitDeSociedad, type SugerenciasLocal } from '@/lib/locales';
import { ESTADO_UBICACION } from '@/componentes/estados';
import { guardarLocal, validarUbicacion, type EstadoFormularioLocal } from './acciones';
import { ElegirEnMapa } from '@/componentes/ElegirEnMapa';

/** Alta y edición de un local, con su ubicación (coordenadas + radio de tolerancia). */
export function FormularioLocal({
  local,
  editable,
  puedeValidar,
  volver,
  sugerencias,
}: {
  local: Local | null;
  /** Marcas, localidades y sociedades ya cargadas en otros locales (ADR 085). */
  sugerencias: SugerenciasLocal;
  editable: boolean;
  puedeValidar: boolean;
  /** Creado desde la lista de otra planilla: al guardar vuelve ahí (ADR 058). */
  volver?: string | null;
}) {
  const [estado, accion, guardando] = useActionState<EstadoFormularioLocal, FormData>(guardarLocal, {});
  const [, iniciar] = useTransition();
  const [lat, setLat] = useState(local?.lat?.toString() ?? '');
  const [lng, setLng] = useState(local?.lng?.toString() ?? '');
  const [cuit, setCuit] = useState(local?.cuit ? formatoCuit(local.cuit) : '');
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [validando, setValidando] = useState(false);
  const e = estado.errores ?? {};

  // Se envía a mano para que React no borre lo escrito si hay errores.
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const datos = new FormData(ev.currentTarget);
    iniciar(() => accion(datos));
  };

  const usarMiUbicacion = () => {
    setAviso(null);
    if (!('geolocation' in navigator)) {
      setAviso({ tono: 'peligro', texto: textos.mensajes.sinGeolocalizacion });
      return;
    }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude.toFixed(6));
        setLng(p.coords.longitude.toFixed(6));
        setBuscando(false);
      },
      () => {
        setAviso({ tono: 'peligro', texto: textos.mensajes.geolocalizacionDenegada });
        setBuscando(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const validar = async () => {
    if (!local) return;
    setValidando(true);
    const r = await validarUbicacion(local.id, local.version);
    setValidando(false);
    setAviso(r.ok ? { tono: 'exito', texto: textos.mensajes.ubicacionValidada } : { tono: 'peligro', texto: r.mensaje });
  };

  const hayCoordenadas = lat.trim() !== '' && lng.trim() !== '';
  const urlMapa = hayCoordenadas
    ? `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=18/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`
    : null;
  const estadoUbicacion = local ? ESTADO_UBICACION[local.ubicacionEstado] : null;

  return (
    <form onSubmit={enviar} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="id" value={local?.id ?? ''} />
      <input type="hidden" name="version" value={local?.version ?? ''} />
      {volver ? <input type="hidden" name="volver" value={volver} /> : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.localGuardado}</Alerta> : null}
      {!editable ? <Alerta tono="info">{textos.mensajes.sinPermisoEditarDatos}</Alerta> : null}

      <fieldset disabled={!editable || guardando} className="flex min-w-0 flex-col gap-6">
        <section aria-labelledby="datos-local" className="hoja p-5">
          <h2 id="datos-local" className="text-xl font-semibold">{textos.titulos.datosLocal}</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
              <Entrada name="nombre" defaultValue={local?.nombre ?? ''} maxLength={120} required />
            </Campo>
            <Campo etiqueta={textos.etiquetas.codigo} opcional error={e.codigo} ayuda="Abreviatura interna, por ejemplo PAL.">
              <Entrada name="codigo" defaultValue={local?.codigo ?? ''} maxLength={30} className="max-w-48" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.direccion} opcional error={e.direccion} className="md:col-span-2">
              <Entrada name="direccion" defaultValue={local?.direccion ?? ''} maxLength={250} autoComplete="street-address" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.telefono} opcional error={e.telefono}>
              <Entrada name="telefono" type="tel" inputMode="tel" defaultValue={local?.telefono ?? ''} maxLength={40} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.horario} opcional error={e.horario}>
              <Entrada name="horario" defaultValue={local?.horario ?? ''} maxLength={120} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.marca} opcional error={e.marca}>
              <Entrada name="marca" list="sugerencias-marca" defaultValue={local?.marca ?? ''} maxLength={60} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.localidad} opcional error={e.localidad}>
              <Entrada name="localidad" list="sugerencias-localidad" defaultValue={local?.localidad ?? ''} maxLength={80} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.razonSocial} opcional error={e.razonSocial} ayuda={textos.ayudas.razonSocial}>
              <Entrada
                name="razonSocial"
                list="sugerencias-sociedad"
                defaultValue={local?.razonSocial ?? ''}
                maxLength={120}
                onChange={(ev) => {
                  const conocido = cuitDeSociedad(sugerencias, ev.target.value);
                  if (conocido && cuit.trim() === '') setCuit(formatoCuit(conocido));
                }}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.cuit} opcional error={e.cuit} ayuda={textos.ayudas.cuit}>
              <Entrada name="cuit" inputMode="numeric" autoComplete="off" maxLength={13} value={cuit} onChange={(ev) => setCuit(ev.target.value)} className="max-w-48" />
            </Campo>
            <datalist id="sugerencias-marca">{sugerencias.marcas.map((m) => <option key={m} value={m} />)}</datalist>
            <datalist id="sugerencias-localidad">{sugerencias.localidades.map((m) => <option key={m} value={m} />)}</datalist>
            <datalist id="sugerencias-sociedad">{sugerencias.sociedades.map((m) => <option key={m.razonSocial} value={m.razonSocial} />)}</datalist>
            <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={local?.activo ?? true} />
          </div>
        </section>

        <section aria-labelledby="ubicacion-local" className="hoja p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="ubicacion-local" className="text-xl font-semibold">{textos.etiquetas.ubicacion}</h2>
            {estadoUbicacion ? <Insignia tono={estadoUbicacion.tono}>{estadoUbicacion.texto}</Insignia> : null}
          </div>
          <p className="mt-1 text-texto-2">{textos.ayudas.ubicacionLocal}</p>

          {local?.ubicacionEstado === 'provisoria' ? (
            <div className="mt-4">
              <Alerta tono="alerta">{textos.ayudas.ubicacionProvisoria}</Alerta>
            </div>
          ) : null}
          {aviso ? (
            <div className="mt-4">
              <Alerta tono={aviso.tono}>{aviso.texto}</Alerta>
            </div>
          ) : null}

          <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <Campo etiqueta={textos.etiquetas.latitud} opcional error={e.lat}>
              <Entrada name="lat" inputMode="decimal" value={lat} onChange={(ev) => setLat(ev.target.value)} placeholder="-34.603700" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.longitud} opcional error={e.lng}>
              <Entrada name="lng" inputMode="decimal" value={lng} onChange={(ev) => setLng(ev.target.value)} placeholder="-58.381600" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.radio} error={e.radioM} ayuda={textos.ayudas.radio}>
              <Entrada name="radioM" type="number" inputMode="numeric" min={20} max={2000} defaultValue={local?.radioM ?? 150} />
            </Campo>
          </div>
          <div className="mt-5">
            <ElegirEnMapa lat={lat} lng={lng} alCambiar={(a, b) => { setLat(a); setLng(b); }} />
          </div>
          <GrupoBotones className="mt-5">
            <Boton variante="secundario" icono={<Crosshair className="size-5" />} onClick={usarMiUbicacion} cargando={buscando}>
              {textos.botones.usarMiUbicacion}
            </Boton>
            {urlMapa ? (
              <a href={urlMapa} target="_blank" rel="noopener noreferrer" className={clasesBoton({ variante: 'secundario' })}>
                <span aria-hidden="true" className="inline-flex size-5 items-center justify-center">
                  <ExternalLink className="size-5" />
                </span>
                <span>{textos.botones.verEnMapa}</span>
              </a>
            ) : null}
            {hayCoordenadas ? (
              <Boton
                variante="terciario"
                icono={<MapPinOff className="size-5" />}
                onClick={() => {
                  setLat('');
                  setLng('');
                }}
              >
                {textos.botones.quitarUbicacion}
              </Boton>
            ) : null}
            {local?.ubicacionEstado === 'provisoria' && puedeValidar ? (
              <Boton variante="secundario" icono={<CheckCircle2 className="size-5" />} onClick={validar} cargando={validando}>
                {textos.botones.validarUbicacion}
              </Boton>
            ) : null}
          </GrupoBotones>
        </section>
      </fieldset>

      {editable ? (
        <div>
          <Boton type="submit" icono={<Save className="size-5" />} cargando={guardando}>
            {volver ? textos.botones.guardarYVolver : textos.botones.guardarLocal}
          </Boton>
        </div>
      ) : null}
    </form>
  );
}
