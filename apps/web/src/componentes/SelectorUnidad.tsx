import type { ComponentProps } from 'react';
import { opcionesUnidad } from '@gior/shared';
import { Selector } from '@gior/ui';

/**
 * Unidad del artículo como lista (antes era texto libre). Conserva la que ya tenía si no está en la lista.
 * Pasa al Selector el id y los aria-* que pone Campo.
 */
export function SelectorUnidad({ actual, ...resto }: { actual?: string | null } & Omit<ComponentProps<typeof Selector>, 'name' | 'children'>) {
  return (
    <Selector name="unidad" defaultValue={actual?.trim() || 'u'} {...resto}>
      {opcionesUnidad(actual).map((u) => (
        <option key={u.valor} value={u.valor}>
          {u.nombre}
        </option>
      ))}
    </Selector>
  );
}
