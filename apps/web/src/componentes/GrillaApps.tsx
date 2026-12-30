import Link from '@/componentes/Enlace';
import {
  Bug,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  NotebookText,
  FileUp,
  Share2,
  Gauge,
  HardHat,
  HandHelping, Handshake,
  MapPinned,
  Workflow,
  Navigation,
  Home,
  Radio,
  Truck,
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
  Settings,
} from 'lucide-react';
import type { ItemMenu } from './menu';

/** Ícono de cada "aplicación" de la grilla (estilo Odoo, ADR 018). El fondo es el color de la marca para todas (ADR 183). */
const APPS: Record<ItemMenu['icono'], { Icono: typeof Home; fondo: string }> = {
  inicio: { Icono: Home, fondo: '#714b67' },
  tablero: { Icono: Gauge, fondo: '#334155' },
  documentos: { Icono: FileText, fondo: '#9a3412' },
  stock: { Icono: Package, fondo: '#0e7490' },
  seguimiento: { Icono: Navigation, fondo: '#1e5f74' },
  sitios: { Icono: MapPinned, fondo: '#6d4c2f' },
  despacho: { Icono: Workflow, fondo: '#3f5d8a' },
  enlaces: { Icono: Share2, fondo: '#15803d' },
  usuarios: { Icono: Users, fondo: '#5b4a8a' },
  empresas: { Icono: Building2, fondo: '#2d4a6b' },
  solicitudes: { Icono: PackageOpen, fondo: '#6b4f1d' },
  herramientas: { Icono: Hammer, fondo: '#4a5d23' },
  auditorias: { Icono: Camera, fondo: '#2f5d6b' },
  historial: { Icono: History, fondo: '#5b4a2f' },
  errores: { Icono: Bug, fondo: '#8a2f2f' },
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
  enVivo: { Icono: Radio, fondo: '#7a3b52' },
  vehiculos: { Icono: Truck, fondo: '#5a5a1f' },
  proveedores: { Icono: Handshake, fondo: '#7a3e12' },
  informes: { Icono: NotebookText, fondo: '#2f5f4f' },
  locales: { Icono: Store, fondo: '#2f7a3b' },
  equipos: { Icono: Wrench, fondo: '#475569' },
  formularios: { Icono: ClipboardList, fondo: '#8a3c8f' },
  areas: { Icono: Layers, fondo: '#0f6e5c' },
  importar: { Icono: FileUp, fondo: '#3f5d9c' },
  roles: { Icono: ShieldCheck, fondo: '#7a4b2a' },
  configuracion: { Icono: Settings, fondo: '#4b5563' },
};

/** Grilla de "aplicaciones" (Inicio y Configuración): ícono de color y nombre abajo (ADR 018, 059). */
export function GrillaApps({
  apps,
  fila = false,
}: {
  apps: ItemMenu[];
  /** Botones de ancho fijo, uno al lado del otro (grupos de Configuración). */ fila?: boolean;
}) {
  return (
    <ul
      className={
        fila
          ? 'flex flex-wrap gap-x-4 gap-y-6'
          : // Al menos 2 columnas también en celular con letra grande.
            'grid grid-cols-[repeat(auto-fill,minmax(min(8.5rem,calc(50%_-_0.5rem)),1fr))] gap-x-4 gap-y-6'
      }
    >
      {apps.map((i) => {
        const { Icono } = APPS[i.icono];
        return (
          <li key={i.href} className={fila ? 'w-[8.5rem]' : undefined}>
            <Link href={i.href} className="group flex flex-col items-center gap-2 rounded p-2 text-center hover:bg-fondo">
              {/* Un solo color, el de la marca (ADR 183): 19 tonos distintos no significaban nada y hacían ruido. */}
              <span
                aria-hidden="true"
                className="flex size-16 items-center justify-center rounded-lg bg-marca text-sobre-marca shadow-md transition-transform group-hover:-translate-y-0.5"
              >
                <Icono className="size-8" />
              </span>
              <span className="text-base font-semibold hyphens-auto [overflow-wrap:break-word]">{i.texto}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
