import { textos } from '@gior/ui/textos';
import { puede, type CodigoPermiso, type PermisosEfectivos } from '@gior/shared';

export interface ItemMenu {
  href: string;
  texto: string;
  icono: 'inicio' | 'roles' | 'locales' | 'equipos' | 'areas' | 'importar' | 'formularios' | 'ordenes' | 'tecnicos' | 'turnos' | 'tickets' | 'agenda' | 'planes' | 'tablero' | 'documentos' | 'stock' | 'seguimiento' | 'sitios' | 'entregas' | 'despacho' | 'usuarios' | 'empresas' | 'solicitudes' | 'herramientas' | 'auditorias' | 'historial' | 'marca' | 'miEmpresa' | 'reportes';
  /** Menú desplegable de la barra superior donde va el ítem (estilo Odoo, ADR 018). Sin grupo: enlace directo. */
  grupo?: GrupoMenu;
}

export type GrupoMenu = 'operacion' | 'personal' | 'activos' | 'configuracion';

export const GRUPOS_MENU: Array<{ id: GrupoMenu; texto: string }> = [
  { id: 'operacion', texto: textos.menu.operacion },
  { id: 'personal', texto: textos.menu.personal },
  { id: 'activos', texto: textos.menu.activos },
  { id: 'configuracion', texto: textos.menu.configuracion },
];

/**
 * Menú principal, ordenado de lo más general a lo más particular (ADR 057): la empresa, sus lugares y equipos,
 * las personas, los materiales, el trabajo y al final los resultados. Inicio y los menús desplegables siguen este orden.
 * Cada ítem se muestra solo si el usuario tiene el permiso indicado.
 * `permiso`: hace falta ese permiso; `algunPermiso`: alcanza con uno de la lista.
 * `soloSuperadmin`: solo para el superadministrador de Gior (ADR 034).
 */
export const MENU: Array<ItemMenu & { permiso?: CodigoPermiso; algunPermiso?: CodigoPermiso[]; soloSuperadmin?: boolean }> = [
  // Empresa (lo más general)
  { href: '/admin', texto: textos.menu.inicio, icono: 'inicio' },
  { href: '/admin/empresas', texto: textos.menu.empresas, icono: 'empresas', grupo: 'configuracion', soloSuperadmin: true },
  { href: '/admin/marca', texto: textos.menu.marca, icono: 'marca', grupo: 'configuracion', soloSuperadmin: true },
  { href: '/admin/mi-empresa', texto: textos.menu.miEmpresa, icono: 'miEmpresa', grupo: 'configuracion', permiso: 'configuracion.administrar' },
  // Lugares y activos de la empresa
  { href: '/admin/sitios', texto: textos.menu.sitios, icono: 'sitios', grupo: 'configuracion', permiso: 'configuracion.administrar' },
  { href: '/admin/locales', texto: textos.menu.locales, icono: 'locales', grupo: 'activos', permiso: 'locales.ver' },
  { href: '/admin/equipos', texto: textos.menu.equipos, icono: 'equipos', grupo: 'activos', permiso: 'equipos.ver' },
  { href: '/admin/importar', texto: textos.menu.importar, icono: 'importar', grupo: 'configuracion', algunPermiso: ['locales.crear', 'equipos.crear'] },
  { href: '/admin/documentos', texto: textos.menu.documentos, icono: 'documentos', grupo: 'activos', algunPermiso: ['documentos.ver', 'documentos.administrar'] },
  // Personas
  { href: '/admin/usuarios', texto: textos.menu.usuarios, icono: 'usuarios', grupo: 'configuracion', permiso: 'usuarios.ver' },
  { href: '/admin/roles', texto: textos.menu.roles, icono: 'roles', grupo: 'configuracion', permiso: 'roles.ver' },
  { href: '/admin/areas', texto: textos.menu.areas, icono: 'areas', grupo: 'configuracion', permiso: 'configuracion.administrar' },
  { href: '/admin/tecnicos', texto: textos.menu.tecnicos, icono: 'tecnicos', grupo: 'personal', algunPermiso: ['tecnicos.ver', 'tecnicos.administrar'] },
  { href: '/admin/turnos', texto: textos.menu.turnos, icono: 'turnos', grupo: 'personal', permiso: 'turnos.ver' },
  // Materiales y herramientas
  { href: '/admin/stock', texto: textos.menu.stock, icono: 'stock', grupo: 'activos', algunPermiso: ['stock.ver', 'articulos.administrar'] },
  { href: '/admin/herramientas', texto: textos.menu.herramientas, icono: 'herramientas', grupo: 'personal', algunPermiso: ['herramientas.ver', 'herramientas.administrar'] },
  { href: '/admin/auditorias', texto: textos.menu.auditorias, icono: 'auditorias', grupo: 'personal', algunPermiso: ['herramientas.ver', 'herramientas.auditar', 'herramientas.administrar'] },
  { href: '/admin/entregas', texto: textos.menu.entregas, icono: 'entregas', grupo: 'personal', algunPermiso: ['entregas.ver', 'entregas.registrar'] },
  { href: '/admin/solicitudes', texto: textos.menu.solicitudes, icono: 'solicitudes', grupo: 'personal', algunPermiso: ['solicitudes.ver', 'solicitudes.crear'] },
  // Trabajo
  { href: '/admin/formularios', texto: textos.menu.formularios, icono: 'formularios', grupo: 'configuracion', permiso: 'formularios.ver' },
  { href: '/admin/planes', texto: textos.menu.planes, icono: 'planes', grupo: 'operacion', algunPermiso: ['planes.ver', 'planes.administrar'] },
  { href: '/admin/agenda', texto: textos.menu.agenda, icono: 'agenda', grupo: 'operacion', permiso: 'agenda.ver' },
  { href: '/admin/tickets', texto: textos.menu.tickets, icono: 'tickets', grupo: 'operacion', permiso: 'tickets.ver' },
  { href: '/admin/despacho', texto: textos.menu.despacho, icono: 'despacho', grupo: 'configuracion', permiso: 'configuracion.administrar' },
  { href: '/admin/ordenes', texto: textos.menu.ordenes, icono: 'ordenes', grupo: 'operacion', permiso: 'ordenes.ver' },
  { href: '/admin/seguimiento', texto: textos.menu.seguimiento, icono: 'seguimiento', grupo: 'personal', permiso: 'tecnicos.consultar_ubicacion' },
  // Resultados y control
  { href: '/admin/tablero', texto: textos.menu.tablero, icono: 'tablero', permiso: 'reportes.ver' },
  { href: '/admin/reportes', texto: textos.menu.reportes, icono: 'reportes', permiso: 'reportes.ver' },
  { href: '/admin/historial', texto: textos.menu.historial, icono: 'historial', grupo: 'configuracion', permiso: 'auditoria.ver' },
];

/** Ítems del menú que el usuario puede ver según sus permisos. */
export function menuVisible(permisos: PermisosEfectivos, esSuperadmin = false): ItemMenu[] {
  return MENU.filter(
    (i) =>
      (!i.soloSuperadmin || esSuperadmin) &&
      (!i.permiso || puede(permisos, i.permiso)) &&
      (!i.algunPermiso || i.algunPermiso.some((p) => puede(permisos, p))),
  ).map(({ href, texto, icono, grupo }) => (grupo ? { href, texto, icono, grupo } : { href, texto, icono }));
}
