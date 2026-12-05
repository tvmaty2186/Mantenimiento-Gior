import 'server-only';
import { esCodigoPermiso, type Alcance, type CodigoPermiso } from '@gior/shared';
import { clienteServidor } from '../supabase/servidor';
import type { CodigoError, Repositorio, Resultado, RolConPermisos } from './tipos';

interface ErrorPostgres {
  code?: string;
  message: string;
}

/** Traduce los errores de la base a mensajes para la persona (los de reglas ya vienen en español). */
function traducir(error: ErrorPostgres): { ok: false; codigo: CodigoError; mensaje: string } {
  switch (error.code) {
    case '42501':
      return { ok: false, codigo: 'sin_permiso', mensaje: error.message.startsWith('new row') ? 'No tenés permiso para hacer esto.' : error.message };
    case '40001':
      return { ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este registro. Recargá la página y volvé a intentar.' };
    case '23514':
      return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un administrador activo.' };
    case '23505':
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre.' };
    case '22023':
      return { ok: false, codigo: 'validacion', mensaje: error.message };
    default:
      console.error('Error de base de datos', error);
      return { ok: false, codigo: 'error', mensaje: 'No se pudo completar la acción. Probá de nuevo en unos minutos.' };
  }
}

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
