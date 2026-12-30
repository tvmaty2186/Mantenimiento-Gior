import { textos } from '@gior/ui/textos';
import { puede, type Alcance, type CodigoPermiso, type PermisosEfectivos } from '@gior/shared';

export interface ItemMenu {
  href: string;
  texto: string;
  icono: 'inicio' | 'roles' | 'locales' | 'equipos' | 'areas' | 'importar' | 'formularios' | 'ordenes' | 'informes' | 'tecnicos' | 'turnos' | 'tickets' | 'agenda' | 'planes' | 'tablero' | 'documentos' | 'stock' | 'seguimiento' | 'sitios' | 'entregas' | 'despacho' | 'usuarios' | 'empresas' | 'solicitudes' | 'herramientas' | 'auditorias' | 'historial' | 'errores' | 'marca' | 'miEmpresa' | 'reportes' | 'configuracion' | 'enlaces' | 'enVivo' | 'vehiculos' | 'proveedores';
  /** Menú desplegable de la barra superior donde va el ítem (estilo Odoo, ADR 018). Sin grupo: enlace directo. */
  grupo?: GrupoMenu;
  /**
   * Dónde aparece en Inicio (ADR 059). Sin valor: botón propio en Inicio. `configuracion`: adentro del botón
   * Configuración. `adentro`: se llega desde otra pantalla (Reportes en Tablero, Turnos en Técnicos, Auditorías en
   * Herramientas). En el menú de arriba aparece siempre.
   */
  inicio?: 'configuracion' | 'adentro';
}

export type GrupoMenu = 'operacion' | 'activos' | 'personal' | 'materiales' | 'configuracion';

export const GRUPOS_MENU: Array<{ id: GrupoMenu; texto: string }> = [
  { id: 'operacion', texto: textos.menu.operacion },
  { id: 'activos', texto: textos.menu.activos },
  { id: 'personal', texto: textos.menu.personal },
  { id: 'materiales', texto: textos.menu.materiales },
  { id: 'configuracion', texto: textos.menu.configuracion },
];

/**
 * Menú principal, ordenado de lo más general a lo más particular (ADR 057): la empresa, sus lugares y equipos,
 * las personas, los materiales, el trabajo y al final los resultados. Inicio y los menús desplegables siguen este orden.
 * Cada ítem se muestra solo si el usuario tiene el permiso indicado.
 * `permiso`: hace falta ese permiso; `algunPermiso`: alcanza con uno de la lista.
 * `soloSuperadmin`: solo para el superadministrador de Gior (ADR 034).
 */
