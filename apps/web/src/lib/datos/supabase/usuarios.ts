import 'server-only';
import { createHash } from 'node:crypto';
import { textos } from '@gior/ui/textos';
import { SIN_MAIL } from '@/lib/datos/tipos';
import type { CodigoError, CredencialVerificada, Repositorio, Resultado } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { traducir } from './comun';

/** Error de la Edge Function "invitar": el cuerpo trae { error, codigo } en español. */
async function errorDeFuncion(error: unknown): Promise<{ ok: false; codigo: CodigoError; mensaje: string }> {
  const contexto = (error as { context?: Response }).context;
  try {
    const cuerpo = contexto ? await contexto.json() : null;
    if (cuerpo?.error) {
      const codigo: CodigoError = cuerpo.codigo === '42501' ? 'sin_permiso' : cuerpo.codigo === 'mail' ? 'error' : 'validacion';
      const mensaje = cuerpo.codigo === '23505' ? 'Esa persona ya es parte de la empresa.' : String(cuerpo.error);
      return { ok: false, codigo, mensaje };
    }
  } catch {
    // sin cuerpo legible
  }
  console.error('Error en la función invitar', error);
  return { ok: false, codigo: 'error', mensaje: 'No se pudo completar la invitación. Probá de nuevo en unos minutos.' };
}

