import {
  Ban, Bell, CalendarDays, CheckCircle2, ClipboardCheck, Clock3, FileClock, Hammer, Inbox, LogOut, MapPin, MapPinOff,
  MessageSquare, Package, PackageSearch, PenLine, ShoppingCart, Siren, Truck, Undo2, UserCheck, Users, Wrench, type LucideIcon,
} from 'lucide-react';
import type { ColorAviso, DibujoAviso } from '@gior/shared';

/** Lucide para cada dibujo del catálogo compartido (@gior/shared, ADR 182). Lo usan la lista y la campanita (ADR 183). */
export const ICONO_AVISO: Record<DibujoAviso, LucideIcon> = {
  urgente: Siren, trabajo: Wrench, firma: PenLine, paquete: Package, calendario: CalendarDays, grupo: Users, listo: CheckCircle2,
  cancelado: Ban, devuelto: Undo2, reloj: Clock3, vehiculo: Truck, revisar: ClipboardCheck, mensaje: MessageSquare, herramienta: Hammer,
  aviso: Bell, llegada: MapPin, salida: LogOut, sin_senal: MapPinOff, pedido: Inbox, compras: ShoppingCart, documento: FileClock,
  stock: PackageSearch, tecnico: UserCheck,
};
export const CIRCULO_AVISO: Record<ColorAviso, string> = {
  rojo: 'bg-peligro text-fondo', azul: 'bg-info text-fondo', verde: 'bg-exito text-fondo', ambar: 'bg-alerta text-fondo', gris: 'bg-neutro text-fondo',
};
export const PUNTO_AVISO: Record<ColorAviso, string> = { rojo: 'bg-peligro', azul: 'bg-info', verde: 'bg-exito', ambar: 'bg-alerta', gris: 'bg-neutro' };
