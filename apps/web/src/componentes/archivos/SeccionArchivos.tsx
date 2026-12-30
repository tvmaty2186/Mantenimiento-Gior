import { ExternalLink } from 'lucide-react';
import { tamanoLegible } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import type { Archivo } from '@/lib/datos/tipos';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { fechaHora } from '@/lib/fechas';
import { SubirArchivoEntidad } from './SubirArchivoEntidad';
import { BotonQuitarArchivo } from '@/componentes/eliminar/BotonQuitarArchivo';

/** "Fotos y archivos" de un ticket o una OT (ADR 043): fotos en miniatura, videos para mirar (ADR 135), el resto en lista, y el botón para subir. */
export function SeccionArchivos({
  entidad,
  entidadId,
  archivos,
  puedeSubir,
  subido,
  quitado = false,
  portal = false,
}: {
  entidad: 'ticket' | 'orden' | 'solicitud';
  entidadId: string;
  archivos: Archivo[];
  puedeSubir: boolean;
  subido: boolean;
  /** Volvió de quitar un archivo (ADR 105). */
  quitado?: boolean;
  /** En el portal del encargado, después de subir vuelve a /local (ADR 068). */
  portal?: boolean;
}) {
  const fotos = archivos.filter((a) => a.tipoMime.startsWith('image/'));
  // Videos cortos del reporte del local (ADR 135): se miran ahí mismo.
  const videos = archivos.filter((a) => a.tipoMime.startsWith('video/'));
  const otros = archivos.filter((a) => !a.tipoMime.startsWith('image/') && !a.tipoMime.startsWith('video/'));
  return (
    <section id="archivos" aria-labelledby="titulo-archivos" className={`hoja flex scroll-mt-20 flex-col gap-4 ${portal ? 'p-4' : 'p-5'}`}>
      <h2 id="titulo-archivos" className="text-xl font-semibold">{portal ? textos.portal.fotos : textos.titulos.fotosArchivos}</h2>
      {subido ? <Alerta tono="exito">{portal ? textos.portal.fotoSubida : textos.mensajes.archivoSubido}</Alerta> : null}
      {quitado ? <Alerta tono="exito">{textos.mensajes.archivoQuitado}</Alerta> : null}
      {archivos.length === 0 ? <p className="text-texto-2">{portal ? textos.portal.sinFotos : textos.mensajes.sinFotosArchivos}</p> : null}
      {fotos.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {fotos.map((a) => (
            <li key={a.id} className="flex min-w-0 flex-col gap-1">
              <a href={`/admin/archivos/${encodeURIComponent(a.id)}`} target="_blank" rel="noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la ruta de archivos. */}
                <img src={`/admin/archivos/${encodeURIComponent(a.id)}`} alt={a.nombre} className="aspect-square w-full rounded border border-borde bg-superficie-2 object-cover" />
              </a>
              <span className="numeros text-xs text-texto-2">{fechaHora(a.creadoEn)}</span>
              {a.subidoPorNombre ? <span className="text-xs text-texto-2 [overflow-wrap:anywhere]">{a.subidoPorNombre}</span> : null}
              {puedeSubir ? <BotonQuitarArchivo entidad={entidad} entidadId={entidadId} archivoId={a.id} nombre={a.nombre} portal={portal} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {videos.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label={textos.etiquetas.videos}>
          {videos.map((a) => (
            <li key={a.id} className="flex min-w-0 flex-col gap-1">
              <video controls preload="metadata" playsInline src={`/admin/archivos/${encodeURIComponent(a.id)}`} aria-label={a.nombre} className="aspect-video w-full rounded border border-borde bg-superficie-2">
                <a href={`/admin/archivos/${encodeURIComponent(a.id)}`}>{a.nombre}</a>
              </video>
              <span className="text-sm [overflow-wrap:anywhere]">{a.nombre}</span>
              <span className="numeros text-xs text-texto-2">{fechaHora(a.creadoEn)} · {tamanoLegible(a.tamano)}</span>
              {a.subidoPorNombre ? <span className="text-xs text-texto-2 [overflow-wrap:anywhere]">{a.subidoPorNombre}</span> : null}
              {puedeSubir ? <BotonQuitarArchivo entidad={entidad} entidadId={entidadId} archivoId={a.id} nombre={a.nombre} portal={portal} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {otros.length > 0 ? (
        <ul className="flex flex-col divide-y divide-borde">
          {otros.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
                <span className="font-semibold [overflow-wrap:anywhere]">{a.nombre}</span>
                <span className="flex flex-wrap gap-x-3 text-sm text-texto-2">
                  <span className="numeros">{fechaHora(a.creadoEn)}</span>
                  <span className="numeros">{tamanoLegible(a.tamano)}</span>
                  {a.subidoPorNombre ? (
                    <span className="[overflow-wrap:anywhere]">
                      {textos.etiquetas.subidoPor}: {a.subidoPorNombre}
                    </span>
                  ) : null}
                </span>
              </div>
              <BotonEnlace href={`/admin/archivos/${a.id}`} variante="secundario" icono={<ExternalLink className="size-5" />} externo etiquetaAccesible={`${textos.botones.verArchivo} ${a.nombre}`}>
                {textos.botones.verArchivo}
              </BotonEnlace>
              {puedeSubir ? <BotonQuitarArchivo entidad={entidad} entidadId={entidadId} archivoId={a.id} nombre={a.nombre} portal={portal} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {puedeSubir ? <SubirArchivoEntidad entidad={entidad} entidadId={entidadId} portal={portal} /> : null}
    </section>
  );
}
