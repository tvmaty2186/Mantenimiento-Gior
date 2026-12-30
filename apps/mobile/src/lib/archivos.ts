import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { TAMANO_MAXIMO_ARCHIVO, TIPOS_ARCHIVO, detectarTipoArchivo, nombreArchivoSeguro, type Adjunto, type ExtensionArchivo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { supabase } from './supabase';
import { errorServidor } from '@/utils/errores';
import { ANCHO_FOTO, CALIDAD_FOTO, aHex, tipoPermitido } from '@/utils/adjuntos';

/**
 * Achica la foto (lado mayor 1280, JPEG, ADR 153) antes de subirla. Devuelve la ruta local de la copia.
 * JPEG y no WebP: los PDF (pdf-lib) solo aceptan JPEG y PNG.
 */
export async function achicarFoto(uri: string, ancho: number, alto = 0): Promise<string> {
  const contexto = ImageManipulator.manipulate(uri);
  if (alto > ancho && alto > ANCHO_FOTO) contexto.resize({ height: ANCHO_FOTO });
  else if (ancho > ANCHO_FOTO) contexto.resize({ width: ANCHO_FOTO });
  const imagen = await contexto.renderAsync();
  const r = await imagen.saveAsync({ compress: CALIDAD_FOTO, format: SaveFormat.JPEG });
  return r.uri;
}

async function leerBytes(uri: string): Promise<Uint8Array<ArrayBuffer>> {
  if (uri.startsWith('blob:') || uri.startsWith('data:') || uri.startsWith('http')) {
    return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  }
  return new Uint8Array(await new File(uri).arrayBuffer());
}

/**
 * Sube un archivo de la OT (mismo camino que el panel, ADR 043): primero a Storage (la política mira la ruta)
 * y después el registro en `archivos`, con su huella SHA-256. El tipo se detecta por el contenido.
 */
export async function subirAdjunto(
  empresaId: string,
  otId: string,
  uri: string,
  nombre: string,
  extensiones?: readonly ExtensionArchivo[],
): Promise<Adjunto> {
  return subirArchivo(empresaId, 'orden', otId, uri, nombre, extensiones);
}

/** Igual que subirAdjunto, para otra entidad (por ejemplo, la foto de una herramienta auditada – ADR 063). */
export async function subirArchivo(
  empresaId: string,
  entidad: 'orden' | 'auditoria_item' | 'ticket' | 'solicitud',
  entidadId: string,
  uri: string,
  nombre: string,
  extensiones?: readonly ExtensionArchivo[],
): Promise<Adjunto> {
  const bytes = await leerBytes(uri);
  const nombreLimpio = nombreArchivoSeguro(nombre);
  const tipo = detectarTipoArchivo(bytes, nombreLimpio);
  if (!tipo) throw new Error(textos.mensajes.archivoNoPermitido);
  if (extensiones && !tipoPermitido(tipo, extensiones)) throw new Error(textos.mensajes.archivoTipoCampo);
  if (bytes.byteLength > TAMANO_MAXIMO_ARCHIVO) throw new Error(textos.mensajes.archivoMuyGrande);
  const sha256 = aHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes));
  const ruta = `${empresaId}/${entidad}/${entidadId}/${Crypto.randomUUID()}.${TIPOS_ARCHIVO[tipo]}`;
  const subida = await supabase.storage.from('archivos').upload(ruta, bytes, { contentType: tipo, upsert: false });
  if (subida.error) throw errorServidor(subida.error);
  const { data, error, status } = await supabase
    .from('archivos')
    .insert({ empresa_id: empresaId, entidad, entidad_id: entidadId, ruta, nombre: nombreLimpio, tipo_mime: tipo, tamano: bytes.byteLength, sha256 })
    .select('id')
    .single();
  if (error) throw errorServidor(error, status);
  return { adjunto_id: data.id as string, nombre: nombreLimpio };
}

/** Dirección temporal (1 minuto) para ver una foto ya subida. */
export async function urlAdjunto(adjuntoId: string): Promise<string | null> {
  const { data } = await supabase.from('archivos').select('ruta').eq('id', adjuntoId).maybeSingle();
  if (!data) return null;
  const { data: firmada } = await supabase.storage.from('archivos').createSignedUrl(data.ruta as string, 60);
  return firmada?.signedUrl ?? null;
}
