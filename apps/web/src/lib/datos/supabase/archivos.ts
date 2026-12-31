import 'server-only';
import { detectarTipoVideo, esVideo, rutaVideoValida, TAMANO_MAXIMO_VIDEO, TIPOS_ARCHIVO } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { DatosDocumento, Documento, Repositorio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

const COLUMNAS_DOCUMENTO =
  'id, nombre, categoria, local_id, equipo_id, vehiculo_id, numero, emitido_en, vence_en, aviso_dias, enlace, notas, activo, ' +
  'actualizado_en, version, locales (nombre), equipos (nombre), vehiculos (nombre)';

function aDocumento(f: any): Documento {
  return {
    id: f.id,
    nombre: f.nombre,
    categoria: f.categoria,
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? null,
    equipoId: f.equipo_id,
    equipoNombre: f.equipos?.nombre ?? null,
    vehiculoId: f.vehiculo_id,
    vehiculoNombre: f.vehiculos?.nombre ?? null,
    numero: f.numero,
    emitidoEn: f.emitido_en,
    venceEn: f.vence_en,
    avisoDias: f.aviso_dias,
    enlace: f.enlace,
    notas: f.notas,
    activo: f.activo,
    actualizadoEn: f.actualizado_en,
    version: f.version,
  };
}

const filaDocumento = (d: DatosDocumento) => ({
  nombre: d.nombre,
  categoria: d.categoria,
  local_id: d.localId,
  equipo_id: d.equipoId,
  vehiculo_id: d.vehiculoId,
  numero: d.numero,
  emitido_en: d.emitidoEn,
  vence_en: d.venceEn,
  aviso_dias: d.avisoDias,
  enlace: d.enlace,
  notas: d.notas,
  activo: d.activo,
});

/** Documentos, fotos y videos. */
export const archivosSupabase = {
  async documentos(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    let q = sb.from('documentos').select(COLUMNAS_DOCUMENTO).eq('empresa_id', empresaId);
    if (filtro.localId) q = q.eq('local_id', filtro.localId);
    if (filtro.equipoId) q = q.eq('equipo_id', filtro.equipoId);
    if (filtro.vehiculoId) q = q.eq('vehiculo_id', filtro.vehiculoId);
    const { data, error } = await q.order('vence_en', { nullsFirst: false }).order('nombre');
    if (error) throw error;
    return (data ?? []).map(aDocumento);
  },

  async documento(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('documentos').select(COLUMNAS_DOCUMENTO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? aDocumento(data) : null;
  },

  async guardarDocumento(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb
        .from('documentos')
        .insert({ empresa_id: empresaId, ...filaDocumento(datos) })
        .select('id')
        .single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('documentos')
      .update({ ...filaDocumento(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este documento.' };
    return { ok: true, datos: { id } };
  },

  async archivos(empresaId, entidad, entidadId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('archivos')
      .select('id, nombre, tipo_mime, tamano, sha256, subido_por, creado_en')
      .eq('empresa_id', empresaId)
      .eq('entidad', entidad)
      .eq('entidad_id', entidadId)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    const n = await nombres(empresaId, (data ?? []).map((a) => a.subido_por as string));
    return (data ?? []).map((a) => ({
      id: a.id as string, nombre: a.nombre as string, tipoMime: a.tipo_mime as string, tamano: a.tamano as number,
      sha256: a.sha256 as string, subidoPorNombre: n.get(a.subido_por as string) ?? null, creadoEn: a.creado_en as string,
    }));
  },

  async subirArchivo(empresaId, entidad, entidadId, archivo) {
    const sb = await clienteServidor();
    // Primero el archivo (la política de Storage mira la ruta), después el registro (que exige el archivo subido).
    const ruta = `${empresaId}/${entidad}/${entidadId}/${crypto.randomUUID()}.${TIPOS_ARCHIVO[archivo.tipoMime]}`;
    const { error: errorSubida } = await sb.storage
      .from('archivos')
      .upload(ruta, archivo.bytes, { contentType: archivo.tipoMime, upsert: false });
    if (errorSubida) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir el archivo. Revisá tu permiso y volvé a intentar.' };
    const { data, error } = await sb
      .from('archivos')
      .insert({
        empresa_id: empresaId, entidad, entidad_id: entidadId, ruta, nombre: archivo.nombre,
        tipo_mime: archivo.tipoMime, tamano: archivo.bytes.byteLength, sha256: archivo.sha256,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async abrirArchivo(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('archivos').select('ruta, nombre, tipo_mime').eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    // URL firmada de 60 segundos: alcanza para abrirlo y no sirve para compartirlo. Un video se pide por partes
    // mientras se mira (y se adelanta), así que dura 15 minutos (ADR 135).
    const segundos = esVideo(data.tipo_mime as string) ? 15 * 60 : 60;
    const { data: firmada, error } = await sb.storage.from('archivos').createSignedUrl(data.ruta as string, segundos);
    if (error || !firmada) return null;
    return { tipo: 'url', url: firmada.signedUrl };
  },

  async registrarVideo(empresaId, ticketId, video) {
    if (!rutaVideoValida(video.ruta, empresaId, ticketId, video.tipoMime) || video.tamano < 1 || video.tamano > TAMANO_MAXIMO_VIDEO) {
      return { ok: false, codigo: 'validacion', mensaje: textos.mensajes.videoNoPermitido };
    }
    const sb = await clienteServidor();
    // La base solo lo registra si el archivo ya está en Storage y lo subió la misma persona (privado.archivo_subido).
    const { data, error } = await sb
      .from('archivos')
      .insert({
        empresa_id: empresaId, entidad: 'ticket', entidad_id: ticketId, ruta: video.ruta, nombre: video.nombre,
        tipo_mime: video.tipoMime, tamano: video.tamano, sha256: video.sha256,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    const id = data.id as string;
    // Revisar lo que quedó en Storage: los primeros bytes dicen el tipo real y Content-Range el tamaño total.
    let bien = false;
    const { data: firmada } = await sb.storage.from('archivos').createSignedUrl(video.ruta, 60);
    if (firmada) {
      try {
        const r = await fetch(firmada.signedUrl, { headers: { Range: 'bytes=0-63' }, cache: 'no-store' });
        const total = Number(/\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1] ?? r.headers.get('content-length'));
        const inicio = new Uint8Array(await r.arrayBuffer());
        bien = r.ok && detectarTipoVideo(inicio) === video.tipoMime && total === video.tamano;
      } catch {
        bien = false;
      }
    }
    if (!bien) {
      await sb.rpc('quitar_archivo', { p_archivo: id });
      return { ok: false, codigo: 'validacion', mensaje: textos.mensajes.videoNoPermitido };
    }
    return { ok: true, datos: { id } };
  },

  async quitarFoto(_empresaId, entidad, id) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_foto', { p_entidad: entidad, p_id: id });
    if (error) return traducir(error);
    return { ok: true };
  },

  async quitarArchivo(_empresaId, id) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_archivo', { p_archivo: id });
    if (error) return traducir(error);
    return { ok: true };
  },

  async eliminarSinUso(_empresaId, tipo, id) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('eliminar_sin_uso', { p_tipo: tipo, p_id: id });
    if (error) return traducir(error);
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
