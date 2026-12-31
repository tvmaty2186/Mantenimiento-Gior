import 'server-only';
import { esCodigoPermiso, TIPOS_ARCHIVO } from '@gior/shared';
import type { Alcance, CodigoPermiso } from '@gior/shared';
import { MARCA_INICIAL } from '@/lib/datos/marca';
import type { DatosMarca, Repositorio, Resultado, RolConPermisos } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir, urlMarca } from './comun';
import { repositorioSupabase } from './index';

const SIN_PERMISO_IMAGEN = { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta imagen.' } as const;

/** Sube el logo de una marca (crea la fila de la marca si todavía no estaba) o lo quita (ADR 113). */
async function guardarLogoMarcaLocal(
  sb: Awaited<ReturnType<typeof clienteServidor>>, empresaId: string, marca: string, imagen: DatosMarca['logo'],
): Promise<Resultado<null>> {
  const nombre = marca.trim().replace(/\s+/g, ' ');
  if (!nombre) return { ok: false, codigo: 'validacion', mensaje: 'Elegí una marca.' };
  const { data: filas, error: e1 } = await sb.from('marcas_locales').select('id, nombre, version').eq('empresa_id', empresaId);
  if (e1) return traducir(e1);
  let fila = (filas ?? []).find((m: { nombre: string }) => m.nombre.toLowerCase() === nombre.toLowerCase()) as
    | { id: string; version: number } | undefined;
  if (!fila) {
    if (!imagen) return { ok: true, datos: null };
    const { data, error } = await sb.from('marcas_locales').insert({ empresa_id: empresaId, nombre }).select('id, version').single();
    if (error) return traducir(error);
    fila = data as { id: string; version: number };
  }
  let ruta: string | null = null;
  if (imagen) {
    ruta = `marca_local/${fila.id}/${crypto.randomUUID()}.${TIPOS_ARCHIVO[imagen.tipoMime]}`;
    const { error } = await sb.storage.from('marca').upload(ruta, imagen.bytes, { contentType: imagen.tipoMime, upsert: false });
    if (error) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir la imagen. Revisá tu permiso y volvé a intentar.' };
  }
  const { data, error } = await sb.from('marcas_locales').update({ logo_ruta: ruta, version: fila.version }).eq('id', fila.id).select('id');
  if (error) return traducir(error);
  if (!data || data.length === 0) return SIN_PERMISO_IMAGEN;
  return { ok: true, datos: null };
}

/** Empresas, roles, permisos y marca. */
export const empresasSupabase = {
  async empresas() {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('empresas').select('id, nombre, logo_ruta, usa_stock').eq('activo', true).order('nombre');
    if (error) throw error;
    return (data ?? []).map((e) => ({
      id: e.id as string, nombre: e.nombre as string, logoUrl: urlMarca(e.logo_ruta as string | null), usaStock: e.usa_stock === true,
    }));
  },

  async guardarUsoStock(empresaId, usaStock) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('empresas').update({ usa_stock: usaStock }).eq('id', empresaId).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esto.' };
    return { ok: true, datos: undefined };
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

  async empresasGior() {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('empresas_gior');
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []).map((f: any) => ({
      id: f.id, nombre: f.nombre, cuit: f.cuit, activo: f.activo, creadoEn: f.creado_en, personas: f.personas,
      administradores: f.administradores ?? [], invitados: f.invitados ?? [], version: f.version,
    }));
  },

  async altaEmpresa(d, administrador, urlBienvenida) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('alta_empresa', { p_nombre: d.nombre, p_cuit: d.cuit });
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: error.message } : traducir(error);
    const { empresa, rol_administrador: rol } = data as { empresa: string; rol_administrador: string };
    if (!administrador) return { ok: true, datos: { id: empresa, invitacion: 'sin_invitar' } };
    const inv = await repositorioSupabase.invitarUsuario(
      empresa, { email: administrador.email, nombre: administrador.nombre, rolId: rol, locales: [] }, urlBienvenida,
    );
    if (!inv.ok) return { ok: true, datos: { id: empresa, invitacion: 'sin_invitar', aviso: inv.mensaje } };
    return { ok: true, datos: { id: empresa, invitacion: inv.datos.resultado === 'agregado' ? 'agregado' : 'invitado' } };
  },

  async rolAdministrador(empresaId) {
    const sb = await clienteServidor();
    // Por la plantilla y no por el nombre, que se puede cambiar (ADR 166).
    const { data: plantilla } = await sb.from('roles').select('id').eq('clave', 'administrador').maybeSingle();
    if (!plantilla) return null;
    const { data } = await sb.from('roles').select('id').eq('empresa_id', empresaId).eq('plantilla_origen_id', plantilla.id).eq('activo', true).maybeSingle();
    return (data?.id as string | undefined) ?? null;
  },

  async guardarEmpresa(id, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('empresas')
      .update({ nombre: d.nombre, cuit: d.cuit, activo: d.activo, version })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar esta empresa.' };
    return { ok: true };
  },

  async marca() {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('marca_sistema').maybeSingle();
    if (error || !data) return { nombre: MARCA_INICIAL, logoUrl: null, version: 0 };
    const m = data as { nombre: string; logo_ruta: string | null; version: number };
    return {
      nombre: m.nombre,
      logoUrl: urlMarca(m.logo_ruta),
      version: m.version,
    };
  },

  async guardarMarca(datos, version) {
    const sb = await clienteServidor();
    const { data: actual } = await sb.rpc('marca_sistema').maybeSingle();
    let ruta = datos.quitarLogo ? null : ((actual as { logo_ruta: string | null } | null)?.logo_ruta ?? null);
    if (datos.logo) {
      ruta = `sistema/${crypto.randomUUID()}.${TIPOS_ARCHIVO[datos.logo.tipoMime]}`;
      const { error } = await sb.storage.from('marca').upload(ruta, datos.logo.bytes, { contentType: datos.logo.tipoMime, upsert: false });
      if (error) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir el logo. Volvé a intentar.' };
    }
    const { data, error } = await sb.rpc('guardar_marca', { p_nombre: datos.nombre, p_logo_ruta: ruta, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async guardarImagen(destino, imagen) {
    const sb = await clienteServidor();
    if (destino.tipo === 'marca_local') return guardarLogoMarcaLocal(sb, destino.empresaId, destino.marca, imagen);
    const id = destino.tipo === 'empresa' ? destino.empresaId : destino.localId;
    let ruta: string | null = null;
    if (imagen) {
      ruta = `${destino.tipo}/${id}/${crypto.randomUUID()}.${TIPOS_ARCHIVO[imagen.tipoMime]}`;
      const { error } = await sb.storage.from('marca').upload(ruta, imagen.bytes, { contentType: imagen.tipoMime, upsert: false });
      if (error) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir la imagen. Revisá tu permiso y volvé a intentar.' };
    }
    const { data, error } =
      destino.tipo === 'empresa'
        ? await sb.from('empresas').update({ logo_ruta: ruta }).eq('id', id).select('id')
        : await sb.from('locales').update({ imagen_ruta: ruta }).eq('empresa_id', destino.empresaId).eq('id', id).select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return SIN_PERMISO_IMAGEN;
    return { ok: true, datos: null };
  },

  async logoMarca() {
    return null;
  },
} satisfies Partial<Repositorio>;