export const MENU: Array<ItemMenu & { permiso?: CodigoPermiso; alcance?: Alcance; algunPermiso?: CodigoPermiso[]; sinPermisos?: CodigoPermiso[]; soloSuperadmin?: boolean }> = [
  // Empresa (lo más general)
  { href: '/admin', texto: textos.menu.inicio, icono: 'inicio' },
  { href: '/admin/empresas', texto: textos.menu.empresas, icono: 'empresas', grupo: 'configuracion', soloSuperadmin: true, inicio: 'configuracion' },
  { href: '/admin/marca', texto: textos.menu.marca, icono: 'marca', grupo: 'configuracion', soloSuperadmin: true, inicio: 'configuracion' },
  { href: '/admin/mi-empresa', texto: textos.menu.miEmpresa, icono: 'miEmpresa', grupo: 'configuracion', permiso: 'configuracion.administrar', inicio: 'configuracion' },
  // Lugares y activos de la empresa
  { href: '/admin/sitios', texto: textos.menu.sitios, icono: 'sitios', grupo: 'configuracion', permiso: 'configuracion.administrar', inicio: 'configuracion' },
  { href: '/admin/locales', texto: textos.menu.locales, icono: 'locales', grupo: 'activos', permiso: 'locales.ver' },
  { href: '/admin/equipos', texto: textos.menu.equipos, icono: 'equipos', grupo: 'activos', permiso: 'equipos.ver' },
  { href: '/admin/importar', texto: textos.menu.importar, icono: 'importar', grupo: 'configuracion', algunPermiso: ['locales.crear', 'equipos.crear', 'articulos.administrar'], inicio: 'configuracion' },
  { href: '/admin/documentos', texto: textos.menu.documentos, icono: 'documentos', grupo: 'activos', algunPermiso: ['documentos.ver', 'documentos.administrar'] },
  // Personas
  { href: '/admin/enlaces', texto: textos.menu.enlaces, icono: 'enlaces', grupo: 'configuracion', permiso: 'usuarios.invitar', inicio: 'configuracion' },
  { href: '/admin/roles', texto: textos.menu.roles, icono: 'roles', grupo: 'configuracion', permiso: 'roles.ver', inicio: 'configuracion' },
  { href: '/admin/areas', texto: textos.menu.areas, icono: 'areas', grupo: 'configuracion', permiso: 'configuracion.administrar', inicio: 'configuracion' },
  { href: '/admin/tipos-equipo', texto: textos.menu.tiposEquipo, icono: 'equipos', grupo: 'configuracion', permiso: 'configuracion.administrar', inicio: 'configuracion' },
  { href: '/admin/personal', texto: textos.menu.todoElPersonal, icono: 'usuarios', grupo: 'personal', permiso: 'usuarios.ver' },
  { href: '/admin/tecnicos', texto: textos.menu.tecnicos, icono: 'tecnicos', grupo: 'personal', algunPermiso: ['tecnicos.ver', 'tecnicos.administrar'] },
  // Cuadrillas va adentro de Técnicos (ADR 154): solo aparece suelta para quien no entra a Técnicos (supervisor regional).
  { href: '/admin/tecnicos/cuadrillas', texto: textos.menu.cuadrillas, icono: 'usuarios', grupo: 'personal', permiso: 'cuadrillas.gestionar', alcance: 'locales_asignados', sinPermisos: ['tecnicos.ver', 'tecnicos.administrar'] },
  { href: '/admin/tecnicos/en-vivo', texto: textos.menu.enVivo, icono: 'enVivo', grupo: 'personal', permiso: 'cuadrillas.ver_en_vivo', alcance: 'locales_asignados' },
  // Los vehículos son activos de la empresa, como los equipos (ADR 184).
  { href: '/admin/vehiculos', texto: textos.menu.vehiculos, icono: 'vehiculos', grupo: 'activos', permiso: 'vehiculos.administrar', inicio: 'adentro' },
  { href: '/admin/proveedores', texto: textos.menu.proveedores, icono: 'proveedores', grupo: 'personal', permiso: 'proveedores.administrar' },
  { href: '/admin/tecnicos/indicadores', texto: textos.menu.indicadoresTecnicos, icono: 'reportes', grupo: 'personal', permiso: 'reportes.ver', algunPermiso: ['tecnicos.ver', 'tecnicos.administrar'], inicio: 'adentro' },
  { href: '/admin/turnos', texto: textos.menu.turnos, icono: 'turnos', grupo: 'personal', permiso: 'turnos.ver', inicio: 'adentro' },
  // Materiales y herramientas
  { href: '/admin/stock', texto: textos.menu.stock, icono: 'stock', grupo: 'materiales', algunPermiso: ['stock.ver', 'articulos.administrar'] },
  // Sin depósito no se carga stock: antes no estaba en el menú (informe de prueba del 15/12).
  { href: '/admin/stock/depositos', texto: textos.menu.depositos, icono: 'stock', grupo: 'materiales', algunPermiso: ['stock.ver', 'articulos.administrar'], inicio: 'adentro' },
  { href: '/admin/herramientas', texto: textos.menu.herramientas, icono: 'herramientas', grupo: 'materiales', algunPermiso: ['herramientas.ver', 'herramientas.administrar'] },
  // Mostrador del pañol (ADR 184).
  { href: '/admin/herramientas/entregar', texto: textos.menu.entregarHerramientas, icono: 'entregas', grupo: 'materiales', permiso: 'herramientas.administrar', inicio: 'adentro' },
  { href: '/admin/auditorias', texto: textos.menu.auditorias, icono: 'auditorias', grupo: 'materiales', algunPermiso: ['herramientas.ver', 'herramientas.auditar', 'herramientas.administrar'], inicio: 'adentro' },
  // Pedidos y entregas, en una sola pantalla (ADR 169).
  { href: '/admin/solicitudes', texto: textos.menu.solicitudes, icono: 'solicitudes', grupo: 'materiales', algunPermiso: ['solicitudes.ver', 'solicitudes.crear', 'entregas.ver', 'entregas.registrar'] },
  // Trabajo
  { href: '/admin/formularios', texto: textos.menu.formularios, icono: 'formularios', grupo: 'configuracion', permiso: 'formularios.ver', inicio: 'configuracion' },
  { href: '/admin/planes', texto: textos.menu.planes, icono: 'planes', grupo: 'operacion', algunPermiso: ['planes.ver', 'planes.administrar'] },
  { href: '/admin/agenda', texto: textos.menu.agenda, icono: 'agenda', grupo: 'operacion', permiso: 'agenda.ver' },
  { href: '/admin/tickets', texto: textos.menu.tickets, icono: 'tickets', grupo: 'operacion', permiso: 'tickets.ver' },
  { href: '/admin/despacho', texto: textos.menu.despacho, icono: 'despacho', grupo: 'configuracion', permiso: 'configuracion.administrar', inicio: 'configuracion' },
  { href: '/admin/ordenes', texto: textos.menu.ordenes, icono: 'ordenes', grupo: 'operacion', permiso: 'ordenes.ver' },
  // En Inicio, Informes diarios ocupa el lugar de Nueva recorrida (pedido del dueño, 21/12; ver MADRE).
  { href: '/admin/recorridas/nueva', texto: textos.menu.nuevaRecorrida, icono: 'formularios', grupo: 'operacion', permiso: 'recorridas.iniciar', inicio: 'adentro' },
  { href: '/admin/informes', texto: textos.menu.informesDiarios, icono: 'informes', grupo: 'operacion', permiso: 'informe_diario.ver' },
  { href: '/admin/seguimiento', texto: textos.menu.seguimiento, icono: 'seguimiento', grupo: 'personal', permiso: 'tecnicos.consultar_ubicacion' },
  // Resultados y control
  { href: '/admin/tablero', texto: textos.menu.tablero, icono: 'tablero', permiso: 'reportes.ver' },
  { href: '/admin/reportes', texto: textos.menu.reportes, icono: 'reportes', permiso: 'reportes.ver' },
  { href: '/admin/historial', texto: textos.menu.historial, icono: 'historial', grupo: 'configuracion', permiso: 'auditoria.ver', inicio: 'configuracion' },
  { href: '/admin/errores', texto: textos.menu.errores, icono: 'errores', grupo: 'configuracion', soloSuperadmin: true, inicio: 'configuracion' },
];

