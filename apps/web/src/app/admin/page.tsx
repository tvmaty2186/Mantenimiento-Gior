import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FileUp,
  Gauge,
  HardHat,
  HandHelping,
  MapPinned,
  Workflow,
  Navigation,
  Home,
  Camera,
  History,
  Hammer,
  Palette,
  Layers,
  Package,
  PackageOpen,
  Repeat,
  ShieldCheck,
  Store,
  Ticket,
  Users,
  Wrench,
  Building,
  BarChart3,
} from 'lucide-react';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { menuVisible, type ItemMenu } from '@/componentes/menu';

export const metadata: Metadata = { title: 'Inicio' };

/** Ícono y color de fondo de cada "aplicación" de la grilla (estilo Odoo, ADR 018). Íconos blancos: contraste ≥ 4,5:1. */
const APPS: Record<ItemMenu['icono'], { Icono: typeof Home; fondo: string }> = {
  inicio: { Icono: Home, fondo: '#714b67' },
  tablero: { Icono: Gauge, fondo: '#334155' },
  documentos: { Icono: FileText, fondo: '#9a3412' },
  stock: { Icono: Package, fondo: '#0e7490' },
  seguimiento: { Icono: Navigation, fondo: '#1e5f74' },
  sitios: { Icono: MapPinned, fondo: '#6d4c2f' },
  despacho: { Icono: Workflow, fondo: '#3f5d8a' },
  usuarios: { Icono: Users, fondo: '#5b4a8a' },
  empresas: { Icono: Building2, fondo: '#2d4a6b' },
  solicitudes: { Icono: PackageOpen, fondo: '#6b4f1d' },
  herramientas: { Icono: Hammer, fondo: '#4a5d23' },
  auditorias: { Icono: Camera, fondo: '#2f5d6b' },
  historial: { Icono: History, fondo: '#5b4a2f' },
  marca: { Icono: Palette, fondo: '#7c3a5d' },
  miEmpresa: { Icono: Building, fondo: '#3d4f6b' },
  reportes: { Icono: BarChart3, fondo: '#1f5f8b' },
  entregas: { Icono: HandHelping, fondo: '#8b3a3a' },
  tickets: { Icono: Ticket, fondo: '#b4234a' },
  ordenes: { Icono: ClipboardCheck, fondo: '#017e84' },
  agenda: { Icono: CalendarDays, fondo: '#1d6fa5' },
  planes: { Icono: Repeat, fondo: '#6b5b16' },
  turnos: { Icono: CalendarClock, fondo: '#5b4bb7' },
  tecnicos: { Icono: HardHat, fondo: '#a1531a' },
  locales: { Icono: Store, fondo: '#2f7a3b' },
  equipos: { Icono: Wrench, fondo: '#475569' },
  formularios: { Icono: ClipboardList, fondo: '#8a3c8f' },
  areas: { Icono: Layers, fondo: '#0f6e5c' },
  importar: { Icono: FileUp, fondo: '#3f5d9c' },
  roles: { Icono: ShieldCheck, fondo: '#7a4b2a' },
};

export default async function PaginaInicio() {
  const { sesion, empresa, permisos } = await contexto();
  const apps = menuVisible(permisos, sesion.esSuperadmin).filter((i) => i.href !== '/admin');
  return (
    <div className="flex w-full flex-col gap-8">
      <div className="text-center">
        <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.inicio}</h1>
        <p className="mt-1 text-texto-2">
          Hola, {sesion.nombre}. Estás trabajando en <strong className="text-texto">{empresa?.nombre}</strong>.
        </p>
      </div>
      <nav aria-label="Aplicaciones">
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-6">
          {apps.map((i) => {
            const { Icono, fondo } = APPS[i.icono];
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  className="group flex flex-col items-center gap-2 rounded p-2 text-center hover:bg-fondo"
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: fondo }}
                    className="flex size-16 items-center justify-center rounded-lg text-white shadow-md transition-transform group-hover:-translate-y-0.5"
                  >
                    <Icono className="size-8" />
                  </span>
                  <span className="text-base font-semibold [overflow-wrap:anywhere]">{i.texto}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
