import { textos } from '@gior/ui/textos';
import type { CodigoPermiso } from '@gior/shared';

export interface ItemMenu {
  href: string;
  texto: string;
  icono: 'inicio' | 'roles' | 'locales' | 'equipos' | 'areas';
}

/** Menú principal. Cada ítem se muestra solo si el usuario tiene el permiso indicado. */
export const MENU: Array<ItemMenu & { permiso?: CodigoPermiso }> = [
  { href: '/admin', texto: textos.menu.inicio, icono: 'inicio' },
  { href: '/admin/locales', texto: textos.menu.locales, icono: 'locales', permiso: 'locales.ver' },
  { href: '/admin/equipos', texto: textos.menu.equipos, icono: 'equipos', permiso: 'equipos.ver' },
  { href: '/admin/areas', texto: textos.menu.areas, icono: 'areas', permiso: 'configuracion.administrar' },
  { href: '/admin/roles', texto: textos.menu.roles, icono: 'roles', permiso: 'roles.ver' },
];
