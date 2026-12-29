'use client';

import { useEffect, useRef, useState } from 'react';
import Link from '@/componentes/Enlace';
import { usePathname } from 'next/navigation';
import { BarChart3, Bug, Building, Building2, CalendarClock, CalendarDays, Camera, ChevronDown, ClipboardCheck, ClipboardList, FileText, FileUp, Gauge, Hammer, HandHelping, Handshake, HardHat, History, Home, Layers, MapPinned, Navigation, NotebookText, Package, PackageOpen, Palette, Radio, Repeat, Settings, Share2, ShieldCheck, Store, Ticket, Truck, Users, Workflow, Wrench } from 'lucide-react';
import { cx } from '@gior/ui';
import { armarMenu, type ItemMenu } from './menu';

const ICONOS_MENU = { inicio: Home, roles: ShieldCheck, locales: Store, equipos: Wrench, areas: Layers, importar: FileUp, formularios: ClipboardList, ordenes: ClipboardCheck, informes: NotebookText, tecnicos: HardHat, turnos: CalendarClock, tickets: Ticket, agenda: CalendarDays, planes: Repeat, tablero: Gauge, documentos: FileText, stock: Package, seguimiento: Navigation, sitios: MapPinned, entregas: HandHelping, despacho: Workflow, usuarios: Users, empresas: Building2, solicitudes: PackageOpen, herramientas: Hammer, auditorias: Camera, historial: History, errores: Bug, marca: Palette, miEmpresa: Building, reportes: BarChart3, configuracion: Settings, enlaces: Share2, enVivo: Radio, vehiculos: Truck, proveedores: Handshake };

// Las fichas de personas (/admin/usuarios/…) son parte de Personal (ADR 103).
const esActual = (ruta: string, href: string) =>
  href === '/admin'
    ? ruta === '/admin'
    : ruta === href || ruta.startsWith(`${href}/`) || (href === '/admin/personal' && ruta.startsWith('/admin/usuarios'));

/** Ítems sueltos y grupos en el orden del menú. */
const armar = armarMenu;

/**
 * Menú principal en columna (celular y tableta): grupos con título, como las secciones de Odoo.
 */
export function Navegacion({ items }: { items: ItemMenu[] }) {
  const ruta = usePathname();
  const { sueltos, grupos } = armar(items);
  const enlace = (item: ItemMenu) => {
    const Icono = ICONOS_MENU[item.icono];
    const actual = esActual(ruta, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={actual ? 'page' : undefined}
          className={cx(
            'flex h-11 items-center gap-3 whitespace-nowrap rounded px-3 text-base',
            actual ? 'bg-marca-suave font-semibold text-marca' : 'text-texto hover:bg-superficie-2',
          )}
        >
          <Icono aria-hidden="true" className="size-5 shrink-0" />
          <span className="truncate">{item.texto}</span>
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Menú principal" className="flex flex-col gap-3">
      {sueltos.length > 0 ? <ul className="flex flex-col gap-1">{sueltos.map(enlace)}</ul> : null}
      {grupos.map((g) => (
        <div key={g.id}>
          <p className="px-3 pb-1 text-sm font-semibold uppercase tracking-wide text-texto-2">{g.texto}</p>
          <ul className="flex flex-col gap-1">{g.items.map(enlace)}</ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Menú principal en la barra superior (escritorio): enlaces directos y menús desplegables por grupo, al estilo Odoo.
 * El desplegable se cierra con Escape, al hacer clic afuera o al cambiar de página.
 */
export function NavegacionBarra({ items }: { items: ItemMenu[] }) {
  const ruta = usePathname();
  const { sueltos, grupos } = armar(items);
  const [abierto, setAbierto] = useState<string | null>(null);
  const caja = useRef<HTMLElement>(null);

  useEffect(() => setAbierto(null), [ruta]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(null);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(null);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const claseBarra = (actual: boolean) =>
    cx(
      'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded px-3 text-base text-sobre-marca hover:bg-marca-hover',
      actual && 'bg-marca-hover font-semibold shadow-[inset_0_-3px_0_var(--gior-acento)]',
    );

  return (
    <nav ref={caja} aria-label="Menú principal">
      <ul className="flex items-center gap-1">
        {sueltos.map((item) => {
          const actual = esActual(ruta, item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={actual ? 'page' : undefined} className={claseBarra(actual)}>
                {item.texto}
              </Link>
            </li>
          );
        })}
        {grupos.map((g) => {
          const actual = g.items.some((i) => esActual(ruta, i.href));
          const estaAbierto = abierto === g.id;
          return (
            <li key={g.id} className="relative">
              <button
                type="button"
                aria-expanded={estaAbierto}
                aria-controls={`menu-${g.id}`}
                onClick={() => setAbierto(estaAbierto ? null : g.id)}
                className={claseBarra(actual)}
              >
                {g.texto}
                <ChevronDown aria-hidden="true" className={cx('size-4 transition-transform', estaAbierto && 'rotate-180')} />
              </button>
              {estaAbierto ? (
                <ul
                  id={`menu-${g.id}`}
                  className="absolute left-0 top-full z-50 mt-1 flex min-w-56 flex-col gap-0.5 rounded border border-borde bg-fondo p-1 shadow-lg"
                >
                  {g.items.map((item) => {
                    const Icono = ICONOS_MENU[item.icono];
                    const actualItem = esActual(ruta, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={actualItem ? 'page' : undefined}
                          className={cx(
                            'flex h-10 items-center gap-3 whitespace-nowrap rounded px-3 text-base',
                            actualItem ? 'bg-marca-suave font-semibold text-marca' : 'text-texto hover:bg-superficie-2',
                          )}
                        >
                          <Icono aria-hidden="true" className="size-5 shrink-0" />
                          {item.texto}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
