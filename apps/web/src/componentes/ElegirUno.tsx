'use client';

import { useState } from 'react';
import { Desplegable, type DesplegableProps } from '@gior/ui';

/**
 * Lista desplegable con Buscar, de una opción, sin manejar el estado afuera (sirve en formularios GET de
 * páginas del servidor, como los filtros del Historial).
 */
export function ElegirUno({ inicial = '', ...props }: Omit<DesplegableProps, 'valor' | 'alCambiar' | 'multiple'> & { inicial?: string }) {
  const [id, setId] = useState(inicial);
  return <Desplegable {...props} valor={id ? [id] : []} alCambiar={(ids) => setId(ids[0] ?? '')} />;
}
