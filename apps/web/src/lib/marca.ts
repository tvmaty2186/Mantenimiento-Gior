import 'server-only';
import { cache } from 'react';
import { repositorio, type Marca } from './datos';
import { MARCA_INICIAL } from './datos/marca';

/** Marca del sistema para este pedido. Si no se puede leer, el nombre de fábrica (el ingreso nunca se rompe). */
export const marcaActual = cache(async (): Promise<Marca> => {
  try {
    return await (await repositorio()).marca();
  } catch {
    return { nombre: MARCA_INICIAL, logoUrl: null, version: 0 };
  }
});
