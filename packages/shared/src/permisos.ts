/**
 * Catálogo de permisos del sistema (fuente de verdad).
 *
 * Reglas (ver docs/06-seguridad-roles-permisos.md):
 * - Cada módulo declara aquí sus permisos.
 * - La migración `supabase/migrations/*_catalogo_permisos.sql` debe contener exactamente
 *   estos códigos y alcances (lo verifica una prueba automática).
 * - Los roles se crean y editan desde el panel; acá solo se define QUÉ se puede permitir.
 */

export const ALCANCES = ['empresa', 'locales_asignados', 'propio'] as const;
export type Alcance = (typeof ALCANCES)[number];

/** Cuanto más alto, más amplio. `empresa` incluye a los demás. */
export const RANGO_ALCANCE: Record<Alcance, number> = {
  propio: 1,
  locales_asignados: 2,
  empresa: 3,
};

export const ETIQUETA_ALCANCE: Record<Alcance, string> = {
  empresa: 'Toda la empresa',
  locales_asignados: 'Locales asignados',
  propio: 'Solo lo propio',
};

export interface DefinicionPermiso {
  readonly modulo: string;
  readonly descripcion: string;
  readonly alcances: readonly Alcance[];
}

const E = 'empresa';
const L = 'locales_asignados';
const P = 'propio';

