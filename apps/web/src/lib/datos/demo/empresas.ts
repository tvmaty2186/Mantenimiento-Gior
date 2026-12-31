import 'server-only';
import { PERMISOS } from '@gior/shared';
import type { CodigoPermiso } from '@gior/shared';
import type { Repositorio, Resultado } from '@/lib/datos/tipos';
import { urlImagenDemo } from './apoyo/archivos';
import { claveMarcaDemo } from './apoyo/locales';
import { CONFLICTO, permisosDe, puedeEn, RANGO, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import { repositorioDemo } from './index';
import { copiarPlantillas } from './inicial/roles';
import { agregarConfigSolicitudes } from './inicial/solicitudes';
import { FICHAS_INICIALES } from './inicial/turnos';

/** Empresas, roles, permisos y marca. */
export const empresasDemo = {
  async empresas() {
    const u = await usuarioActual();
    // Igual que Supabase: sin sesión no se puede leer la tabla (el rol anónimo no tiene permiso).
    if (!u) throw new Error('permission denied for table empresas');
    return estado()
      .empresas.filter((e) => e.activo && (u.esSuperadmin || (e.id in u.membresias && !u.inactivo?.[e.id])))
      .map((e) => ({ id: e.id, nombre: e.nombre, logoUrl: urlImagenDemo(`empresa:${e.id}`), usaStock: e.usaStock }));
  },

  async guardarUsoStock(empresaId, usaStock) {
    const u = await usuarioActual();
    if (!u?.esSuperadmin && !(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const emp = estado().empresas.find((e) => e.id === empresaId);
    if (!emp) return SIN_PERMISO;
    emp.usaStock = usaStock;
    emp.version += 1;
    return { ok: true, datos: undefined };
  },

  async misPermisos(empresaId) {
    const permisos = await permisosDe(empresaId);
    return Object.entries(permisos).map(([permiso, alcance]) => ({ permiso: permiso as CodigoPermiso, alcance }));
  },

  async roles(empresaId) {
    const mios = await permisosDe(empresaId);
    if (!mios['roles.ver']) return [];
    return [...estado().roles.values()]
      .filter((r) => r.empresaId === empresaId)
      .map(({ empresaId: _e, ...r }) => ({ ...r, permisos: { ...r.permisos } }));
  },

  async guardarPermisosRol(rolId, permisos, version): Promise<Resultado<{ version: number }>> {
    const rol = estado().roles.get(rolId);
    if (!rol) return { ok: false, codigo: 'error', mensaje: 'El rol no existe.' };
    const mios = await permisosDe(rol.empresaId);
    if (mios['roles.administrar'] !== 'empresa') {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar roles.' };
    }
    if (rol.version !== version) {
      return { ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este rol. Recargá la página y volvé a intentar.' };
    }
    for (const { permiso, alcance } of permisos) {
      if (!PERMISOS[permiso].alcances.some((a) => a === alcance)) {
        return { ok: false, codigo: 'validacion', mensaje: `El alcance elegido no está permitido para "${PERMISOS[permiso].descripcion}".` };
      }
      const mio = mios[permiso];
      if (!mio || RANGO[mio] < RANGO[alcance]) {
        return { ok: false, codigo: 'sin_permiso', mensaje: `No podés otorgar "${PERMISOS[permiso].descripcion}" porque no lo tenés.` };
      }
    }
    const nuevos = Object.fromEntries(permisos.map((p) => [p.permiso, p.alcance]));
    // Último administrador: alguna membresía debe seguir teniendo roles.administrar con alcance empresa.
    const quedaAdmin = estado().usuarios.some((u) => {
      const r = u.membresias[rol.empresaId];
      if (!r) return false;
      const permisosRol = r === rolId ? nuevos : estado().roles.get(r)?.permisos;
      return permisosRol?.['roles.administrar'] === 'empresa';
    });
    if (!quedaAdmin) {
      return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un gerente activo.' };
    }
    rol.permisos = nuevos;
    rol.version += 1;
    return { ok: true, datos: { version: rol.version } };
  },

  async crearRol(empresaId, nombre, descripcion, copiarDe) {
    const mios = await permisosDe(empresaId);
    if (mios['roles.administrar'] !== 'empresa') {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para crear roles.' };
    }
    const existe = [...estado().roles.values()].some(
      (r) => r.empresaId === empresaId && r.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un rol con ese nombre.' };
    const origen = copiarDe ? estado().roles.get(copiarDe) : undefined;
    const id = `${empresaId}-rol-${crypto.randomUUID()}`;
    estado().roles.set(id, {
      id, empresaId, nombre, descripcion, activo: true, version: 1,
      permisos: origen ? { ...origen.permisos } : {},
    });
    return { ok: true };
  },

  async marca() {
    const m = estado().marca;
    return { nombre: m.nombre, logoUrl: m.logo ? `/marca/logo?clave=sistema&v=${m.version}` : null, version: m.version };
  },

  async guardarMarca(datos, version) {
    const u = await usuarioActual();
    if (!u?.esSuperadmin) return SIN_PERMISO;
    const m = estado().marca;
    if (m.version !== version) return CONFLICTO;
    m.nombre = datos.nombre.trim();
    if (datos.logo) m.logo = { datos: datos.logo.bytes, mime: datos.logo.tipoMime };
    else if (datos.quitarLogo) m.logo = null;
    m.version += 1;
    return { ok: true, datos: { version: m.version } };
  },

  async guardarImagen(destino, imagen) {
    const u = await usuarioActual();
    const e = estado();
    let clave: string;
    if (destino.tipo === 'empresa') {
      if (!u?.esSuperadmin && !(await puedeEn(destino.empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
      clave = `empresa:${destino.empresaId}`;
    } else if (destino.tipo === 'marca_local') {
      if (!(await puedeEn(destino.empresaId, 'locales.editar'))) return SIN_PERMISO;
      if (!destino.marca.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Elegí una marca.' };
      clave = claveMarcaDemo(destino.empresaId, destino.marca);
    } else {
      const l = e.locales.get(destino.localId);
      if (!l || l.empresaId !== destino.empresaId || !(await puedeEn(destino.empresaId, 'locales.editar', l.id))) return SIN_PERMISO;
      clave = `local:${l.id}`;
    }
    const antes = e.imagenes.get(clave)?.version ?? 0;
    if (imagen) e.imagenes.set(clave, { datos: imagen.bytes, mime: imagen.tipoMime, version: antes + 1 });
    else e.imagenes.delete(clave);
    return { ok: true, datos: null };
  },

  async logoMarca(clave) {
    if (clave === 'sistema') return estado().marca.logo;
    const i = estado().imagenes.get(clave);
    return i ? { datos: i.datos, mime: i.mime } : null;
  },

  async empresasGior() {
    if (!(await usuarioActual())?.esSuperadmin) return [];
    const usuarios = estado().usuarios;
    return estado()
      .empresas.map((e) => {
        const admin = usuarios.filter((u) => {
          const rol = u.membresias[e.id];
          return rol && !u.inactivo?.[e.id] && estado().roles.get(rol)?.nombre === 'Gerente';
        });
        return {
          ...e,
          personas: usuarios.filter((u) => u.membresias[e.id] && !u.inactivo?.[e.id]).length,
          administradores: admin.filter((u) => !u.invitado || u.ultimoIngreso).map((u) => u.email).sort(),
          invitados: admin.filter((u) => u.invitado && !u.ultimoIngreso).map((u) => u.email).sort(),
        };
      })
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async altaEmpresa(d, administrador) {
    if (!(await usuarioActual())?.esSuperadmin) return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo el superadministrador puede crear empresas.' };
    const nombre = d.nombre.trim();
    if (!nombre || nombre.length > 120) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 120 letras).' };
    if (d.cuit && !/^\d{2}-?\d{8}-?\d$/.test(d.cuit)) return { ok: false, codigo: 'validacion', mensaje: 'El CUIT tiene 11 números (ej. 30-12345678-9).' };
    if (estado().empresas.some((e) => e.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una empresa con ese nombre.' };
    }
    const id = `emp-${crypto.randomUUID()}`;
    estado().empresas.push({ id, nombre, cuit: d.cuit, usaStock: false, activo: true, creadoEn: new Date().toISOString(), version: 1 });
    agregarConfigSolicitudes(id, estado().areasSolicitud, estado().tiposSolicitud);
    // Fichas de turno con las que arranca (como el trigger de la base, ADR 092).
    FICHAS_INICIALES.forEach(([nombreFicha, sigla, color, tipo, horaDesde, horaHasta], i) => {
      const idFicha = `ficha-${crypto.randomUUID()}`;
      estado().fichasTurno.set(idFicha, { id: idFicha, empresaId: id, nombre: nombreFicha, sigla, color, tipo, horaDesde, horaHasta, activo: true, orden: i + 1, version: 1 });
    });
    copiarPlantillas(estado().roles, id);
    if (!administrador) return { ok: true, datos: { id, invitacion: 'sin_invitar' } };
    const rolId = (await repositorioDemo.rolAdministrador(id))!;
    const inv = await repositorioDemo.invitarUsuario(id, { email: administrador.email, nombre: administrador.nombre, rolId, locales: [] }, '');
    if (!inv.ok) return { ok: true, datos: { id, invitacion: 'sin_invitar', aviso: inv.mensaje } };
    return { ok: true, datos: { id, invitacion: inv.datos.resultado === 'agregado' ? 'agregado' : 'invitado' } };
  },

  async rolAdministrador(empresaId) {
    return [...estado().roles.values()].find((r) => r.empresaId === empresaId && r.nombre === 'Gerente' && r.activo)?.id ?? null;
  },

  async guardarEmpresa(id, d, version) {
    if (!(await usuarioActual())?.esSuperadmin) return SIN_PERMISO;
    const e = estado().empresas.find((x) => x.id === id);
    if (!e) return SIN_PERMISO;
    if (e.version !== version) return CONFLICTO;
    const nombre = d.nombre.trim();
    if (!nombre || nombre.length > 120) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 120 letras).' };
    if (d.cuit && !/^\d{2}-?\d{8}-?\d$/.test(d.cuit)) return { ok: false, codigo: 'validacion', mensaje: 'El CUIT tiene 11 números (ej. 30-12345678-9).' };
    if (estado().empresas.some((x) => x.id !== id && x.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una empresa con ese nombre.' };
    }
    Object.assign(e, { nombre, cuit: d.cuit, activo: d.activo, version: e.version + 1 });
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
