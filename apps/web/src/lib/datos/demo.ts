import 'server-only';
import { cookies } from 'next/headers';
import { CODIGOS_PERMISO, PERMISOS, type Alcance, type CodigoPermiso } from '@gior/shared';
import type { EmpresaResumen, PermisoAsignado, Repositorio, Resultado, RolConPermisos, Sesion } from './tipos';

/**
 * Repositorio de DEMOSTRACIÓN: datos en memoria para desarrollar y probar la interfaz sin Supabase.
 * No es seguro ni persistente: solo se activa con GIOR_MODO_DEMO=1 y nunca en producción.
 * Replica las reglas principales de la base (alcances permitidos, último administrador)
 * para que la interfaz muestre los mismos mensajes.
 */

const COOKIE_SESION = 'gior_demo_sesion';
export const CONTRASENA_DEMO = 'demo1234';

interface UsuarioDemo extends Sesion {
  membresias: Record<string, string>; // empresaId -> rolId
}

interface EstadoDemo {
  empresas: EmpresaResumen[];
  roles: Map<string, RolConPermisos & { empresaId: string }>;
  usuarios: UsuarioDemo[];
  preferencias: Map<string, unknown>;
}

const todos = (alcance: Alcance) =>
  Object.fromEntries(CODIGOS_PERMISO.map((c) => [c, alcance])) as Record<CodigoPermiso, Alcance>;

const PLANTILLAS: Array<{ nombre: string; descripcion: string; permisos: Partial<Record<CodigoPermiso, Alcance>> }> = [
  { nombre: 'Administrador', descripcion: 'Acceso completo a la empresa', permisos: todos('empresa') },
  {
    nombre: 'Coordinador',
    descripcion: 'Recibe tickets, crea y asigna órdenes, agenda y seguimiento',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'usuarios.ver': 'empresa', 'formularios.ver': 'empresa',
      'ordenes.ver': 'empresa', 'ordenes.crear': 'empresa', 'ordenes.asignar': 'empresa', 'ordenes.validar': 'empresa',
      'planes.ver': 'empresa', 'planes.administrar': 'empresa', 'tickets.ver': 'empresa', 'tickets.gestionar': 'empresa',
      'agenda.ver': 'empresa', 'agenda.editar': 'empresa', 'tecnicos.ver': 'empresa',
      'tecnicos.consultar_ubicacion': 'empresa', 'visitas.auditar': 'empresa', 'solicitudes.ver': 'empresa',
      'solicitudes.aprobar': 'empresa', 'documentos.ver': 'empresa', 'reportes.ver': 'empresa', 'reportes.exportar': 'empresa',
    },
  },
  {
    nombre: 'Técnico',
    descripcion: 'Ejecuta sus órdenes de trabajo y hace solicitudes',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'formularios.ver': 'empresa', 'ordenes.ver': 'propio',
      'ordenes.ejecutar': 'propio', 'agenda.ver': 'propio', 'solicitudes.ver': 'propio', 'solicitudes.crear': 'propio',
      'herramientas.ver': 'propio', 'entregas.ver': 'propio',
    },
  },
  {
    nombre: 'Encargado de local',
    descripcion: 'Crea tickets y firma conformidades de sus locales',
    permisos: {
      'locales.ver': 'locales_asignados', 'equipos.ver': 'locales_asignados', 'tickets.ver': 'locales_asignados',
      'tickets.crear': 'locales_asignados', 'tickets.firmar_conformidad': 'locales_asignados',
      'documentos.ver': 'locales_asignados',
    },
  },
  {
    nombre: 'Pañol / Suministro',
    descripcion: 'Stock, herramientas, préstamos y entregas',
    permisos: {
      'usuarios.ver': 'empresa', 'tecnicos.ver': 'empresa', 'solicitudes.ver': 'empresa',
      'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa', 'stock.mover': 'empresa',
      'stock.ajustar': 'empresa', 'articulos.administrar': 'empresa', 'herramientas.ver': 'empresa',
      'herramientas.administrar': 'empresa', 'entregas.ver': 'empresa', 'entregas.registrar': 'empresa',
    },
  },
  {
    nombre: 'Compras',
    descripcion: 'Recibe solicitudes derivadas sin stock',
    permisos: { 'solicitudes.ver': 'empresa', 'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa' },
  },
  {
    nombre: 'Solo lectura',
    descripcion: 'Consulta información sin modificar',
    permisos: Object.fromEntries(
      CODIGOS_PERMISO.filter((c) => c.endsWith('.ver') && PERMISOS[c].alcances.some((a) => a === 'empresa')).map((c) => [c, 'empresa']),
    ),
  },
];

