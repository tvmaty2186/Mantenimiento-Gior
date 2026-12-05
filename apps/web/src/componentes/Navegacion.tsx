'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarClock, CalendarDays, ClipboardCheck, ClipboardList, FileUp, HardHat, Home, Layers, ShieldCheck, Store, Ticket, Wrench } from 'lucide-react';
import { cx } from '@gior/ui';
import type { ItemMenu } from './menu';


const ICONOS = { inicio: Home, roles: ShieldCheck, locales: Store, equipos: Wrench, areas: Layers, importar: FileUp, formularios: ClipboardList, ordenes: ClipboardCheck, tecnicos: HardHat, turnos: CalendarClock, tickets: Ticket, agenda: CalendarDays };

export function Navegacion({ items }: { items: ItemMenu[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Menú principal">
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const Icono = ICONOS[item.icono];
          const actual = item.href === '/admin' ? ruta === '/admin' : ruta.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={actual ? 'page' : undefined}
                className={cx(
                  'flex h-11 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-base',
                  actual ? 'bg-marca-suave font-semibold text-marca' : 'text-texto hover:bg-superficie-2',
                )}
              >
                <Icono aria-hidden="true" className="size-5 shrink-0" />
                <span className="truncate">{item.texto}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