export const PERMISOS = {
  // Locales
  'locales.ver': { modulo: 'locales', descripcion: 'Ver locales', alcances: [E, L] },
  'locales.crear': { modulo: 'locales', descripcion: 'Crear locales', alcances: [E] },
  'locales.editar': { modulo: 'locales', descripcion: 'Editar locales', alcances: [E, L] },
  'locales.validar_ubicacion': { modulo: 'locales', descripcion: 'Validar ubicación de locales', alcances: [E, L] },
  // Equipos
  'equipos.ver': { modulo: 'equipos', descripcion: 'Ver equipos', alcances: [E, L] },
  'equipos.crear': { modulo: 'equipos', descripcion: 'Crear equipos', alcances: [E, L] },
  'equipos.editar': { modulo: 'equipos', descripcion: 'Editar equipos', alcances: [E, L] },
  'equipos.trasladar': { modulo: 'equipos', descripcion: 'Trasladar equipos entre locales', alcances: [E] },
  // Usuarios
  'usuarios.ver': { modulo: 'usuarios', descripcion: 'Ver usuarios', alcances: [E] },
  'usuarios.invitar': { modulo: 'usuarios', descripcion: 'Invitar usuarios', alcances: [E] },
  'usuarios.editar': { modulo: 'usuarios', descripcion: 'Editar usuarios y su rol', alcances: [E] },
  'usuarios.desactivar': { modulo: 'usuarios', descripcion: 'Desactivar usuarios', alcances: [E] },
  // Roles
  'roles.ver': { modulo: 'roles', descripcion: 'Ver roles y permisos', alcances: [E] },
  'roles.administrar': { modulo: 'roles', descripcion: 'Crear y editar roles y permisos', alcances: [E] },
  // Formularios
  'formularios.ver': { modulo: 'formularios', descripcion: 'Ver formularios', alcances: [E] },
  'formularios.editar': { modulo: 'formularios', descripcion: 'Crear y editar formularios', alcances: [E] },
  'formularios.publicar': { modulo: 'formularios', descripcion: 'Publicar formularios', alcances: [E] },
  // Órdenes de trabajo
  'ordenes.ver': { modulo: 'ordenes', descripcion: 'Ver órdenes de trabajo', alcances: [E, L, P] },
  'ordenes.crear': { modulo: 'ordenes', descripcion: 'Crear órdenes de trabajo', alcances: [E, L] },
  'ordenes.asignar': { modulo: 'ordenes', descripcion: 'Asignar técnicos', alcances: [E, L] },
  'ordenes.ejecutar': { modulo: 'ordenes', descripcion: 'Ejecutar órdenes de trabajo', alcances: [E, L, P] },
  'ordenes.validar': { modulo: 'ordenes', descripcion: 'Validar órdenes terminadas', alcances: [E, L] },
  'recorridas.iniciar': { modulo: 'ordenes', descripcion: 'Iniciar recorridas de local', alcances: [E, L] },
  // Proveedores (ADR 164)
  'proveedores.administrar': { modulo: 'proveedores', descripcion: 'Cargar y habilitar proveedores', alcances: [E] },
  'proveedores.asignar': { modulo: 'proveedores', descripcion: 'Asignar proveedores a una OT', alcances: [E, L] },
  // Preventivo
  'planes.ver': { modulo: 'planes', descripcion: 'Ver planes preventivos', alcances: [E, L] },
  'planes.administrar': { modulo: 'planes', descripcion: 'Crear y editar planes preventivos', alcances: [E] },
  // Tickets
  'tickets.ver': { modulo: 'tickets', descripcion: 'Ver tickets', alcances: [E, L, P] },
  'tickets.crear': { modulo: 'tickets', descripcion: 'Crear tickets', alcances: [E, L] },
  'tickets.gestionar': { modulo: 'tickets', descripcion: 'Gestionar tickets', alcances: [E, L] },
  'tickets.firmar_conformidad': { modulo: 'tickets', descripcion: 'Firmar conformidad', alcances: [E, L] },
  // Agenda
  'agenda.ver': { modulo: 'agenda', descripcion: 'Ver agenda', alcances: [E, L, P] },
  'agenda.editar': { modulo: 'agenda', descripcion: 'Editar agenda', alcances: [E, L] },
  // Técnicos y visitas
  'tecnicos.ver': { modulo: 'tecnicos', descripcion: 'Ver técnicos', alcances: [E] },
  'tecnicos.administrar': { modulo: 'tecnicos', descripcion: 'Editar especialidades y locales', alcances: [E] },
  'tecnicos.consultar_ubicacion': { modulo: 'tecnicos', descripcion: 'Consultar ubicación de técnicos', alcances: [E] },
  'visitas.auditar': { modulo: 'tecnicos', descripcion: 'Auditar visitas y ubicaciones', alcances: [E, L] },
  'informe_diario.cargar': { modulo: 'tecnicos', descripcion: 'Cargar tareas en su informe diario', alcances: [P] },
  'informe_diario.ver': { modulo: 'tecnicos', descripcion: 'Ver informes diarios de los técnicos', alcances: [E, L, P] },
  'cuadrillas.gestionar': { modulo: 'tecnicos', descripcion: 'Armar y cambiar cuadrillas de técnicos', alcances: [E, L, P] },
  'cuadrillas.ver_en_vivo': { modulo: 'tecnicos', descripcion: 'Ver dónde está cada cuadrilla ahora', alcances: [E, L] },
  'vehiculos.administrar': { modulo: 'tecnicos', descripcion: 'Cargar y editar vehículos', alcances: [E] },
  // Turnos y guardias
  'turnos.ver': { modulo: 'turnos', descripcion: 'Ver turnos y guardias', alcances: [E, P] },
  'turnos.editar': { modulo: 'turnos', descripcion: 'Cargar turnos y guardias', alcances: [E] },
  // Solicitudes
  'solicitudes.ver': { modulo: 'solicitudes', descripcion: 'Ver solicitudes', alcances: [E, L, P] },
  'solicitudes.crear': { modulo: 'solicitudes', descripcion: 'Crear solicitudes', alcances: [E, L, P] },
  'solicitudes.aprobar': { modulo: 'solicitudes', descripcion: 'Aprobar solicitudes', alcances: [E, L] },
  'solicitudes.gestionar_area': { modulo: 'solicitudes', descripcion: 'Gestionar solicitudes de su área', alcances: [E] },
  // Stock
  'stock.ver': { modulo: 'stock', descripcion: 'Ver stock', alcances: [E] },
  'stock.mover': { modulo: 'stock', descripcion: 'Registrar movimientos de stock', alcances: [E] },
  'stock.ajustar': { modulo: 'stock', descripcion: 'Ajustar stock e inventarios', alcances: [E] },
  'articulos.administrar': { modulo: 'stock', descripcion: 'Administrar artículos', alcances: [E] },
  // Herramientas
  'herramientas.ver': { modulo: 'herramientas', descripcion: 'Ver herramientas', alcances: [E, P] },
  'herramientas.administrar': { modulo: 'herramientas', descripcion: 'Administrar herramientas y préstamos', alcances: [E] },
  'herramientas.auditar': { modulo: 'herramientas', descripcion: 'Enviar auditorías de herramientas', alcances: [E] },
  // Entregas
  'entregas.ver': { modulo: 'entregas', descripcion: 'Ver entregas', alcances: [E, P] },
  'entregas.registrar': { modulo: 'entregas', descripcion: 'Registrar entregas y devoluciones', alcances: [E] },
  // Documentos
  'documentos.ver': { modulo: 'documentos', descripcion: 'Ver documentos', alcances: [E, L] },
  'documentos.subir': { modulo: 'documentos', descripcion: 'Subir documentos', alcances: [E, L] },
  'documentos.administrar': { modulo: 'documentos', descripcion: 'Administrar documentos', alcances: [E] },
  // Reportes
  'reportes.ver': { modulo: 'reportes', descripcion: 'Ver reportes', alcances: [E, L] },
  'reportes.exportar': { modulo: 'reportes', descripcion: 'Exportar reportes', alcances: [E, L] },
  // Auditoría y configuración
  'auditoria.ver': { modulo: 'auditoria', descripcion: 'Ver auditoría', alcances: [E] },
  'configuracion.administrar': { modulo: 'configuracion', descripcion: 'Administrar configuración', alcances: [E] },
} as const satisfies Record<string, DefinicionPermiso>;