function crearEstado(): EstadoDemo {
  const empresas: EmpresaResumen[] = [
    { id: 'emp-demo-1', nombre: 'Gastronomía Demo S.A.' },
    { id: 'emp-demo-2', nombre: 'Cadena de Cafeterías Ejemplo' },
  ];
  const roles = new Map<string, RolConPermisos & { empresaId: string }>();
  for (const e of empresas) {
    PLANTILLAS.forEach((p, i) => {
      const id = `${e.id}-rol-${i}`;
      roles.set(id, { id, empresaId: e.id, nombre: p.nombre, descripcion: p.descripcion, activo: true, version: 1, permisos: { ...p.permisos } });
    });
  }
  const rol = (empresaId: string, nombre: string) =>
    [...roles.values()].find((r) => r.empresaId === empresaId && r.nombre === nombre)!.id;
  return {
    empresas,
    roles,
    preferencias: new Map(),
    usuarios: [
      {
        usuarioId: 'usr-admin', nombre: 'Ana Administradora', email: 'admin@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Administrador'), 'emp-demo-2': rol('emp-demo-2', 'Administrador') },
      },
      {
        usuarioId: 'usr-coord', nombre: 'Carlos Coordinador', email: 'coordinador@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Coordinador') },
      },
      {
        usuarioId: 'usr-tec', nombre: 'Tomás Técnico', email: 'tecnico@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Técnico') },
      },
    ],
  };
}

// Un solo estado por proceso (sobrevive a recargas en desarrollo).
const global = globalThis as unknown as { __giorDemo?: EstadoDemo };
const estado = () => (global.__giorDemo ??= crearEstado());

/** Solo para pruebas automáticas: vuelve los datos al estado inicial. */
export function reiniciarDemo() {
  global.__giorDemo = crearEstado();
}

async function usuarioActual(): Promise<UsuarioDemo | null> {
  const id = (await cookies()).get(COOKIE_SESION)?.value;
  return estado().usuarios.find((u) => u.usuarioId === id) ?? null;
}

async function permisosDe(empresaId: string): Promise<Partial<Record<CodigoPermiso, Alcance>>> {
  const u = await usuarioActual();
  const rolId = u?.membresias[empresaId];
  const rol = rolId ? estado().roles.get(rolId) : undefined;
  return rol?.activo ? rol.permisos : {};
}

const RANGO: Record<Alcance, number> = { propio: 1, locales_asignados: 2, empresa: 3 };

export const repositorioDemo: Repositorio = {
  modo: 'demo',

  async ingresar(email, contrasena) {
    const u = estado().usuarios.find((x) => x.email === email.trim().toLowerCase());
    if (!u || contrasena !== CONTRASENA_DEMO) {
      return { ok: false, codigo: 'credenciales', mensaje: 'Email o contraseña incorrectos. Revisalos y probá de nuevo.' };
    }
    (await cookies()).set(COOKIE_SESION, u.usuarioId, { httpOnly: true, sameSite: 'lax', path: '/' });
    return { ok: true };
  },

  async salir() {
    (await cookies()).delete(COOKIE_SESION);
  },

  async sesion() {
    const u = await usuarioActual();
    return u ? { usuarioId: u.usuarioId, nombre: u.nombre, email: u.email } : null;
  },

  async empresas() {
    const u = await usuarioActual();
    if (!u) return [];
    return estado().empresas.filter((e) => e.id in u.membresias);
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
      return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un administrador activo.' };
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

  async preferencia(clave, empresaId) {
    const u = await usuarioActual();
    return u ? estado().preferencias.get(`${u.usuarioId}|${empresaId ?? ''}|${clave}`) ?? null : null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const u = await usuarioActual();
    if (u) estado().preferencias.set(`${u.usuarioId}|${empresaId ?? ''}|${clave}`, valor);
  },
};

export type { PermisoAsignado };
