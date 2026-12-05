'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { detectarTipoArchivo, nombreArchivoSeguro, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export interface EstadoSubida {
  mensaje?: string;
}

/** Sube un archivo a un documento. El tipo se valida por el contenido y el tamaño acá, en el servidor. */
export async function subirArchivoDocumento(documentoId: string, _previo: EstadoSubida, formulario: FormData): Promise<EstadoSubida> {
  const archivo = formulario.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) return { mensaje: textos.mensajes.elegiArchivoSubir };
  if (archivo.size > TAMANO_MAXIMO_ARCHIVO) return { mensaje: textos.mensajes.archivoPesado };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipoMime = detectarTipoArchivo(bytes, archivo.name);
  if (!tipoMime) return { mensaje: textos.mensajes.archivoNoPermitido };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const r = await repo.subirArchivo(empresa.id, 'documento', documentoId, {
    nombre: nombreArchivoSeguro(archivo.name),
    tipoMime,
    bytes,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/documentos/${documentoId}`);
  redirect(`/admin/documentos/${documentoId}?subido=1`);
}
