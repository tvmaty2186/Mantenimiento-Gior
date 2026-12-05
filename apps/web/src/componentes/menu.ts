import { textos } from '@gior/ui/textos';
import { puede, type CodigoPermiso, type PermisosEfectivos } from '@gior/shared';

export interface ItemMenu {
  href: string;
  texto: string;
  icono: 'inicio' | 'roles' | 'locales' | 'equipos' | 'areas' | 'importar' | 'formularios' | 'ordenes' | 'tecnicos' | 'turnos' | 'tickets' | 'agenda';
}

/** Menú principal. Cada ítem se muestra solo si el usuario tiene el permiso indicado. */
/** `permiso`: hace falta ese permiso; `algunPermiso`: alcanza con uno de la lista. */
export const MENU: Array<ItemMenu & { permiso?: CodigoPermiso; algunPermiso?: CodigoPermiso[] }> = [
  { href: '/admin', texto: textos.menu.inicio, icono: 'inicio' },
  { href: '/admin/tickets', texto: textos.menu.tickets, icono: 'tickets', permiso: 'tickets.ver' },
  { href: '/admin/ordenes', texto: textos.menu.ordenes, icono: 'ordenes', permiso: 'ordenes.ver' },
  { href: '/admin/agenda', texto: textos.menu.agenda, icono: 'agenda', permiso: 'agenda.ver' },
  { href: '/admin/turnos', texto: textos.menu.turnos, icono: 'turnos', permiso: 'turnos.ver' },
  { href: '/admin/tecnicos', texto: textos.menu.tecnicos, icono: 'tecnicos', algunPermiso: ['tecnicos.ver', 'tecnicos.administrar'] },
  { href: '/admin/locales', texto: textos.menu.locales, icono: 'locales', permiso: 'locales.ver' },
  { href: '/admin/equipos', texto: textos.menu.equipos, icono: 'equipos', permiso: 'equipos.ver' },
  { href: '/admin/formularios', texto: textos.menu.formularios, icono: 'formularios', permiso: 'formularios.ver' },
  { href: '/admin/areas', texto: textos.menu.areas, icono: 'areas', permiso: 'configuracion.administrar' },
  { href: '/admin/importar', texto: textos.menu.importar, icono: 'importar', algunPermiso: ['locales.crear', 'equipos.crear'] },
  { href: '/admin/roles', texto: textos.menu.roles, icono: 'roles', permiso: 'roles.ver' },
];

/** Ítems del menú que el usuario puede ver según sus permisos. */
export function menuVisible(permisos: PermisosEfectivos): ItemMenu[] {
  return MENU.filter(
    (i) =>
      (!i.permiso || puede(permisos, i.permiso)) &&
      (!i.algunPermiso || i.algunPermiso.some((p) => puede(permisos, p))),
  ).map(({ href, texto, icono }) => ({ href, texto, icono }));
}
