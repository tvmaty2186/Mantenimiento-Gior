import 'server-only';
import { normalizarCodigoQr } from '@gior/shared';
import { marcasDeLocales } from '@/lib/datos/marcas';
import { todas } from '@/lib/datos/paginas';
import type {
  Area, DatosEquipo, DatosLocal, Equipo, EstadoEquipo, EstadoUbicacion, Local, Repositorio, TipoEquipo,
} from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir, urlMarca } from './comun';

const COLUMNAS_LOCAL =
  'id, nombre, codigo, direccion, telefono, horario, lat, lng, radio_m, activo, ubicacion_estado, ubicacion_origen, version, imagen_ruta, marca, localidad, razon_social, cuit';
const COLUMNAS_EQUIPO =
  'id, local_id, area_gestion_id, codigo, codigo_qr, nombre, tipo, marca, modelo, nro_serie, fecha_instalacion, ' +
  'garantia_hasta, ubicacion_interna, estado, notas, activo, version, locales (nombre), areas_gestion (nombre)';

/** Logos de las marcas de locales (ADR 113): nombre en minúsculas → ruta en el bucket 'marca'. */
async function logosMarcas(sb: Awaited<ReturnType<typeof clienteServidor>>, empresaId: string): Promise<Map<string, string>> {
  const { data } = await sb.from('marcas_locales').select('nombre, logo_ruta').eq('empresa_id', empresaId).not('logo_ruta', 'is', null);
  return new Map((data ?? []).map((m: { nombre: string; logo_ruta: string }) => [m.nombre.toLowerCase(), m.logo_ruta]));
}

const aLocal = (f: any, cantidadEquipos = 0, logos?: Map<string, string>): Local => ({
  id: f.id,
  logoMarcaUrl: f.marca ? urlMarca(logos?.get(String(f.marca).toLowerCase())) : null,
  imagenUrl: urlMarca(f.imagen_ruta),
  nombre: f.nombre,
  codigo: f.codigo,
  direccion: f.direccion,
  telefono: f.telefono,
  horario: f.horario,
  lat: f.lat === null ? null : Number(f.lat),
  lng: f.lng === null ? null : Number(f.lng),
  radioM: f.radio_m,
  activo: f.activo,
  marca: f.marca ?? null,
  localidad: f.localidad ?? null,
  razonSocial: f.razon_social ?? null,
  cuit: f.cuit ?? null,
  ubicacionEstado: f.ubicacion_estado as EstadoUbicacion,
  ubicacionOrigen: f.ubicacion_origen,
  version: f.version,
  cantidadEquipos,
});

const aEquipo = (f: any): Equipo => ({
  id: f.id,
  localId: f.local_id,
  areaId: f.area_gestion_id,
  codigo: f.codigo,
  codigoQr: f.codigo_qr,
  nombre: f.nombre,
  tipo: f.tipo,
  marca: f.marca,
  modelo: f.modelo,
  nroSerie: f.nro_serie,
  fechaInstalacion: f.fecha_instalacion,
  garantiaHasta: f.garantia_hasta,
  ubicacionInterna: f.ubicacion_interna,
  estado: f.estado as EstadoEquipo,
  notas: f.notas,
  activo: f.activo,
  version: f.version,
  localNombre: f.locales?.nombre ?? '',
  areaNombre: f.areas_gestion?.nombre ?? null,
});

const filaLocal = (d: DatosLocal) => ({
  nombre: d.nombre,
  codigo: d.codigo,
  direccion: d.direccion,
  telefono: d.telefono,
  horario: d.horario,
  lat: d.lat,
  lng: d.lng,
  radio_m: d.radioM,
  activo: d.activo,
  marca: d.marca,
  localidad: d.localidad,
  razon_social: d.razonSocial,
  cuit: d.cuit,
});

const filaEquipo = (d: DatosEquipo) => ({
  area_gestion_id: d.areaId,
  codigo: d.codigo,
  nombre: d.nombre,
  tipo: d.tipo,
  marca: d.marca,
  modelo: d.modelo,
  nro_serie: d.nroSerie,
  fecha_instalacion: d.fechaInstalacion,
  garantia_hasta: d.garantiaHasta,
  ubicacion_interna: d.ubicacionInterna,
  estado: d.estado,
  notas: d.notas,
  activo: d.activo,
});

