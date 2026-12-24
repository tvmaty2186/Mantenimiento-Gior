import 'server-only';
import { createHash } from 'node:crypto';
import { detectarTipoArchivo, nombreArchivoSeguro, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { textos } from '@gior/ui';
import type { ArchivoNuevo } from '@/lib/datos';

/** La foto que vino en un formulario, revisada por su contenido. `null` si no se eligió ninguna (es opcional). */
export async function leerFoto(formulario: FormData, campo = 'foto'): Promise<{ foto: ArchivoNuevo | null } | { mensaje: string }> {
  const archivo = formulario.get(campo);
  if (!(archivo instanceof File) || archivo.size === 0) return { foto: null };
  if (archivo.size > TAMANO_MAXIMO_ARCHIVO) return { mensaje: textos.mensajes.fotoPesada };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipoMime = detectarTipoArchivo(bytes, archivo.name);
  if (!tipoMime?.startsWith('image/')) return { mensaje: textos.mensajes.fotoNoImagen };
  return {
    foto: { nombre: nombreArchivoSeguro(archivo.name), tipoMime, bytes, sha256: createHash('sha256').update(bytes).digest('hex') },
  };
}
