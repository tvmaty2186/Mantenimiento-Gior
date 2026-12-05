import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { crearPermisosEfectivos, type PermisosEfectivos } from '@gior/shared';
import { repositorio, type EmpresaResumen, type Sesion } from './datos';

export const COOKIE_EMPRESA = 'gior_empresa';

export interface Contexto {
  sesion: Sesion;
  empresas: EmpresaResumen[];
  empresa: EmpresaResumen | null;
  permisos: PermisosEfectivos;
  modo: 'supabase' | 'demo';
}

/** Sesión, empresa activa y permisos del usuario. Redirige al ingreso si no hay sesión. */
export const contexto = cache(async (): Promise<Contexto> => {
  const repo = await repositorio();
  const sesion = await repo.sesion();
  if (!sesion) redirect('/ingresar');
  const empresas = await repo.empresas();
  const elegida = (await cookies()).get(COOKIE_EMPRESA)?.value;
  const empresa = empresas.find((e) => e.id === elegida) ?? empresas[0] ?? null;
  const permisos = crearPermisosEfectivos(empresa ? await repo.misPermisos(empresa.id) : []);
  return { sesion, empresas, empresa, permisos, modo: repo.modo };
});