/** Locales, áreas y equipos. */
export const localesSupabase = {
  async locales(empresaId) {
    const sb = await clienteServidor();
    const [data, equipos, logos] = await Promise.all([
      todas((a, b) => sb.from('locales').select(COLUMNAS_LOCAL).eq('empresa_id', empresaId).order('nombre').order('id').range(a, b)),
      todas((a, b) => sb.from('equipos').select('id, local_id').eq('empresa_id', empresaId).eq('activo', true).order('id').range(a, b)),
      logosMarcas(sb, empresaId),
    ]);
    const cuenta = new Map<string, number>();
    for (const e of equipos) cuenta.set(e.local_id, (cuenta.get(e.local_id) ?? 0) + 1);
    return data.map((f) => aLocal(f, cuenta.get(f.id) ?? 0, logos));
  },

  async marcasLocales(empresaId) {
    const sb = await clienteServidor();
    const [locales, logos] = await Promise.all([
      todas((a, b) => sb.from('locales').select('id, marca').eq('empresa_id', empresaId).eq('activo', true).order('id').range(a, b)),
      logosMarcas(sb, empresaId),
    ]);
    return marcasDeLocales(locales.map((l: any) => l.marca), (n) => urlMarca(logos.get(n.toLowerCase())));
  },

  async local(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('locales').select(COLUMNAS_LOCAL).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    const [{ count }, logos] = await Promise.all([
      sb.from('equipos').select('id', { count: 'exact', head: true }).eq('local_id', id).eq('activo', true),
      logosMarcas(sb, empresaId),
    ]);
    return aLocal(data, count ?? 0, logos);
  },

  async guardarLocal(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('locales').insert({ empresa_id: empresaId, ...filaLocal(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('locales')
      .update({ ...filaLocal(datos), version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este local.' };
    return { ok: true, datos: { id } };
  },

  async validarUbicacion(empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('locales')
      .update({ ubicacion_estado: 'validada', version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para validar esta ubicación.' };
    return { ok: true };
  },

  async areas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('areas_gestion').select('id, nombre, color, activo, version').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return (data ?? []) as Area[];
  },

  async crearArea(empresaId, nombre, color) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('areas_gestion').insert({ empresa_id: empresaId, nombre, color }).select('id').single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarArea(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('areas_gestion')
      .update({ nombre: datos.nombre, color: datos.color, activo: datos.activo, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async tiposEquipo(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('tipos_equipo').select('id, nombre, activo, version').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return ((data ?? []) as TipoEquipo[]).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearTipoEquipo(empresaId, nombre) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('tipos_equipo').insert({ empresa_id: empresaId, nombre }).select('id').single();
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' } : traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarTipoEquipo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tipos_equipo')
      .update({ nombre: datos.nombre, activo: datos.activo, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id');
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' } : traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async equipos(empresaId, localId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) => {
      let consulta = sb.from('equipos').select(COLUMNAS_EQUIPO).eq('empresa_id', empresaId);
      if (localId) consulta = consulta.eq('local_id', localId);
      return consulta.order('codigo').order('id').range(a, b);
    });
    return data.map(aEquipo);
  },

  async equipo(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('equipos').select(COLUMNAS_EQUIPO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    return data ? aEquipo(data) : null;
  },

  async guardarEquipo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb
        .from('equipos')
        .insert({ empresa_id: empresaId, local_id: datos.localId, ...filaEquipo(datos) })
        .select('id')
        .single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const fila = filaEquipo(datos);
    const { data, error } = await sb
      .from('equipos')
      .update({ ...fila, codigo: fila.codigo ?? undefined, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este equipo.' };
    return { ok: true, datos: { id } };
  },

  async trasladarEquipo(_empresaId, id, localDestino, motivo, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('trasladar_equipo', {
      p_equipo: id,
      p_local_destino: localDestino,
      p_motivo: motivo,
      p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true };
  },

  async traslados(empresaId, equipoId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('equipo_traslados')
      .select('id, creado_en, motivo, origen:locales!local_origen_id (nombre), destino:locales!local_destino_id (nombre), creado_por')
      .eq('empresa_id', empresaId)
      .eq('equipo_id', equipoId)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((t) => ({
      id: t.id as string,
      fecha: t.creado_en as string,
      motivo: t.motivo as string | null,
      origen: (t.origen as unknown as { nombre: string } | null)?.nombre ?? '',
      destino: (t.destino as unknown as { nombre: string } | null)?.nombre ?? '',
      por: null,
    }));
  },

  // Un solo INSERT con todas las filas: si una falla, no se guarda ninguna.
  async importarLocales(empresaId, filas) {
    const sb = await clienteServidor();
    const { error } = await sb.from('locales').insert(filas.map((d) => ({ empresa_id: empresaId, ...filaLocal(d) })));
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: filas.length } };
  },

  async importarEquipos(empresaId, filas) {
    const sb = await clienteServidor();
    const { error } = await sb
      .from('equipos')
      .insert(filas.map((d) => ({ empresa_id: empresaId, local_id: d.localId, ...filaEquipo(d) })));
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: filas.length } };
  },

  async asignarQrEquipo(_empresaId, id, codigo, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('asignar_qr_equipo', { p_equipo: id, p_codigo: codigo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async equipoPorQr(codigoQr) {
    const codigo = normalizarCodigoQr(codigoQr);
    if (!codigo) return null;
    const sb = await clienteServidor();
    const { data } = await sb.from('equipos').select('id, empresa_id').eq('codigo_qr', codigo).maybeSingle();
    return data ? { id: data.id as string, empresaId: data.empresa_id as string } : null;
  },
} satisfies Partial<Repositorio>;