/** Ingreso, usuarios, invitaciones y legajos. */
export const usuariosSupabase = {
  async ingresar(email, contrasena): Promise<Resultado> {
    const sb = await clienteServidor();
    // Sin "@": es el nombre de usuario (ADR 093). La base devuelve el mail solo si la
    // contraseña es correcta y corta después de varios intentos (ADR 102).
    let mail = email.trim();
    if (!mail.includes('@')) {
      const { data, error: eu } = await sb.rpc('ingresar_con_usuario', { p_usuario: mail, p_contrasena: contrasena });
      if (eu?.code === '53400') return { ok: false, codigo: 'credenciales', mensaje: eu.message };
      mail = typeof data === 'string' ? data : `${mail}@usuario-inexistente.invalid`;
    }
    const { error } = await sb.auth.signInWithPassword({ email: mail, password: contrasena });
    if (error) return { ok: false, codigo: 'credenciales', mensaje: textos.mensajes.credencialesInvalidas };
    return { ok: true };
  },

  async salir() {
    const sb = await clienteServidor();
    await sb.auth.signOut();
  },

  async sesion() {
    const sb = await clienteServidor();
    // getClaims verifica la firma del token en el servidor (claves asimétricas, JWKS en memoria) sin ir a Auth
    // en cada pantalla: antes getUser sumaba un viaje por navegación (lentitud al tocar botones, 16/12/2026).
    const { data } = await sb.auth.getClaims();
    const id = data?.claims?.sub;
    if (!id) return null;
    const email = typeof data.claims.email === 'string' ? data.claims.email : '';
    const { data: perfil } = await sb.from('usuarios').select('nombre, apellido, activo, es_superadmin').eq('id', id).single();
    if (perfil && !perfil.activo) return null;
    const nombre = perfil ? `${perfil.nombre} ${perfil.apellido}`.trim() : '';
    return {
      usuarioId: id, email, nombre: nombre || email,
      esSuperadmin: perfil?.es_superadmin === true,
    };
  },

  async usuariosEmpresa(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('usuarios_empresa', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []).map((f: any) => ({
      membresiaId: f.membresia_id, usuarioId: f.usuario_id, nombre: f.nombre, apellido: f.apellido, email: f.email ?? '',
      rolId: f.rol_id, rolNombre: f.rol_nombre, locales: f.locales ?? [], activo: f.activo, ultimoIngreso: f.ultimo_ingreso,
      version: f.version, nombreUsuario: f.nombre_usuario ?? null, telefono: f.telefono ?? null, gestionable: !!f.gestionable,
      tecnicos: f.tecnicos ?? [],
    }));
  },

  async rolesAsignables(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('roles_asignables', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []).map((f: any) => ({ id: f.id, nombre: f.nombre, usaLocales: f.usa_locales }));
  },

  async invitacionesPendientes(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('invitaciones')
      .select('id, email, nombre, creado_en, version, roles (nombre)')
      .eq('empresa_id', empresaId)
      .eq('estado', 'pendiente')
      .order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((f: any) => ({
      id: f.id, email: f.email, nombre: f.nombre, rolNombre: f.roles?.nombre ?? '', creadoEn: f.creado_en, version: f.version,
    }));
  },

  async invitarUsuario(empresaId, d, urlBienvenida) {
    const sb = await clienteServidor();
    const { data, error } = await sb.functions.invoke('invitar', {
      body: {
        empresa: empresaId, email: d.email, nombre: d.nombre, apellido: d.apellido, telefono: d.telefono,
        nombreUsuario: d.nombreUsuario, canal: d.canal, rol: d.rolId, locales: d.locales, redirigirA: urlBienvenida,
        ...(d.canal === 'contrasena' ? { contrasena: d.contrasena } : {}),
      },
    });
    if (error) return errorDeFuncion(error);
    return {
      ok: true,
      datos: {
        resultado: data?.resultado === 'agregado' ? 'agregado' : data?.resultado === 'creado' ? 'creado' : 'invitado',
        usuarioId: typeof data?.usuarioId === 'string' ? data.usuarioId : null,
        ...(typeof data?.enlace === 'string' ? { enlace: data.enlace } : {}),
      },
    };
  },

  async ponerContrasena(empresaId, usuarioId, contrasena) {
    const sb = await clienteServidor();
    const { error } = await sb.functions.invoke('invitar', {
      body: { accion: 'contrasena', empresa: empresaId, usuario: usuarioId, contrasena },
    });
    if (error) return errorDeFuncion(error);
    return { ok: true };
  },

  async cambiarMail(empresaId, usuarioId, email) {
    const sb = await clienteServidor();
    const { error } = await sb.functions.invoke('invitar', { body: { accion: 'mail', empresa: empresaId, usuario: usuarioId, email } });
    if (error) return errorDeFuncion(error);
    return { ok: true };
  },

  async eliminarUsuario(empresaId, usuarioId) {
    const sb = await clienteServidor();
    const { error } = await sb.functions.invoke('invitar', { body: { accion: 'eliminar', empresa: empresaId, usuario: usuarioId } });
    if (error) return errorDeFuncion(error);
    return { ok: true };
  },

  async reenviarInvitacion(empresaId, usuarioId, urlBienvenida, canal = 'mail') {
    const sb = await clienteServidor();
    const { data, error } = await sb.functions.invoke('invitar', {
      body: { accion: 'reenviar', canal, empresa: empresaId, usuario: usuarioId, redirigirA: urlBienvenida },
    });
    if (error) return errorDeFuncion(error);
    return { ok: true, datos: typeof data?.enlace === 'string' ? { enlace: data.enlace } : {} };
  },

  async legajo(empresaId, usuarioId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('legajo', { p_empresa: empresaId, p_usuario: usuarioId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    if (!data) return null;
    const f = data as Record<string, any>;
    const t = (v: unknown) => (typeof v === 'string' ? v : '');
    let fotoUrl: string | null = null;
    if (f.foto) {
      const { data: firmada } = await sb.storage.from('fotos-perfil').createSignedUrl(f.foto, 3600);
      fotoUrl = firmada?.signedUrl ?? null;
    }
    const email = t(f.email);
    return {
      usuarioId: f.usuario_id, nombre: t(f.nombre), apellido: t(f.apellido), telefono: t(f.telefono),
      email: email.endsWith(SIN_MAIL) ? '' : email, nombreUsuario: t(f.nombre_usuario), rol: t(f.rol), activo: !!f.activo,
      ultimoIngreso: f.ultimo_ingreso ?? null, sector: t(f.sector), vehiculo: t(f.vehiculo),
      talleRemera: t(f.talle_remera), tallePantalon: t(f.talle_pantalon), talleCalzado: t(f.talle_calzado),
      talleCampera: t(f.talle_campera), especialidades: f.especialidades ?? [], fotoUrl, version: Number(f.version ?? 0),
    };
  },

  async guardarLegajo(empresaId, usuarioId, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_legajo', {
      p_empresa: empresaId, p_usuario: usuarioId, p_version: version,
      p_datos: {
        nombre: d.nombre, apellido: d.apellido, telefono: d.telefono, nombre_usuario: d.nombreUsuario,
        sector: d.sector, vehiculo: d.vehiculo, talle_remera: d.talleRemera, talle_pantalon: d.tallePantalon,
        talle_calzado: d.talleCalzado, talle_campera: d.talleCampera,
      },
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: Number(data) } };
  },

  async guardarFotoLegajo(empresaId, usuarioId, foto) {
    const sb = await clienteServidor();
    const bytes = new Uint8Array(await foto.arrayBuffer());
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const ruta = `${empresaId}/${usuarioId}/${crypto.randomUUID()}.jpg`;
    const { error: e1 } = await sb.storage.from('fotos-perfil').upload(ruta, bytes, { contentType: 'image/jpeg' });
    if (e1) return { ok: false, codigo: 'error', mensaje: 'No se pudo subir la foto. Probá con otra (JPG de menos de 1 MB).' };
    const { error } = await sb.rpc('guardar_foto_legajo', { p_empresa: empresaId, p_usuario: usuarioId, p_ruta: ruta, p_sha256: sha256 });
    if (error) return traducir(error);
    return { ok: true };
  },

  async proponerNombreUsuario(nombre, apellido) {
    const sb = await clienteServidor();
    const { data } = await sb.rpc('proponer_nombre_usuario', { p_nombre: nombre, p_apellido: apellido });
    return typeof data === 'string' ? data : '';
  },

  async sectoresLegajo(empresaId) {
    const sb = await clienteServidor();
    const { data } = await sb.rpc('sectores_legajo', { p_empresa: empresaId });
    return ((data ?? []) as unknown[]).map(String);
  },

  async cancelarInvitacion(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cancelar_invitacion', { p_invitacion: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true };
  },

  async guardarMembresia(_empresaId, membresiaId, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_membresia', {
      p_membresia: membresiaId, p_rol: d.rolId, p_locales: d.locales, p_activo: d.activo, p_version: version,
      ...(d.tecnicos ? { p_tecnicos: d.tecnicos } : {}),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async cambiarContrasena(actual, nueva) {
    const sb = await clienteServidor();
    const { data } = await sb.auth.getUser();
    const email = data.user?.email;
    if (!email) return { ok: false, codigo: 'credenciales', mensaje: 'Volvé a ingresar y probá de nuevo.' };
    // Se confirma la actual antes de cambiarla: con la sesión abierta sola no alcanza.
    const v = await sb.auth.signInWithPassword({ email, password: actual });
    if (v.error) return { ok: false, codigo: 'validacion', mensaje: 'La contraseña actual no es correcta.' };
    const { error } = await sb.auth.updateUser({ password: nueva });
    if (error) {
      return { ok: false, codigo: 'validacion', mensaje: error.code === 'weak_password' ? 'La contraseña es muy débil: usá al menos 8 caracteres.' : 'No pudimos guardar la contraseña. Probá de nuevo.' };
    }
    return { ok: true };
  },

  async definirContrasena(accessToken, refreshToken, contrasena) {
    const sb = await clienteServidor();
    const s = await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (s.error) return { ok: false, codigo: 'credenciales', mensaje: 'El enlace venció o ya se usó. Pedí que te inviten de nuevo.' };
    const { error } = await sb.auth.updateUser({ password: contrasena });
    if (error) {
      return { ok: false, codigo: 'validacion', mensaje: error.code === 'weak_password' ? 'La contraseña es muy débil: usá al menos 8 caracteres.' : 'No pudimos guardar la contraseña. Probá de nuevo.' };
    }
    return { ok: true };
  },

  async verificarCredencial(codigo) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(codigo)) return null;
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('verificar_credencial', { p_codigo: codigo }).maybeSingle();
    if (error) throw error;
    return (data as CredencialVerificada | null) ?? null;
  },
} satisfies Partial<Repositorio>;