/** Ítems del menú que el usuario puede ver según sus permisos. */
export function menuVisible(permisos: PermisosEfectivos, esSuperadmin = false, opciones: { usaStock?: boolean } = {}): ItemMenu[] {
  return MENU.filter(
    (i) =>
      (!i.soloSuperadmin || esSuperadmin) &&
      (!i.permiso || puede(permisos, i.permiso, i.alcance)) &&
      !i.sinPermisos?.some((p) => puede(permisos, p)) &&
      (!i.algunPermiso || i.algunPermiso.some((p) => puede(permisos, p))),
  ).map(({ href, texto, icono, grupo, inicio }) => ({
    href,
    // Sin control de stock, la pantalla es la lista de artículos que se entregan (ADR 083).
    texto: href === '/admin/stock' && opciones.usaStock === false ? textos.menu.articulos : texto,
    icono,
    ...(grupo ? { grupo } : {}),
    ...(inicio ? { inicio } : {}),
  }));
}

/**
 * Orden de los botones de Inicio (ADR 059): primero lo que se mira (Tablero), después el trabajo, los lugares, las
 * personas y los materiales. Al final, Configuración.
 */
export const ORDEN_INICIO = [
  '/admin/tablero',
  '/admin/reportes',
  '/admin/tickets',
  '/admin/ordenes',
  '/admin/informes',
  '/admin/recorridas/nueva',
  '/admin/agenda',
  '/admin/planes',
  '/admin/locales',
  '/admin/equipos',
  '/admin/documentos',
  '/admin/personal',
  '/admin/tecnicos',
  '/admin/tecnicos/cuadrillas',
  '/admin/tecnicos/en-vivo',
  '/admin/vehiculos',
  '/admin/proveedores',
  '/admin/tecnicos/indicadores',
  '/admin/turnos',
  '/admin/seguimiento',
  '/admin/stock',
  '/admin/stock/depositos',
  '/admin/herramientas',
  '/admin/herramientas/entregar',
  '/admin/auditorias',
  '/admin/solicitudes',
];

