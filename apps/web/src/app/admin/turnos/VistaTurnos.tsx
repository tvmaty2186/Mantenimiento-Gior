import { CalendarDays, CalendarRange } from 'lucide-react';
import { textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';

/** Elegir la vista de turnos: mensual (la de siempre, ADR 092) o semanal. */
export function VistaTurnos({ actual }: { actual: 'mes' | 'semana' }) {
  return (
    <nav aria-label={textos.etiquetas.vistaTurnos} className="flex flex-wrap gap-2">
      <BotonEnlace
        href="/admin/turnos"
        variante={actual === 'mes' ? 'principal' : 'secundario'}
        icono={<CalendarDays className="size-5" />}
        actual={actual === 'mes'}
      >
        {textos.botones.vistaMensual}
      </BotonEnlace>
      <BotonEnlace
        href="/admin/turnos/semana"
        variante={actual === 'semana' ? 'principal' : 'secundario'}
        icono={<CalendarRange className="size-5" />}
        actual={actual === 'semana'}
      >
        {textos.botones.vistaSemanal}
      </BotonEnlace>
    </nav>
  );
}
