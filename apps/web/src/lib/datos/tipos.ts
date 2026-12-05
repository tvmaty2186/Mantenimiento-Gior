import type { Alcance, CodigoPermiso } from '@gior/shared';

export interface Sesion {
  usuarioId: string;
  nombre: string;
  email: string;
}

export interface EmpresaResumen {
  id: string;
  nombre: string;
}

export interface PermisoAsignado {
  permiso: CodigoPermiso;
  alcance: Alcance;
}

export interface RolConPermisos {
  id: string;
  nombre: string;
  descripcion: string;
  activo: boolean;
  version: number;
  permisos: Partial<Record<CodigoPermiso, Alcance>>;
}

export type CodigoError = 'credenciales' | 'sin_permiso' | 'conflicto' | 'ultimo_admin' | 'validacion' | 'error';

export type Resultado<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { datos: T }))
  | { ok: false; codigo: CodigoError; mensaje: string };

/** Acceso a datos del panel. Implementaciones: Supabase (real) y demostración (desarrollo/pruebas). */
export interface Repositorio {
  readonly modo: 'supabase' | 'demo';
  ingresar(email: string, contrasena: string): Promise<Resultado>;
  salir(): Promise<void>;
  sesion(): Promise<Sesion | null>;
  empresas(): Promise<EmpresaResumen[]>;
  misPermisos(empresaId: string): Promise<PermisoAsignado[]>;
  roles(empresaId: string): Promise<RolConPermisos[]>;
  guardarPermisosRol(rolId: string, permisos: PermisoAsignado[], version: number): Promise<Resultado<{ version: number }>>;
  crearRol(empresaId: string, nombre: string, descripcion: string, copiarDe: string | null): Promise<Resultado>;
  preferencia(clave: string, empresaId: string | null): Promise<unknown>;
  guardarPreferencia(clave: string, valor: unknown, empresaId: string | null): Promise<void>;
}
