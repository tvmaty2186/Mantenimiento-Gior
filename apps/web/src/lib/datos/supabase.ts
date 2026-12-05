import 'server-only';
import { esCodigoPermiso, todosLosCampos, type Alcance, type CodigoPermiso, type DefinicionFormulario } from '@gior/shared';
import { clienteServidor } from '../supabase/servidor';
import type {
  Area,
  CodigoError,
  DatosEquipo,
  DatosLocal,
  Equipo,
  EstadoEquipo,
  EstadoFormulario,
  Formulario,
  EstadoUbicacion,
  Local,
  Repositorio,
  Resultado,
  RolConPermisos,
} from './tipos';

interface ErrorPostgres {
  code?: string;
  message: string;
  hint?: string | null;
}

/** Los errores de reglas propias vienen en español; los de Postgres (en inglés) no se muestran. */
const esMensajePropio = (m: string) => /[áéíóúñ¿]|^(No |El |La |Un |Una |Los |Las |Sin |Solo )/.test(m);

/** Traduce los errores de la base a mensajes para la persona (los de reglas ya vienen en español). */
function traducir(error: ErrorPostgres): { ok: false; codigo: CodigoError; mensaje: string } {
  switch (error.code) {
    case '42501':
      return { ok: false, codigo: 'sin_permiso', mensaje: error.message.startsWith('new row') ? 'No tenés permiso para hacer esto.' : error.message };
    case '40001':
      return { ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este registro. Recargá la página y volvé a intentar.' };
    case '23514':
      if (error.hint === 'ultimo_administrador') {
        return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un administrador activo.' };
      }
      return {
        ok: false,
        codigo: 'validacion',
        mensaje: esMensajePropio(error.message) ? error.message : 'Revisá los datos: hay un valor fuera de lo permitido.',
      };
    case '23505':
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    case '22023':
      return { ok: false, codigo: 'validacion', mensaje: error.message };
    default:
      console.error('Error de base de datos', error);
      return { ok: false, codigo: 'error', mensaje: 'No se pudo completar la acción. Probá de nuevo en unos minutos.' };
  }
}

const COLUMNAS_LOCAL =
  'id, nombre, codigo, direccion, telefono, horario, lat, lng, radio_m, activo, ubicacion_estado, ubicacion_origen, version';
const COLUMNAS_EQUIPO =
  'id, local_id, area_gestion_id, codigo, codigo_qr, nombre, tipo, marca, modelo, nro_serie, fecha_instalacion, ' +
  'garantia_hasta, ubicacion_interna, estado, notas, activo, version, locales (nombre), areas_gestion (nombre)';

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados todavía (se generan con la cuenta). */
const aLocal = (f: any, cantidadEquipos = 0): Local => ({
  id: f.id,
  nombre: f.nombre,
  codigo: f.codigo,
  direccion: f.direccion,
  telefono: f.telefono,
  horario: f.horario,
  lat: f.lat === null ? null : Number(f.lat),
  lng: f.lng === null ? null : Number(f.lng),
  radioM: f.radio_m,
  activo: f.activo,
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
const aFormulario = (f: any): Formulario => ({
  id: f.id,
  nombre: f.nombre,
  descripcion: f.descripcion,
  areaId: f.area_gestion_id,
  areaNombre: f.areas_gestion?.nombre ?? null,
  estado: f.estado as EstadoFormulario,
  versionPublicada: f.version_publicada,
  cambiosSinPublicar: f.cambios_sin_publicar,
  cantidadCampos: todosLosCampos(f.borrador as DefinicionFormulario).length,
  actualizadoEn: f.actualizado_en,
  version: f.version,
  borrador: f.borrador as DefinicionFormulario,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const COLUMNAS_FORMULARIO =
  'id, nombre, descripcion, area_gestion_id, estado, version_publicada, cambios_sin_publicar, borrador, actualizado_en, version, ' +
  'areas_gestion (nombre)';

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

export const repositorioSupabase: Repositorio = {
  modo: 'supabase',

  async ingresar(email, contrasena): Promise<Resultado> {
    const sb = await clienteServidor();
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: contrasena });
    if (error) return { ok: false, codigo: 'credenciales', mensaje: 'Email o contraseña incorrectos. Revisalos y probá de nuevo.' };
    return { ok: true };
  },

  async salir() {
    const sb = await clienteServidor();
    await sb.auth.signOut();
  },

  async sesion() {
    const sb = await clienteServidor();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    const { data: perfil } = await sb.from('usuarios').select('nombre, apellido, activo').eq('id', data.user.id).single();
    if (perfil && !perfil.activo) return null;
    const nombre = perfil ? `${perfil.nombre} ${perfil.apellido}`.trim() : '';
    return { usuarioId: data.user.id, email: data.user.email ?? '', nombre: nombre || (data.user.email ?? '') };
  },

  async empresas() {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('empresas').select('id, nombre').eq('activo', true).order('nombre');
    if (error) throw error;
    return data ?? [];
  },

  async misPermisos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('mis_permisos', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as Array<{ permiso: string; alcance: Alcance }>)
      .filter((f) => esCodigoPermiso(f.permiso))
      .map((f) => ({ permiso: f.permiso as CodigoPermiso, alcance: f.alcance }));
  },

  async roles(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('roles')
      .select('id, nombre, descripcion, activo, version, rol_permisos (permiso_codigo, alcance)')
      .eq('empresa_id', empresaId)
      .order('nombre');
    if (error) throw error;
    return (data ?? []).map(
      (r): RolConPermisos => ({
        id: r.id,
        nombre: r.nombre,
        descripcion: r.descripcion,
        activo: r.activo,
        version: r.version,
        permisos: Object.fromEntries(
          (r.rol_permisos as Array<{ permiso_codigo: string; alcance: Alcance }>)
            .filter((p) => esCodigoPermiso(p.permiso_codigo))
            .map((p) => [p.permiso_codigo, p.alcance]),
        ),
      }),
    );
  },

  async guardarPermisosRol(rolId, permisos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_permisos_rol', { p_rol: rolId, p_permisos: permisos, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async crearRol(empresaId, nombre, descripcion, copiarDe) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('roles')
      .insert({ empresa_id: empresaId, nombre, descripcion })
      .select('id, version')
      .single();
    if (error) return traducir(error);
    if (copiarDe) {
      const { data: origen } = await sb.from('rol_permisos').select('permiso_codigo, alcance').eq('rol_id', copiarDe);
      const lista = (origen ?? []).map((p) => ({ permiso: p.permiso_codigo, alcance: p.alcance }));
      const r = await sb.rpc('guardar_permisos_rol', { p_rol: data.id, p_permisos: lista, p_version: data.version });
      if (r.error) return traducir(r.error);
    }
    return { ok: true };
  },

  async locales(empresaId) {
    const sb = await clienteServidor();
    const [{ data, error }, equipos] = await Promise.all([
      sb.from('locales').select(COLUMNAS_LOCAL).eq('empresa_id', empresaId).order('nombre'),
      sb.from('equipos').select('local_id').eq('empresa_id', empresaId).eq('activo', true),
    ]);
    if (error) throw error;
    const cuenta = new Map<string, number>();
    for (const e of equipos.data ?? []) cuenta.set(e.local_id, (cuenta.get(e.local_id) ?? 0) + 1);
    return (data ?? []).map((f) => aLocal(f, cuenta.get(f.id) ?? 0));
  },

  async local(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('locales').select(COLUMNAS_LOCAL).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    const { count } = await sb.from('equipos').select('id', { count: 'exact', head: true }).eq('local_id', id).eq('activo', true);
    return aLocal(data, count ?? 0);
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
    const { data, error } = await sb.from('areas_gestion').select('id, nombre, color, activo').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return (data ?? []) as Area[];
  },

  async crearArea(empresaId, nombre, color) {
    const sb = await clienteServidor();
    const { error } = await sb.from('areas_gestion').insert({ empresa_id: empresaId, nombre, color });
    if (error) return traducir(error);
    return { ok: true };
  },

  async equipos(empresaId, localId) {
    const sb = await clienteServidor();
    let consulta = sb.from('equipos').select(COLUMNAS_EQUIPO).eq('empresa_id', empresaId);
    if (localId) consulta = consulta.eq('local_id', localId);
    const { data, error } = await consulta.order('codigo');
    if (error) throw error;
    return (data ?? []).map(aEquipo);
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

  async equipoPorQr(codigoQr) {
    if (!/^[0-9a-f]{32}$/.test(codigoQr)) return null;
    const sb = await clienteServidor();
    const { data } = await sb.from('equipos').select('id, empresa_id').eq('codigo_qr', codigoQr).maybeSingle();
    return data ? { id: data.id as string, empresaId: data.empresa_id as string } : null;
  },

  async formularios(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('formularios').select(COLUMNAS_FORMULARIO).eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return (data ?? []).map((f) => {
      const { borrador: _b, ...resumen } = aFormulario(f);
      return resumen;
    });
  },

  async formulario(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('formularios').select(COLUMNAS_FORMULARIO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    return data ? aFormulario(data) : null;
  },

  async crearFormulario(empresaId, datos, definicion) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formularios')
      .insert({
        empresa_id: empresaId,
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        area_gestion_id: datos.areaId,
        borrador: definicion,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarFormulario(empresaId, id, datos, definicion, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formularios')
      .update({ nombre: datos.nombre, descripcion: datos.descripcion, area_gestion_id: datos.areaId, borrador: definicion, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('version')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este formulario.' };
    return { ok: true, datos: { version: data.version as number } };
  },

  async publicarFormulario(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('publicar_formulario', { p_formulario: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { numero: data as number } };
  },

  async archivarFormulario(_empresaId, id, version, archivar) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('archivar_formulario', { p_formulario: id, p_version: version, p_archivar: archivar });
    if (error) return traducir(error);
    return { ok: true };
  },

  async versionesFormulario(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formulario_versiones')
      .select('numero, publicada_en, definicion')
      .eq('empresa_id', empresaId)
      .eq('formulario_id', id)
      .order('numero', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((v) => ({
      numero: v.numero as number,
      publicadaEn: v.publicada_en as string,
      cantidadCampos: todosLosCampos(v.definicion as DefinicionFormulario).length,
    }));
  },

  async preferencia(clave, empresaId) {
    const sb = await clienteServidor();
    let consulta = sb.from('preferencias_usuario').select('valor').eq('clave', clave);
    consulta = empresaId ? consulta.eq('empresa_id', empresaId) : consulta.is('empresa_id', null);
    const { data } = await consulta.maybeSingle();
    return data?.valor ?? null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_preferencia', { p_clave: clave, p_valor: valor, p_empresa: empresaId });
    if (error) console.error('No se pudo guardar la preferencia', error);
  },
};
