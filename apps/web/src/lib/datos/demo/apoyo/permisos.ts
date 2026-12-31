import 'server-only';
import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { CODIGOS_PERMISO } from '@gior/shared';
import type { Alcance, CodigoPermiso } from '@gior/shared';
import { estado } from '../estado';
import type { UsuarioDemo } from '../tipos';

/**
 * Repositorio de DEMOSTRACIÓN: datos en memoria para desarrollar y probar la interfaz sin Supabase.
 * No es seguro ni persistente: solo se activa con GIOR_MODO_DEMO=1 y nunca en producción.
 * Replica las reglas principales de la base (alcances permitidos, último administrador)
 * para que la interfaz muestre los mismos mensajes.
 */

export const COOKIE_SESION = 'gior_demo_sesion';

/** Código de credencial del modo demo: fijo por persona y empresa (en la base es membresias.credencial). */
export function codigoCredencialDemo(usuarioId: string, empresaId: string): string {
  const h = createHash('sha256').update(`credencial:${usuarioId}:${empresaId}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Igual que Bienvenida y la Edge Function `invitar`: entre 8 y 72 caracteres. */
export const contrasenaValida = (v: unknown): v is string => typeof v === 'string' && v.length >= 8 && v.length <= 72;

export async function usuarioActual(): Promise<UsuarioDemo | null> {
  const id = (await cookies()).get(COOKIE_SESION)?.value;
  return estado().usuarios.find((u) => u.usuarioId === id) ?? null;
}

export async function permisosDe(empresaId: string): Promise<Partial<Record<CodigoPermiso, Alcance>>> {
  const u = await usuarioActual();
  // Como en la base: el superadministrador tiene todo en las empresas donde no tiene un rol.
  if (u?.esSuperadmin && !u.membresias[empresaId]) {
    return Object.fromEntries(CODIGOS_PERMISO.map((c) => [c, 'empresa' as Alcance]));
  }
  const rolId = u?.inactivo?.[empresaId] ? undefined : u?.membresias[empresaId];
  const rol = rolId ? estado().roles.get(rolId) : undefined;
  return rol?.activo ? rol.permisos : {};
}

export const RANGO: Record<Alcance, number> = { propio: 1, locales_asignados: 2, empresa: 3 };

/**
 * Como `privado.rol_menor` (ADR 116): el rol no tiene nada que yo no tenga y le falta algo de lo mío.
 * Quien administra roles de toda la empresa (y el superadministrador) también da su mismo rol.
 */
export async function rolMenor(empresaId: string, rolId: string): Promise<boolean> {
  const rol = estado().roles.get(rolId);
  if (!rol) return false;
  const mios = await permisosDe(empresaId);
  const nadaDeMas = Object.entries(rol.permisos).every(([p, a]) => {
    const m = mios[p as CodigoPermiso];
    return m !== undefined && RANGO[m] >= RANGO[a as Alcance];
  });
  if (!nadaDeMas) return false;
  if ((await usuarioActual())?.esSuperadmin || mios['roles.administrar'] === 'empresa') return true;
  return Object.entries(mios).some(([p, a]) => {
    const suyo = rol.permisos[p as CodigoPermiso];
    return suyo === undefined || RANGO[suyo] < RANGO[a as Alcance];
  });
}

/** Como `privado.puede_gestionar_usuario`: rol menor y no es superadministrador. */
export async function puedeGestionar(empresaId: string, u: UsuarioDemo): Promise<boolean> {
  const rolId = u.membresias[empresaId];
  if (!rolId) return false;
  if (u.esSuperadmin && !(await usuarioActual())?.esSuperadmin) return false;
  return rolMenor(empresaId, rolId);
}
export const NO_GESTIONA = { ok: false as const, codigo: 'sin_permiso' as const, mensaje: 'No podés cambiar a alguien de tu mismo nivel o de uno mayor.' };

/** Igual que privado.tiene_permiso() de la base: empresa, o locales asignados si se indica el local. */
export async function puedeEn(empresaId: string, permiso: CodigoPermiso, localId?: string | null): Promise<boolean> {
  const alcance = (await permisosDe(empresaId))[permiso];
  if (alcance === 'empresa') return true;
  if (alcance === 'locales_asignados' && localId) {
    const u = await usuarioActual();
    return !!u?.locales?.[empresaId]?.includes(localId);
  }
  return false;
}

export const SIN_PERMISO = { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' } as const;
export const CONFLICTO = {
  ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este registro. Recargá la página y volvé a intentar.',
} as const;

/** Técnicos a cargo de esa persona en la empresa (ADR 132). */
export function aCargoDe(u: UsuarioDemo | null | undefined, empresaId: string): string[] {
  return u && !u.inactivo?.[empresaId] ? (u.tecnicosACargo?.[empresaId] ?? []) : [];
}

/** Como privado.es_tecnico(): miembro con un rol que ejecuta OTs y no administra roles (ADR 105). */
export const esTecnico = (usuarioId: string, empresaId: string) => {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  const rolId = u?.membresias[empresaId];
  const permisos = rolId ? estado().roles.get(rolId)?.permisos : undefined;
  return !!permisos?.['ordenes.ejecutar'] && !permisos['roles.administrar'];
};

/** Personas con un permiso sobre el local (como privado.usuarios_con_permiso). */
export function alcanceDemo(u: UsuarioDemo, empresaId: string, permiso: CodigoPermiso) {
  const rol = u.membresias[empresaId] && !u.inactivo?.[empresaId] ? estado().roles.get(u.membresias[empresaId]!) : undefined;
  return rol?.activo ? rol.permisos[permiso] : undefined;
}
export function usuariosConPermiso(permiso: CodigoPermiso, empresaId: string, localId: string | null) {
  return estado().usuarios.filter((u) => {
    const a = alcanceDemo(u, empresaId, permiso);
    return a === 'empresa' || (a === 'locales_asignados' && localId !== null && !!u.locales?.[empresaId]?.includes(localId));
  });
}

/** Como privado.tiene_permiso() con propietario. */
export async function tienePermisoDemo(empresaId: string, permiso: CodigoPermiso, localId: string | null, propietario: string) {
  const u = await usuarioActual();
  const a = (await permisosDe(empresaId))[permiso];
  if (a === 'empresa') return true;
  if (a === 'locales_asignados') return (!!localId && !!u?.locales?.[empresaId]?.includes(localId)) || propietario === u?.usuarioId;
  return a === 'propio' && propietario === u?.usuarioId;
}
