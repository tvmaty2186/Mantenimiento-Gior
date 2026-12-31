import { Store, Wrench } from 'lucide-react';
import type { TipoTicket } from '@gior/shared';
import { cx } from '@gior/ui';
import { TIPO_TICKET } from '@/componentes/estados';

/**
 * De quién es el ticket (ADR 202): el local (tienda) o un técnico (llave). No es un estado: lleva su propio dibujo para
 * no confundirse con las insignias de color.
 */
export function EtiquetaTipo({ tipo, texto = TIPO_TICKET[tipo] }: { tipo: TipoTicket; texto?: string }) {
  const Icono = tipo === 'tecnico' ? Wrench : Store;
  return (
    <span
      className={cx(
        'inline-flex h-7 max-w-full items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-sm font-semibold',
        tipo === 'tecnico' ? 'border-marca bg-marca-suave text-marca' : 'border-borde-campo bg-superficie text-texto-2',
      )}
    >
      <Icono aria-hidden="true" className="size-4 shrink-0" />
      <span className="truncate">{texto}</span>
    </span>
  );
}
