'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { puede, type Alcance, type CodigoPermiso } from '@gior/shared';

const Contexto = createContext<ReadonlyMap<CodigoPermiso, Alcance>>(new Map());

/** Los permisos del usuario, para que las listas sepan si mostrar "+ Crear …" (ADR 086). */
export function PermisosCliente({ permisos, children }: { permisos: [CodigoPermiso, Alcance][]; children: ReactNode }) {
  return <Contexto.Provider value={new Map(permisos)}>{children}</Contexto.Provider>;
}

export function usePuede(permiso: CodigoPermiso, alcance: Alcance = 'empresa'): boolean {
  return puede(useContext(Contexto), permiso, alcance);
}
