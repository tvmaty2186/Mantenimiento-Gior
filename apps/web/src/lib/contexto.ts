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
  // En paralelo (ADR 100). Sin sesión la consulta de empresas falla (anon no puede leerla): se descarta y se va al
  // ingreso; con sesión, si falló, se vuelve a pedir para que el error real salga.
  const [sesion, previas, almacen] = await Promise.all([repo.sesion(), repo.empresas().catch(() => null), cookies()]);
  if (!sesion) redirect('/ingresar');
  const empresas = previas ?? (await repo.empresas());
  const elegida = almacen.get(COOKIE_EMPRESA)?.value;
  const empresa = empresas.find((e) => e.id === elegida) ?? empresas[0] ?? null;
  const permisos = crearPermisosEfectivos(empresa ? await repo.misPermisos(empresa.id) : []);
  return { sesion, empresas, empresa, permisos, modo: repo.modo };
});
