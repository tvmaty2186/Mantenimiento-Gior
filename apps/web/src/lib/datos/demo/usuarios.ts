import 'server-only';
import { cookies } from 'next/headers';
import { textos } from '@gior/ui/textos';
import { SIN_MAIL } from '@/lib/datos/tipos';
import type { Legajo, Repositorio } from '@/lib/datos/tipos';
import { generarNombreUsuario, NOMBRE_USUARIO_VALIDO } from '@/lib/legajo';
import { nombreUsuarioDe } from './apoyo/nombres';
import {
  codigoCredencialDemo, CONFLICTO, contrasenaValida, COOKIE_SESION, esTecnico, NO_GESTIONA, puedeEn, puedeGestionar,
  rolMenor, SIN_PERMISO, usuarioActual,
} from './apoyo/permisos';
import { estado } from './estado';
import { CONTRASENA_DEMO, LEGAJO_VACIO } from './inicial/estructura';
import type { UsuarioDemo } from './tipos';

/** Ingreso, usuarios, invitaciones y legajos. */
export const usuariosDemo = {
  async ingresar(email, contrasena) {
    const buscado = email.trim().toLowerCase();
    const u = estado().usuarios.find((x) => x.email === buscado || (!buscado.includes('@') && nombreUsuarioDe(x) === buscado));
    if (!u || contrasena !== (u.contrasena ?? CONTRASENA_DEMO)) {
      return { ok: false, codigo: 'credenciales', mensaje: textos.mensajes.credencialesInvalidas };
    }
    (await cookies()).set(COOKIE_SESION, u.usuarioId, { httpOnly: true, sameSite: 'lax', path: '/' });
    u.ultimoIngreso = new Date().toISOString();
    return { ok: true };
  },

  async salir() {
    (await cookies()).delete(COOKIE_SESION);
  },

  async sesion() {
    const u = await usuarioActual();
    return u ? { usuarioId: u.usuarioId, nombre: u.nombre, email: u.email, esSuperadmin: !!u.esSuperadmin } : null;
  },

  async verificarCredencial(codigo) {
    for (const u of estado().usuarios) {
      for (const [empresaId, rolId] of Object.entries(u.membresias)) {
        if (codigoCredencialDemo(u.usuarioId, empresaId) !== codigo.toLowerCase()) continue;
        const e = estado().empresas.find((x) => x.id === empresaId);
        return {
          nombre: u.nombre,
          empresa: e?.nombre ?? '',
          rol: estado().roles.get(rolId)?.nombre ?? '',
          vigente: !u.inactivo?.[empresaId] && !!e?.activo,
        };
      }
    }
    return null;
  },

  async usuariosEmpresa(empresaId) {
    if (!(await puedeEn(empresaId, 'usuarios.ver'))) return [];
    const yo = (await usuarioActual())?.usuarioId;
    const personas = estado().usuarios.filter((u) => u.membresias[empresaId]);
    const gestionables = new Set<string>();
    for (const u of personas) if (u.usuarioId !== yo && (await puedeGestionar(empresaId, u))) gestionables.add(u.usuarioId);
    return personas
      .map((u) => ({
        membresiaId: `m-${u.usuarioId}`, usuarioId: u.usuarioId, nombre: u.nombre, apellido: u.apellido ?? '', email: u.email,
        rolId: u.membresias[empresaId]!, rolNombre: estado().roles.get(u.membresias[empresaId]!)?.nombre ?? '',
        locales: [...(u.locales?.[empresaId] ?? [])], activo: !u.inactivo?.[empresaId],
        ultimoIngreso: u.ultimoIngreso ?? (u.invitado ? null : '2026-12-01T12:00:00.000Z'), version: u.versiones?.[empresaId] ?? 1,
        nombreUsuario: nombreUsuarioDe(u), telefono: u.telefono ?? null, gestionable: gestionables.has(u.usuarioId),
        tecnicos: [...(u.tecnicosACargo?.[empresaId] ?? [])].sort(),
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async rolesAsignables(empresaId) {
    if (!(await puedeEn(empresaId, 'usuarios.invitar')) && !(await puedeEn(empresaId, 'usuarios.editar'))) return [];
    const roles = [...estado().roles.values()].filter((r) => r.empresaId === empresaId && r.activo);
    const menores: typeof roles = [];
    for (const r of roles) if (await rolMenor(empresaId, r.id)) menores.push(r);
    return menores
      .map((r) => ({ id: r.id, nombre: r.nombre, usaLocales: Object.values(r.permisos).includes('locales_asignados') }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async invitacionesPendientes() {
    // En la demo la persona se crea al invitar: no quedan invitaciones pendientes.
    return [];
  },

  async invitarUsuario(empresaId, d) {
    if (!(await puedeEn(empresaId, 'usuarios.invitar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para invitar usuarios.' };
    const canal = d.canal ?? 'mail';
    if (canal === 'contrasena' && !contrasenaValida(d.contrasena)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La contraseña lleva entre 8 y 72 caracteres.' };
    }
    let email = d.email.trim().toLowerCase();
    if (!email && canal !== 'mail') {
      if (!NOMBRE_USUARIO_VALIDO.test(d.nombreUsuario ?? '')) return { ok: false, codigo: 'validacion', mensaje: 'Revisá el nombre de usuario.' };
      email = `${d.nombreUsuario}${SIN_MAIL}`;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, codigo: 'validacion', mensaje: 'Escribí un email válido.' };
    if (!(await this.rolesAsignables(empresaId)).some((r) => r.id === d.rolId)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés dar este rol: es de tu mismo nivel o tiene permisos que no tenés.' };
    }
    if (d.locales.some((l) => estado().locales.get(l)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Uno de los locales no es de la empresa.' };
    }
    const existente = estado().usuarios.find((u) => u.email === email);
    if (existente?.membresias[empresaId]) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona ya es parte de la empresa.' };
    const u: UsuarioDemo = existente ?? {
      usuarioId: `usr-${crypto.randomUUID()}`, email, nombre: d.nombre.trim() || email.split('@')[0]!, membresias: {}, invitado: true,
      apellido: d.apellido?.trim() ?? '', telefono: d.telefono?.trim() || undefined,
    };
    if (!existente) {
      const pedido = (d.nombreUsuario ?? '').toLowerCase();
      if (NOMBRE_USUARIO_VALIDO.test(pedido) && !estado().usuarios.some((o) => nombreUsuarioDe(o) === pedido)) u.nombreUsuario = pedido;
      estado().usuarios.push(u);
    }
    u.membresias[empresaId] = d.rolId;
    u.locales = { ...(u.locales ?? {}), [empresaId]: [...new Set(d.locales)] };
    if (!existente && canal === 'contrasena') {
      // ADR 112: la cuenta queda lista para entrar con su usuario y esta contraseña.
      u.contrasena = d.contrasena;
      return { ok: true, datos: { resultado: 'creado', usuarioId: u.usuarioId } };
    }
    // En la demo el enlace lleva a la bienvenida (no hay mails ni enlaces de verdad).
    const enlace = !existente && canal === 'whatsapp' ? `/bienvenida?demo=${u.usuarioId}` : undefined;
    return { ok: true, datos: { resultado: existente ? 'agregado' : 'invitado', usuarioId: u.usuarioId, ...(enlace ? { enlace } : {}) } };
  },

  async ponerContrasena(empresaId, usuarioId, contrasena) {
    if (!(await puedeEn(empresaId, 'usuarios.invitar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para invitar usuarios.' };
    if (!contrasenaValida(contrasena)) return { ok: false, codigo: 'validacion', mensaje: 'Usá entre 8 y 72 caracteres.' };
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u || u.inactivo?.[empresaId]) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no está activa en la empresa.' };
    // Mismos límites que el enlace para clave nueva (ADR 109): nunca a uno mismo ni a un superadministrador.
    if (usuarioId === (await usuarioActual())?.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Tu propia clave la cambiás desde Mi legajo.' };
    if (u.esSuperadmin) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés cambiar la contraseña de esta persona.' };
    if (!(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    u.contrasena = contrasena;
    return { ok: true };
  },

  async cambiarMail(empresaId, usuarioId, email) {
    // Como public.mail_para_cambiar: el propio lo cambia cada uno; el de otros, quien gestiona usuarios (rol menor).
    const yo = await usuarioActual();
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es de la empresa.' };
    if (usuarioId !== yo?.usuarioId) {
      if (!(await puedeEn(empresaId, 'usuarios.editar')) && !(await puedeEn(empresaId, 'usuarios.invitar'))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
      }
      if (!yo?.esSuperadmin && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
      if (!yo?.esSuperadmin && Object.keys(u.membresias).length > 1) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta persona también está en otra empresa: el mail lo cambia un superadministrador.' };
      }
    }
    let nuevo = email.trim().toLowerCase();
    if (!nuevo) nuevo = `${nombreUsuarioDe(u)}${SIN_MAIL}`;
    else if (nuevo.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nuevo) || nuevo.endsWith(SIN_MAIL)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Escribí un email válido.' };
    }
    if (estado().usuarios.some((x) => x.usuarioId !== usuarioId && x.email.toLowerCase() === nuevo)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay otra cuenta con ese mail.' };
    }
    u.email = nuevo;
    return { ok: true };
  },

  async eliminarUsuario(empresaId, usuarioId) {
    if (!(await puedeEn(empresaId, 'usuarios.desactivar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    const yo = await usuarioActual();
    const e = estado();
    const u = e.usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es de la empresa.' };
    if (usuarioId === yo?.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés hacerlo con tu propio usuario.' };
    if (!yo?.esSuperadmin && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    const abiertas = [...e.ordenes.values()].filter((o) => o.empresaId === empresaId
      && ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'].includes(o.estado)
      && o.asignados.some((a) => a.id === usuarioId)).length;
    if (abiertas > 0) return { ok: false, codigo: 'validacion', mensaje: `Tiene ${abiertas} OT abiertas: reasignalas antes de eliminarlo.` };
    const herramientas = e.asignacionesHerr.filter((a) => a.empresaId === empresaId && a.tecnicoId === usuarioId && !a.devueltaEn).length;
    if (herramientas > 0) return { ok: false, codigo: 'validacion', mensaje: `Tiene ${herramientas} herramientas a cargo: que las devuelva antes de eliminarlo.` };
    const quedaAdmin = e.usuarios.some((x) => x.usuarioId !== usuarioId && !x.inactivo?.[empresaId]
      && e.roles.get(x.membresias[empresaId] ?? '')?.permisos['roles.administrar'] === 'empresa');
    if (!quedaAdmin) return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un gerente activo.' };
    for (const x of e.usuarios) {
      if (x.tecnicosACargo?.[empresaId]) x.tecnicosACargo[empresaId] = x.tecnicosACargo[empresaId]!.filter((t) => t !== usuarioId);
    }
    delete u.membresias[empresaId];
    delete u.locales?.[empresaId];
    delete u.tecnicosACargo?.[empresaId];
    delete u.inactivo?.[empresaId];
    e.perfiles.delete(`${empresaId}|${usuarioId}`);
    // Sin otra empresa, la cuenta se cierra: el mail y el usuario quedan libres.
    if (Object.keys(u.membresias).length === 0 && !u.esSuperadmin) {
      u.email = `eliminado-${usuarioId}${SIN_MAIL}`;
      u.nombreUsuario = `eliminado-${usuarioId.replace(/-/g, '').slice(0, 12)}`;
      u.contrasena = crypto.randomUUID();
    }
    return { ok: true };
  },

  async reenviarInvitacion(empresaId, usuarioId, _url, canal = 'mail') {
    if (!(await puedeEn(empresaId, 'usuarios.invitar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para invitar usuarios.' };
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u || u.inactivo?.[empresaId]) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no está activa en la empresa.' };
    // ADR 109: también para quien ya entró (clave nueva), nunca para uno mismo.
    if (usuarioId === (await usuarioActual())?.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Tu propia clave la cambiás desde Mi legajo.' };
    if (!(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    return { ok: true, datos: canal === 'whatsapp' || u.email.endsWith(SIN_MAIL) ? { enlace: `/bienvenida?demo=${u.usuarioId}` } : {} };
  },

  async legajo(empresaId, usuarioId) {
    const yo = await usuarioActual();
    if (usuarioId !== yo?.usuarioId && !(await puedeEn(empresaId, 'usuarios.ver'))) return null;
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return null;
    const clave = `${empresaId}|${usuarioId}`;
    const l = estado().legajos.get(clave);
    const perfil = estado().perfiles.get(clave);
    return {
      usuarioId, nombre: u.nombre, apellido: u.apellido ?? '', telefono: u.telefono ?? '', nombreUsuario: nombreUsuarioDe(u),
      email: u.email.endsWith(SIN_MAIL) ? '' : u.email, rol: estado().roles.get(u.membresias[empresaId]!)?.nombre ?? '',
      activo: !u.inactivo?.[empresaId], ultimoIngreso: u.ultimoIngreso ?? (u.invitado ? null : '2026-12-01T12:00:00.000Z'),
      ...(l?.datos ?? LEGAJO_VACIO),
      especialidades: (perfil?.especialidades ?? []).map((id) => ({ id, nombre: estado().areas.get(id)?.nombre ?? '' }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      fotoUrl: estado().fotosLegajo.get(clave) ?? null,
      version: l?.version ?? 0,
    } satisfies Legajo;
  },

  async guardarLegajo(empresaId, usuarioId, d, version) {
    const yo = await usuarioActual();
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return SIN_PERMISO;
    const propio = usuarioId === yo?.usuarioId;
    if (!propio && !(await puedeEn(empresaId, 'usuarios.editar')) && !(await puedeEn(empresaId, 'usuarios.invitar'))) return SIN_PERMISO;
    if (!propio && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    if (!d.nombre.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre.' };
    const usuario = d.nombreUsuario.trim().toLowerCase();
    if (!NOMBRE_USUARIO_VALIDO.test(usuario)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El nombre de usuario lleva de 3 a 30 letras o números, sin espacios.' };
    }
    if (estado().usuarios.some((o) => o !== u && nombreUsuarioDe(o) === usuario)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ese nombre de usuario ya lo usa otra persona.' };
    }
    const clave = `${empresaId}|${usuarioId}`;
    const actual = estado().legajos.get(clave);
    if ((actual?.version ?? 0) !== version) return CONFLICTO;
    Object.assign(u, { nombre: d.nombre.trim(), apellido: d.apellido.trim(), telefono: d.telefono.trim() || undefined, nombreUsuario: usuario });
    const { nombre: _n, apellido: _a, telefono: _t, nombreUsuario: _u, ...campos } = d;
    const nueva = version + 1;
    estado().legajos.set(clave, { datos: campos, version: nueva });
    return { ok: true, datos: { version: nueva } };
  },

  async guardarFotoLegajo(empresaId, usuarioId, foto) {
    const yo = await usuarioActual();
    if (usuarioId !== yo?.usuarioId && !(await puedeEn(empresaId, 'usuarios.editar')) && !(await puedeEn(empresaId, 'usuarios.invitar'))) {
      return SIN_PERMISO;
    }
    if (usuarioId !== yo?.usuarioId) {
      const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
      if (!u || !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    }
    if (foto.size > 1024 * 1024) return { ok: false, codigo: 'validacion', mensaje: 'No se pudo subir la foto. Probá con otra (JPG de menos de 1 MB).' };
    const datos = Buffer.from(await foto.arrayBuffer()).toString('base64');
    estado().fotosLegajo.set(`${empresaId}|${usuarioId}`, `data:${foto.type || 'image/jpeg'};base64,${datos}`);
    return { ok: true };
  },

  async proponerNombreUsuario(nombre, apellido) {
    return generarNombreUsuario(nombre, apellido, (x) => estado().usuarios.some((o) => nombreUsuarioDe(o) === x));
  },

  async sectoresLegajo(empresaId) {
    const sectores = [...estado().legajos].filter(([k]) => k.startsWith(`${empresaId}|`)).map(([, l]) => l.datos.sector).filter(Boolean);
    return [...new Set(sectores)].sort((a, b) => a.localeCompare(b, 'es'));
  },

  async cancelarInvitacion() {
    return SIN_PERMISO;
  },

  async guardarMembresia(empresaId, membresiaId, d, version) {
    const yo = await usuarioActual();
    const u = estado().usuarios.find((x) => `m-${x.usuarioId}` === membresiaId && !!x.membresias[empresaId]);
    if (!u || !(await puedeEn(empresaId, 'usuarios.ver'))) return SIN_PERMISO;
    if ((u.versiones?.[empresaId] ?? 1) !== version) return CONFLICTO;
    const cambiaRol = d.rolId !== u.membresias[empresaId];
    const cambiaActivo = d.activo === !!u.inactivo?.[empresaId];
    const cambiaLocales = [...(u.locales?.[empresaId] ?? [])].sort().join() !== [...new Set(d.locales)].sort().join();
    if (u.usuarioId === yo?.usuarioId && (cambiaRol || !d.activo)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés cambiar tu propio rol ni desactivarte.' };
    }
    if ((cambiaRol || cambiaLocales) && !(await puedeEn(empresaId, 'usuarios.editar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar el rol de este usuario.' };
    }
    if (cambiaActivo && !(await puedeEn(empresaId, 'usuarios.desactivar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para activar o desactivar usuarios.' };
    }
    if ((cambiaRol || cambiaActivo || cambiaLocales) && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    if (cambiaRol && !(await this.rolesAsignables(empresaId)).some((r) => r.id === d.rolId)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés dar este rol: es de tu mismo nivel o tiene permisos que no tenés.' };
    }
    if (d.locales.some((l) => estado().locales.get(l)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Uno de los locales no es de la empresa.' };
    }
    // ADR 132: técnicos a cargo (sin pasar = no se tocan).
    const antes = u.tecnicosACargo?.[empresaId] ?? [];
    const tecnicos = d.tecnicos ? [...new Set(d.tecnicos)] : antes;
    if (d.tecnicos && [...antes].sort().join() !== [...tecnicos].sort().join()) {
      if (!(await puedeEn(empresaId, 'usuarios.editar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar los técnicos a cargo.' };
      if (!(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
      if (tecnicos.includes(u.usuarioId)) return { ok: false, codigo: 'validacion', mensaje: 'Nadie puede tenerse a cargo a sí mismo.' };
      if (tecnicos.some((t) => !esTecnico(t, empresaId))) return { ok: false, codigo: 'validacion', mensaje: 'Uno de los técnicos no es técnico activo de la empresa.' };
    }
    // Cada técnico nuevo arranca con los locales de su supervisor (se suman a los suyos).
    for (const t of tecnicos.filter((x) => !antes.includes(x))) {
      const clave = `${empresaId}|${t}`;
      const perfil = estado().perfiles.get(clave) ?? { especialidades: [], locales: [] };
      estado().perfiles.set(clave, { ...perfil, locales: [...new Set([...perfil.locales, ...d.locales])] });
    }
    u.tecnicosACargo = { ...(u.tecnicosACargo ?? {}), [empresaId]: tecnicos };
    u.membresias[empresaId] = d.rolId;
    u.locales = { ...(u.locales ?? {}), [empresaId]: [...new Set(d.locales)] };
    u.inactivo = { ...(u.inactivo ?? {}), [empresaId]: !d.activo };
    const nueva = version + 1;
    u.versiones = { ...(u.versiones ?? {}), [empresaId]: nueva };
    return { ok: true, datos: { version: nueva } };
  },

  async cambiarContrasena(actual) {
    if (actual !== 'demo1234') return { ok: false, codigo: 'validacion', mensaje: 'La contraseña actual no es correcta.' };
    return { ok: false, codigo: 'error', mensaje: 'En la demo la contraseña no cambia: sigue siendo demo1234.' };
  },

  async definirContrasena() {
    return { ok: false, codigo: 'error', mensaje: 'En la demo no hace falta: la contraseña es demo1234.' };
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
