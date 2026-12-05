import type { Alcance, CodigoPermiso, DefinicionFormulario } from '@gior/shared';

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

export type EstadoUbicacion = 'sin_ubicacion' | 'provisoria' | 'validada';
export type EstadoEquipo = 'operativo' | 'con_falla' | 'fuera_de_servicio' | 'de_baja';
export const ESTADOS_EQUIPO: readonly EstadoEquipo[] = ['operativo', 'con_falla', 'fuera_de_servicio', 'de_baja'];

/** Datos editables de un local. */
export interface DatosLocal {
  nombre: string;
  codigo: string | null;
  direccion: string | null;
  telefono: string | null;
  horario: string | null;
  lat: number | null;
  lng: number | null;
  radioM: number;
  activo: boolean;
}

export interface Local extends DatosLocal {
  id: string;
  ubicacionEstado: EstadoUbicacion;
  ubicacionOrigen: 'panel' | 'tecnico' | null;
  version: number;
  cantidadEquipos: number;
}

export interface Area {
  id: string;
  nombre: string;
  color: string;
  activo: boolean;
}

/** Datos editables de un equipo (el local se cambia con un traslado). */
export interface DatosEquipo {
  localId: string;
  areaId: string | null;
  codigo: string | null;
  nombre: string;
  tipo: string | null;
  marca: string | null;
  modelo: string | null;
  nroSerie: string | null;
  fechaInstalacion: string | null; // AAAA-MM-DD
  garantiaHasta: string | null;
  ubicacionInterna: string | null;
  estado: EstadoEquipo;
  notas: string | null;
  activo: boolean;
}

export interface Equipo extends DatosEquipo {
  id: string;
  codigo: string;
  codigoQr: string;
  localNombre: string;
  areaNombre: string | null;
  version: number;
}

export interface Traslado {
  id: string;
  fecha: string; // ISO
  origen: string;
  destino: string;
  motivo: string | null;
  por: string | null;
}

export type EstadoFormulario = 'borrador' | 'publicado' | 'archivado';

/** Datos generales de un formulario (la definición va aparte). */
export interface DatosFormulario {
  nombre: string;
  descripcion: string | null;
  areaId: string | null;
}

export interface FormularioResumen extends DatosFormulario {
  id: string;
  areaNombre: string | null;
  estado: EstadoFormulario;
  versionPublicada: number | null;
  cambiosSinPublicar: boolean;
  cantidadCampos: number;
  actualizadoEn: string; // ISO
  version: number;
}

export interface Formulario extends FormularioResumen {
  borrador: DefinicionFormulario;
}

export interface VersionFormulario {
  numero: number;
  publicadaEn: string; // ISO
  cantidadCampos: number;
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
  locales(empresaId: string): Promise<Local[]>;
  local(empresaId: string, id: string): Promise<Local | null>;
  /** Crea (id = null) o modifica un local. Devuelve el id. */
  guardarLocal(empresaId: string, id: string | null, datos: DatosLocal, version: number | null): Promise<Resultado<{ id: string }>>;
  validarUbicacion(empresaId: string, id: string, version: number): Promise<Resultado>;
  areas(empresaId: string): Promise<Area[]>;
  crearArea(empresaId: string, nombre: string, color: string): Promise<Resultado>;
  equipos(empresaId: string, localId?: string): Promise<Equipo[]>;
  equipo(empresaId: string, id: string): Promise<Equipo | null>;
  /** Crea (id = null) o modifica un equipo. Al modificar, el local no cambia (usar trasladarEquipo). */
  guardarEquipo(empresaId: string, id: string | null, datos: DatosEquipo, version: number | null): Promise<Resultado<{ id: string }>>;
  trasladarEquipo(empresaId: string, id: string, localDestino: string, motivo: string, version: number): Promise<Resultado>;
  traslados(empresaId: string, equipoId: string): Promise<Traslado[]>;
  /** Alta masiva desde una planilla: se guardan todas las filas o ninguna. */
  importarLocales(empresaId: string, filas: DatosLocal[]): Promise<Resultado<{ cantidad: number }>>;
  importarEquipos(empresaId: string, filas: DatosEquipo[]): Promise<Resultado<{ cantidad: number }>>;
  /** Busca un equipo por el código de su etiqueta QR (solo si el usuario puede verlo). */
  equipoPorQr(codigoQr: string): Promise<{ id: string; empresaId: string } | null>;
  formularios(empresaId: string): Promise<FormularioResumen[]>;
  formulario(empresaId: string, id: string): Promise<Formulario | null>;
  /** Crea un formulario en borrador (definición ya validada por el servidor). */
  crearFormulario(empresaId: string, datos: DatosFormulario, definicion: DefinicionFormulario): Promise<Resultado<{ id: string }>>;
  /** Guarda datos generales y borrador. No cambia la versión publicada. */
  guardarFormulario(
    empresaId: string,
    id: string,
    datos: DatosFormulario,
    definicion: DefinicionFormulario,
    version: number,
  ): Promise<Resultado<{ version: number }>>;
  /** Congela el borrador como versión nueva. Devuelve el número de versión publicada. */
  publicarFormulario(empresaId: string, id: string, version: number): Promise<Resultado<{ numero: number }>>;
  archivarFormulario(empresaId: string, id: string, version: number, archivar: boolean): Promise<Resultado>;
  versionesFormulario(empresaId: string, id: string): Promise<VersionFormulario[]>;
  preferencia(clave: string, empresaId: string | null): Promise<unknown>;
  guardarPreferencia(clave: string, valor: unknown, empresaId: string | null): Promise<void>;
}