/** Grupos de la pantalla Configuración (ADR 059), con los ítems en este orden. */
export const GRUPOS_CONFIGURACION: Array<{ titulo: string; hrefs: string[] }> = [
  { titulo: textos.titulos.grupoEmpresa, hrefs: ['/admin/empresas', '/admin/mi-empresa', '/admin/marca'] },
  { titulo: textos.titulos.grupoPersonas, hrefs: ['/admin/roles', '/admin/areas', '/admin/enlaces'] },
  // Locales y equipos también acá: es lo primero que se arma (ADR 184).
  { titulo: textos.titulos.grupoLugares, hrefs: ['/admin/locales', '/admin/equipos', '/admin/sitios', '/admin/importar'] },
  { titulo: textos.titulos.grupoTrabajo, hrefs: ['/admin/tipos-equipo', '/admin/formularios', '/admin/despacho'] },
  { titulo: textos.titulos.grupoControl, hrefs: ['/admin/historial', '/admin/errores'] },
];

/** Pantalla madre de lo que va "adentro" (ADR 059). */
const MADRE: Record<string, string> = {
  '/admin/reportes': '/admin/tablero',
  '/admin/turnos': '/admin/tecnicos',
  '/admin/tecnicos/indicadores': '/admin/tecnicos',
  '/admin/vehiculos': '/admin/tecnicos/en-vivo',
  '/admin/auditorias': '/admin/herramientas',
  '/admin/herramientas/entregar': '/admin/herramientas',
  '/admin/stock/depositos': '/admin/stock',
  // Coordinadores y administrador (ven Técnicos) tienen Informes diarios en su lugar; el supervisor regional, que no
  // ve Técnicos, sigue con Nueva recorrida en Inicio (ADR 114). Igual se empieza desde Órdenes de trabajo.
  '/admin/recorridas/nueva': '/admin/tecnicos',
};

/**
 * Botones de Inicio: los de uso diario en su orden y, al final, Configuración.
 * - Lo que va "adentro" de otra pantalla aparece en Inicio si el usuario no puede entrar a esa pantalla
 *   (ej.: el técnico ve Turnos y guardias aunque no vea Técnicos).
 * - Si de configuración ve una sola cosa, va directo en Inicio en vez del botón Configuración.
 */
export function appsInicio(visibles: ItemMenu[]): ItemMenu[] {
  const ve = (href: string) => visibles.some((i) => i.href === href);
  const config = visibles.filter((i) => i.inicio === 'configuracion');
  const propios = visibles
    .filter((i) => i.href !== '/admin' && (!i.inicio || (i.inicio === 'adentro' && !ve(MADRE[i.href] ?? ''))))
    .sort((a, b) => posicion(a.href) - posicion(b.href));
  if (config.length === 0) return propios;
  if (config.length === 1) return [...propios, config[0]!];
  return [...propios, { href: '/admin/configuracion', texto: textos.menu.configuracion, icono: 'configuracion' }];
}

function posicion(href: string) {
  const i = ORDEN_INICIO.indexOf(href);
  return i === -1 ? ORDEN_INICIO.length : i;
}

const ORDEN_CONFIGURACION = GRUPOS_CONFIGURACION.flatMap((g) => g.hrefs);

/**
 * Menú de arriba con el mismo orden que Inicio y Configuración (revisión UX del 2026-12-06): Operación, Activos,
 * Personal, Materiales y Configuración; adentro de cada grupo, el orden de `ORDEN_INICIO` o de
 * `GRUPOS_CONFIGURACION`. Si se ve más de una pantalla de configuración, la primera opción lleva a la pantalla
 * Configuración.
 */
export function armarMenu(items: ItemMenu[]) {
  const lugar = (i: ItemMenu) => (i.grupo === 'configuracion' ? ORDEN_CONFIGURACION.indexOf(i.href) : posicion(i.href));
  const sueltos = items.filter((i) => !i.grupo);
  const grupos = GRUPOS_MENU.map((g) => {
    const propios = items.filter((i) => i.grupo === g.id).sort((a, b) => lugar(a) - lugar(b));
    const conPantalla =
      g.id === 'configuracion' && propios.length > 1
        ? [{ href: '/admin/configuracion', texto: textos.menu.verConfiguracion, icono: 'configuracion' as const, grupo: g.id }, ...propios]
        : propios;
    return { ...g, items: conPantalla };
  }).filter((g) => g.items.length > 0);
  return { sueltos, grupos };
}
