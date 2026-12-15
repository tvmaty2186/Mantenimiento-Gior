'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { detectarTipoArchivo, nombreArchivoSeguro, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export interface EstadoSubidaEntidad {
  mensaje?: string;
}

/** Dónde vuelve después de subir, según la entidad (solo estas dos usan esta acción). */
const RUTA = { ticket: '/admin/tickets/', orden: '/admin/ordenes/', solicitud: '/admin/solicitudes/' } as const;

/** Sube una foto o archivo a un ticket, una OT o una solicitud (ADR 043 y 096). Quién puede, lo decide la base. */
export async function subirArchivoEntidad(
  entidad: keyof typeof RUTA,
  entidadId: string,
  _previo: EstadoSubidaEntidad,
  formulario: FormData,
): Promise<EstadoSubidaEntidad> {
  if (!(entidad in RUTA)) return { mensaje: 'No se puede subir acá.' };
  const archivo = formulario.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) return { mensaje: textos.mensajes.elegiArchivoSubir };
  if (archivo.size > TAMANO_MAXIMO_ARCHIVO) return { mensaje: textos.mensajes.archivoPesado };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipoMime = detectarTipoArchivo(bytes, archivo.name);
  if (!tipoMime) return { mensaje: textos.mensajes.archivoNoPermitido };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).subirArchivo(empresa.id, entidad, entidadId, {
    nombre: nombreArchivoSeguro(archivo.name),
    tipoMime,
    bytes,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  if (!r.ok) return { mensaje: r.mensaje };
  // El portal del encargado (ADR 068) vuelve a su propia pantalla del ticket.
  const base = entidad === 'ticket' && formulario.get('volver') === 'local' ? '/local/tickets/' : RUTA[entidad];
  const ruta = `${base}${encodeURIComponent(entidadId)}`;
  revalidatePath(ruta);
  redirect(`${ruta}?subido=1#archivos`);
}
