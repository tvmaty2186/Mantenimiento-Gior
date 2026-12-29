import {
  AlignLeft,
  Calendar,
  CalendarClock,
  Camera,
  CircleChevronDown,
  CircleDot,
  ClipboardCheck,
  Clock,
  Hash,
  ListChecks,
  ListTodo,
  MapPin,
  Minus,
  Paperclip,
  QrCode,
  Refrigerator,
  Signature,
  SquareCheck,
  Star,
  Thermometer,
  ThumbsUp,
  type LucideIcon,
} from 'lucide-react';
import { INFO_TIPO_CAMPO, type GrupoTipo, type TipoCampo } from '@gior/shared';
import type { OpcionDesplegable } from '@gior/ui';

export const ICONO_TIPO: Record<TipoCampo, LucideIcon> = {
  texto_corto: Minus,
  texto_largo: AlignLeft,
  opcion_unica: CircleDot,
  opcion_multiple: SquareCheck,
  lista: CircleChevronDown,
  si_no: ThumbsUp,
  checklist: ListChecks,
  tareas_hechas: ClipboardCheck,
  numero: Hash,
  medicion: Thermometer,
  escala: Star,
  fecha: Calendar,
  hora: Clock,
  fecha_hora: CalendarClock,
  imagen: Camera,
  archivo: Paperclip,
  firma: Signature,
  ubicacion: MapPin,
  qr_equipo: QrCode,
  tareas: ListTodo,
  equipos_local: Refrigerator,
};

const ORDEN_GRUPOS: GrupoTipo[] = ['texto', 'opciones', 'numeros', 'fechas', 'adjuntos', 'especiales'];

/** Tipos de pregunta para la lista con íconos: por grupos separados con una línea, lo más usado primero. */
export const OPCIONES_TIPO: OpcionDesplegable[] = (Object.entries(ICONO_TIPO) as Array<[TipoCampo, LucideIcon]>)
  .map(([id, Icono]) => ({ id, nombre: INFO_TIPO_CAMPO[id].nombre, icono: <Icono />, tramo: INFO_TIPO_CAMPO[id].grupo }))
  .sort((a, b) => ORDEN_GRUPOS.indexOf(a.tramo) - ORDEN_GRUPOS.indexOf(b.tramo));