export type CodigoPermiso = keyof typeof PERMISOS;

export const CODIGOS_PERMISO = Object.keys(PERMISOS) as CodigoPermiso[];

export function esCodigoPermiso(valor: string): valor is CodigoPermiso {
  return Object.hasOwn(PERMISOS, valor);
}

/** ¿El alcance `otorgado` alcanza para cubrir el alcance `requerido`? */
export function alcanceCubre(otorgado: Alcance, requerido: Alcance): boolean {
  return RANGO_ALCANCE[otorgado] >= RANGO_ALCANCE[requerido];
}

/** Permisos efectivos de un usuario en una empresa, como los devuelve `mis_permisos()`. */
export type PermisosEfectivos = ReadonlyMap<CodigoPermiso, Alcance>;

export function crearPermisosEfectivos(
  filas: ReadonlyArray<{ permiso: string; alcance: Alcance }>,
): PermisosEfectivos {
  const mapa = new Map<CodigoPermiso, Alcance>();
  for (const { permiso, alcance } of filas) {
    if (esCodigoPermiso(permiso)) mapa.set(permiso, alcance);
  }
  return mapa;
}

/** Para mostrar u ocultar menús y botones. La seguridad real la aplica la base de datos (RLS). */
export function puede(
  permisos: PermisosEfectivos,
  permiso: CodigoPermiso,
  alcanceMinimo: Alcance = 'propio',
): boolean {
  const otorgado = permisos.get(permiso);
  return otorgado !== undefined && alcanceCubre(otorgado, alcanceMinimo);
}

/** Agrupa el catálogo por módulo (para la matriz de permisos). */
export function permisosPorModulo(): Map<string, CodigoPermiso[]> {
  const grupos = new Map<string, CodigoPermiso[]>();
  for (const codigo of CODIGOS_PERMISO) {
    const { modulo } = PERMISOS[codigo];
    const lista = grupos.get(modulo) ?? [];
    lista.push(codigo);
    grupos.set(modulo, lista);
  }
  return grupos;
}

/** Nombre visible de cada módulo (para la matriz de permisos y menús). */
export const ETIQUETA_MODULO: Record<string, string> = {
  locales: 'Locales',
  equipos: 'Equipos',
  usuarios: 'Usuarios',
  roles: 'Roles',
  formularios: 'Formularios',
  ordenes: 'Órdenes de trabajo',
  proveedores: 'Proveedores',
  planes: 'Preventivo',
  tickets: 'Tickets',
  agenda: 'Agenda',
  tecnicos: 'Técnicos y visitas',
  turnos: 'Turnos y guardias',
  solicitudes: 'Solicitudes',
  stock: 'Stock',
  herramientas: 'Herramientas',
  entregas: 'Entregas',
  documentos: 'Documentos',
  reportes: 'Reportes',
  auditoria: 'Auditoría',
  configuracion: 'Configuración',
};

/** Etiquetas cortas de alcance para celdas angostas. */
export const ETIQUETA_ALCANCE_CORTA: Record<Alcance, string> = {
  empresa: 'Empresa',
  locales_asignados: 'Locales',
  propio: 'Propio',
};
