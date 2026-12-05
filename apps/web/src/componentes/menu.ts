import { textos } from '@gior/ui/textos';
import type { CodigoPermiso } from '@gior/shared';

export interface ItemMenu {
  href: string;
  texto: string;
  icono: 'inicio' | 'roles';
}

/** Menú principal. Cada ítem se muestra solo si el usuario tiene el permiso indicado. */
export const MENU: Array<ItemMenu & { permiso?: CodigoPermiso }> = [
  { href: '/admin', texto: textos.menu.inicio, icono: 'inicio' },
  { href: '/admin/roles', texto: textos.menu.roles, icono: 'roles', permiso: 'roles.ver' },
];
