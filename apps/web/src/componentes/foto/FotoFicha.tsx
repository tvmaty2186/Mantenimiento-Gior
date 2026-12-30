'use client';

import { useRef, useState, useTransition } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import type { EntidadConFoto } from '@/lib/datos/tipos';
import { achicarFoto } from '@/lib/fotos';
import { Miniatura, urlFoto } from './Miniatura';
import { quitarFoto, subirFoto } from './acciones';

/**
 * Foto de un artículo o una herramienta, arriba en su ficha (ADR 163). Se sube apenas se elige; tocarla la abre grande.
 * Quien no administra solo la ve; si no hay foto, no ve nada.
 */
export function FotoFicha({
  entidad,
  id,
  nombre,
  fotoId,
  origen,
  ayuda,
  administra,
}: {
  entidad: EntidadConFoto;
  id: string;
  nombre: string;
  fotoId: string | null;
  /** De dónde salió ("De la auditoría del …"). */
  origen?: string | undefined;
  ayuda: string;
  administra: boolean;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [quitando, setQuitando] = useState(false);
  const [enviando, iniciar] = useTransition();
  if (!fotoId && !administra) return null;

  const elegida = (archivo: File | undefined) => {
    if (!archivo) return;
    setError(null);
    iniciar(async () => {
      const chica = await achicarFoto(archivo);
      if (!chica.type.startsWith('image/')) return setError(textos.mensajes.fotoNoImagen);
      if (chica.size > TAMANO_MAXIMO_ARCHIVO) return setError(textos.mensajes.fotoPesada);
      const datos = new FormData();
      datos.set('foto', chica);
      setError((await subirFoto(entidad, id, datos)).mensaje);
    });
  };
  const quitar = () =>
    iniciar(async () => {
      setError((await quitarFoto(entidad, id)).mensaje);
      setQuitando(false);
    });

  return (
    <section aria-labelledby="foto" className="hoja flex flex-wrap items-start gap-4 p-5 sm:items-center sm:gap-5">
      {fotoId ? (
        <a href={urlFoto(fotoId)} target="_blank" rel="noreferrer" className="block shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- sirve la ruta /admin/archivos, con permiso */}
          <img src={urlFoto(fotoId)} alt={nombre} className="size-24 rounded border border-borde bg-superficie object-cover sm:size-40" />
        </a>
      ) : (
        <Miniatura fotoId={null} className="size-20 sm:size-24" />
      )}
      <div className="flex min-w-0 flex-1 basis-44 flex-col gap-3">
        <div>
          <h2 id="foto" className="text-xl font-semibold">{textos.etiquetas.fotoLegajo}</h2>
          {origen ? <p>{origen}</p> : null}
          {administra ? <p className="text-texto-2">{ayuda}</p> : null}
        </div>
        {error ? <Alerta tono="peligro">{error}</Alerta> : null}
        {administra ? (
          <>
            <input
              ref={campo}
              type="file"
              accept="image/*"
              aria-label={textos.etiquetas.fotoNueva}
              tabIndex={-1}
              className="sr-only"
              onChange={(ev) => {
                elegida(ev.currentTarget.files?.[0]);
                ev.currentTarget.value = '';
              }}
            />
            {quitando ? (
              <>
                <Alerta tono="alerta">{textos.mensajes.quitarFotoSeguro}</Alerta>
                <GrupoBotones>
                  <Boton type="button" variante="peligro" icono={<Trash2 className="size-5" />} cargando={enviando} onClick={quitar}>
                    {textos.botones.quitar}
                  </Boton>
                  <Boton type="button" variante="secundario" onClick={() => setQuitando(false)}>
                    {textos.botones.dejarComoEsta}
                  </Boton>
                </GrupoBotones>
              </>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Boton type="button" variante="secundario" icono={<Camera className="size-5" />} cargando={enviando} onClick={() => campo.current?.click()}>
                  {fotoId ? textos.botones.cambiarFoto : textos.botones.subirFoto}
                </Boton>
                {fotoId ? (
                  <Boton type="button" variante="secundario" icono={<Trash2 className="size-5" />} disabled={enviando} onClick={() => setQuitando(true)}>
                    {textos.botones.quitarFoto}
                  </Boton>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}

/** Aviso después de tocar la foto o de crear algo con una foto que no subió (`?foto=`). */
export function AvisoFoto({ valor }: { valor: string | undefined }) {
  if (valor === 'guardada') return <Alerta tono="exito">{textos.mensajes.fotoGuardada}</Alerta>;
  if (valor === 'quitada') return <Alerta tono="exito">{textos.mensajes.fotoQuitada}</Alerta>;
  if (valor === 'fallo') return <Alerta tono="alerta">{textos.mensajes.fotoNoSubio}</Alerta>;
  return null;
}
