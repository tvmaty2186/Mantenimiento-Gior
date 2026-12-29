import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import type { CategoriaDocumento } from '@gior/shared';
import { conCache, type ConCache } from './almacen';
import { urlAdjunto } from './archivos';
import { fallo } from './datos';
import { supabase } from './supabase';
import { ordenarDocumentos, type DocumentoVehiculo } from '@/utils/documentos';

/** Papeles del vehículo que tengo (ADR 174). La base los muestra solo a quien lo tiene. Sin señal, lo último guardado. */
export function documentosDeVehiculo(vehiculoId: string, usuarioId: string): Promise<ConCache<DocumentoVehiculo[]>> {
  return conCache(`documentos-vehiculo.${vehiculoId}.${usuarioId}`, async () => {
    const { data, error } = await supabase
      .from('documentos')
      .select('id, nombre, categoria, numero, vence_en, aviso_dias, enlace')
      .eq('vehiculo_id', vehiculoId)
      .eq('activo', true);
    if (error) fallo(error);
    const docs = data ?? [];
    if (docs.length === 0) return [];
    const archivos = await supabase
      .from('archivos')
      .select('id, entidad_id, nombre, tipo_mime')
      .eq('entidad', 'documento')
      .in('entidad_id', docs.map((d) => d.id as string))
      .order('creado_en', { ascending: false });
    if (archivos.error) fallo(archivos.error);
    return ordenarDocumentos(
      docs.map((d) => ({
        id: d.id as string, nombre: d.nombre as string, categoria: d.categoria as CategoriaDocumento, numero: (d.numero as string | null) ?? null,
        venceEn: (d.vence_en as string | null) ?? null, avisoDias: Number(d.aviso_dias), enlace: (d.enlace as string | null) ?? null,
        archivos: (archivos.data ?? [])
          .filter((a) => a.entidad_id === d.id)
          .map((a) => ({ id: a.id as string, nombre: a.nombre as string, esFoto: String(a.tipo_mime).startsWith('image/') })),
      })),
    );
  });
}

const carpeta = () => new Directory(Paths.document, 'vehiculo');

/** La foto, guardada en el celular la primera vez para mostrarla sin señal. Null si nunca se bajó y no hay señal. */
export async function fotoDocumento(id: string): Promise<string | null> {
  if (Platform.OS === 'web') return urlAdjunto(id).catch(() => null);
  try {
    const f = new File(carpeta(), `${id}.img`);
    if (f.exists && f.size > 0) return f.uri;
  } catch {
    // Se baja de nuevo.
  }
  const url = await urlAdjunto(id).catch(() => null);
  if (!url) return null;
  try {
    // Se guarda recién cuando bajó entera: una foto a medias no se podría mostrar después sin señal.
    const r = await fetch(url);
    if (!r.ok) return url;
    const bytes = new Uint8Array(await r.arrayBuffer());
    const c = carpeta();
    if (!c.exists) c.create({ intermediates: true });
    const f = new File(c, `${id}.img`);
    f.create({ overwrite: true });
    try {
      f.write(bytes);
    } catch (e) {
      f.delete();
      throw e;
    }
    return f.uri;
  } catch {
    return url;
  }
}

/** Saca del celular las fotos que ya no van: las de otro vehículo o las renovadas. Sin lista, todas. */
export function borrarFotosVehiculo(quedan: string[] = []) {
  if (Platform.OS === 'web') return;
  try {
    const c = carpeta();
    if (!c.exists) return;
    for (const f of c.list()) if (f instanceof File && !quedan.some((id) => f.name === `${id}.img`)) f.delete();
  } catch {
    // Son copias: si no se pueden borrar ahora, se borran la próxima vez.
  }
}
