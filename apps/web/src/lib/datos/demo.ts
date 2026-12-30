import 'server-only';
import { unirRepetidos } from '../avisos-lista';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { cookies } from 'next/headers';
import { textos } from '@gior/ui/textos';
import { MARCA_INICIAL } from './marca';
import { marcasDeLocales } from './marcas';
import {
  AVISOS_PARA_SABER,
  CODIGOS_PERMISO,
  detectarTipoVideo,
  rutaVideoValida,
  TAMANO_MAXIMO_VIDEO,
  normalizarCodigoQr,
  PERMISOS,
  todosLosCampos,
  type Alcance,
  type CodigoPermiso,
  type DefinicionFormulario,
  firmaValida,
  type Valores,
  fechaPlan,
  proximaRealizada,
  ESTADOS_OT_ABIERTA,
  CONFIG_DESPACHO_INICIAL,
  CONFIG_SEGUIMIENTO_INICIAL,
  mismoLugar,
  candidatosDespacho,
  type ConfigDespacho,
  distanciaMetros,
  enHorarioTecnico,
  type SeguimientoPropio,
  HORAS_ENTRE_AVISOS,
  PRECISION_MAXIMA_AVISO,
  type ConfigSeguimiento,
  claveHuellaError,
  LIMITES_ERROR,
  type ReporteError,
  diaMesHoraLatina,
  esSinHora,
  fechaHoraLatina,
  type TareaRelevada,
  type EquipoRelevado,
  avisoObligatorio,
  type DiaConActividad,
  type CuadrillasDelDia,
  type EstadoIntegrante,
  type InformeDiario,
  type MaterialTarea,
  type EntregaVehiculo,
  type EventoVehiculo,
  type MultaVehiculo,
  type ReglaVehiculo,
  type Vehiculo,
  type VehiculoEnUso,
  type Trazos,
} from '@gior/shared';
import { diaDe, inicioDia, lunesDe, sumarDias } from '../fechas';
import { resumenItems as resumenItemsSolicitud } from './solicitudes';
import { camposCambiados, codigoNumero, POR_PAGINA_HISTORIAL, resumenCambios, tituloRegistro } from '../historial';
import { ordenMovimiento, ordenarACargo, reponerEl } from './herramientas';
import { generarNombreUsuario, NOMBRE_USUARIO_VALIDO } from '../legajo';
import { ACTOR_BORRADAS, ACTOR_SISTEMA, SIN_MAIL } from './tipos';
import { sumarRepuestos } from './repuestos';
import type {
  PrioridadOrden,
  AccionConUbicacion,
  MarcaVisita,
  PedidoUbicacion,
  Area,
  TipoEquipo,
  DatosTurno,
  FichaTurno,
  DatosLegajo,
  Legajo,
  EstadoTicket,
  MensajeTicket,
  PropuestaIa,
  Ticket,
  TicketResumen,
  TipoTurno,
  Turno,
  DatosLocal,
  EmpresaResumen,
  Equipo,
  ComentarioOrden,
  FormularioOrden,
  DatosPlan,
  Plan,
  DatosDocumento,
  EntidadArchivo,
  Documento,
  CierreOrden,
  Conformidad,
  OtParaConformidad,
  DatosArticulo,
  DatosDeposito,
  MovimientoStock,
  DatosSitio,
  EntregaResumen,
  ModoEntrega,
  ItemEntrega,
  Notificacion,
  PosicionTecnico,
  RecepcionEntrega,
  Sitio,
  RespuestaFormulario,
  EstadoOrden,
  DatosFormulario,
  Formulario,
  FormularioResumen,
  Orden,
  Proveedor,
  ProveedorOrden,
  OrdenAgenda,
  OrdenResumen,
  PasoHistorialOrden,
  Local,
  PermisoAsignado,
  Repositorio,
  Resultado,
  RolConPermisos,
  Sesion,
  SolicitudResumen,
  Pedido,
  CategoriaSolicitud,
  EstadoSolicitud,
  ItemSolicitud,
  TipoSolicitud,
  AreaSolicitud,
  FuncionAreaSolicitud,
  Traslado,
  VersionFormulario,
  ACargoTecnico,
  EstadoDevolucion,
  EstadoHerramienta,
  Herramienta,
  HerramientaResumen,
  MovimientoHerramienta,
  TipoEntregaHerramienta,
  AuditoriaResumen,
  Cambio,
  CodigoError,
  EstadoHerrAuditada,
  EstadoRespuestaAuditoria,
  ItemAuditoria,
  ProgramaAuditoria,
  RespuestaAuditoriaResumen,
  TipoAuditoria,
  TipoAuditoriaGeneral,
  CasoError,
  GrupoError,
  DatosTicket,
  TicketRelevado,
  TecnicoDelLocal,
  EstadoTecnicoHoy,
} from './tipos';

/**
 * Repositorio de DEMOSTRACIÓN: datos en memoria para desarrollar y probar la interfaz sin Supabase.
 * No es seguro ni persistente: solo se activa con GIOR_MODO_DEMO=1 y nunca en producción.
 * Replica las reglas principales de la base (alcances permitidos, último administrador)
 * para que la interfaz muestre los mismos mensajes.
 */

const COOKIE_SESION = 'gior_demo_sesion';

/** Código de credencial del modo demo: fijo por persona y empresa (en la base es membresias.credencial). */
export function codigoCredencialDemo(usuarioId: string, empresaId: string): string {
  const h = createHash('sha256').update(`credencial:${usuarioId}:${empresaId}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export const CONTRASENA_DEMO = 'demo1234';

/** Igual que Bienvenida y la Edge Function `invitar`: entre 8 y 72 caracteres. */
const contrasenaValida = (v: unknown): v is string => typeof v === 'string' && v.length >= 8 && v.length <= 72;

/** Como public.cuadrillas y public.cuadrilla_integrantes (ADR 154). */
interface CuadrillaDemo {
  id: string; empresaId: string; fecha: string; numero: number; creadoEn: string; creadoPor: string; desdePanel: boolean; terminadaEn: string | null;
  integrantes: Array<{ id: string; usuarioId: string; estado: EstadoIntegrante; desde: string | null; hasta: string | null }>;
}

/** Como public.vehiculos y las tablas del ADR 156: un responsable por vehículo, eventos y multas. */
type VehiculoDemo = Vehiculo & { empresaId: string; activo: boolean; version: number; kilometros: number | null };
type EntregaVehiculoDemo = Omit<EntregaVehiculo, 'quien' | 'anterior' | 'pedidaPor'> & { anteriorId: string | null };
type EventoVehiculoDemo = Omit<EventoVehiculo, 'automatico' | 'toca' | 'pidio' | 'cerradoPor'> & { reglaId: string | null; avisoAntes: number; creadoPor: string | null; cerradoPorId: string | null };
type MultaVehiculoDemo = Omit<MultaVehiculo, 'vehiculo' | 'quien'>;

interface UsuarioDemo extends Sesion {
  membresias: Record<string, string>; // empresaId -> rolId
  locales?: Record<string, string[]>; // empresaId -> locales asignados
  /** Técnicos a cargo (ADR 132): empresaId -> ids. */
  tecnicosACargo?: Record<string, string[]>;
  /** Empresas donde está desactivado (ADR 032). */
  inactivo?: Record<string, boolean>;
  versiones?: Record<string, number>;
  /** Invitado desde el panel: no entró todavía hasta que ingresa. */
  invitado?: boolean;
  ultimoIngreso?: string;
  esSuperadmin?: boolean;
  /** Legajo (ADR 093). */
  apellido?: string;
  telefono?: string;
  nombreUsuario?: string;
  /** Contraseña puesta por un administrador (ADR 112). Sin ella, la de la demo. */
  contrasena?: string;
  /** "Seguir las 24 horas" (ADR 152): empresaId -> sí. */
  seguir24h?: Record<string, boolean>;
}

type CamposLegajo = Omit<DatosLegajo, 'nombre' | 'apellido' | 'telefono' | 'nombreUsuario'>;
const LEGAJO_VACIO: CamposLegajo = {
  sector: '', vehiculo: '', talleRemera: '', tallePantalon: '', talleCalzado: '', talleCampera: '',
};

type EmpresaDemo = Omit<EmpresaResumen, 'logoUrl'> & { cuit: string | null; activo: boolean; creadoEn: string; version: number };

type LocalDemo = Omit<Local, 'cantidadEquipos' | 'imagenUrl' | 'logoMarcaUrl'> & { empresaId: string };
type EquipoDemo = Omit<Equipo, 'localNombre' | 'areaNombre'> & { empresaId: string };
interface OrdenDemo extends Omit<Orden, 'localNombre' | 'areaNombre' | 'tecnicos' | 'tecnicoIds' | 'equipos' | 'formularios' | 'asignados' | 'proveedor'> {
  empresaId: string;
  equipos: string[];
  formularios: Array<{ id: string; version: number }>;
  asignados: Array<{ id: string; principal: boolean }>;
  historial: PasoHistorialOrden[];
  comentarios: ComentarioOrden[];
  proveedores?: ProveedorOrden[];
}
type FormularioDemo = Omit<Formulario, 'areaNombre' | 'cantidadCampos'> & {
  empresaId: string;
  versiones: Array<{ numero: number; publicadaEn: string; definicion: DefinicionFormulario }>;
};

interface EstadoDemo {
  empresas: EmpresaDemo[];
  roles: Map<string, RolConPermisos & { empresaId: string }>;
  usuarios: UsuarioDemo[];
  preferencias: Map<string, unknown>;
  /** Errores del sistema agrupados por huella (ADR 064). */
  errores: Map<string, GrupoError & { huella: string; casos: CasoError[] }>;
  locales: Map<string, LocalDemo>;
  areas: Map<string, Area & { empresaId: string }>;
  /** Tipos de equipo (ADR 111): se arman la primera vez que se piden en cada empresa. */
  tiposEquipo: Map<string, TipoEquipo & { empresaId: string }>;
  equipos: Map<string, EquipoDemo>;
  traslados: Array<Traslado & { equipoId: string }>;
  contadores: Map<string, number>;
  formularios: Map<string, FormularioDemo>;
  ordenes: Map<string, OrdenDemo>;
  proveedores: Array<Proveedor & { empresaId: string }>;
  /** empresaId|usuarioId → especialidades (áreas) y locales del técnico. */
  perfiles: Map<string, { especialidades: string[]; locales: string[] }>;
  turnos: Map<string, TurnoDemo>;
  /** Lo que ven los técnicos (ADR 147): la copia del borrador al publicar. */
  turnosPublicados: Map<string, TurnoDemo>;
  publicacionesTurnos: Array<{ empresaId: string; en: string; por: string | null }>;
  fichasTurno: Map<string, FichaTurno & { empresaId: string }>;
  /** "empresa|usuario" → legajo y su versión; fotos como data URL (ADR 093). */
  legajos: Map<string, { datos: CamposLegajo; version: number }>;
  fotosLegajo: Map<string, string>;
  tickets: Map<string, TicketDemo>;
  /** Respuestas de formularios de OT. Clave: id del vínculo OT–formulario (`ot-id|frm-id`). */
  respuestas: Map<string, RespuestaFormulario & { enviadaPorId: string | null }>;
  planes: Map<string, PlanDemo>;
  documentos: Map<string, DocumentoDemo>;
  archivos: Map<string, ArchivoDemo>;
  marca: { nombre: string; logo: { datos: Uint8Array; mime: string } | null; version: number };
  /** Logos de empresas e imágenes de locales. Clave: "empresa:id" o "local:id" (ADR 040). */
  imagenes: Map<string, { datos: Uint8Array; mime: string; version: number }>;
  conformidades: Map<string, ConformidadDemo>;
  cierres: Map<string, CierreOrden & { empresaId: string }>;
  articulos: Map<string, ArticuloDemo>;
  depositos: Map<string, DepositoDemo>;
  movimientos: MovimientoDemo[];
  sitios: Map<string, Sitio & { empresaId: string }>;
  seguimiento: Map<string, ConfigSeguimiento & { version: number }>;
  despacho: Map<string, ConfigDespacho & { version: number }>;
  /** Avisos elegidos: `${empresa}|${usuario}|${tipo}` → activo (ADR 030). */
  avisos: Map<string, boolean>;
  posiciones: Array<Omit<PosicionTecnico, 'usuarioNombre'> & { empresaId: string }>;
  /** Llegadas y salidas marcadas en la app (ADR 094). */
  marcasVisita: Array<Omit<MarcaVisita, 'localNombre' | 'tecnico'> & { empresaId: string }>;
  revisionesInforme: Array<{ empresaId: string; tecnicoId: string; fecha: string; comentario: string | null; creadoEn: string; creadoPor: string }>;
  /** Tareas del informe diario que carga el técnico (ADR 144). */
  tareasDiarias: Array<{ id: string; empresaId: string; usuarioId: string; fecha: string; localId: string | null; lugar: string | null; descripcion: string; creadoEn: string; version: number; materiales?: MaterialTarea[]; /** Compañeros de cuadrilla que la comparten (ADR 154). */ participantes?: string[] }>;
  /** Cuadrillas de técnicos (ADR 154). */
  cuadrillas: CuadrillaDemo[];
  vehiculos: VehiculoDemo[];
  entregasVehiculo: EntregaVehiculoDemo[];
  reglasVehiculo: Array<ReglaVehiculo & { empresaId: string }>;
  eventosVehiculo: EventoVehiculoDemo[];
  multasVehiculo: MultaVehiculoDemo[];
  /** Pedidos de ubicación en vivo (ADR 095). */
  pedidosUbicacion: Array<Omit<PedidoUbicacion, 'tecnico' | 'pedidoPor'> & { empresaId: string; pedidoPorId: string }>;
  entregas: Map<string, EntregaDemo>;
  solicitudes: Map<string, SolicitudDemo>;
  /** Tipos de pedido y áreas (ADR 096). */
  tiposSolicitud: Map<string, TipoSolicitud & { empresaId: string; orden: number }>;
  areasSolicitud: Map<string, AreaSolicitud & { empresaId: string }>;
  /** Stock apartado para solicitudes en un área de entrega (ADR 096). */
  reservas: Array<{ solicitudId: string; item: number; articuloId: string; cantidad: number; liberada: boolean }>;
  /** Lo que salió de cada solicitud en cada entrega (ADR 129). */
  entregasSolicitud: EntregaSolicitudDemo[];
  herramientas: Map<string, HerramientaDemo>;
  asignacionesHerr: AsignacionHerrDemo[];
  movimientosHerr: MovimientoHerrDemo[];
  auditorias: Map<string, AuditoriaDemo>;
  respuestasAud: Map<string, RespuestaAudDemo>;
  itemsAud: Map<string, ItemAudDemo>;
  declaradas: Map<string, DeclaradaDemo>;
  programasAud: Map<string, ProgramaAuditoria & { empresaId: string }>;
  /** Historial de cambios (como public.auditoria). El más nuevo al final. */
  historial: Array<Cambio & { empresaId: string }>;
  notificaciones: Array<Notificacion & { empresaId: string; usuarioId: string }>;
  /** Sugerencias del agente de IA para tickets (ADR 099). */
  propuestasIa: Array<Omit<PropuestaIa, 'areaNombre' | 'tecnicoNombre' | 'creadoPorNombre'> & { empresaId: string; creadoPorId: string | null; resueltoPorId: string | null }>;
}

interface HerramientaDemo extends Omit<Herramienta, 'tenencia' | 'historial' | 'depositoNombre' | 'fotoOrigen' | 'devolucionDeshacible' | 'ultimaAuditoria'> {
  empresaId: string;
}
interface AsignacionHerrDemo {
  id: string;
  empresaId: string;
  herramientaId: string;
  tecnicoId: string;
  modalidad: TipoEntregaHerramienta;
  motivo: string | null;
  desde: string;
  vence: string | null;
  devueltaEn: string | null;
  estadoDevolucion: EstadoDevolucion | null;
  nota: string | null;
  version: number;
  /** De qué solicitud salió (ADR 097). */
  solicitudId?: string;
  /** Cuándo la firmó en su app; null = falta su firma (ADR 159). */
  confirmadaEn: string | null;
  /** Avisó que no la recibió. */
  rechazadaEn?: string;
  /** Firmó la devolución (en el mostrador, en el demo – ADR 184). */
  devolucionFirmadaEn?: string;
}
type MovimientoHerrDemo = Omit<MovimientoHerramienta, 'tecnicoNombre' | 'usuarioNombre' | 'depositoNombre'> & {
  depositoId: string | null;
  asignacionId?: string | null;
  empresaId: string;
  herramientaId: string;
  tecnicoId: string | null;
  usuarioId: string;
};

type ItemSolicitudDemo = Omit<ItemSolicitud, 'id' | 'entregada' | 'enCamino'>;

/** Qué renglón (por posición) y cuánto salió en cada entrega de una solicitud (ADR 129). */
interface EntregaSolicitudDemo {
  solicitudId: string;
  item: number;
  entregaId: string;
  cantidad: number;
  /** Para retirar con control de stock: de dónde sale al firmar. */
  depositoId: string | null;
}

interface SolicitudDemo {
  id: string;
  empresaId: string;
  numero: number;
  categoria: CategoriaSolicitud;
  tipoId: string | null;
  areaId: string | null;
  depositoId: string | null;
  solicitanteId: string;
  paraId: string;
  localId: string | null;
  urgente: boolean;
  motivo: string | null;
  estado: EstadoSolicitud;
  entregaId: string | null;
  /** Tarea propia del informe diario de la que salió (ADR 151). */
  tareaId?: string;
  items: ItemSolicitudDemo[];
  historial: Array<{ estado: EstadoSolicitud; comentario: string | null; usuarioId: string | null; creadoEn: string }>;
  creadoEn: string;
  version: number;
}

interface EntregaDemo {
  id: string;
  empresaId: string;
  numero: number;
  tecnicoId: string;
  modo: ModoEntrega;
  sitioId: string | null;
  /** Entrega en mano con control de stock: de dónde salió (ADR 083). */
  depositoId: string | null;
  nota: string | null;
  estado: EntregaResumen['estado'];
  items: ItemEntrega[];
  avisadoCercaEn: string | null;
  entregadaEn: string | null;
  motivoCancelacion: string | null;
  /** Retiro: cuándo se la dieron y quién; falta la firma del técnico (ADR 159). */
  dadaEn?: string;
  dadaPor?: string;
  recepcion: (Omit<RecepcionEntrega, 'entregadoPorNombre'> & { entregadoPor: string }) | null;
  creadoEn: string;
  creadoPor: string;
  version: number;
}

type PlanDemo = DatosPlan & { id: string; empresaId: string; generadas: number; version: number };
type ArticuloDemo = DatosArticulo & { id: string; empresaId: string; version: number; fotoId: string | null };
type DepositoDemo = DatosDeposito & { id: string; empresaId: string; version: number };
type MovimientoDemo = Omit<MovimientoStock, 'articuloNombre' | 'unidad' | 'depositoNombre' | 'registradoPorNombre' | 'otNumero'> & {
  empresaId: string;
  registradoPor: string;
};
type ConformidadDemo = Omit<Conformidad, 'registradoPorNombre'> & { empresaId: string; otId: string; registradoPor: string };
type DocumentoDemo = DatosDocumento & { id: string; empresaId: string; actualizadoEn: string; version: number };
type AuditoriaDemo = {
  id: string; empresaId: string; tipo: TipoAuditoriaGeneral; mensaje: string | null; origen: 'manual' | 'programada';
  programaId: string | null; venceEn: string; creadoEn: string; creadoPor: string | null;
};
type RespuestaAudDemo = {
  id: string; empresaId: string; auditoriaId: string; tecnicoId: string; tipo: TipoAuditoria; estado: EstadoRespuestaAuditoria; enviadaEn: string | null;
  lat: number | null; lng: number | null; precisionM: number | null; revisadaEn: string | null; version: number;
};
type ItemAudDemo = Omit<ItemAuditoria, 'prestadaANombre' | 'fotoAnteriorId'> & { empresaId: string; respuestaId: string };
type DeclaradaDemo = {
  id: string; empresaId: string; tecnicoId: string; descripcion: string; modalidad: TipoEntregaHerramienta;
  estado: EstadoHerrAuditada; situacion: 'activa' | 'perdida'; fotoId: string | null; version: number;
};
type ArchivoDemo = {
  id: string; empresaId: string; entidad: EntidadArchivo; entidadId: string; nombre: string; tipoMime: string;
  datos: Uint8Array; sha256: string; subidoPor: string; creadoEn: string;
};

type TurnoDemo = DatosTurno & { id: string; empresaId: string; version: number; fichaId?: string | null; fecha?: string | null };

interface MensajeDemo {
  id: string;
  autorId: string | null;
  autorTipo: MensajeTicket['autorTipo'];
  texto: string;
  creadoEn: string;
}
type TicketDemo = Omit<Ticket, 'localNombre' | 'equipoNombre' | 'areaNombre' | 'creadoPorNombre' | 'otNumero' | 'unidoANumero'> & {
  empresaId: string;
  /** Respuesta e ítem de la recorrida de la que salió (ADR 114). */
  respuestaId?: string | null;
  origenItem?: string | null;
  mensajes: MensajeDemo[];
};

// Cada permiso con el alcance pedido o, si no lo admite (informe_diario.cargar: solo propio), el más amplio que tenga.
const todos = (alcance: Alcance) =>
  Object.fromEntries(CODIGOS_PERMISO.map((c) => [c, (PERMISOS[c].alcances as readonly Alcance[]).includes(alcance) ? alcance : PERMISOS[c].alcances[0]])) as Record<CodigoPermiso, Alcance>;

const PLANTILLAS: Array<{ nombre: string; descripcion: string; permisos: Partial<Record<CodigoPermiso, Alcance>> }> = [
  { nombre: 'Gerente', descripcion: 'Acceso completo a la empresa', permisos: todos('empresa') },
  {
    nombre: 'Jefe de área',
    descripcion: 'Recibe tickets, crea y asigna órdenes, agenda y seguimiento',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'usuarios.ver': 'empresa', 'formularios.ver': 'empresa',
      'ordenes.ver': 'empresa', 'ordenes.crear': 'empresa', 'ordenes.asignar': 'empresa', 'ordenes.validar': 'empresa',
      'planes.ver': 'empresa', 'planes.administrar': 'empresa', 'tickets.ver': 'empresa', 'tickets.gestionar': 'empresa',
      'agenda.ver': 'empresa', 'agenda.editar': 'empresa', 'tecnicos.ver': 'empresa', 'tecnicos.administrar': 'empresa',
      'entregas.ver': 'empresa', 'entregas.registrar': 'empresa',
      'turnos.ver': 'empresa', 'turnos.editar': 'empresa',
      'tecnicos.consultar_ubicacion': 'empresa', 'visitas.auditar': 'empresa', 'solicitudes.ver': 'empresa',
      'informe_diario.ver': 'empresa', 'informe_diario.cargar': 'propio', 'cuadrillas.gestionar': 'empresa',
      'cuadrillas.ver_en_vivo': 'empresa', 'vehiculos.administrar': 'empresa',
      'proveedores.administrar': 'empresa', 'proveedores.asignar': 'empresa',
      'solicitudes.aprobar': 'empresa', 'documentos.ver': 'empresa', 'reportes.ver': 'empresa', 'reportes.exportar': 'empresa',
    },
  },
  {
    nombre: 'Técnico',
    descripcion: 'Ejecuta sus órdenes de trabajo y hace solicitudes',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'formularios.ver': 'empresa', 'ordenes.ver': 'propio',
      'ordenes.ejecutar': 'propio', 'agenda.ver': 'propio', 'solicitudes.ver': 'propio', 'solicitudes.crear': 'propio',
      'herramientas.ver': 'propio', 'entregas.ver': 'propio', 'turnos.ver': 'propio',
      'informe_diario.cargar': 'propio', 'informe_diario.ver': 'propio', 'cuadrillas.gestionar': 'propio',
    },
  },
  {
    nombre: 'Encargado de local',
    descripcion: 'Encargado de sucursal: crea pedidos y firma conformidades de su local',
    permisos: {
      'locales.ver': 'locales_asignados', 'equipos.ver': 'locales_asignados', 'tickets.ver': 'locales_asignados',
      'tickets.crear': 'locales_asignados', 'tickets.firmar_conformidad': 'locales_asignados',
      'documentos.ver': 'locales_asignados', 'ordenes.ver': 'locales_asignados',
    },
  },
  {
    nombre: 'Pañol / Suministro',
    descripcion: 'Encargado de suministros: stock, herramientas, préstamos y entregas',
    permisos: {
      'usuarios.ver': 'empresa', 'tecnicos.ver': 'empresa', 'solicitudes.ver': 'empresa',
      'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa', 'stock.mover': 'empresa',
      'stock.ajustar': 'empresa', 'articulos.administrar': 'empresa', 'herramientas.ver': 'empresa',
      'herramientas.administrar': 'empresa', 'herramientas.auditar': 'empresa', 'entregas.ver': 'empresa', 'entregas.registrar': 'empresa',
    },
  },
  {
    nombre: 'Compras',
    descripcion: 'Recibe solicitudes derivadas sin stock',
    permisos: { 'solicitudes.ver': 'empresa', 'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa' },
  },
  {
    nombre: 'Solo lectura',
    descripcion: 'Consulta información sin modificar',
    permisos: Object.fromEntries(
      CODIGOS_PERMISO.filter((c) => c.endsWith('.ver') && PERMISOS[c].alcances.some((a) => a === 'empresa')).map((c) => [c, 'empresa']),
    ),
  },
  // ADR 088: supervisor de varios locales y personal administrativo.
  {
    nombre: 'Coordinador regional',
    descripcion: 'Sigue los pedidos, órdenes y reportes de varios locales a su cargo',
    permisos: {
      'locales.ver': 'locales_asignados', 'equipos.ver': 'locales_asignados', 'tickets.ver': 'locales_asignados',
      'tickets.crear': 'locales_asignados', 'tickets.firmar_conformidad': 'locales_asignados',
      'documentos.ver': 'locales_asignados', 'ordenes.ver': 'locales_asignados', 'planes.ver': 'locales_asignados',
      'reportes.ver': 'locales_asignados', 'agenda.ver': 'locales_asignados',
      // ADR 114: hace recorridas, carga equipos y completa sus OT.
      'recorridas.iniciar': 'locales_asignados', 'ordenes.ejecutar': 'locales_asignados', 'equipos.crear': 'locales_asignados',
      'informe_diario.ver': 'locales_asignados', 'cuadrillas.gestionar': 'locales_asignados', 'cuadrillas.ver_en_vivo': 'locales_asignados',
      // ADR 164 y 165: asigna a sus técnicos a cargo o a un proveedor habilitado.
      'ordenes.asignar': 'locales_asignados', 'proveedores.asignar': 'locales_asignados',
    },
  },
  {
    nombre: 'Administrativo',
    descripcion: 'Consulta toda la información, carga pedidos y exporta reportes',
    permisos: {
      ...Object.fromEntries(
        CODIGOS_PERMISO.filter((c) => c.endsWith('.ver') && PERMISOS[c].alcances.some((a) => a === 'empresa')).map((c) => [c, 'empresa']),
      ),
      'tickets.crear': 'empresa', 'solicitudes.crear': 'propio', 'reportes.exportar': 'empresa',
    },
  },
];

/** Roles de una empresa nueva, copiados de las plantillas (como public.crear_empresa). */
/** Igual que el disparador `deposito_del_sitio` (ADR 107): el sitio de tipo Depósito o Pañol tiene su depósito. */
function depositoDelSitio(empresaId: string, sitioId: string, antes: { nombre: string; activo: boolean } | null) {
  const e = estado();
  const s = e.sitios.get(sitioId);
  if (!s || !s.tipos.some((t) => t === 'deposito' || t === 'panol')) return;
  const deEmpresa = [...e.depositos.values()].filter((d) => d.empresaId === empresaId);
  const propio = deEmpresa.find((d) => d.sitioId === sitioId);
  if (!propio) {
    const suelto = deEmpresa.find((d) => d.nombre === s.nombre && !d.sitioId && d.tipo !== 'movil_tecnico');
    if (suelto) suelto.sitioId = sitioId;
    else if (!deEmpresa.some((d) => d.nombre === s.nombre)) {
      const id = `dep-${crypto.randomUUID()}`;
      const tipo = deEmpresa.some((d) => d.tipo === 'central' && d.activo) ? 'secundario' : 'central';
      e.depositos.set(id, { id, empresaId, nombre: s.nombre, tipo, tecnicoId: null, sitioId, activo: s.activo, version: 1 });
    }
    return;
  }
  if (!antes) return;
  let cambio = false;
  if (propio.nombre === antes.nombre && s.nombre !== antes.nombre && !deEmpresa.some((d) => d.nombre === s.nombre)) {
    propio.nombre = s.nombre;
    cambio = true;
  }
  if (s.activo !== antes.activo) {
    propio.activo = s.activo;
    cambio = true;
  }
  if (cambio) propio.version += 1;
}

function copiarPlantillas(roles: Map<string, RolConPermisos & { empresaId: string }>, empresaId: string) {
  PLANTILLAS.forEach((p, i) => {
    const id = `${empresaId}-rol-${i}`;
    roles.set(id, { id, empresaId, nombre: p.nombre, descripcion: p.descripcion, activo: true, version: 1, permisos: { ...p.permisos } });
  });
}

function crearEstado(): EstadoDemo {
  const empresas: EmpresaDemo[] = [
    { id: 'emp-demo-1', nombre: 'Gastronomía Demo S.A.', cuit: '30-71234567-8', usaStock: true, activo: true, creadoEn: '2026-11-02T12:00:00.000Z', version: 1 },
    { id: 'emp-demo-2', nombre: 'Cadena de Cafeterías Ejemplo', cuit: null, usaStock: false, activo: true, creadoEn: '2026-11-20T12:00:00.000Z', version: 1 },
    // Empresa dada de baja: se ve solo en la lista del superadministrador (ADR 034).
    { id: 'emp-demo-3', nombre: 'Bodegón Cerrado S.R.L.', cuit: '30-70000000-1', usaStock: false, activo: false, creadoEn: '2026-10-01T12:00:00.000Z', version: 1 },
  ];
  const roles = new Map<string, RolConPermisos & { empresaId: string }>();
  for (const e of empresas) copiarPlantillas(roles, e.id);
  const rol = (empresaId: string, nombre: string) =>
    [...roles.values()].find((r) => r.empresaId === empresaId && r.nombre === nombre)!.id;
  const estructura = crearEstructura();
  return conMasGente({
    empresas,
    roles,
    preferencias: new Map(),
    tiposEquipo: new Map(),
    errores: crearErrores(),
    ...estructura,
    formularios: crearFormularios(),
    ordenes: crearOrdenes(),
    proveedores: crearProveedores(),
    perfiles: new Map([
      ['emp-demo-1|usr-tec', { especialidades: ['area-0', 'area-2'], locales: ['loc-palermo', 'loc-belgrano'] }],
      ['emp-demo-1|usr-tec2', { especialidades: ['area-1', 'area-3', 'area-4'], locales: ['loc-belgrano', 'loc-caballito', 'loc-recoleta'] }],
    ]),
    turnos: crearTurnos(),
    turnosPublicados: new Map(),
    publicacionesTurnos: [],
    fichasTurno: crearFichasTurno(),
    legajos: new Map([
      ['emp-demo-1|usr-tec', {
        version: 1,
        datos: {
          ...LEGAJO_VACIO, sector: 'Mantenimiento', vehiculo: 'AB123CD Renault Kangoo',
          talleRemera: 'L', tallePantalon: '44', talleCalzado: '42', talleCampera: 'L',
        },
      }],
    ]),
    fotosLegajo: new Map(),
    tickets: crearTickets(),
    propuestasIa: [],
    respuestas: crearRespuestas(),
    planes: crearPlanes(),
    documentos: crearDocumentos(),
    archivos: crearArchivos(),
    marca: { nombre: MARCA_INICIAL, logo: null, version: 1 },
    imagenes: crearImagenes(),
    conformidades: new Map(),
    // Cierre de ejemplo (ADR 149): la OT-6 se finalizó desde la app nueva y no había nadie para firmar.
    cierres: new Map([
      ['ot-6', {
        empresaId: 'emp-demo-1', tecnicoNombre: 'Tamara Técnica', fecha: '2026-12-02T15:10:00.000Z',
        comentario: 'Cambié la térmica de la línea 3 y probé todo el tablero. Quedó andando.',
        firmaTecnico: [[[40, 120], [80, 60], [120, 140], [160, 70], [200, 130], [240, 80], [280, 120], [320, 90], [360, 110], [400, 100]]],
        motivoSinFirma: 'El local estaba cerrado; avisé por teléfono al encargado.',
        materiales: [
          { descripcion: 'Térmica bipolar 32 A', unidad: 'u', cantidad: 1, deLoEntregado: true },
          { descripcion: 'Precintos', unidad: 'u', cantidad: 6, deLoEntregado: false },
        ],
      }],
    ]),
    ...crearStock(),
    ...crearSeguimiento(),
    usuarios: [
      {
        usuarioId: 'usr-admin', nombre: 'Ana Administradora', email: 'admin@demo.gior', esSuperadmin: true,
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Gerente'), 'emp-demo-2': rol('emp-demo-2', 'Gerente') },
      },
      {
        usuarioId: 'usr-coord', nombre: 'Carlos Coordinador', email: 'coordinador@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Jefe de área') },
      },
      {
        usuarioId: 'usr-tec', nombre: 'Tomás Técnico', email: 'tecnico@demo.gior', telefono: '11 5555-0202',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Técnico') },
      },
      {
        usuarioId: 'usr-tec2', nombre: 'Tamara Técnica', email: 'tecnico2@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Técnico') },
      },
      {
        usuarioId: 'usr-enc', nombre: 'Elena Encargada', email: 'encargado@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Encargado de local') },
        locales: { 'emp-demo-1': ['loc-palermo'] },
      },
      {
        usuarioId: 'usr-sup', nombre: 'Sergio Supervisor', email: 'supervisor@demo.gior', telefono: '11 5555-0101',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Coordinador regional') },
        locales: { 'emp-demo-1': ['loc-palermo', 'loc-belgrano'] },
        tecnicosACargo: { 'emp-demo-1': ['usr-tec2'] },
      },
    ],
  });
}

/** Tickets de ejemplo hechos por los locales. */
function crearTickets(): Map<string, TicketDemo> {
  const tickets = new Map<string, TicketDemo>();
  const hace = (horas: number) => new Date(Date.now() - horas * 3600_000).toISOString();
  const ticket = (id: string, numero: number, datos: Partial<TicketDemo> & Pick<TicketDemo, 'localId' | 'titulo'>, mensajes: Array<[string | null, string, number]> = []) => {
    tickets.set(id, {
      id, numero, empresaId: 'emp-demo-1', equipoId: null, areaId: null, descripcion: null, urgencia: 'media', estado: 'abierto',
      creadoEn: hace(30), creadoPor: 'usr-enc', otId: null, motivo: null, unidoAId: null, resueltoEn: null, version: 1,
      ...datos,
      mensajes: mensajes.map(([autor, texto, horas], i) => ({
        id: `${id}-m${i}`, autorId: autor, autorTipo: autor ? 'usuario' : 'sistema', texto, creadoEn: hace(horas),
      })),
    });
  };
  ticket('tk-1', 1, {
    localId: 'loc-palermo', areaId: 'area-4', titulo: 'Pierde agua la bacha de la cocina', urgencia: 'alta',
    descripcion: 'Gotea debajo de la bacha grande y se moja el piso.', creadoEn: hace(3),
  }, [['usr-enc', 'Pusimos un balde, pero se llena rápido.', 2]]);
  ticket('tk-2', 2, {
    localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-4', areaId: 'area-0', titulo: 'La heladera de postres hace ruido',
    estado: 'resuelto', resueltoEn: hace(20), creadoEn: hace(72), version: 4,
  }, [[null, 'En revisión', 70], [null, 'Resuelto: la OT se terminó y se validó', 20]]);
  ticket('tk-3', 3, {
    localId: 'loc-belgrano', areaId: 'area-2', titulo: 'Salta la térmica del tablero', estado: 'en_revision',
    creadoPor: 'usr-coord', creadoEn: hace(10), version: 2,
  }, [[null, 'En revisión', 9]]);
  ticket('tk-4', 4, {
    localId: 'loc-recoleta', titulo: 'Cambiar foco del depósito', estado: 'rechazado', creadoPor: 'usr-coord',
    motivo: 'Lo resuelve el personal del local.', version: 2, creadoEn: hace(50),
  }, [[null, 'Rechazado: Lo resuelve el personal del local.', 48]]);
  ticket('tk-5', 5, {
    localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-1', areaId: 'area-0', titulo: 'La puerta de la cámara no cierra',
    estado: 'convertido_en_ot', otId: 'ot-9', creadoEn: hace(30), version: 3,
  }, [[null, 'En revisión', 29], [null, 'Se creó la OT', 28]]);
  // Portal (ADR 125): un pedido con técnico y día, y terminados para el buscador.
  ticket('tk-6', 6, {
    localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-3', areaId: 'area-1', titulo: 'La freidora derecha no llega a temperatura',
    urgencia: 'alta', estado: 'convertido_en_ot', otId: 'ot-1', creadoEn: hace(26), version: 3,
    // ADR 138: la OT-1 muestra "Lo que contó el local" (panel y app).
    reporte: {
      sintomas: ['no_calienta'], peligros: ['chispas_humo'], funciona: 'a_medias', afectaVenta: 'paro_sector', desde: 'ayer',
      horario: 'antes_abrir', horarioDetalle: null, contactoNombre: 'Laura Encargada', contactoTelefono: '11 4567-8901',
    },
  }, [[null, 'En revisión', 25], [null, 'Se creó la OT', 24]]);
  ticket('tk-7', 7, {
    localId: 'loc-palermo', areaId: 'area-2', titulo: 'No anda el enchufe de la caja', estado: 'cerrado',
    resueltoEn: hace(200), creadoEn: hace(240), version: 5,
  }, [[null, 'Cerrado', 200]]);
  ticket('tk-8', 8, {
    localId: 'loc-palermo', areaId: 'area-4', titulo: 'Gotea la canilla del baño', estado: 'cerrado',
    resueltoEn: hace(300), creadoEn: hace(330), version: 5,
  }, [[null, 'Cerrado', 300]]);
  ticket('tk-9', 9, {
    localId: 'loc-palermo', titulo: 'Cartel de la vereda despegado', estado: 'rechazado',
    motivo: 'Lo arregla el proveedor del cartel.', creadoEn: hace(400), version: 2,
  }, [[null, 'Rechazado: Lo arregla el proveedor del cartel.', 398]]);
  ticket('tk-10', 10, {
    localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-4', areaId: 'area-0', titulo: 'La heladera de bebidas no enfría', estado: 'cerrado',
    resueltoEn: hace(500), creadoEn: hace(520), version: 5,
  }, [[null, 'Cerrado', 500]]);
  // Reporte guiado (ADR 131): lo que contó el local, y el equipo ya tuvo pedidos antes (tk-2 y tk-10).
  ticket('tk-11', 11, {
    localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-4', areaId: 'area-0',
    titulo: 'Heladera exhibidora de postres – No enfría, Pierde agua', urgencia: 'alta', creadoEn: hace(1),
    descripcion: 'La pasamos a la cámara para no perder la mercadería.',
    reporte: {
      sintomas: ['no_enfria', 'pierde_agua'], peligros: [], funciona: 'no', afectaVenta: 'un_poco', desde: 'hoy',
      horario: 'antes_abrir', horarioDetalle: null, contactoNombre: 'Laura Encargada', contactoTelefono: '11 4567-8901',
    },
  });
  return tickets;
}

/** Fichas de la planilla de turnos (ADR 092): las mismas con las que arranca una empresa en la base. */
const FICHAS_INICIALES: Array<[string, string, string, TipoTurno, string | null, string | null]> = [
  ['Mañana', 'M', '#1d4ed8', 'trabajo', '08:00', '17:00'],
  ['Noche', 'N', '#6d28d9', 'trabajo', '17:00', '01:00'],
  ['Franco', 'F', '#15803d', 'franco', null, null],
  ['Cumpleaños', 'C', '#be185d', 'licencia', null, null],
  ['Enfermedad', 'E', '#b91c1c', 'licencia', null, null],
  ['Falta con aviso', 'FA', '#b45309', 'licencia', null, null],
  ['Falta sin aviso', 'FS', '#7f1d1d', 'licencia', null, null],
  ['Vacaciones', 'V', '#0e7490', 'vacaciones', null, null],
];

function crearFichasTurno(): Map<string, FichaTurno & { empresaId: string }> {
  const fichas = new Map<string, FichaTurno & { empresaId: string }>();
  for (const empresaId of ['emp-demo-1', 'emp-demo-2']) {
    FICHAS_INICIALES.forEach(([nombre, sigla, color, tipo, horaDesde, horaHasta], i) => {
      const id = `ficha-${empresaId === 'emp-demo-1' ? '' : '2-'}${sigla.toLowerCase()}`;
      fichas.set(id, { id, empresaId, nombre, sigla, color, tipo, horaDesde, horaHasta, activo: true, orden: i + 1, version: 1 });
    });
  }
  return fichas;
}

/** Inicio y fin de una celda de la planilla (hora de Argentina; si "hasta" ≤ "desde", termina al día siguiente). */
export function horarioFicha(fecha: string, f: Pick<FichaTurno, 'horaDesde' | 'horaHasta'>) {
  if (!f.horaDesde || !f.horaHasta) return { inicio: inicioDia(fecha), fin: inicioDia(sumarDias(fecha, 1)) };
  return { inicio: inicioDia(fecha, f.horaDesde), fin: inicioDia(f.horaHasta <= f.horaDesde ? sumarDias(fecha, 1) : fecha, f.horaHasta) };
}

/** Celdas de ejemplo del mes (fuera de la semana actual y la siguiente, que tienen turnos cargados a mano). */
function celdasDemo(turnos: Map<string, TurnoDemo>, lunes: string) {
  const hoy = diaDe(new Date());
  const primero = `${hoy.slice(0, 8)}01`;
  const fichas = crearFichasTurno();
  for (let d = primero; d.slice(0, 7) === hoy.slice(0, 7); d = sumarDias(d, 1)) {
    if (d >= lunes && d < sumarDias(lunes, 14)) continue;
    const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    const finde = dow === 0 || dow === 6;
    for (const [usuarioId, ficha] of [['usr-tec', finde ? 'f' : 'm'], ['usr-tec2', finde ? 'f' : 'n']] as const) {
      const f = fichas.get(`ficha-${ficha}`)!;
      const id = `celda-${usuarioId}-${d}`;
      turnos.set(id, {
        id, empresaId: 'emp-demo-1', usuarioId, tipo: f.tipo, areaId: null, nota: null, version: 1,
        ...horarioFicha(d, f), fichaId: f.id, fecha: d,
      });
    }
  }
}

/** Turnos de ejemplo en la semana actual y la siguiente (hora de Argentina). */
function crearTurnos(): Map<string, TurnoDemo> {
  const turnos = new Map<string, TurnoDemo>();
  const lunes = lunesDe(diaDe(new Date()));
  let n = 0;
  const turno = (usuarioId: string, tipo: TipoTurno, dia: number, desde: string, dias: number, hasta: string, extra: Partial<TurnoDemo> = {}) => {
    const id = `turno-${++n}`;
    turnos.set(id, {
      id, empresaId: 'emp-demo-1', usuarioId, tipo, areaId: null, nota: null, version: 1,
      inicio: inicioDia(sumarDias(lunes, dia), desde), fin: inicioDia(sumarDias(lunes, dia + dias), hasta), ...extra,
    });
  };
  for (let d = 0; d < 5; d++) {
    turno('usr-tec', 'trabajo', d, '08:00', 0, '16:00');
    turno('usr-tec2', 'trabajo', d, '12:00', 0, '20:00');
  }
  turno('usr-tec', 'guardia_activa', 5, '08:00', 0, '20:00', { areaId: 'area-0', nota: 'Cubre cámaras de todos los locales' });
  turno('usr-tec2', 'franco', 5, '00:00', 2, '00:00');
  turno('usr-tec2', 'guardia_pasiva', 5, '08:00', 2, '08:00', { nota: 'Atiende llamados urgentes' });
  turno('usr-tec', 'vacaciones', 7, '00:00', 5, '00:00');
  // Guardia que cubre "ahora", para ver el cuadro "De guardia ahora".
  const hora = Math.floor(Date.now() / 3600_000) * 3600_000;
  turnos.set('turno-ahora', {
    id: 'turno-ahora', empresaId: 'emp-demo-1', usuarioId: 'usr-coord', tipo: 'guardia_activa', areaId: null,
    nota: 'Coordinación de urgencias', version: 1,
    inicio: new Date(hora - 2 * 3600_000).toISOString(), fin: new Date(hora + 6 * 3600_000).toISOString(),
  });
  celdasDemo(turnos, lunes);
  return turnos;
}

/** Locales, áreas y equipos de ejemplo. */
function crearEstructura() {
  const locales = new Map<string, LocalDemo>();
  const local = (empresaId: string, id: string, nombre: string, extra: Partial<LocalDemo> = {}) =>
    locales.set(id, {
      id, empresaId, nombre, codigo: null, direccion: null, telefono: null, horario: null, lat: null, lng: null,
      radioM: 150, activo: true, ubicacionEstado: 'sin_ubicacion', ubicacionOrigen: null, version: 1,
      marca: null, localidad: null, razonSocial: null, cuit: null, ...extra,
    });
  local('emp-demo-1', 'loc-palermo', 'Palermo Soho', {
    codigo: 'PAL', direccion: 'Honduras 4800, CABA', telefono: '11 4831-0000', horario: 'Lun a dom 8 a 24',
    marca: 'Parrilla Sur', localidad: 'CABA', razonSocial: 'Sur Gastronómica SA', cuit: '30712345671',
    lat: -34.5885, lng: -58.4305, ubicacionEstado: 'validada', ubicacionOrigen: 'panel',
  });
  local('emp-demo-1', 'loc-belgrano', 'Belgrano', {
    codigo: 'BEL', direccion: 'Av. Cabildo 2200, CABA', lat: -34.5627, lng: -58.4565,
    marca: 'Parrilla Sur', localidad: 'CABA', razonSocial: 'Sur Gastronómica SA', cuit: '30712345671',
    ubicacionEstado: 'provisoria', ubicacionOrigen: 'tecnico',
  });
  local('emp-demo-1', 'loc-caballito', 'Caballito', {
    codigo: 'CAB', direccion: 'Av. Rivadavia 5100, CABA', marca: 'Café del Barrio', localidad: 'CABA',
    razonSocial: 'Barrio Norte SRL', cuit: '30709988774',
  });
  local('emp-demo-1', 'loc-recoleta', 'Recoleta Shopping Gastronómico Patio Norte', {
    codigo: 'REC', direccion: 'Vicente López 2050, CABA', lat: -34.5875, lng: -58.3935, radioM: 80,
    ubicacionEstado: 'validada', ubicacionOrigen: 'panel',
  });
  local('emp-demo-2', 'loc-cafe-centro', 'Café Centro', { codigo: 'CEN', direccion: 'Florida 300, CABA' });

  const areas = new Map<string, Area & { empresaId: string }>();
  const colores = ['#0284c7', '#ea580c', '#ca8a04', '#dc2626', '#16a34a'];
  ['Refrigeración', 'Gas', 'Electricidad', 'Cocción', 'Agua y sanitarios'].forEach((nombre, i) => {
    const id = `area-${i}`;
    areas.set(id, { id, empresaId: 'emp-demo-1', nombre, color: colores[i]!, activo: true, version: 1 });
  });
  areas.set('area-cafe', { id: 'area-cafe', empresaId: 'emp-demo-2', nombre: 'Máquinas de café', color: '#7c2d12', activo: true, version: 1 });

  const equipos = new Map<string, EquipoDemo>();
  const contadores = new Map<string, number>();
  const equipo = (empresaId: string, localId: string, areaId: string | null, nombre: string, extra: Partial<EquipoDemo> = {}) => {
    const n = (contadores.get(empresaId) ?? 0) + 1;
    contadores.set(empresaId, n);
    const id = `eq-${empresaId}-${n}`;
    equipos.set(id, {
      id, empresaId, localId, areaId, nombre, codigo: `EQ-${String(n).padStart(6, '0')}`,
      codigoQr: `${id.replace(/[^a-z0-9]/g, '')}${'0'.repeat(32)}`.slice(0, 32),
      tipo: null, marca: null, modelo: null, nroSerie: null, fechaInstalacion: null, garantiaHasta: null,
      ubicacionInterna: null, estado: 'operativo', notas: null, activo: true, version: 1, ...extra,
    });
  };
  equipo('emp-demo-1', 'loc-palermo', 'area-0', 'Cámara frigorífica', {
    tipo: 'Cámara', marca: 'Frío Sur', modelo: 'CF-300', nroSerie: 'FS-2021-0042', fechaInstalacion: '2021-03-15',
    garantiaHasta: '2024-03-15', ubicacionInterna: 'Depósito, fondo',
  });
  equipo('emp-demo-1', 'loc-palermo', 'area-3', 'Horno convector', {
    tipo: 'Horno', marca: 'Rational', modelo: 'iCombi Pro 6-1/1', nroSerie: 'E61SH21031234', ubicacionInterna: 'Cocina caliente',
  });
  equipo('emp-demo-1', 'loc-palermo', 'area-1', 'Freidora doble', { tipo: 'Freidora', marca: 'Morelli', estado: 'con_falla' });
  equipo('emp-demo-1', 'loc-palermo', 'area-0', 'Heladera exhibidora de postres', { tipo: 'Heladera', marca: 'Inelro' });
  equipo('emp-demo-1', 'loc-belgrano', 'area-0', 'Cámara de congelados', { tipo: 'Cámara', marca: 'Frío Sur', modelo: 'CC-200' });
  equipo('emp-demo-1', 'loc-belgrano', 'area-2', 'Tablero eléctrico principal', { tipo: 'Tablero', ubicacionInterna: 'Pasillo de servicio' });
  equipo('emp-demo-1', 'loc-belgrano', 'area-4', 'Termotanque', { tipo: 'Termotanque', marca: 'Rheem', estado: 'fuera_de_servicio' });
  equipo('emp-demo-1', 'loc-caballito', 'area-3', 'Plancha bifera', { tipo: 'Plancha', marca: 'Morelli' });
  equipo('emp-demo-1', 'loc-recoleta', 'area-0', 'Máquina de hielo', { tipo: 'Fabricadora de hielo', marca: 'Scotsman' });
  equipo('emp-demo-1', 'loc-recoleta', null, 'Lavavajillas industrial', { tipo: 'Lavavajillas', marca: 'Winterhalter' });
  equipo('emp-demo-2', 'loc-cafe-centro', 'area-cafe', 'Cafetera espresso 2 grupos', { tipo: 'Cafetera', marca: 'La Marzocco' });

  return { locales, areas, equipos, traslados: [] as Array<Traslado & { equipoId: string }>, contadores };
}

/** Formularios de ejemplo: uno publicado con condiciones, uno en borrador y uno archivado. */
function crearFormularios() {
  const formularios = new Map<string, FormularioDemo>();
  const camara: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_general',
        titulo: 'Estado general',
        campos: [
          { id: 'c_funciona', tipo: 'si_no', etiqueta: '¿El equipo funciona?', obligatorio: true, config: {} },
          {
            id: 'c_falla', tipo: 'texto_largo', etiqueta: 'Describí la falla', obligatorio: true, config: { max_largo: 2000 },
            condicion: { campo: 'c_funciona', operador: 'igual', valor: false, accion: 'mostrar' },
          },
          {
            id: 'c_temp', tipo: 'medicion', etiqueta: 'Temperatura interior', obligatorio: true,
            ayuda: 'Medila con el termómetro de la puerta.', config: { unidad: '°C', min_ok: -2, max_ok: 4, decimales: 1 },
          },
        ],
      },
      {
        id: 's_control',
        titulo: 'Controles',
        campos: [
          {
            id: 'c_check', tipo: 'checklist', etiqueta: 'Revisión', obligatorio: true,
            config: {
              permitir_na: true,
              items: [
                { id: 'o_burletes', texto: 'Burletes de la puerta' },
                { id: 'o_condensador', texto: 'Condensador limpio' },
                { id: 'o_ventilador', texto: 'Ventiladores funcionando' },
              ],
            },
          },
          {
            id: 'c_foto', tipo: 'imagen', etiqueta: 'Foto del problema', obligatorio: false,
            config: { max: 5, origen: ['camara', 'galeria'] },
            condicion: { campo: 'c_check', operador: 'fuera_de_rango', accion: 'obligar' },
          },
          { id: 'c_obs', tipo: 'texto_corto', etiqueta: 'Observaciones', obligatorio: false, config: { max_largo: 200 } },
        ],
      },
    ],
  };
  const visita: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_visita',
        titulo: 'Visita',
        campos: [
          {
            id: 'c_tipo', tipo: 'opcion_unica', etiqueta: 'Tipo de trabajo', obligatorio: true,
            config: { opciones: [{ id: 'o_rep', texto: 'Reparación' }, { id: 'o_aj', texto: 'Ajuste' }, { id: 'o_cambio', texto: 'Cambio de pieza' }] },
          },
          { id: 'c_horas', tipo: 'numero', etiqueta: 'Horas trabajadas', obligatorio: false, config: { min: 0, max: 24, decimales: 1 } },
          { id: 'c_firma', tipo: 'firma', etiqueta: 'Firma del encargado', obligatorio: true, config: {} },
        ],
      },
    ],
  };
  const termo: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_termo',
        titulo: 'Revisión',
        campos: [
          { id: 'c_piloto', tipo: 'si_no', etiqueta: '¿Enciende el piloto?', obligatorio: true, config: {} },
          {
            id: 'c_agua', tipo: 'medicion', etiqueta: 'Temperatura del agua', obligatorio: true,
            config: { unidad: '°C', min_ok: 50, max_ok: 65, decimales: 0 },
          },
          {
            id: 'c_seguridad', tipo: 'checklist', etiqueta: 'Seguridad', obligatorio: true,
            config: {
              permitir_na: false,
              items: [
                { id: 'o_valvula', texto: 'Válvula de seguridad' },
                { id: 'o_gas', texto: 'Sin pérdidas de gas' },
                { id: 'o_ventilacion', texto: 'Ventilación libre' },
              ],
            },
          },
          {
            id: 'c_tareas_termo', tipo: 'tareas_hechas', etiqueta: 'Tareas de limpieza', obligatorio: false,
            config: {
              items: [
                { id: 'o_purgar', texto: 'Purgar el tanque' },
                { id: 'o_quemador', texto: 'Limpiar el quemador' },
                { id: 'o_ordenar', texto: 'Dejar el sector limpio' },
              ],
            },
          },
          { id: 'c_obs_termo', tipo: 'texto_largo', etiqueta: 'Observaciones', obligatorio: false, config: { max_largo: 1000 } },
        ],
      },
    ],
  };
  // ADR 114: recorrida del local con tareas que se vuelven tickets y equipos fuera de servicio.
  const recorrida: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_salon',
        titulo: 'Salón',
        campos: [
          {
            id: 'c_salon', tipo: 'checklist', etiqueta: 'Estado del salón', obligatorio: true,
            config: { permitir_na: true, items: [{ id: 'o_pintura', texto: 'Pintura' }, { id: 'o_mesas', texto: 'Mesas y sillas' }] },
          },
        ],
      },
      {
        id: 's_equipos',
        titulo: 'Equipos fuera de servicio',
        campos: [
          { id: 'c_hay_fs', tipo: 'si_no', etiqueta: '¿Hay algún equipo fuera de servicio?', obligatorio: true, config: {} },
          {
            id: 'c_equipos_fs', tipo: 'equipos_local', etiqueta: '¿Cuáles?', obligatorio: true,
            condicion: { campo: 'c_hay_fs', operador: 'igual', valor: true, accion: 'mostrar' },
            config: { crear_tickets: true, marcar_fuera_de_servicio: true },
          },
        ],
      },
      {
        id: 's_cierre',
        titulo: 'Cierre',
        campos: [{ id: 'c_tareas', tipo: 'tareas', etiqueta: 'Trabajos a programar', obligatorio: false, config: { max: 20 } }],
      },
    ],
  };
  const vacio: DefinicionFormulario = { version_esquema: 1, secciones: [{ id: 's_1', titulo: 'Sección 1', campos: [] }] };
  const base = (id: string, empresaId: string, nombre: string, extra: Partial<FormularioDemo>): FormularioDemo => ({
    id, empresaId, nombre, descripcion: null, areaId: null, uso: 'general', tiposEquipo: [], estado: 'borrador', versionPublicada: null,
    cambiosSinPublicar: true, actualizadoEn: '2026-11-20T12:00:00.000Z', version: 1, borrador: vacio, versiones: [], ...extra,
  });
  formularios.set('frm-camara', base('frm-camara', 'emp-demo-1', 'Control de cámara frigorífica', {
    descripcion: 'Control mensual de temperatura y estado.', areaId: 'area-0', uso: 'equipo', tiposEquipo: ['Cámara', 'Heladera'],
    estado: 'publicado', versionPublicada: 1,
    cambiosSinPublicar: false, borrador: camara, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-11-20T12:00:00.000Z', definicion: structuredClone(camara) }],
  }));
  formularios.set('frm-visita', base('frm-visita', 'emp-demo-1', 'Visita correctiva', {
    descripcion: 'Registro de una reparación.', borrador: visita,
  }));
  formularios.set('frm-termo', base('frm-termo', 'emp-demo-1', 'Revisión de termotanque', {
    descripcion: 'Control de encendido, temperatura y seguridad.', areaId: 'area-4', uso: 'equipo', tiposEquipo: ['Termotanque'],
    estado: 'publicado', versionPublicada: 1,
    cambiosSinPublicar: false, borrador: termo, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-11-22T12:00:00.000Z', definicion: structuredClone(termo) }],
  }));
  formularios.set('frm-viejo', base('frm-viejo', 'emp-demo-1', 'Checklist de apertura (anterior)', {
    uso: 'local', estado: 'archivado', versionPublicada: 1, cambiosSinPublicar: false, borrador: visita,
    versiones: [{ numero: 1, publicadaEn: '2026-06-01T12:00:00.000Z', definicion: structuredClone(visita) }],
  }));
  formularios.set('frm-recorrida', base('frm-recorrida', 'emp-demo-1', 'Recorrida general del local', {
    descripcion: 'Recorrida del supervisor: tareas a programar y equipos fuera de servicio.', uso: 'local',
    estado: 'publicado', versionPublicada: 1, cambiosSinPublicar: false, borrador: recorrida, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-12-18T12:00:00.000Z', definicion: structuredClone(recorrida) }],
  }));
  formularios.set('frm-cafe', base('frm-cafe', 'emp-demo-2', 'Limpieza de cafetera', { borrador: vacio }));
  return formularios;
}

/** Órdenes de trabajo de ejemplo en distintos estados. */
function crearOrdenes() {
  const ordenes = new Map<string, OrdenDemo>();
  let n = 0;
  const orden = (
    id: string,
    empresaId: string,
    localId: string,
    titulo: string,
    extra: Partial<OrdenDemo> & { pasos?: Array<[EstadoOrden, string | null]> } = {},
  ) => {
    const { pasos = [], ...resto } = extra;
    n += 1;
    const creadoEn = `2026-11-${String(10 + n).padStart(2, '0')}T12:00:00.000Z`;
    const historial: PasoHistorialOrden[] = [{ id: `${id}-h0`, fecha: creadoEn, de: null, a: 'nueva', motivo: null, por: 'Carlos Coordinador' }];
    let anterior: EstadoOrden = 'nueva';
    pasos.forEach(([a, motivo], i) => {
      const delTecnico = a === 'en_curso' || a === 'pausada' || a === 'finalizada';
      historial.push({
        id: `${id}-h${i + 1}`, fecha: creadoEn, de: anterior, a, motivo, por: a === 'validada' || a === 'asignada' ? 'Carlos Coordinador' : 'Tomás Técnico',
        // Sello de ubicación de la app (ADR 060): en el local, salvo una pausa lejos para ver el aviso.
        ubicacion: delTecnico
          ? { lat: -34.5889, lng: -58.4305, precisionM: 12, distanciaLocalM: a === 'pausada' ? 640 : 15 + i }
          : null,
        // Sin señal (ADR 062): la finalización se hizo media hora antes de llegar.
        horaCelular: a === 'finalizada' ? new Date(Date.parse(creadoEn) - 30 * 60_000).toISOString() : null,
      });
      anterior = a;
    });
    ordenes.set(id, {
      id, empresaId, localId, titulo, numero: empresaId === 'emp-demo-1' ? n : 1, tipo: 'correctiva', descripcion: null,
      prioridad: 'media', atencion: 'programada', areaId: null, programadaPara: null, venceEn: null, estado: anterior, creadoEn, version: 1,
      equipos: [], formularios: [], asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
      historial, comentarios: [], ...resto,
    });
  };
  const tec = [{ id: 'usr-tec', principal: true }];
  // Fechas de la semana actual, para que la agenda siempre tenga trabajo.
  const lunes = lunesDe(diaDe(new Date()));
  const el = (dia: number, hora: string) => inicioDia(sumarDias(lunes, dia), hora);
  orden('ot-1', 'emp-demo-1', 'loc-palermo', 'Freidora no calienta', {
    prioridad: 'alta', areaId: 'area-1', equipos: ['eq-emp-demo-1-3'], asignados: tec,
    descripcion: 'El encargado avisa que la cuba derecha no llega a temperatura.',
    programadaPara: el(1, '10:00'), venceEn: el(2, '18:00'), pasos: [['asignada', null]],
  });
  orden('ot-2', 'emp-demo-1', 'loc-belgrano', 'Termotanque sin agua caliente', {
    prioridad: 'urgente', areaId: 'area-4', equipos: ['eq-emp-demo-1-7'], formularios: [{ id: 'frm-termo', version: 1 }], asignados: tec,
    programadaPara: el(0, '09:00'), iniciadaEn: '2026-12-04T14:00:00.000Z', pasos: [['asignada', null], ['en_curso', null]],
  });
  orden('ot-3', 'emp-demo-1', 'loc-palermo', 'Cámara con temperatura alta', {
    areaId: 'area-0', equipos: ['eq-emp-demo-1-1'], formularios: [{ id: 'frm-camara', version: 1 }], asignados: tec,
    iniciadaEn: '2026-12-03T14:00:00.000Z', finalizadaEn: '2026-12-03T16:30:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['pausada', 'Falta el burlete'], ['en_curso', null], ['finalizada', null]],
    comentarios: [{ id: 'c-1', fecha: '2026-12-03T16:30:00.000Z', texto: 'Cambié el burlete de la puerta.', interno: false, por: 'Tomás Técnico' }],
  });
  orden('ot-4', 'emp-demo-1', 'loc-recoleta', 'Revisar pérdida del lavavajillas', {
    prioridad: 'baja', equipos: ['eq-emp-demo-1-10'], programadaPara: el(3, '15:00'),
  });
  orden('ot-5', 'emp-demo-1', 'loc-caballito', 'Plancha con encendido intermitente', {
    areaId: 'area-3', equipos: ['eq-emp-demo-1-8'], asignados: [{ id: 'usr-tec2', principal: true }],
    iniciadaEn: '2026-11-20T14:00:00.000Z', finalizadaEn: '2026-11-20T15:00:00.000Z', validadaEn: '2026-11-21T12:00:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null], ['validada', null]],
  });
  orden('ot-6', 'emp-demo-1', 'loc-belgrano', 'Cambiar térmica del tablero', {
    prioridad: 'alta', areaId: 'area-2', equipos: ['eq-emp-demo-1-6'], asignados: [{ id: 'usr-tec2', principal: true }],
    iniciadaEn: '2026-12-02T14:00:00.000Z', finalizadaEn: '2026-12-02T15:10:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null]],
  });
  // Preventivas pasadas, para que el tablero muestre cumplimiento y una OT vencida.
  const hoy = diaDe(new Date());
  orden('ot-7', 'emp-demo-1', 'loc-recoleta', 'Control de matafuegos', {
    tipo: 'preventiva', areaId: 'area-2', asignados: [{ id: 'usr-tec2', principal: true }],
    programadaPara: inicioDia(sumarDias(hoy, -30), '09:00'), venceEn: inicioDia(sumarDias(hoy, -27), '18:00'),
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null], ['validada', null]],
  });
  orden('ot-8', 'emp-demo-1', 'loc-caballito', 'Limpieza de desagües', {
    tipo: 'preventiva', areaId: 'area-4', asignados: [{ id: 'usr-tec2', principal: true }],
    programadaPara: inicioDia(sumarDias(hoy, -10), '09:00'), venceEn: inicioDia(sumarDias(hoy, -7), '18:00'),
    pasos: [['asignada', null]],
    proveedores: [
      { id: 'op-2', proveedorId: 'prov-destapes', nombre: 'Destapes del Sur', motivo: 'Hace falta la máquina', desde: `${sumarDias(hoy, -2)}T13:00:00.000Z`, hasta: null },
      { id: 'op-1', proveedorId: 'prov-gas', nombre: 'Rubén Paz Gasista', motivo: null, desde: `${sumarDias(hoy, -4)}T13:00:00.000Z`, hasta: `${sumarDias(hoy, -2)}T13:00:00.000Z` },
    ],
  });
  // Correctiva que salió de un ticket del local y espera la conformidad del encargado.
  orden('ot-9', 'emp-demo-1', 'loc-palermo', 'Puerta de la cámara no cierra', {
    areaId: 'area-0', equipos: ['eq-emp-demo-1-1'], asignados: tec,
    iniciadaEn: '2026-12-04T13:00:00.000Z', finalizadaEn: '2026-12-04T14:20:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null]],
    comentarios: [{ id: 'c-9', fecha: '2026-12-04T14:20:00.000Z', texto: 'Ajusté las bisagras y cambié el pestillo.', interno: false, por: 'Tomás Técnico' }],
  });
  // Recorrida del supervisor en curso (ADR 114): tareas y equipos fuera de servicio que se vuelven tickets al enviar.
  orden('ot-recorrida', 'emp-demo-1', 'loc-palermo', 'Recorrida: Palermo', {
    tipo: 'preventiva', descripcion: 'Recorrida general del local.', formularios: [{ id: 'frm-recorrida', version: 1 }],
    asignados: [{ id: 'usr-sup', principal: true }], iniciadaEn: '2026-12-05T13:00:00.000Z', pasos: [['en_curso', 'Recorrida iniciada por quien la hace.']],
    origen: 'recorrida', creadoPor: 'usr-sup',
  });
  // Preventivo de Palermo programado en los próximos días: el portal del local lo muestra en Próximas visitas (ADR 128).
  orden('ot-10', 'emp-demo-1', 'loc-palermo', 'Limpieza de campana y filtros', {
    tipo: 'preventiva', areaId: 'area-3', asignados: tec, origen: 'plan',
    // Dentro de esta semana (la agenda de la semana siguiente queda vacía para su prueba).
    programadaPara: inicioDia([sumarDias(hoy, 3), sumarDias(lunes, 6)].sort()[0]!, '09:00'), venceEn: inicioDia(sumarDias(hoy, 6), '18:00'),
    pasos: [['asignada', null]],
  });
  orden('ot-cafe', 'emp-demo-2', 'loc-cafe-centro', 'Descalcificar cafetera', { equipos: ['eq-emp-demo-2-1'] });
  // Las fechas de arriba se escribieron el 07/12/2026: se corren hasta hoy, para que los reportes de 30 días no queden vacíos.
  const corrimiento = Math.max(0, Date.parse(hoy) - Date.parse('2026-12-07'));
  const correr = <T extends string | null | undefined>(f: T) => (f ? new Date(Date.parse(f) + corrimiento).toISOString() : f) as T;
  for (const o of ordenes.values()) {
    for (const campo of ['creadoEn', 'iniciadaEn', 'finalizadaEn', 'validadaEn'] as const) o[campo] = correr(o[campo]) as string;
    for (const h of o.historial) Object.assign(h, { fecha: correr(h.fecha), horaCelular: correr(h.horaCelular) });
    for (const c of o.comentarios) c.fecha = correr(c.fecha);
  }
  return ordenes;
}

/** Proveedores (ADR 164): uno habilitado para el supervisor regional, uno solo de coordinación y uno que ya no se usa. */
const crearProveedores = (): EstadoDemo['proveedores'] => [
  { id: 'prov-destapes', empresaId: 'emp-demo-1', nombre: 'Destapes del Sur', telefono: '11 5555-0303', notas: 'Atiende las 24 horas.', especialidades: ['area-4'], paraSupervisor: true, activo: true, version: 1 },
  { id: 'prov-frio', empresaId: 'emp-demo-1', nombre: 'Frío Norte Service', telefono: '11 5555-0404', notas: null, especialidades: ['area-0', 'area-2'], paraSupervisor: false, activo: true, version: 1 },
  { id: 'prov-gas', empresaId: 'emp-demo-1', nombre: 'Rubén Paz Gasista', telefono: '11 5555-0505', notas: null, especialidades: ['area-1'], paraSupervisor: false, activo: false, version: 1 },
];

/** Planes preventivos de ejemplo, con fechas relativas a hoy (así "Generar" siempre crea una OT). */
function crearPlanes() {
  const hoy = diaDe(new Date());
  const planes = new Map<string, PlanDemo>();
  const plan = (id: string, datos: Partial<DatosPlan> & Pick<DatosPlan, 'titulo' | 'localId' | 'frecuencia' | 'fechaInicio'>) =>
    planes.set(id, {
      id, empresaId: 'emp-demo-1', descripcion: null, equipoId: null, areaId: null, formularioId: null, prioridad: 'media',
      cada: 1, hora: '09:00', anticipacionDias: 7, toleranciaDias: 3, desdeRealizada: false, activo: true, generadas: 0, version: 1, ...datos,
    });
  plan('plan-campana', {
    titulo: 'Limpieza de campana y filtros', localId: 'loc-palermo', areaId: 'area-3', frecuencia: 'mensual',
    fechaInicio: sumarDias(hoy, 3), descripcion: 'Desengrasar campana y cambiar filtros.',
  });
  plan('plan-camara', {
    titulo: 'Control mensual de cámara', localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-1', areaId: 'area-0',
    formularioId: 'frm-camara', frecuencia: 'mensual', fechaInicio: sumarDias(hoy, 20), prioridad: 'alta',
  });
  plan('plan-termo', {
    titulo: 'Revisión de termotanque', localId: 'loc-belgrano', equipoId: 'eq-emp-demo-1-7', areaId: 'area-4',
    formularioId: 'frm-termo', frecuencia: 'trimestral', fechaInicio: sumarDias(hoy, 45), hora: '08:00',
  });
  plan('plan-hielo', {
    titulo: 'Limpieza de máquina de hielo', localId: 'loc-recoleta', equipoId: 'eq-emp-demo-1-9', areaId: 'area-0',
    frecuencia: 'semanal', cada: 2, fechaInicio: sumarDias(hoy, 1), activo: false,
  });
  return planes;
}

/** Stock de ejemplo: un artículo bajo el mínimo y uno sin stock, para ver las alertas. */
function crearStock() {
  const articulos = new Map<string, ArticuloDemo>();
  const depositos = new Map<string, DepositoDemo>();
  const movimientos: MovimientoDemo[] = [];
  const art = (id: string, codigo: string, nombre: string, datos: Partial<ArticuloDemo> = {}) =>
    articulos.set(id, {
      id, empresaId: 'emp-demo-1', codigo, nombre, categoria: 'repuesto', unidad: 'u', marca: null, descripcion: null,
      stockMinimo: 0, reposicionDias: null, activo: true, version: 1, fotoId: null, ...datos,
    });
  art('art-burlete', 'BUR-01', 'Burlete de cámara', { unidad: 'm', stockMinimo: 5, fotoId: 'foto-art-burlete' });
  art('art-filtro', 'FIL-CAM', 'Filtro de campana', { stockMinimo: 4, marca: 'Franke' });
  art('art-termica', 'TER-16', 'Térmica 16 A', { stockMinimo: 2, marca: 'Schneider' });
  art('art-guantes', 'GUA-NIT', 'Guantes de nitrilo', { categoria: 'epp', unidad: 'caja', stockMinimo: 3, reposicionDias: 30, fotoId: 'foto-art-guantes' });
  art('art-botines', 'BOT-SEG', 'Botines de seguridad', { categoria: 'epp', unidad: 'par', stockMinimo: 2, reposicionDias: 180 });
  art('art-desengrasante', 'DES-5L', 'Desengrasante 5 L', { categoria: 'insumo', stockMinimo: 2 });
  depositos.set('dep-central', { id: 'dep-central', empresaId: 'emp-demo-1', nombre: 'Pañol central', tipo: 'central', tecnicoId: null, sitioId: null, activo: true, version: 1 });
  depositos.set('dep-taller', { id: 'dep-taller', empresaId: 'emp-demo-1', nombre: 'Taller Barracas', tipo: 'secundario', tecnicoId: null, sitioId: 'sit-taller', activo: true, version: 1 });
  depositos.set('dep-tomas', { id: 'dep-tomas', empresaId: 'emp-demo-1', nombre: 'Camioneta de Tomás', tipo: 'movil_tecnico', tecnicoId: 'usr-tec', sitioId: null, activo: true, version: 1 });
  // El sitio Depósito Avellaneda tiene su depósito de stock (ADR 107).
  depositos.set('dep-avellaneda', { id: 'dep-avellaneda', empresaId: 'emp-demo-1', nombre: 'Depósito Avellaneda', tipo: 'secundario', tecnicoId: null, sitioId: 'sit-deposito', activo: true, version: 1 });
  let n = 0;
  const mov = (articuloId: string, depositoId: string, tipo: MovimientoDemo['tipo'], cantidad: number, motivo: string | null, grupoId = `g-${n + 1}`, otId: string | null = null) => {
    n += 1;
    movimientos.push({
      id: `mov-${n}`, grupoId, empresaId: 'emp-demo-1', articuloId, depositoId, tipo, cantidad, motivo, otId,
      registradoPor: 'usr-admin', creadoEn: `2026-11-${String(10 + n).padStart(2, '0')}T13:00:00.000Z`,
    });
  };
  mov('art-burlete', 'dep-central', 'ingreso', 20, 'Compra');
  mov('art-filtro', 'dep-central', 'ingreso', 6, 'Compra');
  mov('art-guantes', 'dep-central', 'ingreso', 10, 'Compra');
  mov('art-desengrasante', 'dep-central', 'ingreso', 8, 'Compra');
  mov('art-filtro', 'dep-central', 'egreso', -4, 'Cambio de filtros en Palermo');
  mov('art-burlete', 'dep-central', 'transferencia_salida', -6, 'Para la camioneta', 'g-trf');
  mov('art-burlete', 'dep-tomas', 'transferencia_entrada', 6, 'Para la camioneta', 'g-trf');
  // Repuesto usado en una OT (ADR 076): el burlete que cambió Tomás en la cámara de Palermo.
  mov('art-burlete', 'dep-central', 'egreso', -2, 'Burlete de la puerta', 'g-ot3', 'ot-3');
  return { articulos, depositos, movimientos };
}

/** Lista inicial de tipos de equipo, como privado.tipos_equipo_iniciales() (ADR 111). */
const TIPOS_EQUIPO_INICIALES = [
  'Aire acondicionado', 'Anafe', 'Bomba de agua', 'Cafetera', 'Cámara frigorífica', 'Campana', 'Exhibidora',
  'Fabricadora de hielo', 'Freezer', 'Freidora', 'Grupo electrógeno', 'Heladera', 'Horno', 'Lavavajillas',
  'Matafuego', 'Plancha', 'Tablero eléctrico', 'Termotanque',
];

/** Tipos de la empresa: la primera vez se arman con los ya usados en equipos y formularios y la lista inicial. */
function tiposDeEmpresa(empresaId: string) {
  const e = estado();
  let lista = [...e.tiposEquipo.values()].filter((t) => t.empresaId === empresaId);
  if (lista.length === 0) {
    const usados = [
      ...[...e.equipos.values()].filter((q) => q.empresaId === empresaId).map((q) => q.tipo ?? ''),
      ...[...e.formularios.values()].filter((f) => f.empresaId === empresaId).flatMap((f) => f.tiposEquipo ?? []),
      ...TIPOS_EQUIPO_INICIALES,
    ];
    for (const n of usados.map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
      if (lista.some((t) => t.nombre.toLowerCase() === n.toLowerCase())) continue;
      const t = { id: `tipo-${crypto.randomUUID()}`, empresaId, nombre: n, activo: true, version: 1 };
      e.tiposEquipo.set(t.id, t);
      lista = [...lista, t];
    }
  }
  return lista;
}

/** Como privado.nombre_tipo_equipo(): el nombre de la lista (tipo activo) o null. */
const nombreTipoEquipo = (empresaId: string, tipo: string) =>
  tiposDeEmpresa(empresaId).find((t) => t.activo && t.nombre.toLowerCase() === tipo.trim().toLowerCase())?.nombre ?? null;

const saldoDemo = (articuloId: string, depositoId?: string) =>
  estado().movimientos
    .filter((m) => m.articuloId === articuloId && (!depositoId || m.depositoId === depositoId))
    .reduce((t, m) => Math.round((t + m.cantidad) * 100) / 100, 0);

/** Documentos de ejemplo: uno vencido, uno por vencer y otros vigentes o sin vencimiento. */
function crearDocumentos() {
  const hoy = diaDe(new Date());
  const docs = new Map<string, DocumentoDemo>();
  const doc = (id: string, empresaId: string, datos: Partial<DatosDocumento> & Pick<DatosDocumento, 'nombre' | 'categoria'>) =>
    docs.set(id, {
      id, empresaId, localId: null, equipoId: null, vehiculoId: null, numero: null, emitidoEn: null, venceEn: null, avisoDias: 30,
      enlace: null, notas: null, activo: true, actualizadoEn: '2026-11-15T12:00:00.000Z', version: 1, ...datos,
    });
  doc('doc-seguro', 'emp-demo-1', {
    nombre: 'Seguro de responsabilidad civil', categoria: 'seguro', numero: 'RC-558120',
    emitidoEn: sumarDias(hoy, -245), venceEn: sumarDias(hoy, 120),
  });
  doc('doc-hab-palermo', 'emp-demo-1', {
    nombre: 'Habilitación municipal', categoria: 'habilitacion', localId: 'loc-palermo', numero: 'HAB-2231/22',
    venceEn: sumarDias(hoy, 12), notas: 'Pedir turno en la comuna con un mes de anticipación.',
  });
  doc('doc-fumigacion-belgrano', 'emp-demo-1', {
    nombre: 'Certificado de fumigación', categoria: 'certificado', localId: 'loc-belgrano',
    emitidoEn: sumarDias(hoy, -33), venceEn: sumarDias(hoy, -3), avisoDias: 7,
  });
  doc('doc-manual-termo', 'emp-demo-1', {
    nombre: 'Manual del termotanque', categoria: 'manual', localId: 'loc-belgrano', equipoId: 'eq-emp-demo-1-7',
    enlace: 'https://example.com/manuales/termotanque.pdf',
  });
  doc('doc-matafuegos-recoleta', 'emp-demo-1', {
    nombre: 'Carga de matafuegos', categoria: 'certificado', localId: 'loc-recoleta', venceEn: sumarDias(hoy, 200),
  });
  doc('doc-veh-cedula', 'emp-demo-1', { nombre: 'Cédula verde', categoria: 'cedula_verde', vehiculoId: 'veh-1', numero: 'AB123CD' });
  doc('doc-veh-seguro', 'emp-demo-1', {
    nombre: 'Seguro del vehículo', categoria: 'seguro', vehiculoId: 'veh-1', numero: 'POL-778120', emitidoEn: sumarDias(hoy, -100), venceEn: sumarDias(hoy, 265),
  });
  doc('doc-cafe', 'emp-demo-2', { nombre: 'Habilitación del café', categoria: 'habilitacion', localId: 'loc-cafe-centro' });
  return docs;
}

/** PDF mínimo de una página con un texto, para los archivos de ejemplo. */
function pdfDemo(texto: string): Uint8Array {
  const contenido = `BT /F1 18 Tf 60 760 Td (${texto}) Tj ET`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objetos.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

/** PNG de ejemplo: un rectángulo de color con una franja más clara (para logos e imágenes demo). */
function pngDemo(ancho: number, alto: number, [r, g, b]: [number, number, number]): Uint8Array {
  const crc = (datos: Uint8Array) => {
    let c = ~0;
    for (const x of datos) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const bloque = (tipo: string, datos: Uint8Array) => {
    const b = new Uint8Array(12 + datos.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, datos.length);
    b.set(new TextEncoder().encode(tipo), 4);
    b.set(datos, 8);
    v.setUint32(8 + datos.length, crc(b.subarray(4, 8 + datos.length)));
    return b;
  };
  const cab = new Uint8Array(13);
  const vc = new DataView(cab.buffer);
  vc.setUint32(0, ancho);
  vc.setUint32(4, alto);
  cab.set([8, 2, 0, 0, 0], 8);
  const filas = new Uint8Array(alto * (1 + ancho * 3));
  for (let y = 0; y < alto; y++) {
    const claro = y > alto * 0.4 && y < alto * 0.6;
    for (let x = 0; x < ancho; x++) {
      const i = y * (1 + ancho * 3) + 1 + x * 3;
      filas.set(claro ? [255, 255, 255] : [r, g, b], i);
    }
  }
  const partes = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque('IHDR', cab),
    bloque('IDAT', new Uint8Array(deflateSync(filas))),
    bloque('IEND', new Uint8Array()),
  ];
  const total = new Uint8Array(partes.reduce((t, p) => t + p.length, 0));
  let o = 0;
  for (const p of partes) {
    total.set(p, o);
    o += p.length;
  }
  return total;
}

/** Logo de la empresa demo e imagen de Palermo; los demás locales y la otra empresa sin imagen. */
function crearImagenes() {
  return new Map([
    ['empresa:emp-demo-1', { datos: pngDemo(96, 48, [113, 75, 103]), mime: 'image/png', version: 1 }],
    ['local:loc-palermo', { datos: pngDemo(240, 140, [47, 122, 59]), mime: 'image/png', version: 1 }],
  ]);
}

/** Archivos de ejemplo: la habilitación con dos versiones y el seguro con una; los demás sin archivo. */
function crearArchivos() {
  const archivos = new Map<string, ArchivoDemo>();
  const arch = (id: string, entidadId: string, nombre: string, texto: string, creadoEn: string) => {
    const datos = pdfDemo(texto);
    archivos.set(id, {
      id, empresaId: 'emp-demo-1', entidad: 'documento', entidadId, nombre, tipoMime: 'application/pdf', datos,
      sha256: createHash('sha256').update(datos).digest('hex'), subidoPor: 'usr-admin', creadoEn,
    });
  };
  arch('arch-hab-2025', 'doc-hab-palermo', 'habilitacion-2025.pdf', 'Habilitación municipal 2025', '2025-11-20T13:00:00.000Z');
  arch('arch-hab-2026', 'doc-hab-palermo', 'habilitacion-2026.pdf', 'Habilitación municipal 2026', '2026-11-18T14:30:00.000Z');
  arch('arch-veh-cedula', 'doc-veh-cedula', 'cedula-verde.pdf', 'Cédula verde AB123CD', '2026-12-01T12:00:00.000Z');
  arch('arch-seguro', 'doc-seguro', 'poliza-rc.pdf', 'Póliza de responsabilidad civil', '2026-04-02T12:00:00.000Z');
  // Fotos de las auditorías de herramientas de ejemplo (ADR 041).
  const foto = (id: string, itemId: string, tecnicoId: string, color: [number, number, number], horas: number) => {
    const datos = pngDemo(320, 240, color);
    archivos.set(id, {
      id, empresaId: 'emp-demo-1', entidad: 'auditoria_item', entidadId: itemId, nombre: `${id}.png`, tipoMime: 'image/png', datos,
      sha256: createHash('sha256').update(datos).digest('hex'), subidoPor: tecnicoId,
      creadoEn: new Date(Date.now() - horas * 3600_000).toISOString(),
    });
  };
  foto('foto-ini-dest', 'it-ini-dest', 'usr-tec2', [180, 60, 40], 230);
  foto('foto-ini-mult', 'it-ini-mult', 'usr-tec2', [230, 170, 20], 230);
  foto('foto-ini-esc', 'it-ini-esc', 'usr-tec', [120, 120, 130], 228);
  foto('foto-ctl-mano', 'it-ctl-mano', 'usr-tec', [40, 90, 160], 3);
  foto('foto-ctl-pinza', 'it-ctl-pinza', 'usr-tec2', [200, 120, 20], 2);
  foto('foto-ctl-dest', 'it-ctl-dest', 'usr-tec2', [150, 50, 35], 2);
  foto('foto-ctl-lint', 'it-ctl-lint', 'usr-tec2', [30, 30, 30], 2);
  // Fotos y archivos de tickets y OTs (ADR 043): la pérdida de la bacha, y el termotanque con foto y presupuesto.
  const adjunto = (id: string, entidad: 'ticket' | 'orden' | 'articulo', entidadId: string, nombre: string, quien: string, horas: number, color?: [number, number, number]) => {
    const datos = color ? pngDemo(320, 240, color) : pdfDemo(nombre);
    archivos.set(id, {
      id, empresaId: 'emp-demo-1', entidad, entidadId, nombre, tipoMime: color ? 'image/png' : 'application/pdf', datos,
      sha256: createHash('sha256').update(datos).digest('hex'), subidoPor: quien,
      creadoEn: new Date(Date.now() - horas * 3600_000).toISOString(),
    });
  };
  // Foto de referencia de un artículo (ADR 163).
  adjunto('foto-art-burlete', 'articulo', 'art-burlete', 'burlete.png', 'usr-admin', 400, [90, 95, 105]);
  adjunto('foto-art-guantes', 'articulo', 'art-guantes', 'guantes.png', 'usr-admin', 400, [60, 120, 170]);
  adjunto('foto-tk1-bacha', 'ticket', 'tk-1', 'bacha-cocina.png', 'usr-enc', 2.5, [70, 110, 150]);
  adjunto('foto-ot2-termo', 'orden', 'ot-2', 'termotanque.png', 'usr-tec', 20, [160, 90, 60]);
  adjunto('arch-ot2-presupuesto', 'orden', 'ot-2', 'presupuesto-valvula.pdf', 'usr-tec', 19);
  return archivos;
}

/** Como privado.puede_ver_entidad / puede_subir_entidad de la base. */
async function puedeArchivoEn(empresaId: string, entidad: EntidadArchivo, entidadId: string, accion: 'ver' | 'subir') {
  if (entidad === 'auditoria_item') {
    const i = estado().itemsAud.get(entidadId);
    const r = i ? estado().respuestasAud.get(i.respuestaId) : undefined;
    const u = await usuarioActual();
    if (!i || !r || !u || i.empresaId !== empresaId) return false;
    if (accion === 'subir') return r.tecnicoId === u.usuarioId && r.estado === 'pendiente';
    if (r.tecnicoId === u.usuarioId || i.prestadaA === u.usuarioId || (await gestionaAuditoriasDemo(empresaId))) return true;
    // Si es la foto de una herramienta, la ve quien ve la herramienta (ADR 163).
    const h = [...estado().herramientas.values()].find((x) => x.fotoId && estado().archivos.get(x.fotoId)?.entidadId === i.id);
    return !!h && (await repositorioDemo.herramienta(empresaId, h.id)) !== null;
  }
  // Ticket u OT: quien los ve, los sube (como privado.puede_ver_ticket / puede_en_ot).
  if (entidad === 'ticket') return (await repositorioDemo.ticket(empresaId, entidadId)) !== null;
  if (entidad === 'orden') return (await repositorioDemo.orden(empresaId, entidadId)) !== null;
  // Solicitud (ADR 096): quien la ve, sube fotos (como privado.puede_ver_solicitud).
  if (entidad === 'solicitud') return (await repositorioDemo.solicitud(empresaId, entidadId)) !== null;
  // Foto de la ficha (ADR 163): la carga quien administra; la ve quien ve el stock o puede pedir, o quien ve la herramienta.
  if (entidad === 'articulo') {
    if (estado().articulos.get(entidadId)?.empresaId !== empresaId) return false;
    if (await puedeEn(empresaId, 'articulos.administrar')) return true;
    if (accion === 'subir') return false;
    const p = await permisosDe(empresaId);
    return !!p['stock.ver'] || !!p['solicitudes.crear'] || !!p['solicitudes.ver'];
  }
  if (entidad === 'herramienta') {
    if (accion === 'subir') return estado().herramientas.get(entidadId)?.empresaId === empresaId && (await puedeEn(empresaId, 'herramientas.administrar'));
    return (await repositorioDemo.herramienta(empresaId, entidadId)) !== null;
  }
  if (entidad !== 'documento') return false;
  const d = estado().documentos.get(entidadId);
  if (!d || d.empresaId !== empresaId) return false;
  return (await puedeEn(empresaId, 'documentos.administrar')) || (await puedeEn(empresaId, accion === 'ver' ? 'documentos.ver' : 'documentos.subir', d.localId));
}

function aDocumento(d: DocumentoDemo): Documento {
  const { empresaId: _e, ...resto } = d;
  const e = estado();
  return {
    ...resto,
    localNombre: d.localId ? e.locales.get(d.localId)?.nombre ?? null : null,
    equipoNombre: d.equipoId ? e.equipos.get(d.equipoId)?.nombre ?? null : null,
    vehiculoNombre: d.vehiculoId ? e.vehiculos.find((v) => v.id === d.vehiculoId)?.nombre ?? null : null,
  };
}

/** Como la política documentos_ver: alcance de empresa ve todo; de locales, solo los de sus locales. */
async function puedeVerDocumento(d: DocumentoDemo) {
  return (await puedeEn(d.empresaId, 'documentos.administrar')) || (await puedeEn(d.empresaId, 'documentos.ver', d.localId));
}

function aPlan(p: PlanDemo): Plan {
  const { empresaId: _e, ...resto } = p;
  const e = estado();
  return {
    ...resto,
    localNombre: e.locales.get(p.localId)?.nombre ?? '',
    equipoNombre: p.equipoId ? e.equipos.get(p.equipoId)?.nombre ?? null : null,
    areaNombre: p.areaId ? e.areas.get(p.areaId)?.nombre ?? null : null,
    formularioNombre: p.formularioId ? e.formularios.get(p.formularioId)?.nombre ?? null : null,
    tecnicoId: p.tecnicoId ?? null,
    tecnicoNombre: p.tecnicoId ? nombreDe(p.tecnicoId) || null : null,
    proximaFecha: p.desdeRealizada
      ? proximaRealizada(p, otsDePlan(p.id), diaDe(new Date()))
      : fechaPlan(p.fechaInicio, p.frecuencia, p.cada, p.generadas),
  };
}

/** Las OT de un plan con sus días de Argentina (para planes "desde la realizada", ADR 075). */
function otsDePlan(planId: string) {
  return [...estado().ordenes.values()]
    .filter((o) => o.planId === planId)
    .map((o) => ({
      estado: o.estado,
      programada: o.programadaPara ? diaDe(new Date(o.programadaPara)) : null,
      finalizada: o.finalizadaEn ? diaDe(new Date(o.finalizadaEn)) : null,
    }));
}

/** Como privado.generar_ot_plan(): crea las OT dentro de la anticipación, sin repetir ni crear OT viejas. */
function generarPlan(p: PlanDemo): number {
  if (!p.activo) return 0;
  const hoy = diaDe(new Date());
  const tope = sumarDias(hoy, p.anticipacionDias);
  let n = p.generadas;
  let creadas = 0;
  if (p.desdeRealizada) {
    // Una sola OT abierta a la vez (ADR 075).
    const ots = otsDePlan(p.id);
    if (ots.some((o) => (ESTADOS_OT_ABIERTA as readonly string[]).includes(o.estado))) return 0;
    const fecha = proximaRealizada(p, ots, hoy);
    if (fecha > tope) return 0;
    if (crearOtPlan(p, fecha, n)) {
      p.generadas = n + 1;
      return 1;
    }
    return 0;
  }
  while (fechaPlan(p.fechaInicio, p.frecuencia, p.cada, n) < hoy && n < p.generadas + 5000) n += 1;
  for (;;) {
    const fecha = fechaPlan(p.fechaInicio, p.frecuencia, p.cada, n);
    if (fecha > tope || creadas >= 60) break;
    if (crearOtPlan(p, fecha, n)) creadas += 1;
    n += 1;
  }
  p.generadas = n;
  return creadas;
}

/** Crea la OT del plan para un día, si no existe (como privado.crear_ot_plan()). */
function crearOtPlan(p: PlanDemo, fecha: string, n: number): boolean {
  const ordenes = estado().ordenes;
  {
    const programadaPara = inicioDia(fecha, p.hora);
    if (![...ordenes.values()].some((o) => o.planId === p.id && o.programadaPara === programadaPara)) {
      const numero = Math.max(0, ...[...ordenes.values()].filter((o) => o.empresaId === p.empresaId).map((o) => o.numero)) + 1;
      const frm = p.formularioId ? estado().formularios.get(p.formularioId) : undefined;
      const id = ordenes.has(`ot-${p.id}-${n}`) ? `ot-${p.id}-${fecha}` : `ot-${p.id}-${n}`;
      const ahora = new Date().toISOString();
      ordenes.set(id, {
        id, empresaId: p.empresaId, localId: p.localId, numero, tipo: 'preventiva', titulo: p.titulo, descripcion: p.descripcion,
        prioridad: p.prioridad, atencion: 'programada', areaId: p.areaId, programadaPara,
        venceEn: new Date(new Date(inicioDia(sumarDias(fecha, p.toleranciaDias + 1), '00:00')).getTime() - 60_000).toISOString(),
        estado: 'nueva', creadoEn: ahora, version: 1, planId: p.id,
        equipos: p.equipoId ? [p.equipoId] : [],
        formularios: frm?.estado === 'publicado' && frm.versionPublicada ? [{ id: frm.id, version: frm.versionPublicada }] : [],
        asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
        historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: null }],
        comentarios: [],
      });
      // ADR 108: si el plan tiene técnico, la OT sale asignada a él (como privado.crear_ot_plan()).
      const o = ordenes.get(id)!;
      if (p.tecnicoId && esTecnico(p.tecnicoId, p.empresaId)) {
        o.asignados = [{ id: p.tecnicoId, principal: true }];
        o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: 'nueva', a: 'asignada', motivo: null, por: null });
        o.estado = 'asignada';
        avisarTecnicoDemo(o, p.tecnicoId);
        avisosOtTecnicoDemo(o, p.tecnicoId, null);
      }
      return true;
    }
    return false;
  }
}

/** Respuesta ya enviada del formulario de la OT finalizada (ot-3). */
function crearRespuestas() {
  const respuestas: EstadoDemo['respuestas'] = new Map();
  respuestas.set('ot-3|frm-camara', {
    id: 'resp-ot-3', estado: 'enviada',
    valores: {
      c_funciona: true, c_temp: 6.5,
      c_check: { o_burletes: 'no_ok', o_condensador: 'ok', o_ventilador: 'ok' },
      c_obs: 'Burlete cambiado; volver a medir mañana.',
    },
    noConforme: true, camposNoConformes: ['c_temp', 'c_check'],
    enviadaEn: '2026-12-03T16:25:00.000Z', enviadaPor: 'Tomás Técnico', enviadaPorId: 'usr-tec',
    actualizadoEn: '2026-12-03T16:25:00.000Z', version: 2,
  });
  return respuestas;
}

// Un solo estado por proceso (sobrevive a recargas en desarrollo).
const global = globalThis as unknown as { __giorDemo?: EstadoDemo };
const estado = () => (global.__giorDemo ??= crearEstado());

/**
 * Con GIOR_DEMO_GENTE=1 la demo tiene un día cargado en Cuadrillas en vivo (ADR 155): más locales y técnicos, en todos
 * los estados. Es para las capturas y los videos del manual; las pruebas usan la demo de siempre.
 */
/** Vehículos (ADR 156): Tomás tiene la Kangoo 1 desde hoy (antes la tuvo Tamara), con pendientes y una multa; la Partner está libre. */
function crearVehiculos(ahora: number): Pick<EstadoDemo, 'vehiculos' | 'entregasVehiculo' | 'reglasVehiculo' | 'eventosVehiculo' | 'multasVehiculo'> {
  const hace = (dias: number, horas = 0) => new Date(ahora - dias * 86_400_000 - horas * 3_600_000).toISOString();
  const v = (id: string, nombre: string, patente: string | null, modelo: string | null, kilometros: number | null, activo = true): VehiculoDemo =>
    ({ id, empresaId: 'emp-demo-1', nombre, patente, modelo, activo, version: 1, kilometros });
  const bien = { limpieza: true, combustible: true, aceite: true, agua: true, ruedas: true };
  const evento = (id: string, vehiculoId: string, titulo: string, otros: Partial<EventoVehiculoDemo>): EventoVehiculoDemo => ({
    id, vehiculoId, titulo, detalle: null, reglaId: null, avisoAntes: 0, venceKm: null, venceEl: null, estado: 'pendiente', creadoEn: hace(1), creadoPor: 'usr-coord',
    cerradoEn: null, cerradoPorId: null, cerradoKm: null, ...otros,
  });
  return {
    vehiculos: [
      v('veh-1', 'Kangoo 1', 'AB123CD', 'Renault Kangoo', 99640), v('veh-2', 'Partner 2', 'AC456DE', 'Peugeot Partner', 61208), v('veh-3', 'Kangoo 3', null, null, null, false),
    ],
    entregasVehiculo: [
      entregaDemo('evh-1', 'veh-1', 'usr-tec', hace(0, 0.5), { anteriorId: 'usr-tec2', kilometros: 99640, control: { ...bien, combustible: false }, nota: 'Vino con el tanque en reserva', conforme: true }),
      entregaDemo('evh-2', 'veh-1', 'usr-tec2', hace(14), { anteriorId: 'usr-tec', estado: 'terminada', hasta: hace(0, 0.5), kilometros: 96310, conforme: true }),
      entregaDemo('evh-3', 'veh-1', 'usr-tec', hace(22), { estado: 'terminada', hasta: hace(14), kilometros: 94120, control: { ...bien, limpieza: false } }),
      entregaDemo('evh-4', 'veh-2', 'usr-tec', hace(30), { estado: 'terminada', hasta: hace(22), kilometros: 61208 }),
    ],
    reglasVehiculo: [
      { id: 'reg-1', empresaId: 'emp-demo-1', vehiculoId: null, titulo: 'Cambio de aceite', tipo: 'cada_km', valor: 10000, avisoAntes: 500, activo: true, version: 1 },
      { id: 'reg-2', empresaId: 'emp-demo-1', vehiculoId: null, titulo: 'Cambiar matafuego', tipo: 'cada_meses', valor: 12, avisoAntes: 15, activo: true, version: 1 },
    ],
    eventosVehiculo: [
      evento('evt-1', 'veh-1', 'Lavar la unidad', { venceEl: diaDe(new Date(ahora + 2 * 86_400_000)) }),
      evento('evt-2', 'veh-1', 'Cambio de aceite', { reglaId: 'reg-1', avisoAntes: 500, venceKm: 100000, creadoPor: null }),
      evento('evt-3', 'veh-1', 'Cambiar matafuego', { reglaId: 'reg-2', avisoAntes: 15, venceEl: diaDe(new Date(ahora + 200 * 86_400_000)), creadoPor: null }),
      evento('evt-4', 'veh-2', 'Cambio de aceite', { reglaId: 'reg-1', avisoAntes: 500, venceKm: 70000, creadoPor: null }),
      evento('evt-5', 'veh-2', 'Cambiar matafuego', { reglaId: 'reg-2', avisoAntes: 15, venceEl: diaDe(new Date(ahora + 120 * 86_400_000)), creadoPor: null }),
      evento('evt-6', 'veh-1', 'Arreglar luz de freno', { estado: 'hecho', creadoEn: hace(12), cerradoEn: hace(10), cerradoPorId: 'usr-tec2', cerradoKm: 97100 }),
    ],
    multasVehiculo: [
      {
        id: 'mul-1', vehiculoId: 'veh-1', usuarioId: 'usr-tec2', fecha: diaDe(new Date(ahora - 8 * 86_400_000)), hora: '10:32', motivo: 'Exceso de velocidad', lugar: 'Av. General Paz 4500',
        acta: 'B-0012345', importe: 185000, venceEl: diaDe(new Date(ahora + 22 * 86_400_000)), pagadaEn: null, anulada: false, eraYo: true, version: 1,
      },
    ],
  };
}

function conMasGente(e: EstadoDemo): EstadoDemo {
  if (process.env.GIOR_DEMO_GENTE !== '1') return e;
  const ahora = Date.now();
  const hoy = diaDe(new Date(ahora));
  const hace = (min: number) => new Date(ahora - min * 60_000).toISOString();
  const base = e.locales.get('loc-palermo')!;
  const local = (id: string, nombre: string, marca: string, lat: number, lng: number) => e.locales.set(id, { ...base, id, nombre, marca, lat, lng, radioM: 100, codigo: null });
  local('loc-flores', 'Kentucky Flores', 'Kentucky', -34.6287, -58.4635);
  local('loc-dandy', 'Dandy Palermo', 'Dandy', -34.5802, -58.4242);
  local('loc-abasto', 'Sbarro Abasto', 'Sbarro', -34.6037, -58.4105);
  local('loc-once', 'Kentucky Once', 'Kentucky', -34.6092, -58.4065);
  local('loc-chill', 'Chicken Chill Caballito', 'Chicken Chill', -34.6188, -58.4412);
  const tecnico = e.usuarios.find((u) => u.usuarioId === 'usr-tec')!;
  const gente: Array<[string, string, string | null, number, [number, number] | null]> = [
    ['juan', 'Juan Pérez', 'loc-flores', 1, null], ['lucia', 'Lucía Ruiz', 'loc-flores', 3, null], ['martin', 'Martín Silva', 'loc-dandy', 12, null],
    ['bruno', 'Bruno Paz', 'loc-dandy', 6, null], ['ana', 'Ana Torres', 'loc-abasto', 2, null], ['jorge', 'Jorge Vera', 'loc-abasto', 2, null],
    ['pedro', 'Pedro Gómez', null, 1, [-34.615, -58.43]], ['diego', 'Diego Sosa', null, 1, [-34.615, -58.43]], ['sofia', 'Sofía Paz', null, 18, [-34.60, -58.45]],
    ['carlos', 'Carlos Díaz', 'sit-taller', 4, null], ['luis', 'Luis Mora', null, 40, [-34.59, -58.44]], ['raul', 'Raúl Benítez', null, 55, [-34.62, -58.40]], ['nico', 'Nicolás Ferro', null, -1, null],
  ];
  for (const [id, nombre, lugar, min, punto] of gente) {
    const usuarioId = `usr-g-${id}`;
    e.usuarios.push({ usuarioId, nombre, email: `${id}@demo.gior`, membresias: { ...tecnico.membresias } });
    const l = lugar ? (e.locales.get(lugar) ?? e.sitios.get(lugar)) : null;
    const p = l ? [l.lat!, l.lng!] : punto;
    if (p) {
      e.posiciones.push({ id: `pos-g-${id}`, empresaId: 'emp-demo-1', usuarioId, lat: p[0]!, lng: p[1]!, precisionM: 10, origen: 'seguimiento', simulada: false, sinConexion: false, registradaEn: hace(min) });
    }
    if (lugar?.startsWith('loc-')) {
      e.marcasVisita.push({ id: `vis-g-${id}`, empresaId: 'emp-demo-1', usuarioId, localId: lugar, tipo: 'llegada', fecha: hace(95 + id.length), distanciaLocalM: 10, sinConexion: false });
    }
  }
  const cuadrilla = (numero: number, ids: string[], vehiculoId: string | null) => {
    const id = `cua-g-${numero}`;
    e.cuadrillas.push({
      id, empresaId: 'emp-demo-1', fecha: hoy, numero, creadoEn: hace(180), creadoPor: 'usr-coord', desdePanel: true, terminadaEn: null,
      integrantes: ids.map((x) => ({ id: `cin-g-${x}`, usuarioId: `usr-g-${x}`, estado: 'confirmado' as const, desde: hace(170), hasta: null })),
    });
    if (vehiculoId) e.entregasVehiculo.push(entregaDemo(`evh-${vehiculoId}`, vehiculoId, `usr-g-${ids[0]}`, hace(200), { kilometros: e.vehiculos.find((v) => v.id === vehiculoId)?.kilometros ?? 0 }));
  };
  for (const [n, nombre] of [[4, 'Kangoo 4'], [5, 'Kangoo 5'], [6, 'Fiorino 6']] as const) {
    e.vehiculos.push({ id: `veh-${n}`, empresaId: 'emp-demo-1', nombre, patente: `AE10${n}FG`, modelo: null, activo: true, version: 1, kilometros: 20000 + n * 3100 });
  }
  cuadrilla(2, ['pedro', 'diego'], 'veh-4');
  cuadrilla(3, ['juan', 'lucia'], 'veh-5');
  cuadrilla(4, ['ana', 'jorge'], 'veh-2');
  cuadrilla(5, ['martin', 'bruno'], null);
  cuadrilla(6, ['luis', 'raul'], null);
  const modelo = [...e.ordenes.values()][0]!;
  const orden = (id: string, numero: number, titulo: string, localId: string, estadoOt: 'en_curso' | 'asignada', quienes: string[]) =>
    e.ordenes.set(id, {
      ...modelo, id, numero, titulo, localId, estado: estadoOt, equipos: [], ticketId: null, historial: [], programadaPara: hace(0), iniciadaEn: estadoOt === 'en_curso' ? hace(90) : null, finalizadaEn: null,
      asignados: quienes.map((x, i) => ({ id: `usr-g-${x}`, principal: i === 0 })),
    });
  orden('ot-g-1', 1042, 'La heladera no enfría', 'loc-flores', 'en_curso', ['juan', 'lucia']);
  orden('ot-g-2', 1045, 'Cambiar luces del salón', 'loc-dandy', 'en_curso', ['martin']);
  orden('ot-g-3', 1039, 'El horno se apaga solo', 'loc-abasto', 'en_curso', ['ana']);
  orden('ot-g-4', 1047, 'Pérdida de agua en el baño', 'loc-once', 'asignada', ['pedro', 'diego']);
  const pedido = [...e.tickets.values()].find((t) => t.estado === 'abierto')!;
  e.tickets.set('tic-g-1', { ...pedido, id: 'tic-g-1', numero: 901, localId: 'loc-chill', titulo: 'No cierra la puerta del baño' });
  return e;
}

/**
 * Videos subidos "directo a Storage" en modo demo (ADR 135): la ruta /api/demo/video los deja acá con quién los subió,
 * como hace Storage con el dueño del objeto; registrarVideo los pasa al pedido.
 */
const videosSubidos: Map<string, { datos: Uint8Array; subidoPor: string }> = ((globalThis as { __giorVideos?: Map<string, { datos: Uint8Array; subidoPor: string }> }).__giorVideos ??= new Map());

/** Guarda un video subido en modo demo (lo usa solo la ruta /api/demo/video). */
export async function guardarVideoDemo(empresaId: string, ruta: string, datos: Uint8Array): Promise<boolean> {
  const u = await usuarioActual();
  const partes = ruta.split('/');
  if (!u || partes.length !== 4 || partes[0] !== empresaId || partes[1] !== 'ticket' || datos.byteLength > TAMANO_MAXIMO_VIDEO) return false;
  if (!(await puedeArchivoEn(empresaId, 'ticket', partes[2]!, 'subir'))) return false;
  videosSubidos.set(ruta, { datos, subidoPor: u.usuarioId });
  return true;
}

function huellaDemo(origen: string, mensaje: string, pila: string | null): string {
  return createHash('md5').update(claveHuellaError(origen as ReporteError['origen'], mensaje, pila)).digest('hex');
}

/** Dos errores de ejemplo: uno nuevo y uno ya pasado a GitHub (ADR 064). */
function crearErrores(): Map<string, GrupoError & { huella: string; casos: CasoError[] }> {
  const m = new Map<string, GrupoError & { huella: string; casos: CasoError[] }>();
  const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const pila1 = "TypeError: Cannot read properties of undefined (reading 'nombre')\n    at TablaOrdenes (app/admin/ordenes/TablaOrdenes.tsx:42:18)";
  m.set('err-1', {
    id: 'err-1', huella: huellaDemo('panel', "Cannot read properties of undefined (reading 'nombre')", pila1), origen: 'panel',
    mensaje: "Cannot read properties of undefined (reading 'nombre')", cantidad: 3, primeraVez: hace(300), ultimaVez: hace(20),
    ultimaVersion: 'demo', estado: 'nuevo', issueNumero: null, nota: null, version: 1,
    casos: [20, 90, 300].map((min, i) => ({
      id: `err-1-${i}`, mensaje: "Cannot read properties of undefined (reading 'nombre')", pila: pila1, ruta: '/admin/ordenes',
      versionSistema: 'demo', dispositivo: 'Chrome 131 / Windows', ocurridoEn: hace(min),
    })),
  });
  m.set('err-2', {
    id: 'err-2', huella: huellaDemo('app', 'Network request failed', null), origen: 'app', mensaje: 'Network request failed',
    cantidad: 7, primeraVez: hace(2880), ultimaVez: hace(600), ultimaVersion: '1.0.0', estado: 'revisando', issueNumero: 12,
    nota: 'Pasa sin señal: la cola lo reintenta.', version: 2,
    casos: [{ id: 'err-2-0', mensaje: 'Network request failed', pila: null, ruta: 'ordenes', versionSistema: '1.0.0', dispositivo: 'Android 14', ocurridoEn: hace(600) }],
  });
  return m;
}

async function usuarioActual(): Promise<UsuarioDemo | null> {
  const id = (await cookies()).get(COOKIE_SESION)?.value;
  return estado().usuarios.find((u) => u.usuarioId === id) ?? null;
}

/** Nombre de usuario de la demo (ADR 093): se arma la primera vez que hace falta. */
function nombreUsuarioDe(u: UsuarioDemo): string {
  if (!u.nombreUsuario) {
    u.nombreUsuario = generarNombreUsuario(u.nombre, u.apellido ?? '', (x) => estado().usuarios.some((o) => o !== u && o.nombreUsuario === x));
  }
  return u.nombreUsuario;
}

async function permisosDe(empresaId: string): Promise<Partial<Record<CodigoPermiso, Alcance>>> {
  const u = await usuarioActual();
  // Como en la base: el superadministrador tiene todo en las empresas donde no tiene un rol.
  if (u?.esSuperadmin && !u.membresias[empresaId]) {
    return Object.fromEntries(CODIGOS_PERMISO.map((c) => [c, 'empresa' as Alcance]));
  }
  const rolId = u?.inactivo?.[empresaId] ? undefined : u?.membresias[empresaId];
  const rol = rolId ? estado().roles.get(rolId) : undefined;
  return rol?.activo ? rol.permisos : {};
}

const RANGO: Record<Alcance, number> = { propio: 1, locales_asignados: 2, empresa: 3 };

/**
 * Como `privado.rol_menor` (ADR 116): el rol no tiene nada que yo no tenga y le falta algo de lo mío.
 * Quien administra roles de toda la empresa (y el superadministrador) también da su mismo rol.
 */
async function rolMenor(empresaId: string, rolId: string): Promise<boolean> {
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
async function puedeGestionar(empresaId: string, u: UsuarioDemo): Promise<boolean> {
  const rolId = u.membresias[empresaId];
  if (!rolId) return false;
  if (u.esSuperadmin && !(await usuarioActual())?.esSuperadmin) return false;
  return rolMenor(empresaId, rolId);
}
const NO_GESTIONA = { ok: false as const, codigo: 'sin_permiso' as const, mensaje: 'No podés cambiar a alguien de tu mismo nivel o de uno mayor.' };

/** Igual que privado.tiene_permiso() de la base: empresa, o locales asignados si se indica el local. */
async function puedeEn(empresaId: string, permiso: CodigoPermiso, localId?: string | null): Promise<boolean> {
  const alcance = (await permisosDe(empresaId))[permiso];
  if (alcance === 'empresa') return true;
  if (alcance === 'locales_asignados' && localId) {
    const u = await usuarioActual();
    return !!u?.locales?.[empresaId]?.includes(localId);
  }
  return false;
}

const SIN_PERMISO = { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' } as const;
const CONFLICTO = {
  ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este registro. Recargá la página y volvé a intentar.',
} as const;

function aLocal(l: LocalDemo): Local {
  const { empresaId: _e, ...resto } = l;
  const cantidadEquipos = [...estado().equipos.values()].filter((e) => e.localId === l.id && e.activo).length;
  return {
    ...resto, cantidadEquipos, imagenUrl: urlImagenDemo(`local:${l.id}`),
    logoMarcaUrl: l.marca ? urlImagenDemo(claveMarcaDemo(l.empresaId, l.marca)) : null,
  };
}

/** Clave del logo de una marca de locales en la demo (ADR 113). */
function claveMarcaDemo(empresaId: string, marca: string): string {
  return `marca:${empresaId}:${marca.trim().replace(/\s+/g, ' ').toLowerCase()}`;
}

function urlImagenDemo(clave: string): string | null {
  const i = estado().imagenes.get(clave);
  return i ? `/marca/logo?clave=${encodeURIComponent(clave)}&v=${i.version}` : null;
}

function aEquipo(e: EquipoDemo): Equipo {
  const { empresaId: _e, ...resto } = e;
  return {
    ...resto,
    localNombre: estado().locales.get(e.localId)?.nombre ?? '',
    areaNombre: e.areaId ? estado().areas.get(e.areaId)?.nombre ?? null : null,
  };
}

/** Uso del formulario (ADR 051): los tipos de equipo solo valen para uso 'equipo'. */
function usoDe(d: DatosFormulario) {
  const uso = d.uso ?? 'general';
  return { uso, tiposEquipo: uso === 'equipo' ? [...(d.tiposEquipo ?? [])] : [] };
}

/** Como privado.validar_tipos_formulario() (ADR 111): tipos de la lista, con su nombre y sin repetir. */
function tiposFormulario(empresaId: string, tipos: string[], anteriores: string[] = []): string[] | null {
  const lista: string[] = [];
  for (const x of tipos) {
    const nombre = nombreTipoEquipo(empresaId, x) ?? (anteriores.includes(x) ? x : null);
    if (!nombre) return null;
    if (!lista.includes(nombre)) lista.push(nombre);
  }
  return lista;
}

function aFormulario(f: FormularioDemo): Formulario {
  const { empresaId: _e, versiones: _v, ...resto } = f;
  return {
    ...structuredClone(resto),
    areaNombre: f.areaId ? estado().areas.get(f.areaId)?.nombre ?? null : null,
    cantidadCampos: todosLosCampos(f.borrador).length,
  };
}

const nombreUsuario = (id: string) => estado().usuarios.find((u) => u.usuarioId === id)?.nombre ?? '';

const proveedorDe = (o: OrdenDemo) => o.proveedores?.find((p) => !p.hasta);

function aOrden(o: OrdenDemo): Orden {
  const { empresaId: _e, historial: _h, comentarios: _c, proveedores: _p, equipos, formularios, asignados, ...resto } = o;
  const ordenados = [...asignados].sort((a, b) => Number(b.principal) - Number(a.principal));
  return {
    ...resto,
    localNombre: estado().locales.get(o.localId)?.nombre ?? '',
    areaNombre: o.areaId ? estado().areas.get(o.areaId)?.nombre ?? null : null,
    tecnicos: ordenados.map((a) => nombreUsuario(a.id)),
    tecnicoIds: ordenados.map((a) => a.id),
    proveedor: proveedorDe(o)?.nombre ?? null,
    asignados: ordenados.map((a) => ({ ...a, nombre: nombreUsuario(a.id) })),
    equipos: equipos.flatMap((id) => {
      const e = estado().equipos.get(id);
      return e ? [{ id, codigo: e.codigo, nombre: e.nombre }] : [];
    }),
    formularios: formularios.map((f) => ({ ...f, nombre: estado().formularios.get(f.id)?.nombre ?? '' })),
  };
}

function aTicket(t: TicketDemo): Ticket {
  const { empresaId: _e, mensajes: _m, ...resto } = t;
  const e = estado();
  return {
    ...resto,
    localNombre: e.locales.get(t.localId)?.nombre ?? '',
    equipoNombre: t.equipoId ? e.equipos.get(t.equipoId)?.nombre ?? null : null,
    areaNombre: t.areaId ? e.areas.get(t.areaId)?.nombre ?? null : null,
    creadoPorNombre: t.creadoPor ? nombreUsuario(t.creadoPor) : '',
    otNumero: t.otId ? e.ordenes.get(t.otId)?.numero ?? null : null,
    unidoANumero: t.unidoAId ? e.tickets.get(t.unidoAId)?.numero ?? null : null,
  };
}

/** Como la política tickets_ver: tickets.ver en el local, o quien lo creó. */
async function puedeVerTicket(t: TicketDemo): Promise<boolean> {
  if (await puedeEn(t.empresaId, 'tickets.ver', t.localId)) return true;
  const u = await usuarioActual();
  const alcance = (await permisosDe(t.empresaId))['tickets.ver'];
  if (!!alcance && t.creadoPor === u?.usuarioId) return true;
  // ADR 132: los que hizo un técnico a cargo y los de una OT de sus técnicos.
  if (alcance !== 'locales_asignados') return false;
  const mios = aCargoDe(u, t.empresaId);
  if (mios.length === 0) return false;
  if (t.creadoPor && mios.includes(t.creadoPor)) return true;
  const ot = t.otId ? estado().ordenes.get(t.otId) : undefined;
  return !!ot && ot.asignados.some((a) => mios.includes(a.id));
}

const TEXTO_ESTADO_TICKET: Record<EstadoTicket, string> = {
  abierto: 'Abierto', en_revision: 'En revisión', convertido_en_ot: 'Con OT', resuelto: 'Resuelto',
  cerrado: 'Cerrado', rechazado: 'Rechazado', unido: 'Unido a otro',
};
const codigoTicket = (n: number) => `TK-${String(n).padStart(6, '0')}`;

function mensajeSistema(t: TicketDemo, texto: string, autorId: string | null) {
  t.mensajes.push({ id: crypto.randomUUID(), autorId, autorTipo: 'sistema', texto, creadoEn: new Date().toISOString() });
}

/** Lo publicado (ADR 147). Al arrancar la demo, todo lo cargado ya está publicado. */
/** Lo que la app usa para el seguimiento del técnico (ADR 152), como public.mi_seguimiento(). */
function propioDemo(empresaId: string, usuarioId: string): SeguimientoPropio {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  return {
    seguir24h: !!u?.seguir24h?.[empresaId],
    turnos: [...publicadosDemo().values()]
      .filter((t) => t.empresaId === empresaId && t.usuarioId === usuarioId)
      .map((t) => ({ fecha: t.fecha ?? diaDe(t.inicio), inicio: t.inicio, fin: t.fin, tipo: t.tipo })),
  };
}

/** ¿Tiene turnos publicados de 7 días antes a 7 después de hoy, o uno corriendo? (como public.seguimiento_tecnicos). */
function conTurnosDemo(propio: SeguimientoPropio, ahora = new Date()): boolean {
  const hoy = diaDe(ahora.toISOString());
  const dias = (a: string) => Math.abs(Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000));
  return propio.turnos.some((t) => dias(t.fecha) <= 7 || (Date.parse(t.inicio) <= ahora.getTime() && ahora.getTime() < Date.parse(t.fin)));
}

function publicadosDemo(): Map<string, TurnoDemo> {
  const e = estado();
  if (e.turnosPublicados.size === 0 && e.publicacionesTurnos.length === 0) {
    for (const t of e.turnos.values()) e.turnosPublicados.set(t.id, { ...t });
    e.publicacionesTurnos.push({ empresaId: 'emp-demo-1', en: new Date(Date.now() - 2 * 86_400_000).toISOString(), por: 'usr-coord' });
  }
  return e.turnosPublicados;
}

/** Como privado.en_turno_ahora(): en un turno publicado de trabajo o guardia (ADR 157). */
function enTurnoAhoraDemo(empresaId: string, usuarioId: string): boolean {
  const ahora = Date.now();
  return [...publicadosDemo().values()].some((t) => {
    const tipo = (t.fichaId ? estado().fichasTurno.get(t.fichaId)?.tipo : null) ?? t.tipo;
    return t.empresaId === empresaId && t.usuarioId === usuarioId && ['trabajo', 'guardia_activa', 'guardia_pasiva'].includes(tipo)
      && Date.parse(t.inicio) <= ahora && ahora < Date.parse(t.fin);
  });
}

const claveTurnoDemo = (t: TurnoDemo) => [t.usuarioId, t.inicio, t.fin, t.tipo, t.fichaId ?? '', t.fecha ?? '', t.nota ?? '', t.areaId ?? ''].join('|');

/** Los turnos que difieren entre el borrador y lo publicado (altas y bajas), como en la base. */
function diferenciaTurnosDemo(empresaId: string): TurnoDemo[] {
  const borrador = [...estado().turnos.values()].filter((t) => t.empresaId === empresaId);
  const publicados = [...publicadosDemo().values()].filter((t) => t.empresaId === empresaId);
  const b = new Set(borrador.map(claveTurnoDemo));
  const p = new Set(publicados.map(claveTurnoDemo));
  return [...borrador.filter((t) => !p.has(claveTurnoDemo(t))), ...publicados.filter((t) => !b.has(claveTurnoDemo(t)))];
}

/** Día argentino AAAA-MM-DD de un instante. */
function diaDeDemo(iso: string): string {
  return new Date(Date.parse(iso) - 3 * 3600_000).toISOString().slice(0, 10);
}

function aTurno(t: TurnoDemo): Turno {
  const { empresaId: _e, ...resto } = t;
  return {
    ...resto,
    usuarioNombre: nombreUsuario(t.usuarioId),
    areaNombre: t.areaId ? estado().areas.get(t.areaId)?.nombre ?? null : null,
  };
}

/** Como privado.puede_en_ot(): empresa, local asignado o técnico asignado a la OT. */
/** Informe diario (ADR 144): empresa, técnicos a cargo (locales asignados) o el propio. */
async function puedeVerInforme(empresaId: string, usuarioId: string): Promise<boolean> {
  const u = await usuarioActual();
  const alcance = (await permisosDe(empresaId))['informe_diario.ver'];
  if (!u || !alcance) return false;
  if (alcance === 'empresa' || u.usuarioId === usuarioId) return true;
  return alcance === 'locales_asignados' && aCargoDe(u, empresaId).includes(usuarioId);
}

/** Cuadrillas (ADR 154): a qué técnicos gestiona quien está conectado; null si no gestiona ninguno. */
async function alcanceCuadrillas(empresaId: string): Promise<((usuarioId: string) => boolean) | null> {
  const u = await usuarioActual();
  const a = (await permisosDe(empresaId))['cuadrillas.gestionar'];
  if (!u || !a || a === 'propio') return null;
  return a === 'empresa' ? () => true : (id) => aCargoDe(u, empresaId).includes(id);
}
/** Como privado.va_en_cuadrilla(): técnico que no gestiona cuadrillas ajenas. */
function vaEnCuadrilla(u: UsuarioDemo, empresaId: string): boolean {
  return !u.inactivo?.[empresaId] && esTecnico(u.usuarioId, empresaId) && alcanceDemo(u, empresaId, 'cuadrillas.gestionar') === 'propio';
}
function cerrarDemo(c: CuadrillaDemo, i: CuadrillaDemo['integrantes'][number]) {
  const ahora = new Date().toISOString();
  i.hasta = ahora;
  const quedan = c.integrantes.filter((x) => !x.hasta);
  if (quedan.length >= 2) return;
  for (const x of quedan) x.hasta = ahora;
  c.terminadaEn = ahora;
}
/** Una entrega ya recibida, con todo bien salvo lo que se diga. */
function entregaDemo(id: string, vehiculoId: string, usuarioId: string, desde: string, otros: Partial<EntregaVehiculoDemo> = {}): EntregaVehiculoDemo {
  return {
    id, vehiculoId, usuarioId, anteriorId: null, estado: 'vigente', desdePanel: false, desde, hasta: null, kilometros: 0,
    control: { limpieza: true, combustible: true, aceite: true, agua: true, ruedas: true }, nota: null, conforme: null, ...otros,
  };
}
/** Como privado.vehiculo_de(): hoy, el que tiene (o le están dando) alguno de ellos; otro día, el que tuvo. */
function vehiculoDemo(gente: string[], fecha: string): VehiculoEnUso | null {
  const e = estado();
  const suyas = e.entregasVehiculo.filter((x) => gente.includes(x.usuarioId));
  const t =
    fecha >= diaDe(new Date())
      ? (suyas.find((x) => x.estado === 'vigente') ?? suyas.find((x) => x.estado === 'pendiente'))
      : suyas.filter((x) => x.desde && diaDe(x.desde) <= fecha && (!x.hasta || diaDe(x.hasta) >= fecha)).sort((a, b) => b.desde!.localeCompare(a.desde!))[0];
  const v = t && e.vehiculos.find((x) => x.id === t.vehiculoId);
  return v
    ? { id: v.id, nombre: v.nombre, patente: v.patente, modelo: v.modelo, conductorId: t.usuarioId, conductor: nombreDe(t.usuarioId), pendiente: t.estado === 'pendiente', entregaId: t.id }
    : null;
}
const verEntregaDemo = ({ anteriorId, ...x }: EntregaVehiculoDemo): EntregaVehiculo => ({
  ...x, quien: nombreDe(x.usuarioId), anterior: anteriorId ? nombreDe(anteriorId) : null, pedidaPor: '',
});
function verEventoDemo({ reglaId, avisoAntes, creadoPor, cerradoPorId, ...x }: EventoVehiculoDemo): EventoVehiculo {
  const km = estado().vehiculos.find((v) => v.id === x.vehiculoId)?.kilometros ?? null;
  const toca = x.estado === 'pendiente' && (!reglaId || (x.venceKm !== null && km !== null && km >= x.venceKm - avisoAntes)
    || (x.venceEl !== null && diaDe(new Date()) >= sumarDias(x.venceEl, -avisoAntes)));
  return { ...x, automatico: reglaId !== null, toca, pidio: creadoPor && !reglaId ? nombreDe(creadoPor) : null, cerradoPor: cerradoPorId ? nombreDe(cerradoPorId) : null };
}
const tieneVehiculoDemo = (vehiculoId: string) => estado().entregasVehiculo.find((x) => x.vehiculoId === vehiculoId && x.estado === 'vigente');
/** Como privado.revisar_eventos(): el próximo de cada regla que no tiene uno abierto. */
function revisarEventosDemo(empresaId: string) {
  const e = estado();
  for (const r of e.reglasVehiculo.filter((x) => x.empresaId === empresaId && x.activo)) {
    for (const v of e.vehiculos.filter((x) => x.empresaId === empresaId && x.activo && (!r.vehiculoId || r.vehiculoId === x.id))) {
      const suyos = e.eventosVehiculo.filter((x) => x.reglaId === r.id && x.vehiculoId === v.id);
      if (suyos.some((x) => x.estado === 'pendiente')) continue;
      const ult = suyos.sort((a, b) => (b.cerradoEn ?? '').localeCompare(a.cerradoEn ?? ''))[0];
      const hecho = ult?.estado === 'hecho';
      let venceKm: number | null = null;
      let venceEl: string | null = null;
      if (r.tipo === 'cada_meses') {
        const d = new Date(`${!ult ? diaDe(new Date()) : hecho ? diaDe(ult.cerradoEn!) : ult.venceEl}T12:00:00Z`);
        d.setUTCMonth(d.getUTCMonth() + r.valor);
        venceEl = d.toISOString().slice(0, 10);
      } else if (v.kilometros === null || (r.tipo === 'a_km' && (ult || v.kilometros >= r.valor))) continue;
      else if (r.tipo === 'a_km') venceKm = r.valor;
      else venceKm = !ult ? (Math.floor(v.kilometros / r.valor) + 1) * r.valor : ((hecho ? ult.cerradoKm : ult.venceKm) ?? v.kilometros) + r.valor;
      e.eventosVehiculo.push({
        id: `evt-${crypto.randomUUID()}`, vehiculoId: v.id, reglaId: r.id, avisoAntes: r.avisoAntes, titulo: r.titulo, detalle: null, venceKm, venceEl,
        estado: 'pendiente', creadoEn: new Date().toISOString(), creadoPor: null, cerradoEn: null, cerradoPorId: null, cerradoKm: null,
      });
    }
  }
}
function sacarDemo(empresaId: string, usuarioId: string, fecha: string, menos: string | null) {
  for (const c of estado().cuadrillas) {
    if (c.empresaId !== empresaId || c.fecha !== fecha || c.id === menos) continue;
    const i = c.integrantes.find((x) => x.usuarioId === usuarioId && !x.hasta);
    if (i) cerrarDemo(c, i);
  }
}

function armarInformeDemo(empresaId: string, usuarioId: string, fecha: string): InformeDiario {
  const e = estado();
  const nombreLocal = (id: string | null) => (id ? e.locales.get(id)?.nombre ?? null : null);
  const delDia = (iso: string | null | undefined) => !!iso && diaDe(iso) === fecha;
  return {
    fecha,
    tecnico: nombreDe(usuarioId),
    tareas: e.tareasDiarias
      .filter((t) => t.empresaId === empresaId && t.fecha === fecha && (t.usuarioId === usuarioId || t.participantes?.includes(usuarioId)))
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))
      .map((t) => ({ id: t.id, localId: t.localId, local: nombreLocal(t.localId), lugar: t.lugar, descripcion: t.descripcion, version: t.version, creadoEn: t.creadoEn, materiales: t.materiales ?? [],
        cargadaPor: t.usuarioId === usuarioId ? null : nombreDe(t.usuarioId),
        con: [t.usuarioId, ...(t.participantes ?? [])].filter((x) => x !== usuarioId).map(nombreDe).sort((a, b) => a.localeCompare(b, 'es')) })),
    cuadrillas: e.cuadrillas
      .filter((c) => c.empresaId === empresaId && c.fecha === fecha)
      .flatMap((c) => c.integrantes.filter((i) => i.usuarioId === usuarioId && i.estado === 'confirmado').map((i) => ({
        numero: c.numero, desde: i.desde ?? c.creadoEn, hasta: i.hasta,
        con: c.integrantes.filter((x) => x.usuarioId !== usuarioId && x.estado === 'confirmado').map((x) => nombreDe(x.usuarioId)),
      }))),
    ordenes: [...e.ordenes.values()]
      .filter((o) => o.empresaId === empresaId && o.asignados.some((a) => a.id === usuarioId)
        && (delDia(o.programadaPara) || delDia(o.iniciadaEn) || delDia(o.finalizadaEn)))
      .sort((a, b) => (a.iniciadaEn ?? a.programadaPara ?? a.creadoEn).localeCompare(b.iniciadaEn ?? b.programadaPara ?? b.creadoEn))
      .map((o) => ({
        id: o.id, numero: o.numero, titulo: o.titulo, tipo: o.tipo, origen: o.origen ?? 'manual', estado: o.estado,
        local: nombreLocal(o.localId), deTicket: !!o.ticketId, programadaPara: o.programadaPara,
        iniciadaEn: o.iniciadaEn, finalizadaEn: o.finalizadaEn,
      })),
    visitas: e.marcasVisita
      .filter((v) => v.empresaId === empresaId && v.usuarioId === usuarioId && diaDe(v.fecha) === fecha)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((v) => ({ tipo: v.tipo, localId: v.localId, local: nombreLocal(v.localId), registradaEn: v.fecha, origen: 'gps' as const })),
    // ADR 150: lo usado en las OT que cerró ese día y en sus tareas propias, y lo que pidió.
    materiales: [
      ...[...e.cierres.entries()]
        .filter(([, c]) => c.empresaId === empresaId && c.tecnicoNombre === nombreDe(usuarioId) && delDia(c.fecha))
        .flatMap(([otId, c]) => {
          const o = e.ordenes.get(otId);
          return c.materiales.map((m) => ({ descripcion: m.descripcion, unidad: m.unidad, cantidad: m.cantidad, otId, otNumero: o?.numero ?? null, tarea: null, local: nombreLocal(o?.localId ?? null), hora: c.fecha }));
        }),
      ...e.tareasDiarias
        .filter((t) => t.empresaId === empresaId && t.usuarioId === usuarioId && t.fecha === fecha)
        .flatMap((t) => (t.materiales ?? []).map((m) => ({ ...m, otId: null, otNumero: null, tarea: t.descripcion, local: nombreLocal(t.localId) ?? t.lugar, hora: t.creadoEn }))),
    ].sort((a, b) => a.hora.localeCompare(b.hora)),
    solicitudes: [...e.solicitudes.values()]
      .filter((x) => x.empresaId === empresaId && (x.solicitanteId === usuarioId || x.paraId === usuarioId)
        && (delDia(x.creadoEn) || e.tareasDiarias.some((t) => t.id === x.tareaId && t.fecha === fecha))
        || (x.empresaId === empresaId && e.tareasDiarias.some((t) => t.id === x.tareaId && t.fecha === fecha && t.participantes?.includes(usuarioId))))
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))
      .map((x) => ({
        id: x.id, numero: x.numero, categoria: x.categoria, estado: x.estado, motivo: x.motivo, urgente: x.urgente, creadoEn: x.creadoEn,
        otNumero: null,
        tareaId: x.tareaId ?? null,
        tarea: e.tareasDiarias.find((t) => t.id === x.tareaId)?.descripcion ?? null,
        detalle: x.items.map((i) => `${String(i.cantidad).replace('.', ',')} ${i.unidad} ${i.descripcion}`).join(', '),
      })),
  };
}

async function puedeEnOrden(o: OrdenDemo, permiso: CodigoPermiso): Promise<boolean> {
  if (await puedeEn(o.empresaId, permiso, o.localId)) return true;
  const u = await usuarioActual();
  const alcance = (await permisosDe(o.empresaId))[permiso];
  if (!!alcance && !!u && o.asignados.some((a) => a.id === u.usuarioId)) return true;
  // ADR 132: para ver, también las OT de sus técnicos a cargo (como privado.propietario_ot).
  return alcance === 'locales_asignados' && permiso.endsWith('.ver') && o.asignados.some((a) => aCargoDe(u, o.empresaId).includes(a.id));
}

/** Técnicos a cargo de esa persona en la empresa (ADR 132). */
function aCargoDe(u: UsuarioDemo | null | undefined, empresaId: string): string[] {
  return u && !u.inactivo?.[empresaId] ? (u.tecnicosACargo?.[empresaId] ?? []) : [];
}

/** Como privado.es_tecnico(): miembro con un rol que ejecuta OTs y no administra roles (ADR 105). */
const esTecnico = (usuarioId: string, empresaId: string) => {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  const rolId = u?.membresias[empresaId];
  const permisos = rolId ? estado().roles.get(rolId)?.permisos : undefined;
  return !!permisos?.['ordenes.ejecutar'] && !permisos['roles.administrar'];
};

/** Transiciones del doc 07 §1 y el permiso que pide cada una. */
function permisoTransicion(de: EstadoOrden, a: EstadoOrden): CodigoPermiso | null {
  if (['asignada', 'pausada', 'devuelta'].includes(de) && a === 'en_curso') return 'ordenes.ejecutar';
  if (de === 'en_curso' && (a === 'pausada' || a === 'finalizada')) return 'ordenes.ejecutar';
  if (de === 'finalizada' && (a === 'validada' || a === 'devuelta')) return 'ordenes.validar';
  if ((de === 'nueva' || de === 'asignada') && a === 'cancelada') return 'ordenes.crear';
  return null;
}

function aplicarUbicacion(l: LocalDemo, datos: DatosLocal, puedeValidar: boolean, nuevo: boolean) {
  const cambio = nuevo || datos.lat !== l.lat || datos.lng !== l.lng;
  if (!cambio) return;
  if (datos.lat === null || datos.lng === null) {
    l.ubicacionEstado = 'sin_ubicacion';
    l.ubicacionOrigen = null;
  } else {
    l.ubicacionOrigen = 'panel';
    l.ubicacionEstado = puedeValidar ? 'validada' : 'provisoria';
  }
}


/**
 * Sitios de la gestión, seguimiento y entregas de ejemplo (ADR 027): el taller y el pañol comparten lugar en
 * Barracas; la oficina está en Palermo. Tomás tiene una entrega pendiente en el taller; Tamara ya recibió una.
 */
function crearSeguimiento() {
  const sitios = new Map<string, Sitio & { empresaId: string }>();
  const sitio = (id: string, datos: DatosSitio) => sitios.set(id, { ...datos, id, empresaId: 'emp-demo-1', version: 1 });
  sitio('sit-taller', { nombre: 'Taller y pañol Barracas', tipos: ['taller', 'panol'], direccion: 'Av. Montes de Oca 1500, CABA', lat: -34.6455, lng: -58.377, radioM: 120, activo: true });
  sitio('sit-oficina', { nombre: 'Oficina Palermo', tipos: ['oficina'], direccion: 'Gorriti 4800, CABA', lat: -34.5905, lng: -58.4285, radioM: 80, activo: true });
  sitio('sit-deposito', { nombre: 'Depósito Avellaneda', tipos: ['deposito'], direccion: 'Av. Mitre 900, Avellaneda', lat: -34.6635, lng: -58.3655, radioM: 150, activo: true });

  // Recorrido de hoy: cada 10 minutos durante las últimas 2 horas (Tomás: Palermo → Belgrano; Tamara: Barracas → Recoleta).
  const posiciones: EstadoDemo['posiciones'] = [];
  const ahora = Date.now();
  // Cerca de la medianoche el recorrido se aprieta para que siga siendo "de hoy" (hora de Argentina).
  const paso = Math.min(600_000, Math.max(5_000, (ahora - new Date(inicioDia(diaDe(new Date(ahora)))).getTime() - 120_000) / 12));
  const recorrido = (usuarioId: string, desde: [number, number], hasta: [number, number]) => {
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      posiciones.push({
        id: `pos-${usuarioId}-${i}`, empresaId: 'emp-demo-1', usuarioId,
        lat: Math.round((desde[0] + (hasta[0] - desde[0]) * t) * 1e6) / 1e6,
        lng: Math.round((desde[1] + (hasta[1] - desde[1]) * t) * 1e6) / 1e6,
        precisionM: 12, origen: 'seguimiento', simulada: false, sinConexion: false,
        registradaEn: new Date(ahora - (12 - i) * paso - 60_000).toISOString(),
      });
    }
  };
  recorrido('usr-tec', [-34.5885, -58.4305], [-34.5627, -58.4565]);
  recorrido('usr-tec2', [-34.6455, -58.377], [-34.5875, -58.3935]);

  // Llegadas y salidas de ayer y de hoy (ADR 094): Tomás marcó la llegada a Palermo desde lejos; Tamara sigue en Recoleta.
  // A la madrugada "hace 50 minutos" sería ayer: lo de hoy se aprieta para que siga siendo de hoy y lo de ayer arranca,
  // como mínimo, a las 6 (las pruebas fallaban de 00:00 a 01:00).
  const inicioHoy = new Date(inicioDia(diaDe(new Date(ahora)))).getTime();
  const haceHoy = (minutos: number) => ahora - minutos * 60_000 * Math.min(1, Math.max(0, ahora - inicioHoy - 1_000) / 3600_000);
  const ayer = Math.max(ahora - 86400_000, inicioHoy - 18 * 3600_000);
  const marca = (id: string, usuarioId: string, localId: string, tipo: 'llegada' | 'salida', momento: number, distanciaLocalM: number | null) => ({
    id, empresaId: 'emp-demo-1', usuarioId, localId, tipo, fecha: new Date(momento).toISOString(), distanciaLocalM, sinConexion: false,
  });
  const marcasVisita: EstadoDemo['marcasVisita'] = [
    marca('vis-1', 'usr-tec', 'loc-palermo', 'llegada', ayer - 5 * 3600_000, 520),
    marca('vis-2', 'usr-tec', 'loc-palermo', 'salida', ayer - 3 * 3600_000, 18),
    marca('vis-3', 'usr-tec', 'loc-belgrano', 'llegada', ayer - 2 * 3600_000, 35),
    marca('vis-4', 'usr-tec', 'loc-belgrano', 'salida', ayer - 30 * 60_000, 40),
    marca('vis-5', 'usr-tec2', 'loc-recoleta', 'llegada', haceHoy(50), 25),
    // Tomás llegó hoy a Palermo: el portal del local lo muestra "En tu local" (ADR 128).
    marca('vis-6', 'usr-tec', 'loc-palermo', 'llegada', haceHoy(40), 12),
  ];

  // Informe diario (ADR 144): Tomás cargó tareas fuera de las OT, ayer y hoy.
  const tareasDiarias: EstadoDemo['tareasDiarias'] = [
    { id: 'tar-1', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', fecha: diaDe(new Date(ayer)), localId: 'loc-palermo', lugar: null,
      descripcion: 'Cambié dos tubos del depósito que estaban quemados.', creadoEn: new Date(ayer - 4 * 3600_000).toISOString(), version: 1, participantes: ['usr-tec2'] },
    { id: 'tar-2', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', fecha: diaDe(new Date(ayer)), localId: null, lugar: 'Taller central',
      descripcion: 'Ordené y limpié las herramientas de la camioneta.', creadoEn: new Date(ayer - 60 * 60_000).toISOString(), version: 1 },
    { id: 'tar-3', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', fecha: diaDe(new Date(ahora)), localId: 'loc-palermo', lugar: null,
      descripcion: 'Ajusté la puerta de la cámara de frío que no cerraba.', creadoEn: new Date(haceHoy(20)).toISOString(), version: 1,
      // ADR 150: materiales que usó en una tarea propia.
      materiales: [{ descripcion: 'Burlete de goma', unidad: 'm', cantidad: 2.5 }, { descripcion: 'Tornillos autoperforantes', unidad: 'u', cantidad: 8 }] },
  ];

  // Cuadrillas (ADR 154): ayer Tomás y Tamara anduvieron juntos; hoy el coordinador los sumó y falta que Tamara confirme.
  const cuadrillas: CuadrillaDemo[] = [
    { id: 'cua-1', empresaId: 'emp-demo-1', fecha: diaDe(new Date(ayer)), numero: 1, creadoEn: new Date(ayer - 5 * 3600_000).toISOString(), creadoPor: 'usr-tec', desdePanel: false,
      terminadaEn: new Date(ayer - 2 * 3600_000).toISOString(),
      integrantes: ['usr-tec', 'usr-tec2'].map((u) => ({ id: `cin-1-${u}`, usuarioId: u, estado: 'confirmado' as const, desde: new Date(ayer - 5 * 3600_000).toISOString(), hasta: new Date(ayer - 2 * 3600_000).toISOString() })) },
    { id: 'cua-2', empresaId: 'emp-demo-1', fecha: diaDe(new Date(ahora)), numero: 1, creadoEn: new Date(haceHoy(45)).toISOString(), creadoPor: 'usr-coord', desdePanel: true, terminadaEn: null,
      integrantes: [
        { id: 'cin-2-usr-tec', usuarioId: 'usr-tec', estado: 'confirmado', desde: new Date(haceHoy(45)).toISOString(), hasta: null },
        { id: 'cin-2-usr-tec2', usuarioId: 'usr-tec2', estado: 'invitado', desde: null, hasta: null },
      ] },
  ];

  const creadoEn = new Date(ahora - 3 * 3600_000).toISOString();
  const entregas = new Map<string, EntregaDemo>();
  entregas.set('ent-1', {
    id: 'ent-1', empresaId: 'emp-demo-1', numero: 1, tecnicoId: 'usr-tec', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: 'Para el cambio de burletes de Palermo',
    estado: 'pendiente',
    items: [
      { articuloId: 'art-guantes', descripcion: null, observaciones: null, categoria: 'epp', cantidad: 2 },
      { articuloId: null, descripcion: 'Pinza amperométrica', observaciones: null, categoria: 'herramienta', cantidad: 1 },
    ],
    avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn, creadoPor: 'usr-admin', version: 1,
  });
  entregas.set('ent-2', {
    id: 'ent-2', empresaId: 'emp-demo-1', numero: 2, tecnicoId: 'usr-tec2', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: null, estado: 'entregada',
    items: [{ articuloId: null, descripcion: 'Ropa de trabajo talle M', observaciones: null, categoria: 'ropa', cantidad: 2 }],
    avisadoCercaEn: creadoEn, entregadaEn: creadoEn, motivoCancelacion: null,
    recepcion: { nombreRecibe: 'Tamara Técnica', firma: null, firmaEscrita: true, horaServidor: creadoEn, entregadoPor: 'usr-admin', hash: 'a'.repeat(64) },
    creadoEn, creadoPor: 'usr-admin', version: 2,
  });
  // EPP entregado hace 35 días: los guantes (cada 30 días) ya hay que reponerlos (RF-STK-09).
  const hace35 = new Date(ahora - 35 * 86400_000).toISOString();
  entregas.set('ent-3', {
    id: 'ent-3', empresaId: 'emp-demo-1', numero: 3, tecnicoId: 'usr-tec2', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: null, estado: 'entregada',
    items: [
      { articuloId: 'art-guantes', descripcion: null, observaciones: null, categoria: 'epp', cantidad: 1 },
      { articuloId: 'art-botines', descripcion: null, observaciones: null, categoria: 'epp', cantidad: 1 },
    ],
    avisadoCercaEn: hace35, entregadaEn: hace35, motivoCancelacion: null,
    recepcion: { nombreRecibe: 'Tamara Técnica', firma: null, firmaEscrita: true, horaServidor: hace35, entregadoPor: 'usr-admin', hash: 'b'.repeat(64) },
    creadoEn: hace35, creadoPor: 'usr-admin', version: 2,
  });
  // Entrega en mano esperando que el técnico confirme y firme (ADR 083).
  entregas.set('ent-4', {
    id: 'ent-4', empresaId: 'emp-demo-1', numero: 4, tecnicoId: 'usr-tec', modo: 'en_mano', sitioId: null, depositoId: null, nota: null,
    estado: 'pendiente', items: [{ articuloId: null, descripcion: 'Linterna recargable', observaciones: null, categoria: 'herramienta', cantidad: 1 }],
    avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn, creadoPor: 'usr-admin', version: 1,
  });
  // Primera parte de la solicitud 8, ya firmada (ADR 129).
  entregas.set('ent-5', {
    id: 'ent-5', empresaId: 'emp-demo-1', numero: 5, tecnicoId: 'usr-tec', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: 'SOL-000008', estado: 'entregada',
    items: [
      { articuloId: null, descripcion: 'Cinta aisladora', observaciones: null, categoria: 'insumo', cantidad: 4 },
      { articuloId: null, descripcion: 'Precintos x100', observaciones: null, categoria: 'insumo', cantidad: 4 },
    ],
    avisadoCercaEn: creadoEn, entregadaEn: creadoEn, motivoCancelacion: null,
    recepcion: { nombreRecibe: 'Tomás Técnico', firma: null, firmaEscrita: true, horaServidor: creadoEn, entregadoPor: 'usr-admin', hash: 'c'.repeat(64) },
    creadoEn, creadoPor: 'usr-admin', version: 2,
  });
  return {
    sitios,
    solicitudes: crearSolicitudes(ahora),
    ...configSolicitudesInicial(['emp-demo-1', 'emp-demo-2', 'emp-demo-3']),
    reservas: [{ solicitudId: 'sol-2', item: 0, articuloId: 'art-desengrasante', cantidad: 2, liberada: false }],
    entregasSolicitud: [
      { solicitudId: 'sol-4', item: 0, entregaId: 'ent-1', cantidad: 2, depositoId: null },
      { solicitudId: 'sol-4', item: 1, entregaId: 'ent-1', cantidad: 1, depositoId: null },
      { solicitudId: 'sol-5', item: 0, entregaId: 'ent-2', cantidad: 2, depositoId: null },
      // Entrega parcial: salieron 4 de 10 cintas y los 4 paquetes de precintos; faltan 6 cintas.
      { solicitudId: 'sol-8', item: 0, entregaId: 'ent-5', cantidad: 4, depositoId: null },
      { solicitudId: 'sol-8', item: 1, entregaId: 'ent-5', cantidad: 4, depositoId: null },
    ],
    ...crearHerramientas(ahora),
    ...crearAuditorias(ahora),
    historial: crearHistorial(ahora),
    seguimiento: new Map([['emp-demo-1', { ...CONFIG_SEGUIMIENTO_INICIAL, activo: true, version: 1 }]]),
    despacho: new Map(),
    avisos: new Map(),
    posiciones,
    marcasVisita,
    revisionesInforme: [],
    tareasDiarias,
    cuadrillas,
    ...crearVehiculos(ahora),
    pedidosUbicacion: [],
    entregas,
    // Avisos de muestra en todos los colores y días (ADR 182, doc 13 §4): urgente, para hacer, para enterarte, leídos.
    notificaciones: [
      {
        id: 'not-1', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', tipo: 'entrega.asignada', titulo: 'Tu pedido está listo para retirar',
        cuerpo: 'En Taller y pañol Barracas: 2 caja Guantes de nitrilo, 1 u Pinza amperométrica. Cuando lo tengas, firmalo.',
        enlace: '/admin/entregas/ent-1', entidadId: 'ent-1', leida: false, creadoEn,
      },
      {
        id: 'not-2', empresaId: 'emp-demo-1', usuarioId: 'usr-tec2', tipo: 'herramienta.vencida', titulo: 'Préstamo vencido: Pinza amperométrica',
        cuerpo: 'Venció ayer. Devolvela al pañol.', enlace: '/admin/herramientas/her-pinza', entidadId: 'her-pinza', leida: false, creadoEn,
      },
      {
        id: 'not-3', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'herramienta.vencida_panol', titulo: 'Préstamo vencido: Pinza amperométrica',
        cuerpo: 'Tamara Técnica la tenía que devolver ayer.', enlace: '/admin/herramientas/her-pinza', entidadId: 'her-pinza', leida: false, creadoEn,
      },
      {
        id: 'not-6', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'ticket.nuevo', titulo: 'Ticket nuevo: Pierde agua la bacha de la cocina',
        cuerpo: 'Palermo Soho · TK-000001', enlace: '/admin/tickets/tk-1', entidadId: 'tk-1', leida: false, creadoEn: new Date(ahora - 25 * 60_000).toISOString(),
      },
      {
        id: 'not-7', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'ot.finalizada', titulo: 'Para validar: Cámara con temperatura alta',
        cuerpo: 'Palermo Soho · OT-000003', enlace: '/admin/ordenes/ot-3', entidadId: 'ot-3', leida: false, creadoEn: new Date(ahora - 27 * 3600_000).toISOString(),
      },
      {
        id: 'not-8', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'stock.bajo_minimo', titulo: 'Quedó bajo el mínimo: Guantes de nitrilo',
        cuerpo: 'Quedan 2 caja en el Depósito central.', enlace: '/admin/stock', entidadId: null, leida: true, creadoEn: new Date(ahora - 4 * 86_400_000).toISOString(),
      },
      {
        id: 'not-9', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'tecnico.llego', titulo: 'Tomás Técnico llegó a Belgrano',
        cuerpo: 'Termotanque sin agua caliente · OT-000002', enlace: '/admin/seguimiento', entidadId: null, leida: false, creadoEn: new Date(ahora - 50 * 60_000).toISOString(),
      },
      // Encargada (ADR 125): abren el pedido dentro del portal. "Trabajo nuevo" y "Asignamos a Tomás" del mismo
      // trabajo se ven como un solo aviso (ADR 182).
      {
        id: 'not-10', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'local.ot_nueva', titulo: 'Trabajo nuevo: La freidora derecha no llega a temperatura',
        cuerpo: 'Palermo Soho · OT-000001', enlace: '/admin/ordenes/ot-1', entidadId: 'ot-1', leida: false, creadoEn: new Date(ahora - 3 * 3600_000 - 60_000).toISOString(),
      },
      {
        id: 'not-4', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'local.tecnico', titulo: 'Asignamos a Tomás Técnico: Freidora no calienta',
        cuerpo: 'Palermo Soho · OT-000001', enlace: '/admin/ordenes/ot-1', entidadId: 'ot-1', leida: false, creadoEn,
      },
      {
        id: 'not-11', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'local.ot_estado', titulo: 'Terminaron: Cámara con temperatura alta',
        cuerpo: 'Palermo Soho · OT-000003', enlace: '/admin/ordenes/ot-3', entidadId: 'ot-3', leida: false, creadoEn: new Date(ahora - 26 * 3600_000).toISOString(),
      },
      {
        id: 'not-5', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'ticket.estado', titulo: 'Armamos el trabajo: La puerta de la cámara no cierra',
        cuerpo: 'Palermo Soho · TK-000005', enlace: '/admin/tickets/tk-5', entidadId: 'tk-5', leida: true, creadoEn: new Date(ahora - 3 * 86_400_000).toISOString(),
      },
    ] as EstadoDemo['notificaciones'],
  };
}

/** Áreas y tipos con que arranca cada empresa (como privado.solicitudes_config_inicial, ADR 096). */
const TIPOS_INICIALES: Array<[string, CategoriaSolicitud]> = [
  ['Ropa de trabajo', 'ropa'], ['EPP', 'epp'], ['Herramienta', 'herramienta'], ['Repuesto', 'repuesto'], ['Insumo', 'insumo'],
  ['Compra', 'compra'], ['Servicio externo', 'compra'],
];
const areaInicialId = (empresaId: string, funcion: FuncionAreaSolicitud) => `area-sol-${funcion}-${empresaId}`;
const tipoInicialId = (empresaId: string, categoria: CategoriaSolicitud) => `tipo-sol-${categoria}-${empresaId}`;

function configSolicitudesInicial(empresas: string[]) {
  const areasSolicitud: EstadoDemo['areasSolicitud'] = new Map();
  const tiposSolicitud: EstadoDemo['tiposSolicitud'] = new Map();
  for (const empresaId of empresas) agregarConfigSolicitudes(empresaId, areasSolicitud, tiposSolicitud);
  return { areasSolicitud, tiposSolicitud };
}

function agregarConfigSolicitudes(empresaId: string, areas: EstadoDemo['areasSolicitud'], tipos: EstadoDemo['tiposSolicitud']) {
  const panol = areaInicialId(empresaId, 'entrega');
  const compras = areaInicialId(empresaId, 'compras');
  areas.set(panol, { id: panol, empresaId, nombre: 'Pañol', funcion: 'entrega', activo: true, miembros: [], version: 1 });
  areas.set(compras, { id: compras, empresaId, nombre: 'Compras', funcion: 'compras', activo: true, miembros: [], version: 1 });
  TIPOS_INICIALES.forEach(([nombre, categoria], orden) => {
    const id = nombre === 'Servicio externo' ? `tipo-sol-servicio-${empresaId}` : tipoInicialId(empresaId, categoria);
    tipos.set(id, {
      id, empresaId, nombre, categoria, requiereAprobacion: false, requiereLocal: false,
      areaId: categoria === 'compra' ? compras : panol, activo: true, orden, version: 1,
    });
  });
}

/** Solicitudes de ejemplo en todos los estados (ADR 035). */
function crearSolicitudes(ahora: number) {
  const m = new Map<string, SolicitudDemo>();
  const hace = (h: number) => new Date(ahora - h * 3600_000).toISOString();
  const sol = (
    numero: number, datos: Pick<SolicitudDemo, 'categoria' | 'solicitanteId' | 'items'> & Partial<SolicitudDemo>,
    pasos: Array<[EstadoSolicitud, string | null, string | null]>,
  ) => {
    const id = `sol-${numero}`;
    const creadoEn = hace(48 - numero * 4);
    m.set(id, {
      id, empresaId: 'emp-demo-1', numero, paraId: datos.solicitanteId, localId: null, urgente: false, motivo: null, entregaId: null,
      tipoId: tipoInicialId('emp-demo-1', datos.categoria), depositoId: null,
      areaId: areaInicialId('emp-demo-1', datos.categoria === 'compra' || pasos[pasos.length - 1]![0] === 'en_compras' ? 'compras' : 'entrega'),
      creadoEn, version: pasos.length, ...datos,
      estado: pasos[pasos.length - 1]![0],
      historial: pasos.map(([estado, comentario, usuarioId], i) => ({ estado, comentario, usuarioId, creadoEn: hace(48 - numero * 4 - i) })),
    });
  };
  const it = (descripcion: string, cantidad: number, unidad = 'u', articuloId: string | null = null, talle: string | null = null, observaciones: string | null = null) =>
    ({ articuloId, descripcion, observaciones, unidad, cantidad, talle, reservada: 0 });
  sol(1, { categoria: 'ropa', solicitanteId: 'usr-tec', motivo: 'La camisa se rompió en una guardia', items: [it('Camisa de trabajo', 2, 'u', null, 'L')] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-tec']]);
  sol(2, { categoria: 'insumo', solicitanteId: 'usr-tec2', localId: 'loc-belgrano', items: [it('Desengrasante 5 L', 2, 'u', 'art-desengrasante', null, 'El que no tiene perfume')] },
    [['nueva', null, 'usr-tec2'], ['en_panol', null, 'usr-coord']]);
  sol(3, { categoria: 'herramienta', solicitanteId: 'usr-tec2', urgente: true, motivo: 'Para medir consumo de las cámaras', items: [it('Pinza amperométrica', 1)] },
    [['nueva', null, 'usr-tec2'], ['en_compras', null, 'usr-coord'], ['en_compras', 'Pedida al proveedor, llega el jueves', 'usr-admin']]);
  sol(4, { categoria: 'epp', solicitanteId: 'usr-tec', entregaId: 'ent-1', items: [it('Guantes de nitrilo', 2, 'caja', 'art-guantes'), it('Pinza amperométrica', 1)] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-coord'], ['para_retirar', null, 'usr-admin']]);
  sol(5, { categoria: 'ropa', solicitanteId: 'usr-tec2', entregaId: 'ent-2', items: [it('Ropa de trabajo talle M', 2)] },
    [['nueva', null, 'usr-tec2'], ['en_panol', null, 'usr-coord'], ['para_retirar', null, 'usr-admin'], ['entregada', null, 'usr-admin']]);
  sol(6, { categoria: 'compra', solicitanteId: 'usr-tec', localId: 'loc-palermo', items: [it('Escalera de 7 escalones', 1)] },
    [['nueva', null, 'usr-tec'], ['rechazada', 'Ya hay una en el local', 'usr-coord']]);
  sol(7, { categoria: 'repuesto', solicitanteId: 'usr-tec', items: [it('Filtro de campana', 1, 'u', 'art-filtro')] },
    [['nueva', null, 'usr-tec'], ['cancelada', null, 'usr-tec']]);
  // Pedida hoy desde una tarea propia (ADR 150 y 151): queda unida a la tarea tar-3 y sale en el informe diario de Tomás.
  sol(9, { categoria: 'insumo', solicitanteId: 'usr-tec', creadoEn: hace(0.25), localId: 'loc-palermo', tareaId: 'tar-3',
    items: [it('Burlete de goma', 5, 'm')] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-tec']]);
  // Entregada en parte (ADR 129): queda en el pañol con lo que falta.
  sol(8, { categoria: 'insumo', solicitanteId: 'usr-tec', localId: 'loc-palermo', entregaId: 'ent-5',
    items: [it('Cinta aisladora', 10), it('Precintos x100', 4, 'paq')] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-coord'],
     ['en_panol', 'Listo para retirar: Cinta aisladora: 4 u; Precintos x100: 4 paq. Falta: Cinta aisladora: 6 u.', 'usr-admin']]);
  return m;
}

/** Herramientas de ejemplo en todos los estados (ADR 036). */
function crearHerramientas(ahora: number) {
  const hace = (h: number) => new Date(ahora - h * 3600_000).toISOString();
  const herramientas = new Map<string, HerramientaDemo>();
  const asignacionesHerr: AsignacionHerrDemo[] = [];
  const movimientosHerr: MovimientoHerrDemo[] = [];
  const her = (id: string, codigo: string, nombre: string, marca: string | null, nroSerie: string | null,
    depositoId: string, estado: EstadoHerramienta, notas: string | null = null) => {
    // Las auditadas arrancan con la foto de la auditoría (ADR 163).
    const fotoId = ({ 'her-mano': 'foto-ctl-mano', 'her-pinza': 'foto-ctl-pinza' } as Record<string, string>)[id] ?? null;
    herramientas.set(id, { id, empresaId: 'emp-demo-1', codigo, nombre, marca, nroSerie, modalidad: 'ambas', plazoDias: 7, notas, estado, depositoId, version: 1, fotoId });
  };
  const mov = (herramientaId: string, tipo: MovimientoHerrDemo['tipo'], estado: EstadoHerramienta, horas: number,
    extra: Partial<MovimientoHerrDemo> = {}) => {
    movimientosHerr.push({
      empresaId: 'emp-demo-1', herramientaId, tipo, estado, depositoId: herramientas.get(herramientaId)?.depositoId ?? null, tecnicoId: null, nombreFirma: null, firma: null, firmaEscrita: false,
      comentario: null, venceEn: null, usuarioId: 'usr-admin', horaServidor: hace(horas),
      hash: createHash('sha256').update(`${herramientaId}|${tipo}|${horas}`).digest('hex'), esperaFirma: false, ...extra,
    });
  };
  const dar = (herramientaId: string, tecnicoId: string, modalidad: TipoEntregaHerramienta, horas: number, venceHoras: number | null, motivo: string | null) => {
    const vence = venceHoras === null ? null : new Date(ahora + venceHoras * 3600_000).toISOString();
    asignacionesHerr.push({
      id: `asg-${herramientaId}`, empresaId: 'emp-demo-1', herramientaId, tecnicoId, modalidad, motivo, desde: hace(horas), vence,
      devueltaEn: null, estadoDevolucion: null, nota: null, confirmadaEn: hace(horas), version: 1,
    });
    const nombre = tecnicoId === 'usr-tec' ? 'Tomás Técnico' : 'Tamara Técnica';
    mov(herramientaId, 'entrega', modalidad === 'prestamo' ? 'prestada' : 'asignada', horas,
      { tecnicoId, nombreFirma: nombre, firmaEscrita: true, comentario: motivo, venceEn: vence });
  };
  her('her-taladro', 'TAL-01', 'Taladro percutor', 'Bosch', 'BSH-55821', 'dep-central', 'prestada');
  dar('her-taladro', 'usr-tec', 'prestamo', 20, 52, 'Fijar estantes en Palermo');
  her('her-pinza', 'PIN-01', 'Pinza amperométrica', 'Fluke', 'FLK-3021', 'dep-central', 'prestada');
  dar('her-pinza', 'usr-tec2', 'prestamo', 200, -30, 'Medir consumo de cámaras');
  her('her-mano', 'MAN-01', 'Juego de manómetros', 'Refco', 'RF-7781', 'dep-taller', 'asignada');
  dar('her-mano', 'usr-tec', 'asignacion', 900, null, null);
  her('her-detector', 'DET-01', 'Detector de fugas de gas', 'Testo', 'TS-316', 'dep-central', 'disponible', 'Calibrado en marzo.');
  mov('her-detector', 'entrega', 'prestada', 300, { tecnicoId: 'usr-tec2', nombreFirma: 'Tamara Técnica', firmaEscrita: true, venceEn: hace(150) });
  mov('her-detector', 'devolucion', 'disponible', 160, { tecnicoId: 'usr-tec2', nombreFirma: 'Tamara Técnica', firmaEscrita: true });
  asignacionesHerr.push({
    id: 'asg-detector-1', empresaId: 'emp-demo-1', herramientaId: 'her-detector', tecnicoId: 'usr-tec2', modalidad: 'prestamo', motivo: null,
    desde: hace(300), vence: hace(150), devueltaEn: hace(160), estadoDevolucion: 'ok', nota: null, confirmadaEn: hace(300), version: 2,
  });
  // Entregada y sin firmar: quien la recibió la tiene que confirmar en su app (ADR 159).
  her('her-remachadora', 'REM-01', 'Remachadora', 'Stanley', null, 'dep-central', 'asignada');
  asignacionesHerr.push({
    id: 'asg-remachadora', empresaId: 'emp-demo-1', herramientaId: 'her-remachadora', tecnicoId: 'usr-coord', modalidad: 'asignacion', motivo: null,
    desde: hace(3), vence: null, devueltaEn: null, estadoDevolucion: null, nota: null, confirmadaEn: null, version: 1,
  });
  mov('her-remachadora', 'entrega', 'asignada', 3, { tecnicoId: 'usr-coord' });
  her('her-soldadora', 'SOL-01', 'Soldadora inverter', 'Lusqtoff', 'LQ-120', 'dep-taller', 'en_reparacion');
  // Devuelta dañada: falta que la técnica firme la devolución en su app (ADR 160).
  asignacionesHerr.push({
    id: 'asg-soldadora', empresaId: 'emp-demo-1', herramientaId: 'her-soldadora', tecnicoId: 'usr-tec2', modalidad: 'asignacion', motivo: null,
    desde: hace(400), vence: null, devueltaEn: hace(73), estadoDevolucion: 'danada', nota: 'No enciende', confirmadaEn: hace(400), version: 2,
  });
  mov('her-soldadora', 'devolucion', 'en_reparacion', 73, { tecnicoId: 'usr-tec2', comentario: 'No enciende', esperaFirma: true, asignacionId: 'asg-soldadora' });
  mov('her-soldadora', 'estado', 'en_reparacion', 72, { comentario: 'No enciende: al service' });
  her('her-escalera', 'ESC-01', 'Escalera telescópica', null, null, 'dep-taller', 'extraviada');
  mov('her-escalera', 'estado', 'extraviada', 400, { comentario: 'No apareció en el recuento' });
  her('her-amoladora', 'AMO-01', 'Amoladora 115 mm', 'Black+Decker', null, 'dep-central', 'baja');
  mov('her-amoladora', 'estado', 'baja', 600, { comentario: 'Motor quemado, no conviene repararla' });
  return { herramientas, asignacionesHerr, movimientosHerr };
}

/** Auditorías de herramientas de ejemplo (ADR 041): una inicial revisada y un control en curso. */
function crearAuditorias(ahora: number) {
  const hace = (h: number) => new Date(ahora - h * 3600_000).toISOString();
  const E = 'emp-demo-1';
  const auditorias = new Map<string, AuditoriaDemo>();
  const respuestasAud = new Map<string, RespuestaAudDemo>();
  const itemsAud = new Map<string, ItemAudDemo>();
  const declaradas = new Map<string, DeclaradaDemo>();
  const programasAud = new Map<string, ProgramaAuditoria & { empresaId: string }>();
  const aud = (id: string, tipo: TipoAuditoria, mensaje: string | null, creado: number, vence: number) =>
    auditorias.set(id, { id, empresaId: E, tipo, mensaje, origen: 'manual', programaId: null, venceEn: hace(vence), creadoEn: hace(creado), creadoPor: 'usr-admin' });
  const resp = (id: string, auditoriaId: string, tecnicoId: string, estado: EstadoRespuestaAuditoria, enviada: number | null, revisada: number | null) =>
    respuestasAud.set(id, {
      id, empresaId: E, auditoriaId, tecnicoId, tipo: auditorias.get(auditoriaId)!.tipo as TipoAuditoria, estado, enviadaEn: enviada === null ? null : hace(enviada),
      lat: enviada === null ? null : -34.5889, lng: enviada === null ? null : -58.4305, precisionM: enviada === null ? null : 18,
      revisadaEn: revisada === null ? null : hace(revisada), version: 1,
    });
  const item = (id: string, respuestaId: string, descripcion: string, d: Partial<ItemAudDemo>) =>
    itemsAud.set(id, {
      id, empresaId: E, respuestaId, descripcion, esNueva: false, herramientaId: null, declaradaId: null, modalidad: null, estado: null,
      situacion: null, prestadaA: null, confirmacionPrestamo: null, fotoId: null, respondidoEn: null, lat: null, lng: null,
      revision: null, notaRevision: null, version: 1, ...d,
    });
  const lugar = { lat: -34.5889, lng: -58.4305 };

  // Inventario inicial: Tamara cargó dos herramientas (aceptadas); Tomás una que quedó observada.
  aud('aud-ini', 'inicial', 'Cargá todas las herramientas que tenés', 240, 192);
  resp('resp-ini-tec2', 'aud-ini', 'usr-tec2', 'revisada', 230, 220);
  item('it-ini-dest', 'resp-ini-tec2', 'Juego de destornilladores aislados', {
    declaradaId: 'dec-destornilladores', modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ini-dest',
    respondidoEn: hace(231), ...lugar, revision: 'aceptada', version: 3,
  });
  item('it-ini-mult', 'resp-ini-tec2', 'Multímetro digital', {
    declaradaId: 'dec-multimetro', modalidad: 'prestamo', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ini-mult',
    respondidoEn: hace(231), ...lugar, revision: 'aceptada', version: 3,
  });
  resp('resp-ini-tec', 'aud-ini', 'usr-tec', 'revisada', 226, 221);
  item('it-ini-esc', 'resp-ini-tec', 'Escalera chica de aluminio', {
    esNueva: true, modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ini-esc',
    respondidoEn: hace(227), ...lugar, revision: 'observada', notaRevision: 'Es del local Palermo, no tuya. No la cargues.', version: 3,
  });
  declaradas.set('dec-destornilladores', {
    id: 'dec-destornilladores', empresaId: E, tecnicoId: 'usr-tec2', descripcion: 'Juego de destornilladores aislados',
    modalidad: 'asignacion', estado: 'bien', situacion: 'activa', fotoId: 'foto-ini-dest', version: 1,
  });
  declaradas.set('dec-multimetro', {
    id: 'dec-multimetro', empresaId: E, tecnicoId: 'usr-tec2', descripcion: 'Multímetro digital',
    modalidad: 'prestamo', estado: 'bien', situacion: 'activa', fotoId: 'foto-ini-mult', version: 1,
  });

  // Control en curso: Tomás la está respondiendo; Tamara ya la envió y espera la revisión del pañol.
  aud('aud-ctl', 'control', 'Control de diciembre', 6, -42);
  resp('resp-ctl-tec', 'aud-ctl', 'usr-tec', 'pendiente', null, null);
  item('it-ctl-taladro', 'resp-ctl-tec', 'TAL-01 · Taladro percutor', { herramientaId: 'her-taladro', modalidad: 'prestamo' });
  item('it-ctl-mano', 'resp-ctl-tec', 'MAN-01 · Juego de manómetros', {
    herramientaId: 'her-mano', modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ctl-mano',
    respondidoEn: hace(3), ...lugar, version: 2,
  });
  resp('resp-ctl-tec2', 'aud-ctl', 'usr-tec2', 'enviada', 2, null);
  item('it-ctl-pinza', 'resp-ctl-tec2', 'PIN-01 · Pinza amperométrica', {
    herramientaId: 'her-pinza', modalidad: 'prestamo', estado: 'danada', situacion: 'la_tengo', fotoId: 'foto-ctl-pinza',
    respondidoEn: hace(2.2), ...lugar, version: 2,
  });
  item('it-ctl-dest', 'resp-ctl-tec2', 'Juego de destornilladores aislados', {
    declaradaId: 'dec-destornilladores', modalidad: 'asignacion', estado: 'bien', situacion: 'prestada', prestadaA: 'usr-tec',
    confirmacionPrestamo: 'pendiente', fotoId: 'foto-ctl-dest', respondidoEn: hace(2.2), ...lugar, version: 2,
  });
  item('it-ctl-mult', 'resp-ctl-tec2', 'Multímetro digital', {
    declaradaId: 'dec-multimetro', modalidad: 'prestamo', estado: 'bien', situacion: 'perdida', respondidoEn: hace(2.1), ...lugar, version: 2,
  });
  item('it-ctl-lint', 'resp-ctl-tec2', 'Linterna frontal', {
    esNueva: true, modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ctl-lint',
    respondidoEn: hace(2.1), ...lugar, version: 2,
  });

  programasAud.set('prog-quincenal', {
    id: 'prog-quincenal', empresaId: E, nombre: 'Control quincenal', tecnicos: [], porMes: 2, horaDesde: 9, horaHasta: 12,
    plazoHoras: 48, activo: true, proximaEn: proximaAuditoriaDemo(ahora, 2, 9, 12), version: 1,
  });
  return { auditorias, respuestasAud, itemsAud, declaradas, programasAud };
}

/** Como privado.proxima_auditoria: un día al azar (unos 30/porMes días después) y una hora al azar del horario, hora de Argentina. */
function proximaAuditoriaDemo(desde: number, porMes: number, horaDesde: number, horaHasta: number): string {
  const AR = -3 * 3600_000;
  const dia = new Date(desde + (30 / porMes) * (0.5 + Math.random()) * 86400_000 + AR);
  dia.setUTCHours(0, 0, 0, 0);
  const minutos = horaDesde * 60 + Math.floor(Math.random() * (horaHasta - horaDesde) * 60);
  let res = dia.getTime() + minutos * 60_000 - AR;
  if (res <= desde) res += 86400_000;
  return new Date(res).toISOString();
}

async function gestionaAuditoriasDemo(empresaId: string) {
  return (await puedeEn(empresaId, 'herramientas.auditar')) || (await puedeEn(empresaId, 'herramientas.administrar'));
}

function aAuditoriaResumen(a: AuditoriaDemo): AuditoriaResumen {
  const r = [...estado().respuestasAud.values()].filter((x) => x.auditoriaId === a.id);
  return {
    id: a.id, tipo: a.tipo, mensaje: a.mensaje, origen: a.origen, venceEn: a.venceEn, creadoEn: a.creadoEn,
    creadoPorNombre: a.creadoPor ? nombreDe(a.creadoPor) || null : null, total: r.length,
    enviadas: r.filter((x) => x.estado !== 'pendiente').length, revisadas: r.filter((x) => x.estado === 'revisada').length,
  };
}

const itemsDeRespuesta = (respuestaId: string) => [...estado().itemsAud.values()].filter((i) => i.respuestaId === respuestaId);

function aRespuestaResumenDemo(r: RespuestaAudDemo): RespuestaAuditoriaResumen {
  const a = estado().auditorias.get(r.auditoriaId)!;
  const items = itemsDeRespuesta(r.id);
  return {
    id: r.id, auditoriaId: r.auditoriaId, tipo: r.tipo, mensaje: a.mensaje, tecnicoId: r.tecnicoId, tecnicoNombre: nombreDe(r.tecnicoId),
    estado: r.estado, venceEn: a.venceEn, enviadaEn: r.enviadaEn, cantidadItems: items.length,
    observados: items.filter((i) => i.revision === 'observada').length,
  };
}

/** Como privado.respuesta_propia_pendiente. */
async function respuestaPropiaPendiente(empresaId: string, respuestaId: string): Promise<RespuestaAudDemo | { ok: false; codigo: CodigoError; mensaje: string }> {
  const u = await usuarioActual();
  const r = estado().respuestasAud.get(respuestaId);
  if (!u || !r || r.empresaId !== empresaId || r.tecnicoId !== u.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta auditoría no es tuya.' };
  if (r.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Esta auditoría ya se envió.' };
  return r;
}

const fechaCorta = (iso: string) => diaMesHoraLatina(iso);

/** Historial de cambios de ejemplo (ADR 042): de personas, del sistema y de otra empresa (no se ve). */
function crearHistorial(ahora: number) {
  const lista: Array<Cambio & { empresaId: string }> = [];
  const n = (id: string | null) => ({ 'usr-admin': 'Ana Administradora', 'usr-coord': 'Carlos Coordinador', 'usr-tec': 'Tomás Técnico' } as Record<string, string>)[id ?? ''] ?? null;
  const c = (horas: number, empresaId: string, actorId: string | null, accion: Cambio['accion'], tabla: string, registroId: string,
    antes: Record<string, unknown> | null, despues: Record<string, unknown> | null) => {
    lista.push({
      id: `cam-${lista.length + 1}`, empresaId, creadoEn: new Date(ahora - horas * 3600_000).toISOString(), accion, tabla, registroId,
      actorId, actorNombre: n(actorId), actorTipo: actorId ? 'usuario' : 'sistema', titulo: '', resumen: '',
      campos: camposCambiados(accion, antes, despues), antes, despues,
    });
  };
  c(120, 'emp-demo-1', 'usr-tec', 'UPDATE', 'ordenes_trabajo', 'ot-1',
    { numero: 1, titulo: 'Cámara de frío no enfría', estado: 'asignada', version: 2 }, { numero: 1, titulo: 'Cámara de frío no enfría', estado: 'en_curso', version: 3 });
  c(100, 'emp-demo-1', 'usr-admin', 'DELETE', 'sitios', 'sit-viejo',
    { nombre: 'Depósito Barracas viejo', direccion: 'Av. Montes de Oca 1500', activo: false }, null);
  c(70, 'emp-demo-1', null, 'INSERT', 'ordenes_trabajo', 'ot-7',
    null, { numero: 7, titulo: 'Limpieza de campana', tipo: 'preventiva', estado: 'nueva', prioridad: 'media' });
  c(50, 'emp-demo-1', 'usr-admin', 'INSERT', 'invitaciones', 'inv-1', null, { email: 'nora@demo.gior', nombre: 'Nora Nueva' });
  c(30, 'emp-demo-1', 'usr-admin', 'UPDATE', 'roles', 'rol-panol',
    { nombre: 'Pañol / Suministro', descripcion: 'Pañol', version: 1 }, { nombre: 'Pañol / Suministro', descripcion: 'Pañol, depósitos y entregas', version: 2 });
  c(26, 'emp-demo-1', 'usr-coord', 'INSERT', 'ordenes_trabajo', 'ot-3',
    null, { numero: 3, titulo: 'Revisar cámara de frío', tipo: 'correctiva', estado: 'nueva', prioridad: 'alta' });
  c(5, 'emp-demo-1', 'usr-admin', 'UPDATE', 'herramientas', 'her-soldadora',
    { codigo: 'SOL-01', nombre: 'Soldadora inverter', estado: 'disponible', version: 1 }, { codigo: 'SOL-01', nombre: 'Soldadora inverter', estado: 'en_reparacion', version: 2 });
  c(2, 'emp-demo-1', 'usr-admin', 'UPDATE', 'locales', 'loc-palermo',
    { nombre: 'Palermo', codigo: 'PAL', horario: 'Lunes a domingo de 9 a 23', version: 1 }, { nombre: 'Palermo', codigo: 'PAL', horario: 'Lunes a domingo de 8 a 24', version: 2 });
  // Una persona que ya no está en la empresa y filas sin nombre propio (informe 16/12).
  c(90, 'emp-demo-1', 'usr-ex', 'UPDATE', 'ordenes_trabajo', 'ot-1',
    { numero: 1, titulo: 'Cámara de frío no enfría', prioridad: 'media', version: 1 }, { numero: 1, titulo: 'Cámara de frío no enfría', prioridad: 'alta', version: 2 });
  c(8, 'emp-demo-1', 'usr-tec', 'INSERT', 'fichas_turno', 'fic-1', null, { usuario_id: 'usr-tec', inicio: new Date(ahora - 8 * 3600_000).toISOString(), hash_contenido: 'a1b2' });
  c(3, 'emp-demo-2', 'usr-admin', 'UPDATE', 'locales', 'loc-otra', { nombre: 'Cafetería Centro' }, { nombre: 'Cafetería Centro Norte' });
  return lista;
}

/** Como el trigger privado.auditar(): guarda el cambio con las columnas en snake_case. */
function registrarCambioDemo(empresaId: string, actorId: string | null, accion: Cambio['accion'], tabla: string, registroId: string,
  antes: object | null, despues: object | null) {
  const snake = (o: object | null) =>
    o ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'empresaId').map(([k, v]) => [k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`), v])) : null;
  const a = snake(antes);
  const d = snake(despues);
  estado().historial.push({
    id: `cam-${crypto.randomUUID()}`, empresaId, creadoEn: new Date().toISOString(), accion, tabla, registroId, actorId,
    actorNombre: actorId ? nombreDe(actorId) || null : null, actorTipo: actorId ? 'usuario' : 'sistema',
    titulo: '', resumen: '', campos: camposCambiados(accion, a, d), antes: a, despues: d,
  });
}

/** Título y resumen del cambio, con los nombres y códigos de la demo (como contextoHistorial en el repositorio real). */
function describirCambioDemo(x: Cambio): Cambio {
  const e = estado();
  const nombres = new Map(e.usuarios.map((u) => [u.usuarioId, u.nombre]));
  const codigos = new Map<string, string>();
  for (const o of e.ordenes.values()) codigos.set(o.id, codigoNumero('OT', o.numero));
  for (const t of e.tickets.values()) codigos.set(t.id, codigoNumero('TK', t.numero));
  for (const s of e.solicitudes.values()) codigos.set(s.id, codigoNumero('SOL', s.numero));
  for (const en of e.entregas.values()) codigos.set(en.id, codigoNumero('ENT', en.numero));
  return {
    ...x,
    actorNombre: x.actorId ? nombres.get(x.actorId) ?? null : null,
    titulo: tituloRegistro(x.antes, x.despues, { tabla: x.tabla, nombres, codigos }),
    resumen: resumenCambios(x.accion, x.antes, x.despues, x.campos),
  };
}

/** Nombre y apellido, como en la base (los usuarios demo tienen todo en el nombre). */
const nombreDe = (usuarioId: string) => {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  return u ? `${u.nombre} ${u.apellido ?? ''}`.trim() : '';
};

/** Igual que privado.items_entrega + resumen_items de la base. */
function itemsVista(items: ItemEntrega[]) {
  return items.map((i) => {
    const a = i.articuloId ? estado().articulos.get(i.articuloId) : undefined;
    return { ...i, nombre: a?.nombre ?? i.descripcion ?? '', codigo: a?.codigo ?? null, unidad: a?.unidad ?? 'u', categoria: a?.categoria ?? i.categoria };
  });
}
function resumenItems(items: ItemEntrega[]) {
  const v = itemsVista(items);
  return v.slice(0, 3).map((i) => `${i.cantidad.toLocaleString('es-AR')} ${i.unidad} ${i.nombre}`).join(', ') + (v.length > 3 ? ` y ${v.length - 3} más` : '');
}

function notificarDemo(empresaId: string, usuarioId: string | null, tipo: string, titulo: string, cuerpo: string, enlace: string) {
  // Como privado.notificar(): respeta lo que eligió la persona, salvo los avisos obligatorios (ADR 130).
  if (!usuarioId || (!avisoObligatorio(tipo) && estado().avisos.get(`${empresaId}|${usuarioId}|${tipo}`) === false)) return;
  estado().notificaciones.push({
    id: `not-${crypto.randomUUID()}`, empresaId, usuarioId, tipo, titulo: titulo.slice(0, 80), cuerpo: cuerpo.slice(0, 300),
    enlace, entidadId: entidadDeEnlace(enlace), leida: false, creadoEn: new Date().toISOString(),
  });
}
/** Como la columna entidad_id: de qué es el aviso, sacado del enlace (/admin/ordenes/ot-1 → ot-1). */
const entidadDeEnlace = (enlace: string) => /^\/admin\/[a-z-]+\/([^/?#]+)$/.exec(enlace)?.[1] ?? null;

/** Lo que salió del depósito con una entrega en mano vuelve (al cancelarla o si el técnico no la recibió). */
function devolverStockEntregaDemo(x: EntregaDemo, motivo: string) {
  const e = estado();
  for (const m of e.movimientos.filter((mv) => mv.grupoId === x.id && mv.tipo === 'egreso')) {
    e.movimientos.push({ ...m, id: `mov-${crypto.randomUUID()}`, tipo: 'ingreso', cantidad: -m.cantidad, motivo, creadoEn: new Date().toISOString() });
  }
}

function aEntregaResumen(e: EntregaDemo): EntregaResumen {
  return {
    id: e.id, numero: e.numero, tecnicoId: e.tecnicoId, tecnicoNombre: nombreDe(e.tecnicoId), modo: e.modo, sitioId: e.sitioId,
    sitioNombre: e.sitioId ? (estado().sitios.get(e.sitioId)?.nombre ?? '') : '', estado: e.estado, cantidadItems: e.items.length,
    esperaFirma: esperaFirmaDemo(e), avisadoCercaEn: e.avisadoCercaEn, creadoEn: e.creadoEn, creadoPorNombre: nombreDe(e.creadoPor),
  };
}

const codigoOt = (n: number) => `OT-${String(n).padStart(6, '0')}`;
const opcionesCrearOrden = { sinDespacho: false };

/** Personas con un permiso sobre el local (como privado.usuarios_con_permiso). */
function alcanceDemo(u: UsuarioDemo, empresaId: string, permiso: CodigoPermiso) {
  const rol = u.membresias[empresaId] && !u.inactivo?.[empresaId] ? estado().roles.get(u.membresias[empresaId]!) : undefined;
  return rol?.activo ? rol.permisos[permiso] : undefined;
}
function usuariosConPermiso(permiso: CodigoPermiso, empresaId: string, localId: string | null) {
  return estado().usuarios.filter((u) => {
    const a = alcanceDemo(u, empresaId, permiso);
    return a === 'empresa' || (a === 'locales_asignados' && localId !== null && !!u.locales?.[empresaId]?.includes(localId));
  });
}

// ---- Avisos (ADR 030): como privado.avisar_con_permiso() y privado.avisar_local(). Nunca a quien hizo la acción.
interface Aviso { tipo: string; titulo: string; cuerpo: string; enlace: string }
/**
 * Como privado.otro_aprueba_solicitud(): alguien que no la pidió puede aprobarla (ADR 103). Si quien pide administra
 * roles, solo cuenta otro administrador (ADR 140): el administrador aprueba la suya si es el único.
 */
function otroApruebaDemo(x: { empresaId: string; localId: string | null; solicitanteId: string }) {
  const admins = new Set(usuariosConPermiso('roles.administrar', x.empresaId, null).map((u) => u.usuarioId));
  const pideAdmin = admins.has(x.solicitanteId);
  return usuariosConPermiso('solicitudes.aprobar', x.empresaId, x.localId).some(
    (p) => p.usuarioId !== x.solicitanteId && (!pideAdmin || admins.has(p.usuarioId)),
  );
}
function avisarConPermisoDemo(permiso: CodigoPermiso, empresaId: string, localId: string | null, a: Aviso, actor: string | null) {
  for (const u of usuariosConPermiso(permiso, empresaId, localId)) {
    if (u.usuarioId !== actor) notificarDemo(empresaId, u.usuarioId, a.tipo, a.titulo, a.cuerpo, a.enlace);
  }
}
function avisarLocalDemo(permiso: CodigoPermiso, empresaId: string, localId: string, a: Aviso, actor: string | null, excluir: string[] = []) {
  for (const u of usuariosConPermiso(permiso, empresaId, localId)) {
    if (u.usuarioId === actor || excluir.includes(u.usuarioId)) continue;
    if (alcanceDemo(u, empresaId, permiso) === 'locales_asignados' || estado().avisos.get(`${empresaId}|${u.usuarioId}|${a.tipo}`) === true) {
      notificarDemo(empresaId, u.usuarioId, a.tipo, a.titulo, a.cuerpo, a.enlace);
    }
  }
}
/** Quienes asignan las OT de ese local por tenerlo a cargo (como privado.asigna_en_su_local). */
const asignanEnSuLocalDemo = (empresaId: string, localId: string) =>
  usuariosConPermiso('ordenes.asignar', empresaId, localId).filter((u) => alcanceDemo(u, empresaId, 'ordenes.asignar') === 'locales_asignados').map((u) => u.usuarioId);
function avisosOtCreadaDemo(o: OrdenDemo, actor: string | null) {
  const local = estado().locales.get(o.localId)?.nombre ?? 'tu local';
  const urgente = o.atencion === 'inmediata';
  const asignan = asignanEnSuLocalDemo(o.empresaId, o.localId);
  // ADR 165: el supervisor regional recibe el suyo, para asignar (las urgencias en manual ya avisan aparte).
  if (!urgente || (estado().despacho.get(o.empresaId)?.modo ?? 'manual') !== 'manual') {
    for (const id of asignan) {
      if (id === actor) continue;
      notificarDemo(o.empresaId, id, 'ot.para_asignar', `${urgente ? 'Urgente para asignar' : 'Para asignar'}: ${o.titulo}`,
        `${local}. Si todavía no tiene técnico, asignalo vos. · ${codigoOt(o.numero)}`, `/admin/ordenes/${o.id}`);
    }
  }
  avisarLocalDemo('ordenes.ver', o.empresaId, o.localId, {
    tipo: urgente ? 'local.urgencia' : 'local.ot_nueva',
    titulo: `${urgente ? 'Urgencia' : 'Trabajo nuevo'}: ${o.titulo}`, cuerpo: `${local}${cuandoAviso(o)} · ${codigoOt(o.numero)}`, enlace: `/admin/ordenes/${o.id}`,
  }, actor, asignan);
}
function avisosOtTecnicoDemo(o: OrdenDemo, tecnicoId: string, actor: string | null) {
  const local = estado().locales.get(o.localId)?.nombre ?? 'tu local';
  avisarLocalDemo('ordenes.ver', o.empresaId, o.localId, {
    tipo: 'local.tecnico', titulo: `Asignamos a ${nombreDe(tecnicoId) || 'un técnico'}: ${o.titulo}`, cuerpo: `${local}${cuandoAviso(o)} · ${codigoOt(o.numero)}`,
    enlace: `/admin/ordenes/${o.id}`,
  }, actor);
}
const paraSaber = (tipo: string) => (AVISOS_PARA_SABER as readonly string[]).includes(tipo);
function avisosOtEstadoDemo(o: OrdenDemo, nuevo: EstadoOrden, actor: string | null) {
  const local = estado().locales.get(o.localId)?.nombre ?? '';
  const cod = codigoOt(o.numero);
  const enlace = `/admin/ordenes/${o.id}`;
  // Una sola vez "empezó" y "terminada" por OT (como privado.avisos_ot_estado, ADR 158). El historial ya tiene este paso.
  const veces = o.historial.filter((h) => h.a === nuevo).length;
  if (nuevo === 'pausada' || ((nuevo === 'en_curso' || nuevo === 'finalizada') && veces <= 1)) {
    const que = nuevo === 'en_curso' ? 'Empezaron' : nuevo === 'pausada' ? 'En pausa' : 'Terminaron';
    avisarLocalDemo('ordenes.ver', o.empresaId, o.localId, { tipo: 'local.ot_estado', titulo: `${que}: ${o.titulo}`, cuerpo: `${local || 'Tu local'} · ${cod}`, enlace }, actor);
  }
  if (nuevo === 'finalizada') {
    avisarConPermisoDemo('ordenes.validar', o.empresaId, o.localId, { tipo: 'ot.finalizada', titulo: `Para validar: ${o.titulo}`, cuerpo: `${local} · ${cod}`, enlace }, actor);
  }
  if (nuevo === 'devuelta' || nuevo === 'cancelada') {
    for (const t of o.asignados) {
      if (t.id === actor) continue;
      notificarDemo(o.empresaId, t.id, `ot.${nuevo}`, nuevo === 'devuelta' ? `Te devolvieron: ${o.titulo}` : `Se canceló: ${o.titulo}`, `${local} · ${cod}`, enlace);
    }
  }
}
const ESTADO_TICKET_AVISO: Record<EstadoTicket, string> = {
  abierto: 'Reabierto', en_revision: 'En revisión', convertido_en_ot: 'Armamos el trabajo', resuelto: 'Resuelto', cerrado: 'Cerrado',
  rechazado: 'Rechazado', unido: 'Unido a otro pedido',
};
function avisoTicketEstadoDemo(t: TicketDemo, actor: string | null) {
  if (!t.creadoPor || t.creadoPor === actor) return;
  // "Con OT" y "OT nueva en tu local" son la misma noticia: va una sola (ADR 158).
  if (
    t.estado === 'convertido_en_ot' && t.otId &&
    estado().notificaciones.some((n) => n.usuarioId === t.creadoPor && n.enlace === `/admin/ordenes/${t.otId}` && (n.tipo === 'local.ot_nueva' || n.tipo === 'local.urgencia'))
  ) return;
  notificarDemo(t.empresaId, t.creadoPor, 'ticket.estado', `${ESTADO_TICKET_AVISO[t.estado]}: ${t.titulo}`,
    `${estado().locales.get(t.localId)?.nombre ?? ''} · ${codigoTicket(t.numero)}`, `/admin/tickets/${t.id}`);
}

/** Nombre del local de la OT para el renglón de abajo de los avisos. */
function localDemo(o: OrdenDemo) {
  return estado().locales.get(o.localId)?.nombre ?? 'Sin local';
}

function avisarGestoresDemo(o: OrdenDemo, tipo: string, titulo: string, cuerpo: string) {
  for (const u of usuariosConPermiso('ordenes.asignar', o.empresaId, o.localId)) {
    notificarDemo(o.empresaId, u.usuarioId, tipo, titulo, cuerpo, `/admin/ordenes/${o.id}`);
  }
}

/** " · 31/12 a las 10:00" (o " · 31/12" sin hora) si está programada: la lista lo cambia por "hoy" o "mañana". */
function cuandoAviso(o: OrdenDemo) {
  return o.atencion !== 'inmediata' && o.programadaPara
    ? ` · ${esSinHora(o.programadaPara) ? diaMesHoraLatina(o.programadaPara).slice(0, 5) : diaMesHoraLatina(o.programadaPara).replace(' ', ' a las ')}`
    : '';
}

/** Aviso al técnico: recién cuando queda asignado (ADR 029). */
function avisarTecnicoDemo(o: OrdenDemo, usuarioId: string) {
  const l = estado().locales.get(o.localId);
  const local = [l?.nombre, l?.direccion].filter(Boolean).join(', ');
  const urgente = o.atencion === 'inmediata';
  const cuando = cuandoAviso(o);
  notificarDemo(o.empresaId, usuarioId, urgente ? 'ot.asignada_urgente' : 'ot.asignada',
    urgente ? `Urgente: ${o.titulo}` : `Trabajo nuevo: ${o.titulo}`,
    `${local}${cuando} · ${codigoOt(o.numero)}`, `/admin/ordenes/${o.id}`);
}

/** Como privado.candidatos_despacho(). */
function candidatosDemo(o: Pick<OrdenDemo, 'empresaId' | 'localId' | 'areaId' | 'atencion' | 'programadaPara'>) {
  const e = estado();
  const momento = o.atencion === 'inmediata' || !o.programadaPara ? new Date() : new Date(o.programadaPara);
  const turnosEmpresa = [...e.turnos.values()].filter((t) => t.empresaId === o.empresaId);
  const usaTurnos = turnosEmpresa.some(
    (t) => Date.parse(t.fin) > momento.getTime() - 30 * 86400_000 && Date.parse(t.inicio) < momento.getTime() + 30 * 86400_000,
  );
  const local = e.locales.get(o.localId);
  const tecnicos = e.usuarios
    .filter((u) => esTecnico(u.usuarioId, o.empresaId))
    .map((u) => {
      const perfil = e.perfiles.get(`${o.empresaId}|${u.usuarioId}`);
      const ultima = e.posiciones.filter((p) => p.empresaId === o.empresaId && p.usuarioId === u.usuarioId && !p.simulada).at(-1);
      return {
        id: u.usuarioId,
        especialidades: perfil?.especialidades ?? [],
        locales: perfil?.locales ?? [],
        turnos: turnosEmpresa.filter((t) => t.usuarioId === u.usuarioId),
        ultimaPosicion: ultima ? { lat: ultima.lat, lng: ultima.lng, en: ultima.registradaEn } : null,
        carga: [...e.ordenes.values()].filter(
          (x) => x.empresaId === o.empresaId && ['asignada', 'en_curso', 'pausada', 'devuelta'].includes(x.estado)
            && x.asignados.some((a) => a.id === u.usuarioId),
        ).length,
      };
    });
  return candidatosDespacho(
    tecnicos,
    { localId: o.localId, areaId: o.areaId, atencion: o.atencion, momento, local: local?.lat != null && local.lng != null ? { lat: local.lat, lng: local.lng } : null },
    usaTurnos,
  );
}

/** Como privado.despachar_ot(): automático asigna; si no hay nadie o es manual e inmediata, avisa a la gestión. */
function despacharDemo(o: OrdenDemo) {
  if (o.estado !== 'nueva' || o.asignados.length > 0) return;
  const cod = codigoOt(o.numero);
  if ((estado().despacho.get(o.empresaId)?.modo ?? 'manual') === 'manual') {
    if (o.atencion === 'inmediata') {
      avisarGestoresDemo(o, 'ot.inmediata', `Urgente para asignar: ${o.titulo}`, `${localDemo(o)}. Todavía no tiene técnico. · ${cod}`);
    }
    return;
  }
  const c = candidatosDemo(o).find((x) => x.apto);
  if (!c) {
    avisarGestoresDemo(o, 'ot.sin_tecnico', `Sin técnico disponible: ${o.titulo}`, `${localDemo(o)}. Asignala a mano. · ${cod}`);
    return;
  }
  const ahora = new Date().toISOString();
  o.asignados = [{ id: c.id, principal: true }];
  o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: 'nueva', a: 'asignada', motivo: null, por: 'Sistema' });
  o.estado = 'asignada';
  o.version += 1;
  o.asignacionAutomatica = {
    usuarioId: c.id, cobertura: c.cobertura, turno: c.turno, distanciaM: c.distanciaM === null ? null : Math.round(c.distanciaM), carga: c.carga, en: ahora,
  };
  avisarTecnicoDemo(o, c.id);
  avisosOtTecnicoDemo(o, c.id, null);
}

/** Como privado.ticket_al_despacho(): en automático, un ticket con especialidad pasa solo a OT. */
/** Al enviar una recorrida: un ticket por tarea y por equipo que no anda (como privado.procesar_relevamiento – ADR 114). */
function procesarRelevamientoDemo(o: OrdenDemo, respuestaId: string, def: DefinicionFormulario, valores: Valores, actor: string) {
  const e = estado();
  const nuevo = (origenItem: string, datos: DatosTicket) => {
    const ya = [...e.tickets.values()].some((t) => t.respuestaId === respuestaId && t.origenItem === origenItem);
    if (ya) return;
    const numero = Math.max(0, ...[...e.tickets.values()].filter((t) => t.empresaId === o.empresaId).map((t) => t.numero)) + 1;
    const id = `tk-${crypto.randomUUID()}`;
    const tk: TicketDemo = {
      ...datos, id, numero, empresaId: o.empresaId, estado: 'abierto', creadoEn: new Date().toISOString(), creadoPor: actor,
      atencion: 'programada', otId: null, motivo: null, unidoAId: null, resueltoEn: null, version: 1, mensajes: [],
      respuestaId, origenItem,
    };
    e.tickets.set(id, tk);
    avisarConPermisoDemo('tickets.gestionar', o.empresaId, tk.localId, {
      tipo: 'ticket.nuevo',
      titulo: `Ticket nuevo: ${tk.titulo}`,
      cuerpo: `${e.locales.get(tk.localId)?.nombre ?? ''} · ${codigoTicket(numero)}`, enlace: `/admin/tickets/${id}`,
    }, actor);
    ticketAlDespachoDemo(tk);
  };
  const pie = `\n\nRelevado en ${codigoOt(o.numero)} · ${o.titulo}`;
  for (const campo of todosLosCampos(def)) {
    const v = valores[campo.id];
    if (!Array.isArray(v)) continue;
    if (campo.tipo === 'tareas') {
      for (const t of v as TareaRelevada[]) {
        const area = t.especialidad_id && e.areas.get(t.especialidad_id)?.empresaId === o.empresaId ? t.especialidad_id : null;
        nuevo(`${campo.id}:${t.id}`, {
          localId: o.localId, equipoId: null, areaId: area, titulo: t.descripcion.trim().slice(0, 120),
          descripcion: t.descripcion.trim() + pie, urgencia: t.urgencia,
        });
      }
    } else if (campo.tipo === 'equipos_local') {
      const cfg = campo.config as { crear_tickets?: boolean; marcar_fuera_de_servicio?: boolean } | undefined;
      for (const r of v as EquipoRelevado[]) {
        const eq = e.equipos.get(r.equipo_id);
        if (!eq || eq.localId !== o.localId) continue;
        if (cfg?.crear_tickets !== false) {
          nuevo(`${campo.id}:${eq.id}`, {
            localId: o.localId, equipoId: eq.id, areaId: eq.areaId, titulo: `Fuera de servicio: ${eq.nombre}`.slice(0, 120),
            descripcion: (r.detalle?.trim() || 'El equipo no funciona.') + pie, urgencia: 'alta',
          });
        }
        if (cfg?.marcar_fuera_de_servicio !== false && (eq.estado === 'operativo' || eq.estado === 'con_falla')) eq.estado = 'fuera_de_servicio';
      }
    }
  }
}

function ticketAlDespachoDemo(t: TicketDemo) {
  const cfg = estado().despacho.get(t.empresaId);
  if (cfg?.modo !== 'automatico' || !cfg.ticketsAOt || !t.areaId || t.estado !== 'abierto') return;
  const e = estado();
  const numero = Math.max(0, ...[...e.ordenes.values()].filter((o) => o.empresaId === t.empresaId).map((o) => o.numero)) + 1;
  const id = `ot-${crypto.randomUUID()}`;
  const ahora = new Date().toISOString();
  e.ordenes.set(id, {
    id, empresaId: t.empresaId, localId: t.localId, numero, tipo: 'correctiva', titulo: t.titulo, descripcion: t.descripcion,
    prioridad: t.urgencia, atencion: t.atencion ?? 'programada', areaId: t.areaId, programadaPara: null, venceEn: null,
    estado: 'nueva', creadoEn: ahora, version: 1, ticketId: t.id,
    equipos: t.equipoId ? [t.equipoId] : [], formularios: [], asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
    historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: 'Sistema' }], comentarios: [],
  });
  t.estado = 'convertido_en_ot';
  t.otId = id;
  t.version += 1;
  mensajeSistema(t, `Se creó la ${codigoOt(numero)} automáticamente`, null);
  avisosOtCreadaDemo(e.ordenes.get(id)!, t.creadoPor);
  despacharDemo(e.ordenes.get(id)!);
}

// ---- Solicitudes (ADR 035): como las funciones de la base.
const codigoSolicitud = (n: number) => `SOL-${String(n).padStart(6, '0')}`;

/** Stock en pañol y depósitos (sin las cajas de los técnicos), menos lo reservado para solicitudes (ADR 096). */
const disponibleDemo = (articuloId: string) =>
  [...estado().depositos.values()].filter((d) => d.activo && d.tipo !== 'movil_tecnico').reduce((t, d) => t + saldoDemo(articuloId, d.id), 0)
  - estado().reservas.filter((r) => r.articuloId === articuloId && !r.liberada).reduce((t, r) => t + r.cantidad, 0);

const usaStockDemo = (empresaId: string) => estado().empresas.find((x) => x.id === empresaId)?.usaStock ?? false;

const redondo = (n: number) => Math.round(n * 100) / 100;

/** Como privado.cantidades_solicitud() (ADR 129): entregado, en camino, lo que ya salió del depósito y lo que falta. */
function cantidadesSolicitudDemo(x: SolicitudDemo) {
  return x.items.map((i, item) => {
    let entregada = 0, enCamino = 0, descontada = 0;
    for (const l of estado().entregasSolicitud) {
      if (l.solicitudId !== x.id || l.item !== item) continue;
      const e = estado().entregas.get(l.entregaId);
      if (!e) continue;
      if (e.estado === 'entregada') entregada += l.cantidad;
      if (e.estado === 'pendiente') enCamino += l.cantidad;
      if ((e.modo === 'en_mano' && e.estado !== 'cancelada') || (e.modo === 'retiro' && e.estado === 'entregada')) descontada += l.cantidad;
    }
    return { entregada: redondo(entregada), enCamino: redondo(enCamino), descontada: redondo(descontada),
      falta: Math.max(0, redondo(i.cantidad - entregada - enCamino)) };
  });
}

const reservadaDemo = (x: SolicitudDemo, item: number) =>
  estado().reservas.filter((r) => r.solicitudId === x.id && r.item === item && !r.liberada).reduce((t, r) => t + r.cantidad, 0);

/** Como privado.reservar_solicitud(): aparta lo que haya libre de lo que todavía no salió del depósito. */
function reservarSolicitudDemo(x: SolicitudDemo) {
  if (!usaStockDemo(x.empresaId)) return;
  const c = cantidadesSolicitudDemo(x);
  x.items.forEach((i, item) => {
    if (!i.articuloId) return;
    const actual = reservadaDemo(x, item);
    const hay = Math.max(0, Math.min(i.cantidad - c[item]!.descontada, Math.max(0, disponibleDemo(i.articuloId)) + actual));
    if (hay === actual) return;
    for (const r of estado().reservas) if (r.solicitudId === x.id && r.item === item) r.liberada = true;
    if (hay > 0) estado().reservas.push({ solicitudId: x.id, item, articuloId: i.articuloId, cantidad: hay, liberada: false });
  });
}

/** Como privado.recalcular_solicitud(): el estado por lo entregado y lo que está en camino. Devuelve si cambió. */
function recalcularSolicitudDemo(x: SolicitudDemo) {
  if (!['en_panol', 'en_compras', 'para_retirar'].includes(x.estado)) return false;
  const c = cantidadesSolicitudDemo(x);
  const falta = c.reduce((t, i) => t + i.falta, 0);
  const camino = c.reduce((t, i) => t + i.enCamino, 0);
  const nuevo: EstadoSolicitud = falta === 0 && camino === 0 ? 'entregada' : falta === 0 ? 'para_retirar' : x.estado === 'en_compras' ? 'en_compras' : 'en_panol';
  const ligadas = estado().entregasSolicitud.filter((l) => l.solicitudId === x.id);
  const ultima = [...new Set(ligadas.map((l) => l.entregaId))]
    .map((id) => estado().entregas.get(id)!)
    .filter((e) => e && e.estado !== 'cancelada')
    .sort((a, b) => Number(b.estado === 'pendiente') - Number(a.estado === 'pendiente') || b.numero - a.numero)[0];
  if (nuevo === 'entregada') liberarReservasDemo(x);
  else if (nuevo !== 'en_compras') reservarSolicitudDemo(x);
  const cambio = nuevo !== x.estado;
  Object.assign(x, { estado: nuevo, entregaId: ultima?.id ?? null,
    depositoId: ligadas.find((l) => l.entregaId === ultima?.id)?.depositoId ?? null, version: x.version + 1 });
  return cambio;
}

/** "Cinta aisladora: 4 u; Precintos x100: 4 paq" (como privado.texto_cantidades). */
const textoCantidades = (items: Array<{ descripcion: string; cantidad: number; unidad: string }>) =>
  items.map((i) => `${i.descripcion}: ${i.cantidad.toLocaleString('es-AR', { maximumFractionDigits: 2 })} ${i.unidad}`).join('; ');

function liberarReservasDemo(x: SolicitudDemo) {
  for (const r of estado().reservas) if (r.solicitudId === x.id) r.liberada = true;
}

/** Como privado.destino_solicitud(): el área del tipo; la falta de stock no lo manda a compras (ADR 169). */
function destinoSolicitudDemo(x: SolicitudDemo): { estado: EstadoSolicitud; areaId: string | null } {
  const e = estado();
  const areas = [...e.areasSolicitud.values()].filter((a) => a.empresaId === x.empresaId && a.activo);
  const tipo = x.tipoId ? e.tiposSolicitud.get(x.tipoId) : undefined;
  const delTipo = areas.find((a) => a.id === tipo?.areaId);
  const entrega = delTipo ?? areas.find((a) => a.funcion === 'entrega') ?? null;
  if (entrega?.funcion === 'compras') return { estado: 'en_compras', areaId: entrega.id };
  return { estado: 'en_panol', areaId: entrega?.id ?? null };
}

/** Como privado.deposito_para(): el que alcanza para más renglones; si empatan, el que tiene más y después el central. */
function depositoParaDemo(empresaId: string, items: Array<{ articuloId: string | null; cantidad: number }>) {
  const porArticulo = new Map<string, number>();
  for (const i of items) if (i.articuloId) porArticulo.set(i.articuloId, (porArticulo.get(i.articuloId) ?? 0) + i.cantidad);
  const cuenta = (depositoId: string) => {
    let alcanza = 0, hay = 0;
    for (const [articuloId, cantidad] of porArticulo) {
      const saldo = saldoDemo(articuloId, depositoId);
      if (saldo >= cantidad) alcanza += 1;
      hay += Math.min(Math.max(saldo, 0), cantidad);
    }
    return { alcanza, hay };
  };
  return [...estado().depositos.values()]
    .filter((d) => d.empresaId === empresaId && d.activo && d.tipo !== 'movil_tecnico')
    .map((d) => ({ d, ...cuenta(d.id) }))
    .sort((a, b) => b.alcanza - a.alcanza || b.hay - a.hay || Number(b.d.tipo === 'central') - Number(a.d.tipo === 'central') || a.d.nombre.localeCompare(b.d.nombre, 'es'))[0]?.d ?? null;
}

/** Como privado.mover_solicitud(): cambia estado y área, reserva o libera, deja historial y avisa. */
function moverSolicitudDemo(x: SolicitudDemo, nuevo: EstadoSolicitud, areaId: string | null, comentario: string | null, actor: string | null) {
  Object.assign(x, { estado: nuevo, areaId, version: x.version + 1 });
  if (nuevo === 'en_panol') reservarSolicitudDemo(x);
  if (['en_compras', 'rechazada', 'cancelada'].includes(nuevo)) liberarReservasDemo(x);
  x.historial.push({ estado: nuevo, comentario, usuarioId: actor, creadoEn: new Date().toISOString() });
  avisosSolicitudDemo(x, comentario, actor);
}

// ---- Herramientas (ADR 036): como las funciones de la base.
async function verTodasHerramientasDemo(empresaId: string) {
  return (await puedeEn(empresaId, 'herramientas.ver')) || (await puedeEn(empresaId, 'herramientas.administrar'));
}

/** `soloDe`: el técnico ve la tenencia solo si es suya. */
function aHerramientaResumenDemo(h: HerramientaDemo, soloDe: string | null): HerramientaResumen {
  const a = estado().asignacionesHerr.find((x) => x.herramientaId === h.id && !x.devueltaEn && (!soloDe || x.tecnicoId === soloDe));
  return {
    id: h.id, codigo: h.codigo, nombre: h.nombre, marca: h.marca, nroSerie: h.nroSerie, modalidad: h.modalidad, plazoDias: h.plazoDias,
    estado: h.estado, depositoId: h.depositoId, depositoNombre: h.depositoId ? estado().depositos.get(h.depositoId)?.nombre ?? null : null,
    fotoId: h.fotoId,
    tenencia: a
      ? { asignacionId: a.id, tecnicoId: a.tecnicoId, tecnicoNombre: nombreDe(a.tecnicoId), modalidad: a.modalidad, motivo: a.motivo,
          desde: a.desde, vence: a.vence, confirmada: !!a.confirmadaEn, version: a.version }
      : null,
  };
}

/** Ya se la dieron y falta la firma del técnico (ADR 159). */
const esperaFirmaDemo = (x: Pick<EntregaDemo, 'estado' | 'modo' | 'dadaEn'>) => x.estado === 'pendiente' && (x.modo === 'en_mano' || !!x.dadaEn);

/** Como privado.confirmar_herramienta() y privado.rechazar_herramienta() (ADR 159). */
function responderHerramientaDemo(a: AsignacionHerrDemo, usuarioId: string | null, r: { firma: Trazos } | { motivo: string }): Resultado<undefined> & { datos?: undefined } {
  const e = estado();
  const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
  if (!usuarioId || a.tecnicoId !== usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta entrega no es para vos.' };
  if (a.confirmadaEn || a.devueltaEn) return error('La entrega ya está cerrada.');
  const h = e.herramientas.get(a.herramientaId)!;
  const nombre = nombreDe(usuarioId) || 'Técnico';
  const ahora = new Date().toISOString();
  const quien = e.movimientosHerr.filter((m) => m.herramientaId === h.id && m.tipo === 'entrega').at(-1)?.usuarioId ?? '';
  if ('firma' in r) {
    if (!firmaValida(r.firma)) return error('Falta tu firma.');
    Object.assign(a, { confirmadaEn: ahora, version: a.version + 1 });
    movimientoHerrDemo(h, 'recepcion', a.tecnicoId, { nombre, firma: r.firma }, a.motivo, a.vence, usuarioId);
    notificarDemo(a.empresaId, quien, 'entrega.recibida', `${nombre} recibió: ${h.nombre}`, 'Ya la firmó en su app.', `/admin/herramientas/${h.id}`);
    return { ok: true, datos: undefined };
  }
  const motivo = r.motivo.trim().slice(0, 250);
  if (!motivo) return error('Contá qué pasó.');
  Object.assign(a, { rechazadaEn: ahora, devueltaEn: ahora, estadoDevolucion: 'ok', nota: `El técnico no la recibió: ${motivo}`, version: a.version + 1 });
  Object.assign(h, { estado: 'disponible', version: h.version + 1 });
  movimientoHerrDemo(h, 'rechazo', a.tecnicoId, null, motivo, null, usuarioId);
  const s = a.solicitudId ? e.solicitudes.get(a.solicitudId) : undefined;
  if (s && (s.estado === 'en_panol' || s.estado === 'entregada')) {
    Object.assign(s, { estado: 'en_panol', version: s.version + 1 });
    s.historial.push({ estado: 'en_panol', comentario: `Herramienta no recibida: ${h.nombre} (${h.codigo}). ${motivo}`, usuarioId, creadoEn: ahora });
  }
  notificarDemo(a.empresaId, quien, 'entrega.rechazada', `${nombre} no recibió: ${h.nombre}`, motivo, `/admin/herramientas/${h.id}`);
  return { ok: true, datos: undefined };
}

const TEXTO_DEVOLUCION_DEMO: Record<EstadoDevolucion, string> = { ok: 'Volvió bien', danada: 'Dañada', incompleta: 'Incompleta', no_devuelta: 'No la devolvió' };

/** Validaciones de privado.entregar_herramienta_base(). */
function revisarEntregaDemo(empresaId: string, id: string, d: { tecnicoId: string; modalidad: TipoEntregaHerramienta; vence: string | null }) {
  const e = estado();
  const h = e.herramientas.get(id);
  if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
  const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
  if (h.estado !== 'disponible') return error(`La herramienta ${h.codigo} no está disponible.`);
  if (h.modalidad !== 'ambas' && h.modalidad !== d.modalidad) return error(`La herramienta ${h.codigo} no se entrega de esa forma.`);
  if (!e.usuarios.some((x) => x.usuarioId === d.tecnicoId && x.membresias[empresaId] && !x.inactivo?.[empresaId])) {
    return error('Elegí una persona activa de la empresa.');
  }
  if (d.modalidad === 'prestamo') {
    const ahora = Date.now();
    const t = d.vence ? new Date(d.vence).getTime() : ahora + h.plazoDias * 86_400_000;
    if (!(t > ahora) || t > ahora + 366 * 86_400_000) return error('La devolución tiene que ser en el próximo año.');
  }
  return null;
}

/** Cuerpo de privado.entregar_herramienta_base(): ya validado con revisarEntregaDemo(). */
function entregarUnaDemo(empresaId: string, id: string, d: { tecnicoId: string; modalidad: TipoEntregaHerramienta; vence: string | null; motivo: string | null },
  usuarioId: string, avisar: boolean): AsignacionHerrDemo {
  const e = estado();
  const h = e.herramientas.get(id)!;
  const ahora = Date.now();
  const vence = d.modalidad === 'prestamo' ? new Date(d.vence ? new Date(d.vence).getTime() : ahora + h.plazoDias * 86_400_000).toISOString() : null;
  const motivo = d.motivo?.trim().slice(0, 300) || null;
  const a: AsignacionHerrDemo = {
    id: `asg-${crypto.randomUUID()}`, empresaId, herramientaId: id, tecnicoId: d.tecnicoId, modalidad: d.modalidad, motivo,
    desde: new Date(ahora).toISOString(), vence, devueltaEn: null, estadoDevolucion: null, nota: null, confirmadaEn: null, version: 1,
  };
  e.asignacionesHerr.push(a);
  Object.assign(h, { estado: d.modalidad === 'prestamo' ? 'prestada' : 'asignada', version: h.version + 1 });
  movimientoHerrDemo(h, 'entrega', d.tecnicoId, null, motivo, vence, usuarioId, false, a.id);
  if (avisar) {
    notificarDemo(empresaId, d.tecnicoId, 'herramienta.entregada',
      `${d.modalidad === 'prestamo' ? 'Te prestaron' : 'Tenés a cargo'}: ${h.nombre}`,
      `Confirmá que la recibiste y firmá. ${vence ? `Devolvela antes del ${fechaHoraAr(vence)}.` : 'Queda a tu cargo hasta que la devuelvas.'}`, `/admin/herramientas/${id}`);
  }
  return a;
}

/** Como las reglas de public.deshacer_devolucion(): la última devolución, en 24 h, sin firma y sin nada después. */
function devolucionDeshacibleDemo(h: HerramientaDemo): Herramienta['devolucionDeshacible'] {
  const e = estado();
  const movs = e.movimientosHerr.filter((m) => m.herramientaId === h.id);
  const ult = [...movs].reverse().find((m) => m.tipo === 'devolucion');
  const a = ult?.asignacionId ? e.asignacionesHerr.find((x) => x.id === ult.asignacionId) : undefined;
  if (!ult || !a?.devueltaEn || !a.estadoDevolucion || a.rechazadaEn || a.devolucionFirmadaEn) return null;
  if (Date.now() - new Date(a.devueltaEn).getTime() > 24 * 3_600_000) return null;
  if (movs.some((m) => m.horaServidor >= a.devueltaEn! && m.asignacionId !== a.id)) return null;
  if (e.asignacionesHerr.some((x) => x.herramientaId === h.id && !x.devueltaEn)) return null;
  return { asignacionId: a.id, tecnicoNombre: nombreDe(a.tecnicoId), como: a.estadoDevolucion };
}

function movimientoHerrDemo(h: HerramientaDemo, tipo: MovimientoHerrDemo['tipo'], tecnicoId: string | null, firma: { nombre: string; firma: Trazos } | null,
  comentario: string | null, venceEn: string | null, usuarioId: string, esperaFirma = false, asignacionId: string | null = null) {
  const horaServidor = new Date().toISOString();
  const datos = {
    tipo, estado: h.estado, depositoId: h.depositoId, tecnicoId, nombreFirma: firma?.nombre.trim() ?? null, firma: firma?.firma ?? null,
    firmaEscrita: false, comentario, venceEn,
  };
  estado().movimientosHerr.push({
    empresaId: h.empresaId, herramientaId: h.id, ...datos, usuarioId, horaServidor, esperaFirma, asignacionId,
    hash: createHash('sha256').update(JSON.stringify([h.id, datos, usuarioId, horaServidor])).digest('hex'),
  });
}

const fechaHoraAr = (iso: string) => fechaHoraLatina(iso);

/** Como privado.tiene_permiso() con propietario. */
async function tienePermisoDemo(empresaId: string, permiso: CodigoPermiso, localId: string | null, propietario: string) {
  const u = await usuarioActual();
  const a = (await permisosDe(empresaId))[permiso];
  if (a === 'empresa') return true;
  if (a === 'locales_asignados') return (!!localId && !!u?.locales?.[empresaId]?.includes(localId)) || propietario === u?.usuarioId;
  return a === 'propio' && propietario === u?.usuarioId;
}

async function puedeVerSolicitudDemo(x: SolicitudDemo, usuarioId: string) {
  return x.solicitanteId === usuarioId || x.paraId === usuarioId || tienePermisoDemo(x.empresaId, 'solicitudes.ver', x.localId, x.paraId);
}

function aSolicitudResumenDemo(x: SolicitudDemo): SolicitudResumen {
  return {
    id: x.id, numero: x.numero, categoria: x.categoria,
    tipoId: x.tipoId, tipoNombre: x.tipoId ? estado().tiposSolicitud.get(x.tipoId)?.nombre ?? null : null,
    areaId: x.areaId, areaNombre: x.areaId ? estado().areasSolicitud.get(x.areaId)?.nombre ?? null : null,
    solicitanteId: x.solicitanteId, solicitanteNombre: nombreDe(x.solicitanteId),
    paraId: x.paraId, paraNombre: nombreDe(x.paraId), localId: x.localId,
    localNombre: x.localId ? estado().locales.get(x.localId)?.nombre ?? null : null,
    urgente: x.urgente, estado: x.estado, resumen: resumenItemsSolicitud(x.items), creadoEn: x.creadoEn,
  };
}

function avisosSolicitudDemo(x: SolicitudDemo, comentario: string | null, actor: string | null) {
  const cod = codigoSolicitud(x.numero);
  const enlace = `/admin/solicitudes/${x.id}`;
  const area = x.areaId ? estado().areasSolicitud.get(x.areaId) : undefined;
  const que = resumenItemsSolicitud(x.items);
  const para = nombreDe(x.paraId) || 'Alguien';
  if (x.estado === 'nueva') {
    avisarConPermisoDemo('solicitudes.aprobar', x.empresaId, x.localId, { tipo: 'solicitud.nueva', titulo: `Pedido nuevo ${cod}`, cuerpo: x.motivo ?? 'Hay que aprobarlo.', enlace }, actor);
    return;
  }
  const miembros = (area?.miembros ?? []).filter((m: string) => estado().usuarios.some((u) => u.usuarioId === m && u.membresias[x.empresaId] && !u.inactivo?.[x.empresaId]));
  const alArea = (tipo: string, queHace: string, permiso: CodigoPermiso) => {
    const titulo = `${x.urgente ? 'Urgente: ' : ''}${queHace}`;
    const cuerpo = `${comentario ?? x.motivo ?? 'Pedido por resolver.'} · ${cod}`;
    if (miembros.length === 0) return avisarConPermisoDemo(permiso, x.empresaId, null, { tipo, titulo, cuerpo, enlace }, actor);
    for (const m of miembros) if (m !== actor) notificarDemo(x.empresaId, m, tipo, titulo, cuerpo, enlace);
  };
  if (x.estado === 'en_panol') alArea('solicitud.panol', `${para} necesita: ${que}`, 'entregas.registrar');
  if (x.estado === 'en_compras') alArea('solicitud.compras', `Para comprar: ${que}`, 'solicitudes.gestionar_area');
  const modo = x.entregaId ? estado().entregas.get(x.entregaId)?.modo : null;
  const que2 = { en_panol: 'Están preparando', en_compras: 'Hay que comprar', para_retirar: 'Está listo para retirar', entregada: 'Entregaron', rechazada: 'Rechazaron', cancelada: 'Se canceló' }[x.estado];
  for (const u of new Set([x.solicitanteId, x.paraId])) {
    // A quien lo recibe ya le llegó el aviso de la entrega; en mano, a quien lo pidió por él le llega cuando firma.
    if (u === actor || (x.estado === 'para_retirar' && (u === x.paraId || modo === 'en_mano'))) continue;
    notificarDemo(x.empresaId, u, x.estado === 'para_retirar' ? 'solicitud.retirar' : 'solicitud.estado',
      `${que2} ${u === x.paraId ? 'tu pedido' : `el pedido para ${para}`}`, `${comentario ?? que} · ${cod}`, enlace);
  }
}

/** Como privado.solicitud_sigue_entrega(): al firmarse o cancelarse una entrega, la solicitud se pone al día (ADR 129). */
function solicitudSigueEntregaDemo(e: EntregaDemo, actor: string | null) {
  if (e.estado === 'pendiente') return;
  const ligadas = estado().entregasSolicitud.filter((l) => l.entregaId === e.id);
  for (const solicitudId of new Set(ligadas.map((l) => l.solicitudId))) {
    const x = estado().solicitudes.get(solicitudId);
    if (!x) continue;
    if (e.estado === 'entregada' && e.modo === 'retiro') {
      // Para retirar con control de stock: sale del depósito al firmar (ADR 096).
      const porArticulo = new Map<string, { depositoId: string; cantidad: number }>();
      for (const l of ligadas) {
        const articuloId = x.items[l.item]?.articuloId;
        if (l.solicitudId !== x.id || !l.depositoId || !articuloId) continue;
        const k = `${articuloId}|${l.depositoId}`;
        porArticulo.set(k, { depositoId: l.depositoId, cantidad: (porArticulo.get(k)?.cantidad ?? 0) + l.cantidad });
      }
      for (const [k, v] of porArticulo) {
        estado().movimientos.push({
          id: `mov-${crypto.randomUUID()}`, grupoId: e.id, empresaId: x.empresaId, articuloId: k.split('|')[0]!, depositoId: v.depositoId, tipo: 'egreso', cantidad: -v.cantidad,
          motivo: `Entrega ${e.numero} (${codigoSolicitud(x.numero)})`, otId: null, registradoPor: actor ?? e.creadoPor, creadoEn: new Date().toISOString(),
        });
      }
    }
    if (!['en_panol', 'en_compras', 'para_retirar'].includes(x.estado)) continue;
    const cambio = recalcularSolicitudDemo(x);
    const cod = codigoNumero('ENT', e.numero);
    x.historial.push({ estado: x.estado, comentario: e.estado === 'cancelada' ? `Entrega ${cod} cancelada: ${e.motivoCancelacion ?? ''}` : `Entrega ${cod} recibida.`,
      usuarioId: actor, creadoEn: new Date().toISOString() });
    if (cambio) avisosSolicitudDemo(x, null, actor);
  }
}

export const repositorioDemo: Repositorio = {
  modo: 'demo',

  async ingresar(email, contrasena) {
    const buscado = email.trim().toLowerCase();
    const u = estado().usuarios.find((x) => x.email === buscado || (!buscado.includes('@') && nombreUsuarioDe(x) === buscado));
    if (!u || contrasena !== (u.contrasena ?? CONTRASENA_DEMO)) {
      return { ok: false, codigo: 'credenciales', mensaje: textos.mensajes.credencialesInvalidas };
    }
    (await cookies()).set(COOKIE_SESION, u.usuarioId, { httpOnly: true, sameSite: 'lax', path: '/' });
    u.ultimoIngreso = new Date().toISOString();
    return { ok: true };
  },

  async salir() {
    (await cookies()).delete(COOKIE_SESION);
  },

  async sesion() {
    const u = await usuarioActual();
    return u ? { usuarioId: u.usuarioId, nombre: u.nombre, email: u.email, esSuperadmin: !!u.esSuperadmin } : null;
  },

  async empresas() {
    const u = await usuarioActual();
    // Igual que Supabase: sin sesión no se puede leer la tabla (el rol anónimo no tiene permiso).
    if (!u) throw new Error('permission denied for table empresas');
    return estado()
      .empresas.filter((e) => e.activo && (u.esSuperadmin || (e.id in u.membresias && !u.inactivo?.[e.id])))
      .map((e) => ({ id: e.id, nombre: e.nombre, logoUrl: urlImagenDemo(`empresa:${e.id}`), usaStock: e.usaStock }));
  },

  async guardarUsoStock(empresaId, usaStock) {
    const u = await usuarioActual();
    if (!u?.esSuperadmin && !(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const emp = estado().empresas.find((e) => e.id === empresaId);
    if (!emp) return SIN_PERMISO;
    emp.usaStock = usaStock;
    emp.version += 1;
    return { ok: true, datos: undefined };
  },

  async misPermisos(empresaId) {
    const permisos = await permisosDe(empresaId);
    return Object.entries(permisos).map(([permiso, alcance]) => ({ permiso: permiso as CodigoPermiso, alcance }));
  },

  async roles(empresaId) {
    const mios = await permisosDe(empresaId);
    if (!mios['roles.ver']) return [];
    return [...estado().roles.values()]
      .filter((r) => r.empresaId === empresaId)
      .map(({ empresaId: _e, ...r }) => ({ ...r, permisos: { ...r.permisos } }));
  },

  async guardarPermisosRol(rolId, permisos, version): Promise<Resultado<{ version: number }>> {
    const rol = estado().roles.get(rolId);
    if (!rol) return { ok: false, codigo: 'error', mensaje: 'El rol no existe.' };
    const mios = await permisosDe(rol.empresaId);
    if (mios['roles.administrar'] !== 'empresa') {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar roles.' };
    }
    if (rol.version !== version) {
      return { ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este rol. Recargá la página y volvé a intentar.' };
    }
    for (const { permiso, alcance } of permisos) {
      if (!PERMISOS[permiso].alcances.some((a) => a === alcance)) {
        return { ok: false, codigo: 'validacion', mensaje: `El alcance elegido no está permitido para "${PERMISOS[permiso].descripcion}".` };
      }
      const mio = mios[permiso];
      if (!mio || RANGO[mio] < RANGO[alcance]) {
        return { ok: false, codigo: 'sin_permiso', mensaje: `No podés otorgar "${PERMISOS[permiso].descripcion}" porque no lo tenés.` };
      }
    }
    const nuevos = Object.fromEntries(permisos.map((p) => [p.permiso, p.alcance]));
    // Último administrador: alguna membresía debe seguir teniendo roles.administrar con alcance empresa.
    const quedaAdmin = estado().usuarios.some((u) => {
      const r = u.membresias[rol.empresaId];
      if (!r) return false;
      const permisosRol = r === rolId ? nuevos : estado().roles.get(r)?.permisos;
      return permisosRol?.['roles.administrar'] === 'empresa';
    });
    if (!quedaAdmin) {
      return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un gerente activo.' };
    }
    rol.permisos = nuevos;
    rol.version += 1;
    return { ok: true, datos: { version: rol.version } };
  },

  async crearRol(empresaId, nombre, descripcion, copiarDe) {
    const mios = await permisosDe(empresaId);
    if (mios['roles.administrar'] !== 'empresa') {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para crear roles.' };
    }
    const existe = [...estado().roles.values()].some(
      (r) => r.empresaId === empresaId && r.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un rol con ese nombre.' };
    const origen = copiarDe ? estado().roles.get(copiarDe) : undefined;
    const id = `${empresaId}-rol-${crypto.randomUUID()}`;
    estado().roles.set(id, {
      id, empresaId, nombre, descripcion, activo: true, version: 1,
      permisos: origen ? { ...origen.permisos } : {},
    });
    return { ok: true };
  },

  async locales(empresaId) {
    const lista = [...estado().locales.values()].filter((l) => l.empresaId === empresaId);
    const visibles = [];
    for (const l of lista) if (await puedeEn(empresaId, 'locales.ver', l.id)) visibles.push(aLocal(l));
    return visibles.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },
  async marcasLocales(empresaId) {
    if (!(await puedeEn(empresaId, 'locales.ver'))) return [];
    const marcas = [...estado().locales.values()].filter((l) => l.empresaId === empresaId && l.activo).map((l) => l.marca);
    return marcasDeLocales(marcas, (n) => urlImagenDemo(claveMarcaDemo(empresaId, n)));
  },


  async local(empresaId, id) {
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', id))) return null;
    return aLocal(l);
  },

  async guardarLocal(empresaId, id, datos, version): Promise<Resultado<{ id: string }>> {
    const repetido = (codigo: string | null, propio: string | null) =>
      codigo !== null &&
      [...estado().locales.values()].some((x) => x.empresaId === empresaId && x.codigo === codigo && x.id !== propio);
    if (datos.lat === null !== (datos.lng === null)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Completá latitud y longitud, o dejá las dos vacías.' };
    }
    if (repetido(datos.codigo, id)) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un local con ese código.' };
    if (id === null) {
      if (!(await puedeEn(empresaId, 'locales.crear'))) return SIN_PERMISO;
      const nuevoId = `loc-${crypto.randomUUID()}`;
      const l: LocalDemo = { ...datos, id: nuevoId, empresaId, ubicacionEstado: 'sin_ubicacion', ubicacionOrigen: null, version: 1 };
      aplicarUbicacion(l, datos, await puedeEn(empresaId, 'locales.validar_ubicacion'), true);
      estado().locales.set(nuevoId, l);
      registrarCambioDemo(empresaId, (await usuarioActual())?.usuarioId ?? null, 'INSERT', 'locales', nuevoId, null, l);
      return { ok: true, datos: { id: nuevoId } };
    }
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.editar', id))) return SIN_PERMISO;
    if (l.version !== version) return CONFLICTO;
    const antes = { ...l };
    aplicarUbicacion(l, datos, await puedeEn(empresaId, 'locales.validar_ubicacion', id), false);
    Object.assign(l, datos, { version: l.version + 1 });
    registrarCambioDemo(empresaId, (await usuarioActual())?.usuarioId ?? null, 'UPDATE', 'locales', id, antes, l);
    return { ok: true, datos: { id } };
  },

  async validarUbicacion(empresaId, id, version) {
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.validar_ubicacion', id))) return SIN_PERMISO;
    if (l.version !== version) return CONFLICTO;
    if (l.ubicacionEstado !== 'provisoria') {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede validar una ubicación provisoria.' };
    }
    l.ubicacionEstado = 'validada';
    l.version += 1;
    return { ok: true };
  },

  async areas(empresaId) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    return [...estado().areas.values()]
      .filter((a) => a.empresaId === empresaId)
      .map(({ empresaId: _e, ...a }) => a)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearArea(empresaId, nombre, color) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const existe = [...estado().areas.values()].some(
      (a) => a.empresaId === empresaId && a.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un área con ese nombre.' };
    const id = `area-${crypto.randomUUID()}`;
    estado().areas.set(id, { id, empresaId, nombre, color, activo: true, version: 1 });
    return { ok: true, datos: { id } };
  },

  async guardarArea(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const a = estado().areas.get(id);
    if (!a || a.empresaId !== empresaId) return SIN_PERMISO;
    if (a.version !== version) return CONFLICTO;
    const repetida = [...estado().areas.values()].some(
      (x) => x.empresaId === empresaId && x.id !== id && x.nombre.toLowerCase() === datos.nombre.toLowerCase(),
    );
    if (repetida) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un área con ese nombre.' };
    Object.assign(a, datos, { version: a.version + 1 });
    return { ok: true };
  },

  async tiposEquipo(empresaId) {
    if (!(await usuarioActual())?.membresias[empresaId]) return [];
    return tiposDeEmpresa(empresaId)
      .map(({ empresaId: _e, ...t }) => ({ ...t }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearTipoEquipo(empresaId, nombre) {
    const puede = await Promise.all(['configuracion.administrar', 'equipos.crear', 'equipos.editar'].map((p) => puedeEn(empresaId, p as CodigoPermiso)));
    if (!puede.some(Boolean)) return SIN_PERMISO;
    const limpio = nombre.trim().replace(/\s+/g, ' ');
    if (!limpio || limpio.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if (tiposDeEmpresa(empresaId).some((t) => t.nombre.toLowerCase() === limpio.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' };
    }
    const id = `tipo-${crypto.randomUUID()}`;
    estado().tiposEquipo.set(id, { id, empresaId, nombre: limpio, activo: true, version: 1 });
    return { ok: true, datos: { id } };
  },

  async guardarTipoEquipo(empresaId, id, datos, version) {
    // Como la tabla public.tipos_equipo y su trigger de renombrar (ADR 111).
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const t = estado().tiposEquipo.get(id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    if (t.version !== version) return CONFLICTO;
    const limpio = datos.nombre.trim().replace(/\s+/g, ' ');
    if (!limpio || limpio.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if (tiposDeEmpresa(empresaId).some((x) => x.id !== id && x.nombre.toLowerCase() === limpio.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' };
    }
    const anterior = t.nombre.toLowerCase();
    if (limpio !== t.nombre) {
      for (const q of estado().equipos.values()) {
        if (q.empresaId === empresaId && q.tipo?.toLowerCase() === anterior) Object.assign(q, { tipo: limpio, version: q.version + 1 });
      }
      for (const f of estado().formularios.values()) {
        if (f.empresaId === empresaId && f.tiposEquipo?.some((x) => x.toLowerCase() === anterior)) {
          f.tiposEquipo = f.tiposEquipo.map((x) => (x.toLowerCase() === anterior ? limpio : x));
        }
      }
    }
    Object.assign(t, { nombre: limpio, activo: datos.activo, version: t.version + 1 });
    return { ok: true };
  },

  async equipos(empresaId, localId) {
    const lista = [...estado().equipos.values()].filter(
      (e) => e.empresaId === empresaId && (localId === undefined || e.localId === localId),
    );
    const visibles = [];
    for (const e of lista) if (await puedeEn(empresaId, 'equipos.ver', e.localId)) visibles.push(aEquipo(e));
    return visibles.sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'));
  },

  async equipo(empresaId, id) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.ver', e.localId))) return null;
    return aEquipo(e);
  },

  async guardarEquipo(empresaId, id, datos, version): Promise<Resultado<{ id: string }>> {
    const local = estado().locales.get(datos.localId);
    if (!local || local.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa.' };
    }
    if (datos.fechaInstalacion && datos.garantiaHasta && datos.garantiaHasta < datos.fechaInstalacion) {
      return { ok: false, codigo: 'validacion', mensaje: 'La garantía no puede vencer antes de la instalación.' };
    }
    // Como privado.validar_tipo_de_equipo() (ADR 111): de la lista; el que ya tenía y no cambia, se respeta.
    const tipoAnterior = id ? estado().equipos.get(id)?.tipo ?? null : null;
    if (datos.tipo && datos.tipo !== tipoAnterior) {
      const nombre = nombreTipoEquipo(empresaId, datos.tipo);
      if (!nombre) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un tipo de equipo de la lista.' };
      datos = { ...datos, tipo: nombre };
    }
    const codigoRepetido = (codigo: string, propio: string | null) =>
      [...estado().equipos.values()].some((x) => x.empresaId === empresaId && x.codigo === codigo && x.id !== propio);
    if (id === null) {
      if (!(await puedeEn(empresaId, 'equipos.crear', datos.localId))) return SIN_PERMISO;
      let codigo = datos.codigo;
      if (!codigo) {
        do {
          const n = (estado().contadores.get(empresaId) ?? 0) + 1;
          estado().contadores.set(empresaId, n);
          codigo = `EQ-${String(n).padStart(6, '0')}`;
        } while (codigoRepetido(codigo, null));
      } else if (codigoRepetido(codigo, null)) {
        return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un equipo con ese código.' };
      }
      const nuevoId = `eq-${crypto.randomUUID()}`;
      estado().equipos.set(nuevoId, {
        ...datos, id: nuevoId, empresaId, codigo, codigoQr: crypto.randomUUID().replaceAll('-', ''), version: 1,
      });
      return { ok: true, datos: { id: nuevoId } };
    }
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.editar', e.localId))) return SIN_PERMISO;
    if (e.version !== version) return CONFLICTO;
    const codigo = datos.codigo || e.codigo;
    if (codigoRepetido(codigo, id)) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un equipo con ese código.' };
    Object.assign(e, datos, { localId: e.localId, codigo, version: e.version + 1 });
    return { ok: true, datos: { id } };
  },

  async trasladarEquipo(empresaId, id, localDestino, motivo, version) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId) return SIN_PERMISO;
    if (!(await puedeEn(empresaId, 'equipos.trasladar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para trasladar equipos entre locales.' };
    }
    const destino = estado().locales.get(localDestino);
    if (!destino || destino.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del equipo.' };
    }
    if (e.version !== version) return CONFLICTO;
    if (destino.id === e.localId) return { ok: false, codigo: 'validacion', mensaje: 'El equipo ya está en ese local.' };
    const u = await usuarioActual();
    estado().traslados.push({
      id: crypto.randomUUID(), equipoId: id, fecha: new Date().toISOString(),
      origen: estado().locales.get(e.localId)?.nombre ?? '', destino: destino.nombre,
      motivo: motivo || null, por: u?.nombre ?? null,
    });
    e.localId = destino.id;
    e.version += 1;
    return { ok: true };
  },

  async traslados(empresaId, equipoId) {
    if (!(await repositorioDemo.equipo(empresaId, equipoId))) return [];
    return estado()
      .traslados.filter((t) => t.equipoId === equipoId)
      .map(({ equipoId: _e, ...t }) => t)
      .reverse();
  },

  async importarLocales(empresaId, filas) {
    if (!(await puedeEn(empresaId, 'locales.crear'))) return SIN_PERMISO;
    const creados: string[] = [];
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarLocal(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().locales.delete(id); // todo o nada
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async importarEquipos(empresaId, filas) {
    const creados: string[] = [];
    const contador = estado().contadores.get(empresaId);
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarEquipo(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().equipos.delete(id); // todo o nada
        if (contador !== undefined) estado().contadores.set(empresaId, contador);
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async importarArticulos(empresaId, filas) {
    const creados: string[] = [];
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarArticulo(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().articulos.delete(id); // todo o nada
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async asignarQrEquipo(empresaId, id, codigo, version) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.editar', e.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar la etiqueta de este equipo.' };
    }
    if (e.version !== version) return CONFLICTO;
    const nuevo = codigo === null ? crypto.randomUUID().replaceAll('-', '') : normalizarCodigoQr(codigo);
    if (!nuevo) {
      return {
        ok: false, codigo: 'validacion',
        mensaje: 'El código de la etiqueta no es válido: usá de 3 a 64 letras, números, punto, guion o guion bajo.',
      };
    }
    if (nuevo === e.codigoQr) return { ok: false, codigo: 'validacion', mensaje: 'El equipo ya tiene esa etiqueta.' };
    if ([...estado().equipos.values()].some((x) => x.codigoQr === nuevo)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Esa etiqueta ya está en uso en otro equipo. Usá otra.' };
    }
    e.codigoQr = nuevo;
    e.version += 1;
    return { ok: true, datos: { version: e.version } };
  },

  async equipoPorQr(codigoQr) {
    const codigo = normalizarCodigoQr(codigoQr);
    const e = [...estado().equipos.values()].find((x) => x.codigoQr === codigo);
    if (!e || !(await puedeEn(e.empresaId, 'equipos.ver', e.localId))) return null;
    return { id: e.id, empresaId: e.empresaId };
  },

  async formularios(empresaId): Promise<FormularioResumen[]> {
    if (!(await puedeEn(empresaId, 'formularios.ver'))) return [];
    return [...estado().formularios.values()]
      .filter((f) => f.empresaId === empresaId)
      .map((f) => {
        const { borrador: _b, ...resumen } = aFormulario(f);
        return resumen;
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async formulario(empresaId, id) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.ver'))) return null;
    return aFormulario(f);
  },

  async crearFormulario(empresaId, datos, definicion) {
    if (!(await puedeEn(empresaId, 'formularios.editar'))) return SIN_PERMISO;
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa del formulario.' };
    }
    const uso = usoDe(datos);
    const tiposEquipo = tiposFormulario(empresaId, uso.tiposEquipo);
    if (!tiposEquipo) return { ok: false, codigo: 'validacion', mensaje: 'Elegí tipos de equipo de la lista.' };
    const id = `frm-${crypto.randomUUID()}`;
    estado().formularios.set(id, {
      ...datos, ...uso, tiposEquipo, id, empresaId, estado: 'borrador', versionPublicada: null, cambiosSinPublicar: true,
      actualizadoEn: new Date().toISOString(), version: 1, borrador: structuredClone(definicion), versiones: [],
    });
    return { ok: true, datos: { id } };
  },

  async guardarFormulario(empresaId, id, datos, definicion, version) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.editar'))) return SIN_PERMISO;
    if (f.version !== version) return CONFLICTO;
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa del formulario.' };
    }
    const uso = usoDe(datos);
    const tiposEquipo = tiposFormulario(empresaId, uso.tiposEquipo, f.tiposEquipo ?? []);
    if (!tiposEquipo) return { ok: false, codigo: 'validacion', mensaje: 'Elegí tipos de equipo de la lista.' };
    const cambio = JSON.stringify(f.borrador) !== JSON.stringify(definicion);
    Object.assign(f, datos, uso, { tiposEquipo }, {
      borrador: structuredClone(definicion),
      cambiosSinPublicar: f.cambiosSinPublicar || cambio,
      actualizadoEn: new Date().toISOString(),
      version: f.version + 1,
    });
    return { ok: true, datos: { version: f.version } };
  },

  async publicarFormulario(empresaId, id, version) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.publicar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para publicar este formulario.' };
    }
    if (f.version !== version) return CONFLICTO;
    if (todosLosCampos(f.borrador).length === 0) {
      return { ok: false, codigo: 'validacion', mensaje: 'No se puede publicar un formulario sin preguntas.' };
    }
    if (f.versionPublicada !== null && !f.cambiosSinPublicar && f.estado === 'publicado') {
      return { ok: false, codigo: 'validacion', mensaje: 'No hay cambios para publicar.' };
    }
    const numero = (f.versionPublicada ?? 0) + 1;
    f.versiones.push({ numero, publicadaEn: new Date().toISOString(), definicion: structuredClone(f.borrador) });
    Object.assign(f, { estado: 'publicado', versionPublicada: numero, cambiosSinPublicar: false, version: f.version + 1 });
    return { ok: true, datos: { numero } };
  },

  async archivarFormulario(empresaId, id, version, archivar) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.publicar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para archivar este formulario.' };
    }
    if (f.version !== version) return CONFLICTO;
    f.estado = archivar ? 'archivado' : f.versionPublicada === null ? 'borrador' : 'publicado';
    f.version += 1;
    return { ok: true };
  },

  async versionesFormulario(empresaId, id): Promise<VersionFormulario[]> {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.ver'))) return [];
    return f.versiones
      .map((v) => ({ numero: v.numero, publicadaEn: v.publicadaEn, cantidadCampos: todosLosCampos(v.definicion).length }))
      .reverse();
  },

  async ordenes(empresaId, filtro = {}): Promise<OrdenResumen[]> {
    const visibles: OrdenResumen[] = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      if (filtro.localId && o.localId !== filtro.localId) continue;
      if (filtro.equipoId && !o.equipos.includes(filtro.equipoId)) continue;
      if (filtro.planId && o.planId !== filtro.planId) continue;
      if (filtro.estados && !filtro.estados.includes(o.estado)) continue;
      if (filtro.tipo && o.tipo !== filtro.tipo) continue;
      if (filtro.programadasDesde && !(o.programadaPara && Date.parse(o.programadaPara) >= Date.parse(filtro.programadasDesde))) continue;
      if (filtro.programadasHasta && !(o.programadaPara && Date.parse(o.programadaPara) < Date.parse(filtro.programadasHasta))) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const { equipos: _e, formularios: _f, asignados: _a, validadaEn: _v, ...r } = aOrden(o);
      if (filtro.creadasDesde && r.creadoEn < filtro.creadasDesde) continue;
      if (filtro.creadasHasta && r.creadoEn >= filtro.creadasHasta) continue;
      visibles.push(r);
    }
    return visibles.sort((a, b) => b.numero - a.numero);
  },

  async ultimasRecorridas(empresaId) {
    const salida: Record<string, string> = {};
    for (const o of await this.ordenes(empresaId)) {
      if (o.origen !== 'recorrida' || o.estado === 'cancelada') continue;
      if (!salida[o.localId] || o.creadoEn > salida[o.localId]!) salida[o.localId] = o.creadoEn;
    }
    return salida;
  },

  async ultimasTerminadas(empresaId) {
    const salida: Record<string, string> = {};
    for (const o of await this.ordenes(empresaId)) {
      if (!o.finalizadaEn || o.estado === 'cancelada') continue;
      for (const t of o.tecnicoIds) if (!salida[t] || o.finalizadaEn > salida[t]!) salida[t] = o.finalizadaEn;
    }
    return salida;
  },

  async ordenesAgenda(empresaId, desde, hasta): Promise<OrdenAgenda[]> {
    const abiertas: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
    const visibles: OrdenAgenda[] = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      const p = o.programadaPara ? Date.parse(o.programadaPara) : null;
      const enRango = p !== null && p >= Date.parse(desde) && p < Date.parse(hasta);
      const atrasada = p !== null && p < Date.parse(desde) && abiertas.includes(o.estado);
      const sinFecha = p === null && abiertas.includes(o.estado);
      if (!enRango && !atrasada && !sinFecha) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const { formularios: _f, asignados: _a, validadaEn: _v, equipos: _e, ...r } = aOrden(o);
      const equipos = o.equipos.flatMap((id) => {
        const e = estado().equipos.get(id);
        return e ? [{ id, codigo: e.codigo, nombre: e.nombre, tipo: e.tipo }] : [];
      });
      visibles.push({ ...r, equipos });
    }
    return visibles.sort((a, b) => (a.programadaPara ?? '').localeCompare(b.programadaPara ?? '') || a.numero - b.numero);
  },

  async orden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    return aOrden(o);
  },

  async crearOrden(empresaId, localId, datos, equipos, formularios) {
    if (!(await puedeEn(empresaId, 'ordenes.crear', localId))) return SIN_PERMISO;
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa de la OT.' };
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa de la OT.' };
    }
    if (equipos.some((e) => estado().equipos.get(e)?.localId !== localId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local de la OT.' };
    }
    const forms: Array<{ id: string; version: number }> = [];
    for (const f of formularios) {
      const x = estado().formularios.get(f);
      if (!x || x.empresaId !== empresaId || x.estado !== 'publicado' || !x.versionPublicada) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se pueden usar formularios publicados de la empresa.' };
      }
      forms.push({ id: f, version: x.versionPublicada });
    }
    const numero = Math.max(0, ...[...estado().ordenes.values()].filter((o) => o.empresaId === empresaId).map((o) => o.numero)) + 1;
    const id = `ot-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    const u = await usuarioActual();
    estado().ordenes.set(id, {
      ...datos, atencion: datos.atencion ?? 'programada', id, empresaId, localId, numero, tipo: 'correctiva', estado: 'nueva', creadoEn: ahora, version: 1,
      equipos: [...new Set(equipos)], formularios: forms, asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
      historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: u?.nombre ?? null }],
      comentarios: [],
    });
    avisosOtCreadaDemo(estado().ordenes.get(id)!, u?.usuarioId ?? null);
    if (!opcionesCrearOrden.sinDespacho) despacharDemo(estado().ordenes.get(id)!);
    return { ok: true, datos: { id } };
  },

  async guardarOrden(empresaId, id, datos, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', o.localId))) return SIN_PERMISO;
    if (o.version !== version) return CONFLICTO;
    if (o.estado === 'validada' || o.estado === 'cancelada') {
      return { ok: false, codigo: 'validacion', mensaje: 'Una OT validada o cancelada ya no se puede modificar.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa de la OT.' };
    }
    Object.assign(o, datos, { version: o.version + 1 });
    return { ok: true, datos: { version: o.version } };
  },

  async asignarTecnicos(empresaId, id, tecnicos, principal, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para asignar técnicos a esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    const lista = [...new Set(tecnicos)];
    if (!['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se pueden cambiar los técnicos.' };
    }
    const conProveedor = !!proveedorDe(o);
    if ((o.estado === 'pausada' || o.estado === 'devuelta') && lista.length === 0 && !conProveedor) {
      return { ok: false, codigo: 'validacion', mensaje: 'Una OT empezada tiene que tener al menos un técnico.' };
    }
    if (lista.some((t) => !esTecnico(t, empresaId))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Una de las personas elegidas no puede ejecutar órdenes en esta empresa.' };
    }
    // En sus locales (supervisor regional): solo sus técnicos a cargo o él mismo (ADR 165).
    if (!(await puedeEn(empresaId, 'ordenes.asignar'))) {
      const yo = await usuarioActual();
      const suyos = [yo?.usuarioId, ...aCargoDe(yo, empresaId)];
      const previos = o.asignados.map((a) => a.id);
      if ([...lista, ...previos].some((t) => lista.includes(t) !== previos.includes(t) && !suyos.includes(t))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo podés asignar o sacar a tus técnicos a cargo.' };
      }
    }
    if (principal && !lista.includes(principal)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El técnico principal tiene que estar entre los asignados.' };
    }
    const p = principal ?? lista[0];
    const antes = new Set(o.asignados.map((a) => a.id));
    o.asignados = lista.map((t) => ({ id: t, principal: t === p }));
    const actor = (await usuarioActual())?.usuarioId ?? null;
    for (const t of lista) {
      if (antes.has(t)) continue;
      avisarTecnicoDemo(o, t);
      avisosOtTecnicoDemo(o, t, actor);
    }
    const nuevo: EstadoOrden =
      o.estado === 'nueva' && lista.length > 0 ? 'asignada' : o.estado === 'asignada' && lista.length === 0 && !conProveedor ? 'nueva' : o.estado;
    if (nuevo !== o.estado) {
      const u = await usuarioActual();
      o.historial.push({ id: crypto.randomUUID(), fecha: new Date().toISOString(), de: o.estado, a: nuevo, motivo: null, por: u?.nombre ?? null });
      o.estado = nuevo;
    }
    o.version += 1;
    return { ok: true, datos: { version: o.version } };
  },

  async proveedores(empresaId) {
    const p = await permisosDe(empresaId);
    const todos = p['proveedores.administrar'] === 'empresa' || p['proveedores.asignar'] === 'empresa';
    if (!todos && !p['proveedores.asignar']) return [];
    return estado()
      .proveedores.filter((x) => x.empresaId === empresaId && (todos || (x.paraSupervisor && x.activo)))
      .map(({ empresaId: _e, ...x }) => ({ ...x }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarProveedor(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'proveedores.administrar'))) return SIN_PERMISO;
    const e = estado();
    if (e.proveedores.some((x) => x.empresaId === empresaId && x.id !== id && x.nombre.toLowerCase() === datos.nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un proveedor con ese nombre.' };
    }
    if (!id) {
      const nuevo = { ...datos, id: `prov-${crypto.randomUUID()}`, empresaId, version: 1 };
      e.proveedores.push(nuevo);
      return { ok: true, datos: { id: nuevo.id } };
    }
    const x = e.proveedores.find((y) => y.id === id && y.empresaId === empresaId);
    if (!x) return SIN_PERMISO;
    if (x.version !== version) return CONFLICTO;
    Object.assign(x, datos, { version: x.version + 1 });
    return { ok: true, datos: { id } };
  },

  async proveedoresOrden(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return [...(o.proveedores ?? [])].sort((a, b) => b.desde.localeCompare(a.desde));
  },

  // Como public.asignar_proveedor_ot().
  async asignarProveedor(empresaId, ordenId, proveedorId, motivo, version) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'proveedores.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para asignar proveedores a esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    if (!['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se puede cambiar el proveedor.' };
    }
    const todos = await puedeEn(empresaId, 'proveedores.asignar');
    const lista = estado().proveedores;
    const actual = proveedorDe(o);
    if (actual && !todos && !lista.find((x) => x.id === actual.proveedorId)?.paraSupervisor) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'A este proveedor lo eligió el jefe de área: solo el jefe de área lo puede cambiar.' };
    }
    const p = proveedorId ? lista.find((x) => x.id === proveedorId && x.empresaId === empresaId && x.activo) : null;
    if (proveedorId && !p) return { ok: false, codigo: 'validacion', mensaje: 'Ese proveedor no está disponible.' };
    if (p && !todos && !p.paraSupervisor) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'El jefe de área no habilitó a ese proveedor para que lo asignes.' };
    }
    if (p && actual?.proveedorId === p.id) return { ok: false, codigo: 'validacion', mensaje: 'Ese proveedor ya está asignado a la OT.' };
    if (!p && !actual) return { ok: false, codigo: 'validacion', mensaje: 'La OT no tiene proveedor.' };
    if (!p && (o.estado === 'pausada' || o.estado === 'devuelta') && o.asignados.length === 0) {
      return { ok: false, codigo: 'validacion', mensaje: 'Antes de quitarlo, asigná un técnico: la OT ya empezó.' };
    }
    const u = await usuarioActual();
    const ahora = new Date().toISOString();
    if (actual) actual.hasta = ahora;
    if (p) (o.proveedores ??= []).push({ id: crypto.randomUUID(), proveedorId: p.id, nombre: p.nombre, motivo, desde: ahora, hasta: null });
    const nuevo: EstadoOrden = o.estado === 'nueva' && p ? 'asignada' : o.estado === 'asignada' && !p && o.asignados.length === 0 ? 'nueva' : o.estado;
    if (nuevo !== o.estado) {
      o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: nuevo, motivo: null, por: u?.nombre ?? null });
      o.estado = nuevo;
    }
    o.comentarios.push({
      id: crypto.randomUUID(), fecha: ahora, interno: false, por: u?.nombre ?? null,
      texto: p ? `Lo hace un proveedor: ${p.nombre}.${motivo ? ` ${motivo}` : ''}` : `Se quitó al proveedor ${actual!.nombre}.`,
    });
    o.version += 1;
    return { ok: true, datos: { version: o.version } };
  },

  // Como public.terminar_proveedor_ot(): sin los formularios del técnico.
  async terminarProveedor(empresaId, ordenId, comentario, version) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'proveedores.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para terminar esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    const actual = proveedorDe(o);
    if (!actual) return { ok: false, codigo: 'validacion', mensaje: 'La OT no tiene proveedor.' };
    if (!['asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se puede terminar el trabajo del proveedor.' };
    }
    const u = await usuarioActual();
    const ahora = new Date().toISOString();
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: 'finalizada', motivo: `Proveedor ${actual.nombre}: ${comentario}`, por: u?.nombre ?? null });
    o.estado = 'finalizada';
    o.finalizadaEn = ahora;
    o.version += 1;
    avisosOtEstadoDemo(o, 'finalizada', u?.usuarioId ?? null);
    const delPlan = o.planId ? estado().planes.get(o.planId) : undefined;
    if (delPlan?.desdeRealizada) generarPlan(delPlan);
    return { ok: true, datos: { version: o.version } };
  },

  async cambiarEstadoOrden(empresaId, id, nuevo, motivo, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return SIN_PERMISO;
    if (o.version !== version) return CONFLICTO;
    const permiso = permisoTransicion(o.estado, nuevo);
    if (!permiso) return { ok: false, codigo: 'validacion', mensaje: 'Este cambio de estado no está permitido.' };
    const u = await usuarioActual();
    if (permiso === 'ordenes.ejecutar') {
      if (!u || !o.asignados.some((a) => a.id === u.usuarioId) || !(await puedeEnOrden(o, permiso))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo un técnico asignado puede ejecutar esta OT.' };
      }
    } else if (!(await puedeEn(empresaId, permiso, o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer este cambio en la OT.' };
    }
    const m = motivo?.trim() || null;
    if (['pausada', 'devuelta', 'cancelada'].includes(nuevo) && (!m || m.length < 3)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Contá el motivo (al menos 3 letras).' };
    }
    // Como privado.exigir_formularios_enviados() y privado.reabrir_respuestas_ot() (ADR 019).
    const respuestas = estado().respuestas;
    if (nuevo === 'finalizada' && o.formularios.some((f) => respuestas.get(`${o.id}|${f.id}`)?.estado !== 'enviada')) {
      return { ok: false, codigo: 'validacion', mensaje: 'Completá y enviá los formularios de la OT antes de finalizarla.' };
    }
    if (nuevo === 'devuelta') {
      for (const f of o.formularios) {
        const r = respuestas.get(`${o.id}|${f.id}`);
        if (r?.estado === 'enviada') Object.assign(r, { estado: 'borrador', enviadaEn: null, enviadaPor: null, enviadaPorId: null, version: r.version + 1 });
      }
    }
    const ahora = new Date().toISOString();
    if (nuevo === 'en_curso') o.iniciadaEn ??= ahora;
    if (nuevo === 'finalizada') o.finalizadaEn = ahora;
    if (nuevo === 'devuelta') o.finalizadaEn = null;
    if (nuevo === 'validada') o.validadaEn = ahora;
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: nuevo, motivo: m, por: u?.nombre ?? null });
    o.estado = nuevo;
    o.version += 1;
    avisosOtEstadoDemo(o, nuevo, u?.usuarioId ?? null);
    // Plan "desde la realizada": al terminar o cancelar sale la siguiente (como privado.ot_plan_terminada()).
    const delPlan = o.planId ? estado().planes.get(o.planId) : undefined;
    if (delPlan?.desdeRealizada && (nuevo === 'finalizada' || nuevo === 'cancelada')) generarPlan(delPlan);
    // El ticket sigue a su OT (como privado.ot_a_ticket()).
    const deLaOt = nuevo === 'validada' || nuevo === 'cancelada'
      ? [...estado().tickets.values()].filter((x) => x.otId === o.id && x.estado === 'convertido_en_ot')
      : [];
    for (const t of deLaOt) {
      t.estado = nuevo === 'validada' ? 'resuelto' : 'en_revision';
      t.resueltoEn = nuevo === 'validada' ? ahora : null;
      if (nuevo === 'cancelada') t.otId = null;
      t.version += 1;
      avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
      mensajeSistema(t, nuevo === 'validada' ? 'Resuelto: la OT se terminó y se validó' : 'La OT se canceló: el ticket vuelve a revisión', u?.usuarioId ?? null);
      // Equipo de una recorrida reparado: vuelve a operativo (como privado.equipo_reparado()).
      const eq = t.respuestaId && t.equipoId ? estado().equipos.get(t.equipoId) : undefined;
      if (nuevo === 'validada' && eq?.estado === 'fuera_de_servicio') eq.estado = 'operativo';
    }
    return { ok: true, datos: { version: o.version } };
  },

  async historialOrden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return [...o.historial].reverse();
  },

  async comentariosOrden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    const veInternos = await puedeEn(empresaId, 'ordenes.ver', o.localId);
    return o.comentarios.filter((c) => veInternos || !c.interno);
  },

  async comentarOrden(empresaId, id, texto, interno) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return SIN_PERMISO;
    if (interno && !(await puedeEn(empresaId, 'ordenes.ver', o.localId))) return SIN_PERMISO;
    const u = await usuarioActual();
    o.comentarios.push({ id: crypto.randomUUID(), fecha: new Date().toISOString(), texto, interno, por: u?.nombre ?? null });
    return { ok: true };
  },

  async planes(empresaId) {
    const lista: Plan[] = [];
    const administra = await puedeEn(empresaId, 'planes.administrar');
    for (const p of estado().planes.values()) {
      if (p.empresaId !== empresaId) continue;
      if (!administra && !(await puedeEn(empresaId, 'planes.ver', p.localId))) continue;
      lista.push(aPlan(p));
    }
    return lista.sort((a, b) => Number(b.activo) - Number(a.activo) || a.proximaFecha.localeCompare(b.proximaFecha));
  },

  async usosFormulario(empresaId, formularioId) {
    const planes = (await this.planes(empresaId))
      .filter((p) => p.formularioId === formularioId)
      .map((p) => ({ id: p.id, titulo: p.titulo, localNombre: p.localNombre, equipoNombre: p.equipoNombre, activo: p.activo }));
    const abiertas: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
    const ordenes = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId || !abiertas.includes(o.estado) || !o.formularios.some((f) => f.id === formularioId)) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const r = aOrden(o);
      ordenes.push({ id: r.id, numero: r.numero, titulo: r.titulo, localNombre: r.localNombre, estado: r.estado });
    }
    return { planes, ordenes: ordenes.sort((x, y) => y.numero - x.numero).slice(0, 200) };
  },

  async plan(empresaId, id) {
    const p = estado().planes.get(id);
    if (!p || p.empresaId !== empresaId) return null;
    if (!(await puedeEn(empresaId, 'planes.administrar')) && !(await puedeEn(empresaId, 'planes.ver', p.localId))) return null;
    return aPlan(p);
  },

  async guardarPlan(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'planes.administrar'))) return SIN_PERMISO;
    const e = estado();
    if (e.locales.get(datos.localId)?.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del plan.' };
    if (datos.equipoId && e.equipos.get(datos.equipoId)?.localId !== datos.localId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local del plan.' };
    }
    if (datos.areaId && e.areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'La especialidad no pertenece a la empresa del plan.' };
    }
    if (datos.formularioId) {
      const f = e.formularios.get(datos.formularioId);
      if (!f || f.empresaId !== empresaId || f.estado !== 'publicado') {
        return { ok: false, codigo: 'validacion', mensaje: 'El formulario tiene que ser uno publicado de la empresa.' };
      }
    }
    if (datos.tecnicoId && !esTecnico(datos.tecnicoId, empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La persona elegida no es técnico de esta empresa.' };
    }
    if (id === null) {
      const nuevo = `plan-${crypto.randomUUID()}`;
      e.planes.set(nuevo, { ...datos, id: nuevo, empresaId, generadas: 0, version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const p = e.planes.get(id);
    if (!p || p.empresaId !== empresaId) return SIN_PERMISO;
    if (p.version !== version) return CONFLICTO;
    // Como validar_plan(): si cambia la regla, se vuelve a contar desde el nuevo inicio.
    const cambiaRegla = p.fechaInicio !== datos.fechaInicio || p.frecuencia !== datos.frecuencia || p.cada !== datos.cada
      || p.desdeRealizada !== datos.desdeRealizada;
    Object.assign(p, datos, { generadas: cambiaRegla ? 0 : p.generadas, version: p.version + 1 });
    return { ok: true, datos: { id } };
  },

  async crearPlanes(empresaId, lista) {
    if (!(await puedeEn(empresaId, 'planes.administrar'))) return SIN_PERMISO;
    const e = estado();
    // Primero se valida todo (como el insert único de Supabase: todos o ninguno).
    for (const datos of lista) {
      if (e.locales.get(datos.localId)?.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del plan.' };
      if (datos.equipoId && e.equipos.get(datos.equipoId)?.localId !== datos.localId) {
        return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local del plan.' };
      }
      if (datos.formularioId) {
        const f = e.formularios.get(datos.formularioId);
        if (!f || f.empresaId !== empresaId || f.estado !== 'publicado') {
          return { ok: false, codigo: 'validacion', mensaje: 'El formulario tiene que ser uno publicado de la empresa.' };
        }
      }
      if (datos.tecnicoId && !esTecnico(datos.tecnicoId, empresaId)) {
        return { ok: false, codigo: 'validacion', mensaje: 'La persona elegida no es técnico de esta empresa.' };
      }
    }
    for (const datos of lista) {
      const nuevo = `plan-${crypto.randomUUID()}`;
      e.planes.set(nuevo, { ...datos, id: nuevo, empresaId, generadas: 0, version: 1 });
    }
    return { ok: true, datos: { creados: lista.length } };
  },

  async generarPreventivas(empresaId) {
    if (!(await puedeEn(empresaId, 'planes.administrar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para generar las órdenes preventivas.' };
    }
    let creadas = 0;
    for (const p of estado().planes.values()) if (p.empresaId === empresaId) creadas += generarPlan(p);
    return { ok: true, datos: { creadas } };
  },

  async documentos(empresaId, filtro = {}) {
    const lista: Documento[] = [];
    for (const d of estado().documentos.values()) {
      if (d.empresaId !== empresaId) continue;
      if (filtro.localId && d.localId !== filtro.localId) continue;
      if (filtro.equipoId && d.equipoId !== filtro.equipoId) continue;
      if (filtro.vehiculoId && d.vehiculoId !== filtro.vehiculoId) continue;
      if (!(await puedeVerDocumento(d))) continue;
      lista.push(aDocumento(d));
    }
    return lista.sort((a, b) => (a.venceEn ?? '9999').localeCompare(b.venceEn ?? '9999') || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async documento(empresaId, id) {
    const d = estado().documentos.get(id);
    if (!d || d.empresaId !== empresaId || !(await puedeVerDocumento(d))) return null;
    return aDocumento(d);
  },

  async guardarDocumento(empresaId, id, datos, version) {
    const e = estado();
    const d = { ...datos };
    // Como validar_documento(): el equipo define el local.
    if (d.equipoId) {
      const eq = e.equipos.get(d.equipoId);
      if (!eq || eq.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El equipo no pertenece a la empresa del documento.' };
      d.localId = eq.localId;
    } else if (d.localId && e.locales.get(d.localId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del documento.' };
    }
    if (d.vehiculoId && !e.vehiculos.some((v) => v.id === d.vehiculoId && v.empresaId === empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El vehículo no pertenece a la empresa del documento.' };
    }
    const puedeCargar = async (localId: string | null) =>
      (await puedeEn(empresaId, 'documentos.administrar')) || (await puedeEn(empresaId, 'documentos.subir', localId));
    if (!(await puedeCargar(d.localId))) return SIN_PERMISO;
    const ahora = new Date().toISOString();
    if (id === null) {
      const nuevo = `doc-${crypto.randomUUID()}`;
      e.documentos.set(nuevo, { ...d, id: nuevo, empresaId, actualizadoEn: ahora, version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const actual = e.documentos.get(id);
    if (!actual || actual.empresaId !== empresaId || !(await puedeCargar(actual.localId))) return SIN_PERMISO;
    if (actual.version !== version) return CONFLICTO;
    Object.assign(actual, d, { actualizadoEn: ahora, version: actual.version + 1 });
    return { ok: true, datos: { id } };
  },

  async verificarCredencial(codigo) {
    for (const u of estado().usuarios) {
      for (const [empresaId, rolId] of Object.entries(u.membresias)) {
        if (codigoCredencialDemo(u.usuarioId, empresaId) !== codigo.toLowerCase()) continue;
        const e = estado().empresas.find((x) => x.id === empresaId);
        return {
          nombre: u.nombre,
          empresa: e?.nombre ?? '',
          rol: estado().roles.get(rolId)?.nombre ?? '',
          vigente: !u.inactivo?.[empresaId] && !!e?.activo,
        };
      }
    }
    return null;
  },

  async marca() {
    const m = estado().marca;
    return { nombre: m.nombre, logoUrl: m.logo ? `/marca/logo?clave=sistema&v=${m.version}` : null, version: m.version };
  },

  async guardarMarca(datos, version) {
    const u = await usuarioActual();
    if (!u?.esSuperadmin) return SIN_PERMISO;
    const m = estado().marca;
    if (m.version !== version) return CONFLICTO;
    m.nombre = datos.nombre.trim();
    if (datos.logo) m.logo = { datos: datos.logo.bytes, mime: datos.logo.tipoMime };
    else if (datos.quitarLogo) m.logo = null;
    m.version += 1;
    return { ok: true, datos: { version: m.version } };
  },

  async guardarImagen(destino, imagen) {
    const u = await usuarioActual();
    const e = estado();
    let clave: string;
    if (destino.tipo === 'empresa') {
      if (!u?.esSuperadmin && !(await puedeEn(destino.empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
      clave = `empresa:${destino.empresaId}`;
    } else if (destino.tipo === 'marca_local') {
      if (!(await puedeEn(destino.empresaId, 'locales.editar'))) return SIN_PERMISO;
      if (!destino.marca.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Elegí una marca.' };
      clave = claveMarcaDemo(destino.empresaId, destino.marca);
    } else {
      const l = e.locales.get(destino.localId);
      if (!l || l.empresaId !== destino.empresaId || !(await puedeEn(destino.empresaId, 'locales.editar', l.id))) return SIN_PERMISO;
      clave = `local:${l.id}`;
    }
    const antes = e.imagenes.get(clave)?.version ?? 0;
    if (imagen) e.imagenes.set(clave, { datos: imagen.bytes, mime: imagen.tipoMime, version: antes + 1 });
    else e.imagenes.delete(clave);
    return { ok: true, datos: null };
  },

  async logoMarca(clave) {
    if (clave === 'sistema') return estado().marca.logo;
    const i = estado().imagenes.get(clave);
    return i ? { datos: i.datos, mime: i.mime } : null;
  },

  async archivos(empresaId, entidad, entidadId) {
    if (!(await puedeArchivoEn(empresaId, entidad, entidadId, 'ver'))) return [];
    return [...estado().archivos.values()]
      .filter((a) => a.empresaId === empresaId && a.entidad === entidad && a.entidadId === entidadId)
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .map((a) => ({
        id: a.id, nombre: a.nombre, tipoMime: a.tipoMime, tamano: a.datos.byteLength, sha256: a.sha256,
        subidoPorNombre: nombreDe(a.subidoPor) || null, creadoEn: a.creadoEn,
      }));
  },

  async subirArchivo(empresaId, entidad, entidadId, archivo) {
    const u = await usuarioActual();
    if (!u || !(await puedeArchivoEn(empresaId, entidad, entidadId, 'subir'))) return SIN_PERMISO;
    const id = `arch-${crypto.randomUUID()}`;
    estado().archivos.set(id, {
      id, empresaId, entidad, entidadId, nombre: archivo.nombre, tipoMime: archivo.tipoMime, datos: archivo.bytes,
      sha256: archivo.sha256, subidoPor: u.usuarioId, creadoEn: new Date().toISOString(),
    });
    // Como privado.poner_foto_subida (ADR 163).
    const conFoto = entidad === 'articulo' ? estado().articulos.get(entidadId) : entidad === 'herramienta' ? estado().herramientas.get(entidadId) : undefined;
    if (conFoto) Object.assign(conFoto, { fotoId: id, version: conFoto.version + 1 });
    return { ok: true, datos: { id } };
  },

  async abrirArchivo(empresaId, id) {
    const a = estado().archivos.get(id);
    if (!a || a.empresaId !== empresaId || !(await puedeArchivoEn(empresaId, a.entidad, a.entidadId, 'ver'))) return null;
    return { tipo: 'datos', datos: a.datos, mime: a.tipoMime, nombre: a.nombre };
  },

  async registrarVideo(empresaId, ticketId, video) {
    const u = await usuarioActual();
    if (!u || !(await puedeArchivoEn(empresaId, 'ticket', ticketId, 'subir'))) return SIN_PERMISO;
    const subido = videosSubidos.get(video.ruta);
    // Como privado.archivo_subido: tiene que estar subido y por la misma persona.
    if (!subido || subido.subidoPor !== u.usuarioId) return SIN_PERMISO;
    const sha = createHash('sha256').update(subido.datos).digest('hex');
    if (
      !rutaVideoValida(video.ruta, empresaId, ticketId, video.tipoMime) ||
      detectarTipoVideo(subido.datos) !== video.tipoMime ||
      subido.datos.byteLength !== video.tamano ||
      sha !== video.sha256
    ) {
      return { ok: false, codigo: 'validacion', mensaje: textos.mensajes.videoNoPermitido };
    }
    videosSubidos.delete(video.ruta);
    const id = `arch-${crypto.randomUUID()}`;
    estado().archivos.set(id, {
      id, empresaId, entidad: 'ticket', entidadId: ticketId, nombre: video.nombre, tipoMime: video.tipoMime, datos: subido.datos,
      sha256: sha, subidoPor: u.usuarioId, creadoEn: new Date().toISOString(),
    });
    return { ok: true, datos: { id } };
  },

  async quitarFoto(empresaId, entidad, id) {
    // Como public.quitar_foto (ADR 163).
    if (!(await puedeArchivoEn(empresaId, entidad, id, 'subir'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés quitar esta foto.' };
    const e = estado();
    const x = (entidad === 'articulo' ? e.articulos : e.herramientas).get(id)!;
    if (!x.fotoId) return { ok: true };
    const propia = e.archivos.get(x.fotoId)?.entidad === entidad;
    const deAuditoria = entidad === 'herramienta' && propia
      ? [...e.itemsAud.values()].filter((i) => i.herramientaId === id && i.fotoId)
          .sort((a, b) => (b.respondidoEn ?? '').localeCompare(a.respondidoEn ?? ''))[0]?.fotoId ?? null
      : null;
    if (propia) for (const [k, a] of e.archivos) if (a.entidad === entidad && a.entidadId === id) e.archivos.delete(k);
    Object.assign(x, { fotoId: deAuditoria, version: x.version + 1 });
    return { ok: true };
  },

  // ---- Quitar archivos y borrar lo que nunca se usó (ADR 105): como public.quitar_archivo y eliminar_sin_uso.
  async quitarArchivo(empresaId, id) {
    const a = estado().archivos.get(id);
    const u = await usuarioActual();
    if (!a || a.empresaId !== empresaId || !u || !(await puedeArchivoEn(empresaId, a.entidad, a.entidadId, 'ver'))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ese archivo no existe o no lo podés ver.' };
    }
    let puede = false;
    if (a.entidad === 'documento') puede = await puedeEn(empresaId, 'documentos.administrar');
    else if (a.entidad === 'ticket' || a.entidad === 'orden' || a.entidad === 'solicitud') {
      const t = a.entidad === 'ticket' ? await repositorioDemo.ticket(empresaId, a.entidadId) : null;
      const o = a.entidad === 'orden' ? await repositorioDemo.orden(empresaId, a.entidadId) : null;
      const abierto = t ? !['rechazado', 'cerrado', 'unido'].includes(t.estado) : o ? !['cancelada', 'validada'].includes(o.estado) : a.entidad === 'solicitud';
      const gestiona = await puedeEn(empresaId, a.entidad === 'ticket' ? 'tickets.gestionar' : a.entidad === 'orden' ? 'ordenes.crear' : 'solicitudes.aprobar');
      puede = abierto && (a.subidoPor === u.usuarioId || gestiona);
    }
    if (!puede) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés quitar este archivo.' };
    estado().archivos.delete(id);
    return { ok: true };
  },

  async eliminarSinUso(empresaId, tipo, id) {
    const e = estado();
    const mapa = { plan: e.planes, equipo: e.equipos, articulo: e.articulos, documento: e.documentos, formulario: e.formularios }[tipo];
    const permiso = ({ plan: 'planes.administrar', equipo: 'equipos.editar', articulo: 'articulos.administrar', documento: 'documentos.administrar', formulario: 'formularios.editar' } as const)[tipo];
    const item = mapa?.get(id) as { empresaId: string } | undefined;
    if (!item || item.empresaId !== empresaId || !(await puedeEn(empresaId, permiso))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No existe o no tenés permiso para eliminarlo.' };
    }
    const yaSeUso = { ok: false as const, codigo: 'validacion' as const, mensaje: 'Ya se usó: no se puede eliminar. Dalo de baja.' };
    if (tipo === 'formulario') {
      const f = e.formularios.get(id)!;
      if (f.versionPublicada) return { ...yaSeUso, mensaje: 'Ya se publicó: no se puede eliminar. Dalo de baja.' };
    }
    // Como las claves foráneas de la base: si el id aparece en otro registro, ya se usó.
    if (tipo !== 'documento') {
      const otros = JSON.stringify([
        [...e.ordenes.values()], [...e.tickets.values()], tipo === 'plan' ? [] : [...e.planes.values()], [...e.documentos.values()],
        e.movimientos, e.traslados, e.reservas, [...e.solicitudes.values()], [...e.entregas.values()],
      ]);
      if (otros.includes(`"${id}"`)) return yaSeUso;
    }
    if (tipo === 'documento') {
      for (const [k, a] of e.archivos) if (a.entidad === 'documento' && a.entidadId === id) e.archivos.delete(k);
    }
    mapa.delete(id);
    return { ok: true };
  },

  // ---- Historial de cambios (ADR 042): como la política auditoria_ver.
  async historial(empresaId, f) {
    const u = await usuarioActual();
    if (!u || !(u.esSuperadmin || (await puedeEn(empresaId, 'auditoria.ver')))) return [];
    const desde = inicioDia(f.desde);
    const hasta = inicioDia(sumarDias(f.hasta, 1));
    const actuales = new Set(estado().usuarios.filter((x) => x.membresias[empresaId]).map((x) => x.usuarioId));
    const coincidePersona = (actorId: string | null) =>
      !f.actorId
      || (f.actorId === ACTOR_SISTEMA ? actorId === null : f.actorId === ACTOR_BORRADAS ? !!actorId && !actuales.has(actorId) : actorId === f.actorId);
    return estado()
      .historial.filter((x) => x.empresaId === empresaId && x.creadoEn >= desde && x.creadoEn < hasta
        && (!f.tabla || x.tabla === f.tabla) && coincidePersona(x.actorId))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .slice(((f.pagina ?? 1) - 1) * POR_PAGINA_HISTORIAL, (f.pagina ?? 1) * POR_PAGINA_HISTORIAL + 1)
      .map(({ empresaId: _e, ...x }) => {
        const { antes: _a, despues: _d, ...r } = describirCambioDemo(x);
        return r;
      });
  },

  async cambio(empresaId, id) {
    const u = await usuarioActual();
    if (!u || !(u.esSuperadmin || (await puedeEn(empresaId, 'auditoria.ver')))) return null;
    const x = estado().historial.find((y) => y.id === id && y.empresaId === empresaId);
    if (!x) return null;
    const { empresaId: _e, ...resto } = x;
    return describirCambioDemo(resto);
  },

  // ---- Auditorías de herramientas (ADR 041): mismas reglas que las funciones de la base.
  async tecnicosAuditoria(empresaId) {
    const u = await usuarioActual();
    if (!u || !(u.membresias[empresaId] || u.esSuperadmin)) return [];
    return estado()
      .usuarios.filter((x) => alcanceDemo(x, empresaId, 'ordenes.ejecutar') === 'propio')
      .map((x) => ({ id: x.usuarioId, nombre: x.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async auditorias(empresaId) {
    if (!(await gestionaAuditoriasDemo(empresaId))) return [];
    return [...estado().auditorias.values()]
      .filter((a) => a.empresaId === empresaId)
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .map(aAuditoriaResumen);
  },

  async auditoria(empresaId, id) {
    const a = estado().auditorias.get(id);
    if (!a || a.empresaId !== empresaId || !(await gestionaAuditoriasDemo(empresaId))) return null;
    const respuestas = [...estado().respuestasAud.values()]
      .filter((r) => r.auditoriaId === id)
      .map(aRespuestaResumenDemo)
      .sort((x, y) => x.tecnicoNombre.localeCompare(y.tecnicoNombre, 'es'));
    return { auditoria: aAuditoriaResumen(a), respuestas };
  },

  async misAuditorias(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    return [...estado().respuestasAud.values()]
      .filter((r) => r.empresaId === empresaId && r.tecnicoId === u.usuarioId)
      .map(aRespuestaResumenDemo)
      .sort((a, b) => b.venceEn.localeCompare(a.venceEn));
  },

  async respuestaAuditoria(empresaId, id) {
    const u = await usuarioActual();
    const r = estado().respuestasAud.get(id);
    if (!u || !r || r.empresaId !== empresaId) return null;
    if (r.tecnicoId !== u.usuarioId && !(await gestionaAuditoriasDemo(empresaId))) return null;
    const items = itemsDeRespuesta(id).sort((a, b) => Number(a.esNueva) - Number(b.esNueva) || a.descripcion.localeCompare(b.descripcion, 'es'));
    const anterior = (i: ItemAudDemo) => {
      if (i.declaradaId) return estado().declaradas.get(i.declaradaId)?.fotoId ?? null;
      if (!i.herramientaId) return null;
      const previos = [...estado().itemsAud.values()]
        .filter((x) => x.herramientaId === i.herramientaId && x.respuestaId !== id && x.revision === 'aceptada' && x.fotoId)
        .sort((a, b) => (b.respondidoEn ?? '').localeCompare(a.respondidoEn ?? ''));
      return previos[0]?.fotoId ?? null;
    };
    return {
      ...aRespuestaResumenDemo(r), lat: r.lat, lng: r.lng, precisionM: r.precisionM, revisadaEn: r.revisadaEn,
      items: items.map(({ empresaId: _e, respuestaId: _r, ...i }) => ({
        ...i, prestadaANombre: i.prestadaA ? nombreDe(i.prestadaA) || null : null, fotoAnteriorId: anterior({ ...i, empresaId: _e, respuestaId: _r }),
      })),
    };
  },

  async prestamosPorConfirmar(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    return [...estado().itemsAud.values()]
      .filter((i) => i.empresaId === empresaId && i.prestadaA === u.usuarioId && i.confirmacionPrestamo === 'pendiente'
        && estado().respuestasAud.get(i.respuestaId)?.estado !== 'pendiente')
      .map((i) => ({
        itemId: i.id, descripcion: i.descripcion, deNombre: nombreDe(estado().respuestasAud.get(i.respuestaId)!.tecnicoId),
        fotoId: i.fotoId, respondidoEn: i.respondidoEn,
      }));
  },

  async crearAuditoria(empresaId, d) {
    const u = await usuarioActual();
    if (!u || !(await puedeEn(empresaId, 'herramientas.auditar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para enviar auditorías.' };
    }
    const tecnicos = [...new Set(d.tecnicos)];
    if (tecnicos.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Elegí al menos un técnico.' };
    if (!(new Date(d.venceEn).getTime() >= Date.now() + 24 * 3600_000)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El plazo tiene que ser de 24 horas como mínimo.' };
    }
    if (tecnicos.some((t) => !estado().usuarios.find((x) => x.usuarioId === t)?.membresias[empresaId])) {
      return { ok: false, codigo: 'validacion', mensaje: 'Uno de los técnicos no es de la empresa.' };
    }
    // Como la base (ADR 048): inicial si el técnico no tiene lista de herramientas, control si ya la tiene.
    const conLista = new Set(tecnicos.filter((t) =>
      estado().asignacionesHerr.some((x) => x.empresaId === empresaId && x.tecnicoId === t && !x.devueltaEn)
      || [...estado().declaradas.values()].some((x) => x.empresaId === empresaId && x.tecnicoId === t && x.situacion === 'activa')));
    const id = `aud-${crypto.randomUUID()}`;
    const creadoEn = new Date().toISOString();
    estado().auditorias.set(id, {
      id, empresaId, tipo: conLista.size === tecnicos.length ? 'control' : conLista.size === 0 ? 'inicial' : 'mixta', mensaje: d.mensaje?.trim() || null, origen: 'manual', programaId: null, venceEn: d.venceEn, creadoEn, creadoPor: u.usuarioId,
    });
    for (const t of tecnicos) {
      const tipo: TipoAuditoria = conLista.has(t) ? 'control' : 'inicial';
      const respuestaId = `resp-${crypto.randomUUID()}`;
      estado().respuestasAud.set(respuestaId, {
        id: respuestaId, empresaId, auditoriaId: id, tecnicoId: t, tipo, estado: 'pendiente', enviadaEn: null, lat: null, lng: null,
        precisionM: null, revisadaEn: null, version: 1,
      });
      if (tipo === 'control') {
        const base = { empresaId, respuestaId, esNueva: false, estado: null, situacion: null, prestadaA: null, confirmacionPrestamo: null,
          fotoId: null, respondidoEn: null, lat: null, lng: null, revision: null, notaRevision: null, version: 1 } as const;
        for (const a of estado().asignacionesHerr.filter((x) => x.empresaId === empresaId && x.tecnicoId === t && !x.devueltaEn)) {
          const h = estado().herramientas.get(a.herramientaId)!;
          const itemId = `it-${crypto.randomUUID()}`;
          estado().itemsAud.set(itemId, { ...base, id: itemId, herramientaId: h.id, declaradaId: null, descripcion: `${h.codigo} · ${h.nombre}`, modalidad: a.modalidad });
        }
        for (const dd of [...estado().declaradas.values()].filter((x) => x.empresaId === empresaId && x.tecnicoId === t && x.situacion === 'activa')) {
          const itemId = `it-${crypto.randomUUID()}`;
          estado().itemsAud.set(itemId, { ...base, id: itemId, herramientaId: null, declaradaId: dd.id, descripcion: dd.descripcion, modalidad: dd.modalidad });
        }
      }
      notificarDemo(empresaId, t, 'auditoria.recibida', tipo === 'inicial' ? 'Cargá las herramientas que tenés' : 'Auditoría de tus herramientas',
        `Tenés tiempo hasta el ${fechaCorta(d.venceEn)}.`, `/admin/auditorias/respuesta/${respuestaId}`);
    }
    return { ok: true, datos: { id } };
  },

  async agregarItemAuditoria(empresaId, respuestaId, descripcion, modalidad) {
    const r = await respuestaPropiaPendiente(empresaId, respuestaId);
    if ('ok' in r) return r;
    const texto = descripcion.trim();
    if (texto.length < 2 || texto.length > 120) return { ok: false, codigo: 'validacion', mensaje: 'Escribí qué herramienta es.' };
    if (modalidad !== 'asignacion' && modalidad !== 'prestamo') return { ok: false, codigo: 'validacion', mensaje: 'Elegí si es asignada o prestada.' };
    const id = `it-${crypto.randomUUID()}`;
    estado().itemsAud.set(id, {
      id, empresaId, respuestaId, descripcion: texto, esNueva: true, herramientaId: null, declaradaId: null, modalidad, estado: null,
      situacion: null, prestadaA: null, confirmacionPrestamo: null, fotoId: null, respondidoEn: null, lat: null, lng: null,
      revision: null, notaRevision: null, version: 1,
    });
    return { ok: true, datos: { id } };
  },

  async quitarItemAuditoria(empresaId, itemId) {
    const i = estado().itemsAud.get(itemId);
    if (!i) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta auditoría no es tuya.' };
    const r = await respuestaPropiaPendiente(empresaId, i.respuestaId);
    if ('ok' in r) return r;
    if (!i.esNueva) return { ok: false, codigo: 'validacion', mensaje: 'Solo se quitan las que agregaste vos.' };
    estado().itemsAud.delete(itemId);
    return { ok: true, datos: null };
  },

  async responderItemAuditoria(empresaId, itemId, d, version) {
    const i = estado().itemsAud.get(itemId);
    if (!i) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta auditoría no es tuya.' };
    const r = await respuestaPropiaPendiente(empresaId, i.respuestaId);
    if ('ok' in r) return r;
    if (i.version !== version) return CONFLICTO;
    if (!['bien', 'danada', 'incompleta'].includes(d.estado)) return { ok: false, codigo: 'validacion', mensaje: 'Elegí cómo está la herramienta.' };
    if (!['la_tengo', 'perdida', 'prestada'].includes(d.situacion)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí si la tenés, la perdiste o la prestaste.' };
    }
    if (d.situacion === 'prestada' && (!d.prestadaA || d.prestadaA === r.tecnicoId
      || !estado().usuarios.find((x) => x.usuarioId === d.prestadaA)?.membresias[empresaId])) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí a qué técnico se la prestaste.' };
    }
    if (d.fotoId) {
      const f = estado().archivos.get(d.fotoId);
      if (!f || f.entidad !== 'auditoria_item' || f.entidadId !== i.id || !f.tipoMime.startsWith('image/')) {
        return { ok: false, codigo: 'validacion', mensaje: 'La foto no es de esta herramienta.' };
      }
    }
    if (d.situacion !== 'perdida' && !(d.fotoId ?? i.fotoId)) return { ok: false, codigo: 'validacion', mensaje: 'Sacale una foto a la herramienta.' };
    Object.assign(i, {
      estado: d.estado, situacion: d.situacion, prestadaA: d.situacion === 'prestada' ? d.prestadaA : null,
      confirmacionPrestamo: d.situacion === 'prestada' ? 'pendiente' : null, fotoId: d.fotoId ?? i.fotoId,
      respondidoEn: new Date().toISOString(), lat: d.lat, lng: d.lng, version: i.version + 1,
    });
    // La última foto de la auditoría es la foto de la herramienta (ADR 163).
    const herr = i.herramientaId ? estado().herramientas.get(i.herramientaId) : undefined;
    if (herr && d.fotoId && herr.fotoId !== d.fotoId) Object.assign(herr, { fotoId: d.fotoId, version: herr.version + 1 });
    return { ok: true, datos: null };
  },

  async enviarAuditoria(empresaId, respuestaId, ubicacion) {
    const r = await respuestaPropiaPendiente(empresaId, respuestaId);
    if ('ok' in r) return r;
    const items = itemsDeRespuesta(r.id);
    if (items.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Cargá al menos una herramienta.' };
    if (items.some((i) => !i.situacion)) return { ok: false, codigo: 'validacion', mensaje: 'Te faltan herramientas por completar.' };
    Object.assign(r, {
      estado: 'enviada', enviadaEn: new Date().toISOString(), lat: ubicacion?.lat ?? null, lng: ubicacion?.lng ?? null,
      precisionM: ubicacion?.precision ?? null, version: r.version + 1,
    });
    const nombre = nombreDe(r.tecnicoId) || 'Un técnico';
    avisarConPermisoDemo('herramientas.administrar', empresaId, null, {
      tipo: 'auditoria.respondida', titulo: `${nombre} respondió la auditoría`, cuerpo: 'Revisá las fotos y confirmá las diferencias.',
      enlace: `/admin/auditorias/respuesta/${r.id}`,
    }, r.tecnicoId);
    for (const i of items.filter((x) => x.situacion === 'prestada')) {
      notificarDemo(empresaId, i.prestadaA, 'auditoria.prestamo', `${nombre} dice que te prestó una herramienta`,
        `${i.descripcion}. Confirmá si la tenés.`, '/admin/auditorias');
    }
    return { ok: true, datos: null };
  },

  async confirmarPrestamoAuditoria(empresaId, itemId, laTengo) {
    const u = await usuarioActual();
    const i = estado().itemsAud.get(itemId);
    if (!u || !i || i.empresaId !== empresaId || i.prestadaA !== u.usuarioId) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No te prestaron esta herramienta.' };
    }
    if (i.confirmacionPrestamo !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Ya lo confirmaste.' };
    Object.assign(i, { confirmacionPrestamo: laTengo ? 'confirmada' : 'rechazada', version: i.version + 1 });
    return { ok: true, datos: null };
  },

  async revisarItemAuditoria(empresaId, itemId, resultado, nota, version) {
    const u = await usuarioActual();
    const i = estado().itemsAud.get(itemId);
    if (!u || !i || i.empresaId !== empresaId || !(await puedeEn(empresaId, 'herramientas.administrar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para revisar auditorías.' };
    }
    const r = estado().respuestasAud.get(i.respuestaId)!;
    if (r.estado === 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'El técnico todavía no la envió.' };
    if (i.version !== version) return CONFLICTO;
    if (resultado !== 'aceptada' && resultado !== 'observada') return { ok: false, codigo: 'validacion', mensaje: 'Elegí aceptar u observar.' };
    if (resultado === 'observada' && !nota?.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Escribí qué hay que corregir.' };
    const duenio = i.situacion === 'prestada' && i.confirmacionPrestamo === 'confirmada' ? i.prestadaA! : r.tecnicoId;
    if (resultado === 'aceptada' && i.revision !== 'aceptada') {
      if (i.esNueva && i.situacion !== 'perdida') {
        const id = `dec-${crypto.randomUUID()}`;
        estado().declaradas.set(id, {
          id, empresaId, tecnicoId: duenio, descripcion: i.descripcion, modalidad: i.modalidad ?? 'asignacion', estado: i.estado ?? 'bien',
          situacion: 'activa', fotoId: i.fotoId, version: 1,
        });
        Object.assign(i, { declaradaId: id, esNueva: false });
      } else if (i.declaradaId) {
        const dd = estado().declaradas.get(i.declaradaId);
        if (dd) {
          Object.assign(dd, {
            estado: i.estado ?? dd.estado, situacion: i.situacion === 'perdida' ? 'perdida' : 'activa',
            tecnicoId: i.situacion === 'prestada' && i.confirmacionPrestamo === 'confirmada' ? i.prestadaA! : dd.tecnicoId,
            fotoId: i.fotoId ?? dd.fotoId,
          });
        }
      }
    }
    Object.assign(i, { revision: resultado, notaRevision: nota?.trim() || null, version: i.version + 1 });
    if (r.estado !== 'revisada' && itemsDeRespuesta(r.id).every((x) => x.revision)) {
      Object.assign(r, { estado: 'revisada', revisadaEn: new Date().toISOString(), version: r.version + 1 });
      notificarDemo(empresaId, r.tecnicoId, 'auditoria.revisada', 'Revisaron tu auditoría de herramientas',
        itemsDeRespuesta(r.id).some((x) => x.revision === 'observada') ? 'Hay herramientas observadas: mirá las notas.' : 'Todo en orden.',
        `/admin/auditorias/respuesta/${r.id}`);
    }
    return { ok: true, datos: null };
  },

  async programasAuditoria(empresaId) {
    if (!(await gestionaAuditoriasDemo(empresaId))) return [];
    return [...estado().programasAud.values()]
      .filter((p) => p.empresaId === empresaId)
      .map(({ empresaId: _e, ...p }) => p)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarProgramaAuditoria(empresaId, id, d, version) {
    if (!(await gestionaAuditoriasDemo(empresaId))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta auditoría programada.' };
    const nombre = d.nombre.trim();
    if (nombre.length < 2 || nombre.length > 80) return { ok: false, codigo: 'validacion', mensaje: 'Escribí un nombre de 2 a 80 letras.' };
    if (!(d.porMes >= 1 && d.porMes <= 8)) return { ok: false, codigo: 'validacion', mensaje: 'Elegí de 1 a 8 auditorías por mes.' };
    if (!(d.horaDesde >= 0 && d.horaHasta <= 24 && d.horaHasta > d.horaDesde)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La hora de fin tiene que ser después de la de inicio.' };
    }
    if (!(d.plazoHoras >= 24 && d.plazoHoras <= 168)) return { ok: false, codigo: 'validacion', mensaje: 'El plazo va de 24 a 168 horas.' };
    const proxima = (p: ProgramaAuditoria | null) =>
      !d.activo ? null
        : p && p.proximaEn && p.porMes === d.porMes && p.horaDesde === d.horaDesde && p.horaHasta === d.horaHasta && p.activo
          ? p.proximaEn : proximaAuditoriaDemo(Date.now(), d.porMes, d.horaDesde, d.horaHasta);
    if (id === null) {
      const nuevo = `prog-${crypto.randomUUID()}`;
      estado().programasAud.set(nuevo, { ...d, nombre, id: nuevo, empresaId, proximaEn: proxima(null), version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const p = estado().programasAud.get(id);
    if (!p || p.empresaId !== empresaId) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta auditoría programada.' };
    if (p.version !== version) return CONFLICTO;
    Object.assign(p, { ...d, nombre, proximaEn: proxima(p), version: p.version + 1 });
    return { ok: true, datos: { id } };
  },

  async articulos(empresaId) {
    if (!(await puedeEn(empresaId, 'stock.ver')) && !(await puedeEn(empresaId, 'articulos.administrar'))) return [];
    return [...estado().articulos.values()]
      .filter((a) => a.empresaId === empresaId)
      .map(({ empresaId: _e, ...a }) => ({ ...a, stockTotal: saldoDemo(a.id) }))
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async articulo(empresaId, id) {
    return (await this.articulos(empresaId)).find((a) => a.id === id) ?? null;
  },

  async guardarArticulo(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'articulos.administrar'))) return SIN_PERMISO;
    const e = estado();
    const codigo = datos.codigo.toUpperCase();
    if ([...e.articulos.values()].some((a) => a.empresaId === empresaId && a.codigo === codigo && a.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    }
    if (id === null) {
      const nuevo = `art-${crypto.randomUUID()}`;
      e.articulos.set(nuevo, { ...datos, codigo, id: nuevo, empresaId, version: 1, fotoId: null });
      return { ok: true, datos: { id: nuevo } };
    }
    const a = e.articulos.get(id);
    if (!a || a.empresaId !== empresaId) return SIN_PERMISO;
    if (a.version !== version) return CONFLICTO;
    Object.assign(a, datos, { codigo, version: a.version + 1 });
    return { ok: true, datos: { id } };
  },

  async depositos(empresaId) {
    if (!(await puedeEn(empresaId, 'stock.ver')) && !(await puedeEn(empresaId, 'articulos.administrar'))) return [];
    return [...estado().depositos.values()]
      .filter((d) => d.empresaId === empresaId)
      .map(({ empresaId: _e, ...d }) => ({
        ...d,
        tecnicoNombre: d.tecnicoId ? estado().usuarios.find((u) => u.usuarioId === d.tecnicoId)?.nombre ?? null : null,
        sitioNombre: d.sitioId ? estado().sitios.get(d.sitioId)?.nombre ?? null : null,
      }))
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarDeposito(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'articulos.administrar'))) return SIN_PERMISO;
    const e = estado();
    if ((datos.tipo === 'movil_tecnico') !== !!datos.tecnicoId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El depósito móvil tiene que tener un técnico (y los otros, no).' };
    }
    if (datos.tecnicoId && !e.usuarios.find((u) => u.usuarioId === datos.tecnicoId)?.membresias[empresaId]) {
      return { ok: false, codigo: 'validacion', mensaje: 'El técnico no es de la empresa.' };
    }
    if (datos.tipo === 'movil_tecnico') datos = { ...datos, sitioId: null };
    if (datos.sitioId && e.sitios.get(datos.sitioId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El sitio no es de la empresa.' };
    }
    if ([...e.depositos.values()].some((d) => d.empresaId === empresaId && d.nombre === datos.nombre && d.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    }
    if (id === null) {
      const nuevo = `dep-${crypto.randomUUID()}`;
      e.depositos.set(nuevo, { ...datos, id: nuevo, empresaId, version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const d = e.depositos.get(id);
    if (!d || d.empresaId !== empresaId) return SIN_PERMISO;
    if (d.version !== version) return CONFLICTO;
    Object.assign(d, datos, { version: d.version + 1 });
    return { ok: true, datos: { id } };
  },

  async saldosStock(empresaId) {
    if (!(await puedeEn(empresaId, 'stock.ver'))) return [];
    const saldos = new Map<string, { articuloId: string; depositoId: string; cantidad: number }>();
    for (const m of estado().movimientos) {
      if (m.empresaId !== empresaId) continue;
      const k = `${m.articuloId}|${m.depositoId}`;
      const s = saldos.get(k) ?? { articuloId: m.articuloId, depositoId: m.depositoId, cantidad: 0 };
      s.cantidad = Math.round((s.cantidad + m.cantidad) * 100) / 100;
      saldos.set(k, s);
    }
    return [...saldos.values()];
  },

  async movimientosStock(empresaId, filtro = {}) {
    if (!(await puedeEn(empresaId, 'stock.ver'))) return [];
    const e = estado();
    return e.movimientos
      .filter((m) => m.empresaId === empresaId && (!filtro.articuloId || m.articuloId === filtro.articuloId) && (!filtro.otId || m.otId === filtro.otId))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id))
      .slice(0, 200)
      .map(({ empresaId: _e, registradoPor, ...m }) => ({
        ...m,
        articuloNombre: e.articulos.get(m.articuloId)?.nombre ?? '',
        unidad: e.articulos.get(m.articuloId)?.unidad ?? '',
        depositoNombre: e.depositos.get(m.depositoId)?.nombre ?? '',
        registradoPorNombre: e.usuarios.find((u) => u.usuarioId === registradoPor)?.nombre ?? '',
        otNumero: m.otId ? e.ordenes.get(m.otId)?.numero ?? null : null,
      }));
  },

  async repuestosUsados(empresaId, desdeIso, hastaIso) {
    if (!(await puedeEn(empresaId, 'stock.ver'))) return [];
    const e = estado();
    const egresos = e.movimientos.flatMap((m) => {
      const o = m.otId ? e.ordenes.get(m.otId) : undefined;
      if (m.empresaId !== empresaId || m.tipo !== 'egreso' || !o || m.creadoEn < desdeIso || m.creadoEn >= hastaIso) return [];
      const art = e.articulos.get(m.articuloId);
      return [{
        localId: o.localId, localNombre: e.locales.get(o.localId)?.nombre ?? '', articuloId: m.articuloId,
        articuloNombre: art?.nombre ?? '', unidad: art?.unidad ?? '', cantidad: -m.cantidad, otId: o.id,
      }];
    });
    return sumarRepuestos(egresos);
  },

  async moverStock(empresaId, d) {
    // Como public.mover_stock().
    if (!(await puedeEn(empresaId, d.tipo === 'ajuste' ? 'stock.ajustar' : 'stock.mover'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para mover stock.' };
    }
    const e = estado();
    const u = await usuarioActual();
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    const art = e.articulos.get(d.articuloId);
    if (!art || art.empresaId !== empresaId || !art.activo) return error('Elegí un artículo activo de la empresa.');
    const dep = e.depositos.get(d.depositoId);
    if (!dep || dep.empresaId !== empresaId || !dep.activo) return error('Elegí un depósito activo de la empresa.');
    if (!(d.cantidad >= 0) || (d.tipo !== 'ajuste' && d.cantidad === 0)) return error('La cantidad tiene que ser mayor que cero.');
    if (d.tipo === 'transferencia') {
      const destino = d.destinoId ? e.depositos.get(d.destinoId) : undefined;
      if (!destino || destino.empresaId !== empresaId || !destino.activo || destino.id === dep.id) {
        return error('Elegí otro depósito activo como destino.');
      }
    }
    if (d.tipo === 'ajuste' && !d.motivo) return error('Contá el motivo del ajuste.');
    const otId = d.tipo === 'egreso' ? (d.otId ?? null) : null;
    if (otId && e.ordenes.get(otId)?.empresaId !== empresaId) return error('Elegí una OT de la empresa.');
    const saldo = saldoDemo(art.id, dep.id);
    if ((d.tipo === 'egreso' || d.tipo === 'transferencia') && d.cantidad > saldo) {
      return error(`No hay stock suficiente en el depósito (hay ${saldo.toLocaleString('es-AR')}).`);
    }
    if (d.tipo === 'ajuste' && d.cantidad === saldo) return { ok: true, datos: { grupoId: null } };
    const grupoId = `g-${crypto.randomUUID()}`;
    const base = { grupoId, empresaId, articuloId: art.id, motivo: d.motivo, registradoPor: u?.usuarioId ?? '', creadoEn: new Date().toISOString() };
    const nuevo = (depositoId: string, tipo: MovimientoDemo['tipo'], cantidad: number) =>
      e.movimientos.push({ ...base, id: `mov-${crypto.randomUUID()}`, depositoId, tipo, cantidad, otId: tipo === 'egreso' ? otId : null });
    if (d.tipo === 'ingreso') nuevo(dep.id, 'ingreso', d.cantidad);
    else if (d.tipo === 'egreso') nuevo(dep.id, 'egreso', -d.cantidad);
    else if (d.tipo === 'transferencia') {
      nuevo(dep.id, 'transferencia_salida', -d.cantidad);
      nuevo(d.destinoId!, 'transferencia_entrada', d.cantidad);
    } else nuevo(dep.id, 'ajuste', Math.round((d.cantidad - saldo) * 100) / 100);
    // Como privado.avisos_stock_minimo(): avisa una vez al cruzar el mínimo.
    const total = e.movimientos.filter((m) => m.articuloId === art.id).reduce((x, m) => x + m.cantidad, 0);
    const movido = e.movimientos.filter((m) => m.grupoId === grupoId).reduce((x, m) => x + m.cantidad, 0);
    if (art.stockMinimo > 0 && movido < 0 && total < art.stockMinimo && total - movido >= art.stockMinimo) {
      const n = (x: number) => x.toLocaleString('es-AR', { maximumFractionDigits: 2 });
      avisarConPermisoDemo('stock.mover', empresaId, null, {
        tipo: 'stock.bajo_minimo', titulo: `Bajo el mínimo: ${art.nombre}`,
        cuerpo: `Quedan ${n(total)} ${art.unidad} (mínimo ${n(art.stockMinimo)}).`, enlace: '/admin/stock',
      }, u?.usuarioId ?? null);
    }
    return { ok: true, datos: { grupoId } };
  },

  async moverStockVarios(empresaId, d) {
    // Como public.mover_stock_varios(): todo o nada; el error dice qué artículo falló.
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.renglones.length === 0) return error('Agregá al menos un artículo.');
    if (d.renglones.length > 100) return error('Cargá hasta 100 renglones por vez.');
    if (new Set(d.renglones.map((r) => r.articuloId)).size !== d.renglones.length) return error('Hay un artículo repetido: sumá las cantidades en un solo renglón.');
    const e = estado();
    const movs = e.movimientos.length;
    const avisos = e.notificaciones.length;
    let hechos = 0;
    for (const r of d.renglones) {
      const res = await this.moverStock(empresaId, { ...d, articuloId: r.articuloId, cantidad: r.cantidad });
      if (!res.ok) {
        e.movimientos.length = movs;
        e.notificaciones.length = avisos;
        if (res.codigo === 'sin_permiso') return res;
        return error(`${e.articulos.get(r.articuloId)?.nombre ?? 'Artículo'}: ${res.mensaje}`);
      }
      if (res.datos.grupoId) hechos += 1;
    }
    return { ok: true, datos: { hechos } };
  },

  async sitios(empresaId) {
    const p = await permisosDe(empresaId);
    if (!p['configuracion.administrar'] && !p['tecnicos.consultar_ubicacion'] && !p['stock.ver'] && !p['entregas.ver']) return [];
    return [...estado().sitios.values()]
      .filter((x) => x.empresaId === empresaId)
      .map(({ empresaId: _e, ...x }) => ({ ...x, tipos: [...x.tipos] }))
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarSitio(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const e = estado();
    if (datos.tipos.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Elegí al menos un tipo.' };
    if ([...e.sitios.values()].some((x) => x.empresaId === empresaId && x.nombre === datos.nombre && x.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    }
    const tipos = [...new Set(datos.tipos)];
    if (id === null) {
      const nuevo = `sit-${crypto.randomUUID()}`;
      e.sitios.set(nuevo, { ...datos, tipos, id: nuevo, empresaId, version: 1 });
      depositoDelSitio(empresaId, nuevo, null);
      return { ok: true, datos: { id: nuevo } };
    }
    const x = e.sitios.get(id);
    if (!x || x.empresaId !== empresaId) return SIN_PERMISO;
    if (x.version !== version) return CONFLICTO;
    const antes = { nombre: x.nombre, activo: x.activo };
    Object.assign(x, datos, { tipos, version: x.version + 1 });
    depositoDelSitio(empresaId, id, antes);
    return { ok: true, datos: { id } };
  },

  async configSeguimiento(empresaId) {
    const c = estado().seguimiento.get(empresaId);
    return c ? { ...c, dias: [...c.dias] } : { ...CONFIG_SEGUIMIENTO_INICIAL, version: null };
  },

  async guardarConfigSeguimiento(empresaId, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const actual = estado().seguimiento.get(empresaId);
    if ((actual?.version ?? null) !== version) return CONFLICTO;
    estado().seguimiento.set(empresaId, { ...datos, dias: [...datos.dias].sort(), version: (actual?.version ?? 0) + 1 });
    return { ok: true, datos: undefined };
  },

  async configDespacho(empresaId) {
    const c = estado().despacho.get(empresaId);
    return c ? { ...c } : { ...CONFIG_DESPACHO_INICIAL, version: null };
  },

  async guardarConfigDespacho(empresaId, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const actual = estado().despacho.get(empresaId);
    if ((actual?.version ?? null) !== version) return CONFLICTO;
    estado().despacho.set(empresaId, { ...datos, version: (actual?.version ?? 0) + 1 });
    return { ok: true, datos: undefined };
  },

  async posiciones(empresaId, desde, hasta, usuarioId) {
    const u = await usuarioActual();
    const todas = await puedeEn(empresaId, 'tecnicos.consultar_ubicacion');
    return estado().posiciones
      .filter((x) => x.empresaId === empresaId && (todas || x.usuarioId === u?.usuarioId) && (!usuarioId || x.usuarioId === usuarioId))
      .filter((x) => x.registradaEn >= desde && x.registradaEn < hasta)
      .sort((a, b) => a.registradaEn.localeCompare(b.registradaEn))
      .map(({ empresaId: _e, ...x }) => ({ ...x, usuarioNombre: nombreDe(x.usuarioId) }));
  },

  async accionesConUbicacion(empresaId, desde, hasta) {
    if (!(await puedeEn(empresaId, 'tecnicos.consultar_ubicacion'))) return [];
    const e = estado();
    const lista: AccionConUbicacion[] = [];
    for (const o of e.ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      for (const h of o.historial) {
        if (!h.ubicacion || h.fecha < desde || h.fecha >= hasta) continue;
        lista.push({
          id: h.id, fecha: h.fecha, otId: o.id, otNumero: o.numero, otTitulo: o.titulo,
          localNombre: e.locales.get(o.localId)?.nombre ?? '', estado: h.a, por: h.por, distanciaLocalM: h.ubicacion.distanciaLocalM,
        });
      }
    }
    return lista.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  },

  async marcasVisita(empresaId, desde, hasta) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await puedeEn(empresaId, 'tecnicos.consultar_ubicacion');
    const e = estado();
    return e.marcasVisita
      .filter((x) => x.empresaId === empresaId && (todas || x.usuarioId === u.usuarioId))
      .filter((x) => x.fecha >= desde && x.fecha < hasta)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map(({ empresaId: _e, ...x }) => ({ ...x, localNombre: e.locales.get(x.localId)?.nombre ?? '', tecnico: nombreDe(x.usuarioId) }));
  },

  async informeDiario(empresaId, usuarioId, fecha) {
    // Como public.informe_diario() (ADR 144).
    if (!(await puedeVerInforme(empresaId, usuarioId))) return null;
    return armarInformeDemo(empresaId, usuarioId, fecha);
  },

  async revisionesInforme(empresaId, fecha) {
    const e = estado();
    const salida = [];
    for (const r of e.revisionesInforme.filter((x) => x.empresaId === empresaId && x.fecha === fecha)) {
      if (await puedeVerInforme(empresaId, r.tecnicoId)) {
        salida.push({ tecnicoId: r.tecnicoId, fecha: r.fecha, comentario: r.comentario, creadoEn: r.creadoEn, porNombre: nombreDe(r.creadoPor) });
      }
    }
    return salida;
  },

  async revisarInforme(empresaId, tecnicoId, fecha, comentario) {
    // Como public.revisiones_informe (ADR 183).
    const u = await usuarioActual();
    if (!u || u.usuarioId === tecnicoId || !(await puedeVerInforme(empresaId, tecnicoId))) return SIN_PERMISO;
    const e = estado();
    if (e.revisionesInforme.some((x) => x.empresaId === empresaId && x.tecnicoId === tecnicoId && x.fecha === fecha)) {
      return { ok: false, codigo: 'conflicto', mensaje: 'Ese informe ya estaba revisado.' };
    }
    const texto = comentario?.trim() || null;
    if (texto && texto.length > 500) return { ok: false, codigo: 'validacion', mensaje: 'Usá hasta 500 caracteres.' };
    e.revisionesInforme.push({ empresaId, tecnicoId, fecha, comentario: texto, creadoEn: new Date().toISOString(), creadoPor: u.usuarioId });
    return { ok: true };
  },

  async cuadrillasDelDia(empresaId, fecha) {
    const alcance = await alcanceCuadrillas(empresaId);
    if (!alcance) return null;
    const e = estado();
    const delDia = e.cuadrillas.filter((c) => c.empresaId === empresaId && c.fecha === fecha);
    const ocupados = new Set(delDia.flatMap((c) => c.integrantes.filter((i) => !i.hasta).map((i) => i.usuarioId)));
    const salida: CuadrillasDelDia = {
      fecha,
      cuadrillas: delDia
        .filter((c) => c.integrantes.some((i) => alcance(i.usuarioId)) && (!c.terminadaEn || c.integrantes.some((i) => i.estado === 'confirmado')))
        .map((c) => ({
          id: c.id, numero: c.numero, creadoEn: c.creadoEn, desdePanel: c.desdePanel, armadaPor: nombreDe(c.creadoPor), terminadaEn: c.terminadaEn,
          vehiculo: vehiculoDemo(c.integrantes.filter((i) => !i.hasta || (!!c.terminadaEn && i.hasta >= c.terminadaEn)).map((i) => i.usuarioId), c.fecha),
          integrantes: c.integrantes.filter((i) => !i.hasta || i.estado === 'confirmado').map((i) => ({ ...i, nombre: nombreDe(i.usuarioId), gestionable: alcance(i.usuarioId) })),
        })),
      sueltos: e.usuarios
        .filter((x) => vaEnCuadrilla(x, empresaId) && alcance(x.usuarioId) && !ocupados.has(x.usuarioId))
        .map((x) => ({ id: x.usuarioId, nombre: nombreDe(x.usuarioId), vehiculo: vehiculoDemo([x.usuarioId], fecha) }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      vehiculos: e.vehiculos
        .filter((v) => v.empresaId === empresaId && v.activo)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((v) => {
          const t = tieneVehiculoDemo(v.id);
          return { id: v.id, nombre: v.nombre, patente: v.patente, modelo: v.modelo, kilometros: v.kilometros, loTieneId: t?.usuarioId ?? null, loTiene: t ? nombreDe(t.usuarioId) : null };
        }),
    };
    return salida;
  },

  async armarCuadrilla(empresaId, tecnicos, fecha) {
    const alcance = await alcanceCuadrillas(empresaId);
    const u = await usuarioActual();
    const ids = [...new Set(tecnicos)];
    if (!alcance || !u || ids.some((id) => !alcance(id))) return SIN_PERMISO;
    if (ids.length < 2) return { ok: false, codigo: 'validacion', mensaje: 'Elegí con quién va.' };
    if (fecha < diaDe(new Date())) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un día desde hoy hasta 31 días más adelante.' };
    const e = estado();
    for (const id of ids) sacarDemo(empresaId, id, fecha, null);
    const numero = Math.max(0, ...e.cuadrillas.filter((c) => c.empresaId === empresaId && c.fecha === fecha).map((c) => c.numero)) + 1;
    e.cuadrillas.push({
      id: `cua-${crypto.randomUUID()}`, empresaId, fecha, numero, creadoEn: new Date().toISOString(), creadoPor: u.usuarioId, desdePanel: true, terminadaEn: null,
      integrantes: ids.map((id) => ({ id: `cin-${crypto.randomUUID()}`, usuarioId: id, estado: 'invitado', desde: null, hasta: null })),
    });
    for (const id of ids) {
      const con = ids.filter((x) => x !== id).map(nombreDe).join(', ');
      notificarDemo(empresaId, id, 'cuadrilla.invitacion', `Estás en cuadrilla con ${con}`, `La armó ${nombreDe(u.usuarioId)}. Entrá a Inicio y confirmala.`, '');
    }
    return { ok: true };
  },

  async sumarACuadrilla(cuadrillaId, tecnicos) {
    const c = estado().cuadrillas.find((x) => x.id === cuadrillaId);
    const alcance = c ? await alcanceCuadrillas(c.empresaId) : null;
    if (!c || !alcance || tecnicos.some((id) => !alcance(id))) return SIN_PERMISO;
    if (c.terminadaEn) return { ok: false, codigo: 'validacion', mensaje: 'Esa cuadrilla ya terminó.' };
    for (const id of tecnicos) {
      if (c.integrantes.some((i) => i.usuarioId === id && !i.hasta)) continue;
      sacarDemo(c.empresaId, id, c.fecha, c.id);
      c.integrantes.push({ id: `cin-${crypto.randomUUID()}`, usuarioId: id, estado: 'invitado', desde: null, hasta: null });
    }
    return { ok: true };
  },

  async sacarDeCuadrilla(integranteId) {
    const c = estado().cuadrillas.find((x) => x.integrantes.some((i) => i.id === integranteId && !i.hasta));
    const i = c?.integrantes.find((x) => x.id === integranteId);
    const alcance = c ? await alcanceCuadrillas(c.empresaId) : null;
    if (!c || !i || !alcance?.(i.usuarioId)) return SIN_PERMISO;
    cerrarDemo(c, i);
    return { ok: true };
  },

  async terminarCuadrilla(cuadrillaId) {
    const c = estado().cuadrillas.find((x) => x.id === cuadrillaId && !x.terminadaEn);
    const alcance = c ? await alcanceCuadrillas(c.empresaId) : null;
    if (!c || !alcance || c.integrantes.some((i) => !i.hasta && !alcance(i.usuarioId))) return SIN_PERMISO;
    const fin = new Date().toISOString();
    for (const i of c.integrantes) i.hasta ??= fin;
    c.terminadaEn = fin;
    return { ok: true };
  },

  async cuadrillasEnVivo(empresaId) {
    // Como public.cuadrillas_en_vivo().
    const u = await usuarioActual();
    const alcance = (await permisosDe(empresaId))['cuadrillas.ver_en_vivo'];
    if (!u || !alcance) return null;
    const e = estado();
    const hoy = diaDe(new Date());
    const ultimo = <T,>(lista: T[], fecha: (x: T) => string) => lista.reduce<T | null>((a, x) => (!a || fecha(x) > fecha(a) ? x : a), null);
    const pedidos = new Map<string, { localId: string; cantidad: number; desde: string }>();
    for (const t of [...e.tickets.values()].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))) {
      if (t.empresaId !== empresaId || !['abierto', 'en_revision'].includes(t.estado) || !(await puedeEn(empresaId, 'tickets.ver', t.localId))) continue;
      const p = pedidos.get(t.localId);
      if (p) p.cantidad += 1;
      else pedidos.set(t.localId, { localId: t.localId, cantidad: 1, desde: t.creadoEn });
    }
    return {
      lugares: [
        ...[...e.locales.values()].filter((l) => l.empresaId === empresaId && l.activo && l.lat !== null && l.lng !== null)
          .map((l) => ({ id: l.id, nombre: l.nombre, marca: l.marca, clase: 'local' as const, lat: l.lat!, lng: l.lng!, radioM: l.radioM })),
        ...[...e.sitios.values()].filter((s) => s.empresaId === empresaId && s.activo)
          .map((s) => ({ id: s.id, nombre: s.nombre, marca: null, clase: 'sitio' as const, lat: s.lat, lng: s.lng, radioM: s.radioM })),
      ],
      tecnicos: e.usuarios
        .filter((x) => vaEnCuadrilla(x, empresaId) && (alcance === 'empresa' || aCargoDe(u, empresaId).includes(x.usuarioId)))
        .map((x) => {
          const p = ultimo(e.posiciones.filter((y) => y.empresaId === empresaId && y.usuarioId === x.usuarioId && diaDe(y.registradaEn) === hoy), (y) => y.registradaEn);
          const v = ultimo(e.marcasVisita.filter((y) => y.empresaId === empresaId && y.usuarioId === x.usuarioId && diaDe(y.fecha) === hoy), (y) => y.fecha);
          const o = [...e.ordenes.values()]
            .filter((y) => y.empresaId === empresaId && y.asignados.some((a) => a.id === x.usuarioId)
              && (y.estado === 'en_curso' || (['asignada', 'pausada'].includes(y.estado) && !!y.programadaPara && diaDe(y.programadaPara) === hoy)))
            .sort((a, b) => Number(b.estado === 'en_curso') - Number(a.estado === 'en_curso') || (a.programadaPara ?? '9').localeCompare(b.programadaPara ?? '9') || a.numero - b.numero)[0];
          return {
            id: x.usuarioId, nombre: nombreDe(x.usuarioId),
            posicion: p ? { lat: p.lat, lng: p.lng, registradaEn: p.registradaEn } : null,
            visita: v?.tipo === 'llegada' ? { localId: v.localId, desde: v.fecha } : null,
            orden: o ? { id: o.id, numero: o.numero, titulo: o.titulo, localId: o.localId, enCurso: o.estado === 'en_curso' } : null,
          };
        })
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      pedidos: [...pedidos.values()],
    };
  },

  async estadoVehiculos(empresaId) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return null;
    const e = estado();
    return e.vehiculos
      .filter((v) => v.empresaId === empresaId)
      .map(({ empresaId: _e, ...v }) => {
        const suyas = e.entregasVehiculo.filter((x) => x.vehiculoId === v.id);
        const ultima = suyas.filter((x) => x.desde).sort((a, b) => b.desde!.localeCompare(a.desde!))[0];
        const pendiente = suyas.find((x) => x.estado === 'pendiente');
        return {
          ...v,
          ultima: ultima ? verEntregaDemo(ultima) : null,
          pendiente: pendiente ? verEntregaDemo(pendiente) : null,
          eventos: e.eventosVehiculo.filter((x) => x.vehiculoId === v.id && x.estado === 'pendiente').map(verEventoDemo)
            .sort((a, b) => (a.venceEl ?? '9').localeCompare(b.venceEl ?? '9') || (a.venceKm ?? 9e9) - (b.venceKm ?? 9e9)),
          multasSinPagar: e.multasVehiculo.filter((m) => m.vehiculoId === v.id && !m.anulada && !m.pagadaEn).length,
        };
      })
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  },

  async historialVehiculo(empresaId, vehiculoId) {
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === vehiculoId && x.empresaId === empresaId);
    if (!v || !(await puedeEn(empresaId, 'vehiculos.administrar'))) return null;
    return {
      entregas: e.entregasVehiculo.filter((x) => x.vehiculoId === vehiculoId && x.desde).sort((a, b) => b.desde!.localeCompare(a.desde!)).map(verEntregaDemo),
      eventos: e.eventosVehiculo.filter((x) => x.vehiculoId === vehiculoId && x.estado !== 'pendiente').sort((a, b) => b.cerradoEn!.localeCompare(a.cerradoEn!)).map(verEventoDemo),
      multas: e.multasVehiculo.filter((m) => m.vehiculoId === vehiculoId).sort((a, b) => b.fecha.localeCompare(a.fecha))
        .map((m) => ({ ...m, vehiculo: v.nombre, quien: m.usuarioId ? nombreDe(m.usuarioId) : null })),
    };
  },

  async guardarVehiculo(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    const e = estado();
    const otros = e.vehiculos.filter((v) => v.empresaId === empresaId && v.id !== id);
    if (otros.some((v) => v.nombre.toLowerCase() === datos.nombre.toLowerCase() || (datos.patente && v.patente === datos.patente))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un vehículo con ese nombre o patente.' };
    }
    if (!id) {
      const nuevo = { ...datos, id: `veh-${crypto.randomUUID()}`, empresaId, version: 1 };
      e.vehiculos.push(nuevo);
      revisarEventosDemo(empresaId);
      return { ok: true, datos: { id: nuevo.id } };
    }
    const v = e.vehiculos.find((x) => x.id === id && x.empresaId === empresaId);
    if (!v) return SIN_PERMISO;
    if (v.version !== version) return CONFLICTO;
    Object.assign(v, datos, { version: v.version + 1 });
    if (!v.activo) {
      for (const x of e.entregasVehiculo.filter((y) => y.vehiculoId === id)) {
        if (x.estado === 'pendiente') x.estado = 'cancelada';
        if (x.estado === 'vigente') Object.assign(x, { estado: 'terminada', hasta: new Date().toISOString() });
      }
    }
    revisarEventosDemo(empresaId);
    return { ok: true, datos: { id } };
  },

  async entregarVehiculo(empresaId, vehiculoId, usuarioId) {
    // Como public.entregar_vehiculo(), para quien usa el panel.
    const alcance = await alcanceCuadrillas(empresaId);
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === vehiculoId && x.empresaId === empresaId && x.activo);
    const tiene = tieneVehiculoDemo(vehiculoId);
    if (!alcance || (tiene && !alcance(tiene.usuarioId)) || (usuarioId && !alcance(usuarioId))) return SIN_PERMISO;
    if (!v) return { ok: false, codigo: 'validacion', mensaje: 'Ese vehículo no está en la lista.' };
    if (usuarioId && tiene?.usuarioId === usuarioId) return { ok: false, codigo: 'validacion', mensaje: `Ese vehículo ya lo tiene ${nombreDe(usuarioId)}.` };
    for (const x of e.entregasVehiculo) if (x.estado === 'pendiente' && (x.vehiculoId === vehiculoId || x.usuarioId === usuarioId)) x.estado = 'cancelada';
    if (!usuarioId) {
      if (tiene) Object.assign(tiene, { estado: 'terminada', hasta: new Date().toISOString() });
      return { ok: true };
    }
    e.entregasVehiculo.push(entregaDemo(`evh-${crypto.randomUUID()}`, vehiculoId, usuarioId, '', { estado: 'pendiente', desdePanel: true, desde: null, kilometros: null, control: null }));
    notificarDemo(empresaId, usuarioId, 'vehiculo.entrega', `Te toca llevar ${v.nombre}`, 'Completá el control para recibirlo.', '');
    return { ok: true };
  },

  async cancelarEntregaVehiculo(entregaId) {
    const e = estado();
    const x = e.entregasVehiculo.find((y) => y.id === entregaId);
    const v = e.vehiculos.find((y) => y.id === x?.vehiculoId);
    if (!x || !v || !(await alcanceCuadrillas(v.empresaId))?.(x.usuarioId)) return SIN_PERMISO;
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Esa entrega ya se resolvió.' };
    x.estado = 'cancelada';
    return { ok: true };
  },

  async quienTeniaVehiculo(empresaId, vehiculoId, fecha, hora) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return [];
    const ini = Date.parse(inicioDia(fecha, hora ?? '00:00'));
    const fin = ini + (hora ? 60_000 : 86_400_000);
    if (ini > Date.now()) return [];
    return estado()
      .entregasVehiculo.filter((x) => x.vehiculoId === vehiculoId && x.desde && Date.parse(x.desde) < fin && (!x.hasta || Date.parse(x.hasta) > ini))
      .sort((a, b) => a.desde!.localeCompare(b.desde!))
      .map((x) => ({ id: x.usuarioId, nombre: nombreDe(x.usuarioId), desde: x.desde!, hasta: x.hasta }));
  },

  async reglasVehiculo(empresaId) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return [];
    return estado().reglasVehiculo.filter((r) => r.empresaId === empresaId).map(({ empresaId: _e, ...r }) => r).sort((a, b) => Number(b.activo) - Number(a.activo));
  },

  async guardarReglaVehiculo(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    const e = estado();
    const r = id ? e.reglasVehiculo.find((x) => x.id === id && x.empresaId === empresaId) : null;
    if (id && !r) return SIN_PERMISO;
    if (r) {
      if (r.version !== version) return CONFLICTO;
      Object.assign(r, datos, { version: r.version + 1 });
      e.eventosVehiculo = e.eventosVehiculo.filter((x) => x.reglaId !== id || x.estado !== 'pendiente');
    } else e.reglasVehiculo.push({ ...datos, id: `reg-${crypto.randomUUID()}`, empresaId, version: 1 });
    revisarEventosDemo(empresaId);
    return { ok: true };
  },

  async crearEventoVehiculo(empresaId, vehiculoId, datos) {
    const u = await usuarioActual();
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === vehiculoId && x.empresaId === empresaId && x.activo);
    if (!u || !v || !(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    e.eventosVehiculo.push({
      id: `evt-${crypto.randomUUID()}`, vehiculoId, reglaId: null, avisoAntes: 0, ...datos, venceKm: null, estado: 'pendiente',
      creadoEn: new Date().toISOString(), creadoPor: u.usuarioId, cerradoEn: null, cerradoPorId: null, cerradoKm: null,
    });
    notificarDemo(empresaId, tieneVehiculoDemo(vehiculoId)?.usuarioId ?? null, 'vehiculo.evento', `${datos.titulo}: ${v.nombre}`, `Lo pidió ${nombreDe(u.usuarioId)}.`, '');
    return { ok: true };
  },

  async cerrarEventoVehiculo(eventoId, hecho) {
    const u = await usuarioActual();
    const e = estado();
    const x = e.eventosVehiculo.find((y) => y.id === eventoId);
    const v = e.vehiculos.find((y) => y.id === x?.vehiculoId);
    if (!u || !x || !v || !(await puedeEn(v.empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Ese pendiente ya se cerró.' };
    Object.assign(x, { estado: hecho ? 'hecho' : 'cancelado', cerradoEn: new Date().toISOString(), cerradoPorId: u.usuarioId, cerradoKm: v.kilometros });
    revisarEventosDemo(v.empresaId);
    return { ok: true };
  },

  async guardarMultaVehiculo(empresaId, id, datos, version) {
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === datos.vehiculoId && x.empresaId === empresaId);
    if (!v || !(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    if (datos.fecha > diaDe(new Date())) return { ok: false, codigo: 'validacion', mensaje: 'Revisá la fecha de la multa.' };
    if (datos.acta && e.multasVehiculo.some((m) => m.id !== id && !m.anulada && m.acta?.toLowerCase() === datos.acta!.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya cargaste una multa con ese número de acta.' };
    }
    const m = id ? e.multasVehiculo.find((x) => x.id === id && x.vehiculoId === v.id) : null;
    if (id && !m) return SIN_PERMISO;
    if (m && m.version !== version) return CONFLICTO;
    const avisar = datos.usuarioId !== (m?.usuarioId ?? null) && !datos.anulada;
    if (m) Object.assign(m, datos, { version: m.version + 1, ...(datos.usuarioId !== m.usuarioId ? { eraYo: null } : {}) });
    else e.multasVehiculo.push({ ...datos, id: `mul-${crypto.randomUUID()}`, eraYo: null, version: 1 });
    if (avisar) notificarDemo(empresaId, datos.usuarioId, 'vehiculo.multa', `Llegó una multa de ${v.nombre}`, `${datos.motivo}.`, '');
    return { ok: true };
  },

  async informeDiarioDias(empresaId, usuarioId, desde, hasta) {
    if (!(await puedeVerInforme(empresaId, usuarioId))) return [];
    const dias: DiaConActividad[] = [];
    for (let d = hasta; d >= desde; d = sumarDias(d, -1)) {
      const i = armarInformeDemo(empresaId, usuarioId, d);
      if (i.tareas.length + i.ordenes.length + i.visitas.length > 0) {
        dias.push({ fecha: d, tareas: i.tareas.length, ordenes: i.ordenes.length, visitas: i.visitas.length });
      }
    }
    return dias;
  },

  async pedidosUbicacion(empresaId, desde) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await puedeEn(empresaId, 'tecnicos.consultar_ubicacion');
    return estado()
      .pedidosUbicacion.filter((p) => p.empresaId === empresaId && p.pedidoEn >= desde && (todas || p.usuarioId === u.usuarioId))
      .sort((a, b) => b.pedidoEn.localeCompare(a.pedidoEn))
      .map(({ empresaId: _e, pedidoPorId, ...p }) => ({ ...p, tecnico: nombreDe(p.usuarioId), pedidoPor: nombreDe(pedidoPorId) }));
  },

  async pedirUbicacion(empresaId, usuarioId) {
    // Como public.pedir_ubicacion(). En la demo no se mira el horario y el "celular" responde al instante con su
    // última posición de hoy (si no tiene, queda esperando).
    const u = await usuarioActual();
    const enVivo = (await permisosDe(empresaId))['cuadrillas.ver_en_vivo'];
    if (!u || !((await puedeEn(empresaId, 'tecnicos.consultar_ubicacion')) || enVivo === 'empresa' || (enVivo && aCargoDe(u, empresaId).includes(usuarioId)))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés pedir ubicaciones.' };
    }
    const e = estado();
    if (!e.usuarios.find((x) => x.usuarioId === usuarioId)?.membresias[empresaId]) {
      return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no está activa en la empresa.' };
    }
    const ahora = new Date();
    const previo = e.pedidosUbicacion.find(
      (p) => p.empresaId === empresaId && p.usuarioId === usuarioId && !p.respondidoEn && ahora.getTime() - new Date(p.pedidoEn).getTime() < 120_000,
    );
    if (previo) return { ok: true, datos: { id: previo.id, sinCelular: previo.pushEstado === 'sin_celular', repetido: true } };
    const hoy = inicioDia(diaDe(ahora));
    const ultima = e.posiciones
      .filter((p) => p.empresaId === empresaId && p.usuarioId === usuarioId && p.registradaEn >= hoy)
      .reduce<(typeof e.posiciones)[number] | null>((a, p) => (!a || p.registradaEn > a.registradaEn ? p : a), null);
    const id = `ped-${crypto.randomUUID()}`;
    const momento = ahora.toISOString();
    e.pedidosUbicacion.push({
      id, empresaId, usuarioId, pedidoPorId: u.usuarioId, pedidoEn: momento, pushEstado: ultima ? 'enviado' : 'sin_celular',
      respondidoEn: ultima ? momento : null, lat: ultima?.lat ?? null, lng: ultima?.lng ?? null, precisionM: ultima ? 10 : null,
    });
    if (ultima) {
      e.posiciones.push({
        id: `pos-${crypto.randomUUID()}`, empresaId, usuarioId, lat: ultima.lat, lng: ultima.lng, precisionM: 10, origen: 'consulta',
        simulada: false, sinConexion: false, registradaEn: momento,
      });
    }
    return { ok: true, datos: { id, sinCelular: !ultima, repetido: false } };
  },

  async registrarPosicion(empresaId, d, simularComo) {
    // Como public.registrar_ubicacion(). En la demo, quien administra puede simular la llegada de un técnico.
    const u = await usuarioActual();
    if (!u) return SIN_PERMISO;
    if (simularComo && !(await puedeEn(empresaId, 'tecnicos.consultar_ubicacion'))) return SIN_PERMISO;
    const usuarioId = simularComo ?? u.usuarioId;
    const e = estado();
    if (!e.usuarios.find((x) => x.usuarioId === usuarioId)?.membresias[empresaId]) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No sos parte de la empresa.' };
    }
    const ahora = new Date();
    if (d.origen === 'seguimiento') {
      const config = e.seguimiento.get(empresaId);
      if (!config || !enHorarioTecnico(config, propioDemo(empresaId, usuarioId), ahora)) return { ok: true, datos: { guardada: false, avisos: 0, motivo: 'fuera_de_horario' } };
      // Mismo lugar (ADR 056): no se repite la posición si se movió menos de la distancia mínima.
      const ultima = e.posiciones
        .filter((p) => p.empresaId === empresaId && p.usuarioId === usuarioId && p.origen === 'seguimiento')
        .reduce<(typeof e.posiciones)[number] | null>((a, p) => (!a || p.registradaEn > a.registradaEn ? p : a), null);
      if (mismoLugar(ultima, d, config.distanciaMinimaM, ahora)) return { ok: true, datos: { guardada: false, avisos: 0, motivo: 'mismo_lugar' } };
    }
    e.posiciones.push({
      id: `pos-${crypto.randomUUID()}`, empresaId, usuarioId, lat: d.lat, lng: d.lng, precisionM: d.precisionM, origen: d.origen,
      simulada: d.simulada, sinConexion: false, registradaEn: ahora.toISOString(),
    });
    let avisos = 0;
    if (d.simulada || d.precisionM === null || d.precisionM > PRECISION_MAXIMA_AVISO) return { ok: true, datos: { guardada: true, avisos } };
    const limite = new Date(ahora.getTime() - HORAS_ENTRE_AVISOS * 3600_000).toISOString();
    for (const ent of e.entregas.values()) {
      const sitio = ent.sitioId ? e.sitios.get(ent.sitioId) : undefined;
      if (ent.empresaId !== empresaId || ent.tecnicoId !== usuarioId || ent.estado !== 'pendiente' || !sitio?.activo) continue;
      if (ent.avisadoCercaEn && ent.avisadoCercaEn >= limite) continue;
      if (distanciaMetros(d.lat, d.lng, sitio.lat, sitio.lng) > sitio.radioM) continue;
      const resumen = resumenItems(ent.items);
      notificarDemo(empresaId, usuarioId, 'entrega.cerca', `Estás en ${sitio.nombre}: retirá tu entrega`, `Entrega ${ent.numero}: ${resumen}.`, `/admin/entregas/${ent.id}`);
      if (ent.creadoPor !== usuarioId) {
        notificarDemo(empresaId, ent.creadoPor, 'entrega.cerca', `${nombreDe(usuarioId)} está en ${sitio.nombre}`,
          `No te olvides de darle la entrega ${ent.numero}: ${resumen}.`, `/admin/entregas/${ent.id}`);
      }
      ent.avisadoCercaEn = ahora.toISOString();
      ent.version += 1;
      avisos += 1;
    }
    return { ok: true, datos: { guardada: true, avisos } };
  },

  async entregas(empresaId) {
    const u = await usuarioActual();
    const p = await permisosDe(empresaId);
    const todas = p['entregas.registrar'] === 'empresa' || p['entregas.ver'] === 'empresa';
    if (!todas && !p['entregas.ver']) return [];
    return [...estado().entregas.values()]
      .filter((x) => x.empresaId === empresaId && (todas || x.tecnicoId === u?.usuarioId))
      .sort((a, b) => b.numero - a.numero)
      .map(aEntregaResumen);
  },

  async entrega(empresaId, id) {
    if (!(await this.entregas(empresaId)).some((x) => x.id === id)) return null;
    const x = estado().entregas.get(id)!;
    const recepcion = x.recepcion ? (({ entregadoPor, ...r }) => ({ ...r, entregadoPorNombre: nombreDe(entregadoPor) }))(x.recepcion) : null;
    return {
      ...aEntregaResumen(x), nota: x.nota, items: itemsVista(x.items), entregadaEn: x.entregadaEn,
      motivoCancelacion: x.motivoCancelacion, recepcion, version: x.version,
    };
  },

  async guardarEntrega(empresaId, id, d, version) {
    // Como public.guardar_entrega_programada().
    if (!(await puedeEn(empresaId, 'entregas.registrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    const e = estado();
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.items.length < 1 || d.items.length > 50) return error('Cargá entre 1 y 50 cosas para entregar.');
    if (id && e.entregasSolicitud.some((l) => l.entregaId === id)) return error('Esta entrega es de una solicitud: cancelala y prepará otra desde la solicitud.');
    if (!esTecnico(d.tecnicoId, empresaId)) return error('Elegí un técnico de la empresa.');
    const sitio = e.sitios.get(d.sitioId);
    if (!sitio || sitio.empresaId !== empresaId || !sitio.activo) return error('Elegí un sitio activo de la empresa.');
    for (const i of d.items) {
      const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
      if (i.articuloId && (!a || a.empresaId !== empresaId || !a.activo)) return error('Elegí artículos activos de la empresa.');
      if (!i.articuloId && !i.descripcion?.trim()) return error('Cada renglón lleva un artículo o una descripción.');
      if (!(i.cantidad > 0)) return error('La cantidad tiene que ser mayor que cero.');
    }
    const items = d.items.map((i) => ({ ...i, descripcion: i.articuloId ? null : i.descripcion!.trim(), observaciones: i.observaciones?.trim().slice(0, 120).trim() || null, cantidad: Math.round(i.cantidad * 100) / 100 }));
    const u = await usuarioActual();
    if (id === null) {
      const numero = Math.max(0, ...[...e.entregas.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
      const nuevo = `ent-${crypto.randomUUID()}`;
      e.entregas.set(nuevo, {
        id: nuevo, empresaId, numero, tecnicoId: d.tecnicoId, modo: 'retiro', sitioId: d.sitioId, depositoId: null, nota: d.nota, estado: 'pendiente', items,
        avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn: new Date().toISOString(),
        creadoPor: u?.usuarioId ?? '', version: 1,
      });
      notificarDemo(empresaId, d.tecnicoId, 'entrega.asignada', 'Tu pedido está listo para retirar',
        `En ${sitio.nombre}: ${resumenItems(items)}. Cuando lo tengas, firmalo.`, `/admin/entregas/${nuevo}`);
      return { ok: true, datos: { id: nuevo } };
    }
    const x = e.entregas.get(id);
    if (!x || x.empresaId !== empresaId) return error('La entrega no existe.');
    if (x.estado !== 'pendiente') return error('La entrega ya está cerrada.');
    if (x.modo === 'en_mano' || x.dadaEn) return error('Una entrega que ya se dio no se modifica: cancelala y cargala de nuevo.');
    if (x.version !== version) return CONFLICTO;
    Object.assign(x, { tecnicoId: d.tecnicoId, sitioId: d.sitioId, nota: d.nota, items, version: x.version + 1 });
    return { ok: true, datos: { id } };
  },

  async cancelarEntrega(empresaId, id, motivo, version) {
    if (!(await puedeEn(empresaId, 'entregas.registrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    const x = estado().entregas.get(id);
    if (!x || x.empresaId !== empresaId) return SIN_PERMISO;
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'La entrega ya está cerrada.' };
    if (!motivo.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Contá el motivo.' };
    if (x.version !== version) return CONFLICTO;
    Object.assign(x, { estado: 'cancelada', motivoCancelacion: motivo.trim().slice(0, 300), version: x.version + 1 });
    devolverStockEntregaDemo(x, `Entrega ${x.numero} cancelada`);
    solicitudSigueEntregaDemo(x, (await usuarioActual())?.usuarioId ?? null);
    notificarDemo(empresaId, x.tecnicoId, 'entrega.cancelada', 'Se canceló una entrega', `Entrega ${x.numero}: ${motivo.trim().slice(0, 200)}`, `/admin/entregas/${x.id}`);
    return { ok: true, datos: undefined };
  },

  async registrarEntregaEnMano(empresaId, d) {
    // Como public.registrar_entrega_en_mano() (ADR 083).
    if (!(await puedeEn(empresaId, 'entregas.registrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    const e = estado();
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.items.length < 1 || d.items.length > 50) return error('Cargá entre 1 y 50 cosas para entregar.');
    if (!esTecnico(d.tecnicoId, empresaId)) return error('Elegí un técnico de la empresa.');
    for (const i of d.items) {
      const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
      if (i.articuloId && (!a || a.empresaId !== empresaId || !a.activo)) return error('Elegí artículos activos de la empresa.');
      if (!i.articuloId && !i.descripcion?.trim()) return error('Cada renglón lleva un artículo o una descripción.');
      if (!(i.cantidad > 0)) return error('La cantidad tiene que ser mayor que cero.');
    }
    const items = d.items.map((i) => ({ ...i, descripcion: i.articuloId ? null : i.descripcion!.trim(), observaciones: i.observaciones?.trim().slice(0, 120).trim() || null, cantidad: Math.round(i.cantidad * 100) / 100 }));
    const usaStock = e.empresas.find((x) => x.id === empresaId)?.usaStock ?? false;
    const conArticulos = items.filter((i) => i.articuloId);
    // Sin elegir, el depósito que tiene (ADR 169).
    const depositoId = usaStock ? d.depositoId ?? depositoParaDemo(empresaId, items)?.id ?? null : null;
    const u = await usuarioActual();
    const numero = Math.max(0, ...[...e.entregas.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
    const nuevo = `ent-${crypto.randomUUID()}`;
    const dep = depositoId ? e.depositos.get(depositoId) : undefined;
    if (depositoId && (!dep || dep.empresaId !== empresaId)) return error('Elegí un depósito activo de la empresa.');
    if (dep && conArticulos.length > 0) {
      // Aunque el sistema diga que no alcanza: el saldo queda en negativo hasta que se carga el ingreso.
      const porArticulo = new Map<string, number>();
      for (const i of conArticulos) porArticulo.set(i.articuloId!, (porArticulo.get(i.articuloId!) ?? 0) + i.cantidad);
      for (const [articuloId, cantidad] of porArticulo) {
        e.movimientos.push({
          id: `mov-${crypto.randomUUID()}`, grupoId: nuevo, empresaId, articuloId, depositoId: dep.id, tipo: 'egreso', cantidad: -cantidad,
          motivo: `Entrega ${numero} a ${nombreDe(d.tecnicoId)}`, otId: null, registradoPor: u?.usuarioId ?? '', creadoEn: new Date().toISOString(),
        });
      }
    }
    e.entregas.set(nuevo, {
      id: nuevo, empresaId, numero, tecnicoId: d.tecnicoId, modo: 'en_mano', sitioId: null, depositoId, nota: d.nota, estado: 'pendiente', items,
      avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn: new Date().toISOString(),
      creadoPor: u?.usuarioId ?? '', version: 1,
    });
    notificarDemo(empresaId, d.tecnicoId, 'entrega.para_confirmar', `${nombreDe(u?.usuarioId ?? '') || 'El pañol'} te entregó: ${resumenItems(items)}`,
      'Confirmá que lo recibiste y firmá.', `/admin/entregas/${nuevo}`);
    return { ok: true, datos: { id: nuevo } };
  },

  async confirmarEntrega(empresaId, id, firma) {
    // Como public.confirmar_entrega(): solo el técnico de la entrega, con su firma.
    const u = await usuarioActual();
    const herr = estado().asignacionesHerr.find((a) => a.id === id && a.empresaId === empresaId);
    if (herr) return responderHerramientaDemo(herr, u?.usuarioId ?? null, { firma });
    const x = estado().entregas.get(id);
    if (!u || !x || x.empresaId !== empresaId || x.tecnicoId !== u.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta entrega no es para vos.' };
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'La entrega ya está cerrada.' };
    if (!firmaValida(firma)) return { ok: false, codigo: 'validacion', mensaje: 'Falta tu firma.' };
    const ahora = new Date().toISOString();
    const nombre = nombreDe(u.usuarioId) || 'Técnico';
    const hash = createHash('sha256').update(JSON.stringify([id, x.tecnicoId, nombre, firma, false, x.items])).digest('hex');
    x.recepcion = { nombreRecibe: nombre, firma, firmaEscrita: false, horaServidor: ahora, entregadoPor: x.dadaPor ?? x.creadoPor, hash };
    Object.assign(x, { estado: 'entregada', entregadaEn: ahora, version: x.version + 1 });
    solicitudSigueEntregaDemo(x, u.usuarioId);
    notificarDemo(empresaId, x.dadaPor ?? x.creadoPor, 'entrega.recibida', `${nombre} recibió la entrega ${x.numero}`, '', `/admin/entregas/${x.id}`);
    return { ok: true, datos: undefined };
  },

  async rechazarEntrega(empresaId, id, motivo) {
    // Como public.rechazar_entrega(): se cancela, vuelve el stock y se avisa a quien la registró.
    const u = await usuarioActual();
    const herr = estado().asignacionesHerr.find((a) => a.id === id && a.empresaId === empresaId);
    if (herr) return responderHerramientaDemo(herr, u?.usuarioId ?? null, { motivo });
    const x = estado().entregas.get(id);
    if (!u || !x || x.empresaId !== empresaId || x.tecnicoId !== u.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta entrega no es para vos.' };
    if (!esperaFirmaDemo(x)) return { ok: false, codigo: 'validacion', mensaje: 'La entrega ya está cerrada.' };
    const m = motivo.trim().slice(0, 250);
    if (!m) return { ok: false, codigo: 'validacion', mensaje: 'Contá qué pasó.' };
    Object.assign(x, { estado: 'cancelada', motivoCancelacion: `El técnico no la recibió: ${m}`, version: x.version + 1 });
    devolverStockEntregaDemo(x, `Entrega ${x.numero} no recibida`);
    solicitudSigueEntregaDemo(x, u.usuarioId);
    notificarDemo(empresaId, x.dadaPor ?? x.creadoPor, 'entrega.rechazada', `${nombreDe(x.tecnicoId) || 'El técnico'} no recibió la entrega ${x.numero}`, m, `/admin/entregas/${x.id}`);
    return { ok: true, datos: undefined };
  },

  async avisosSinLeer(empresaId) {
    // Un aviso por hecho, como en la lista (ADR 182).
    return unirRepetidos((await this.notificaciones(empresaId)).filter((n) => !n.leida)).length;
  },

  async notificaciones(empresaId, grupo) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    return estado().notificaciones
      .filter((n) => n.empresaId === empresaId && n.usuarioId === u.usuarioId && (!grupo || paraSaber(n.tipo) === (grupo === 'saber')))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .slice(0, 100)
      .map(({ empresaId: _e, usuarioId: _u, ...n }) => ({ ...n }));
  },

  async leerNotificaciones(empresaId, ids, grupo) {
    const u = await usuarioActual();
    for (const n of estado().notificaciones) {
      if (n.empresaId === empresaId && n.usuarioId === u?.usuarioId && (!ids || ids.includes(n.id)) && (!grupo || paraSaber(n.tipo) === (grupo === 'saber'))) n.leida = true;
    }
  },

  async solicitud(empresaId, id) {
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId || !(await puedeVerSolicitudDemo(x, u.usuarioId))) return null;
    return {
      ...aSolicitudResumenDemo(x), motivo: x.motivo, otId: null, entregaId: x.entregaId,
      tarea: (() => {
        const t = estado().tareasDiarias.find((y) => y.id === x.tareaId);
        return t ? { id: t.id, fecha: t.fecha, descripcion: t.descripcion, usuarioId: t.usuarioId } : null;
      })(),
      items: (() => {
        const c = cantidadesSolicitudDemo(x);
        return x.items.map((i, n) => ({ ...i, id: `${x.id}:${n}`, reservada: reservadaDemo(x, n), entregada: c[n]!.entregada, enCamino: c[n]!.enCamino }));
      })(),
      entregas: [...new Set(estado().entregasSolicitud.filter((l) => l.solicitudId === x.id).map((l) => l.entregaId))]
        .map((id) => estado().entregas.get(id)!)
        .filter(Boolean)
        .sort((a, b) => a.numero - b.numero)
        .map((e) => ({
          id: e.id, numero: e.numero, modo: e.modo, estado: e.estado, esperaFirma: esperaFirmaDemo(e), creadoEn: e.creadoEn,
          items: estado().entregasSolicitud.filter((l) => l.solicitudId === x.id && l.entregaId === e.id).map((l) => ({ itemId: `${x.id}:${l.item}`, cantidad: l.cantidad })),
        })),
      historial: x.historial.map((h) => ({ estado: h.estado, comentario: h.comentario, usuarioNombre: h.usuarioId ? nombreDe(h.usuarioId) : '', creadoEn: h.creadoEn })),
      herramientas: estado().asignacionesHerr.filter((a) => a.solicitudId === x.id && !a.rechazadaEn).map((a) => {
        const h = estado().herramientas.get(a.herramientaId);
        return {
          asignacionId: a.id, herramientaId: a.herramientaId, codigo: h?.codigo ?? '', nombre: h?.nombre ?? '',
          modalidad: a.modalidad, vence: a.vence, confirmada: !!a.confirmadaEn, devuelta: !!a.devueltaEn,
        };
      }),
      version: x.version,
    };
  },

  async puedoAprobarSolicitud(empresaId, id) {
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId || x.estado !== 'nueva') return false;
    if (!(await puedeEn(empresaId, 'solicitudes.aprobar', x.localId))) return false;
    return u.usuarioId !== x.solicitanteId || !otroApruebaDemo(x);
  },

  async catalogoSolicitudes(empresaId) {
    const p = await permisosDe(empresaId);
    if (!p['solicitudes.crear'] && !p['solicitudes.ver']) return [];
    return [...estado().articulos.values()]
      .filter((a) => a.empresaId === empresaId && a.activo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((a) => ({ id: a.id, codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, unidad: a.unidad, fotoId: a.fotoId }));
  },

  async crearSolicitud(empresaId, d) {
    // Como public.crear_solicitud_v2() (ADR 096).
    const u = await usuarioActual();
    if (!u) return SIN_PERMISO;
    const para = d.paraId ?? u.usuarioId;
    const tipo = estado().tiposSolicitud.get(d.tipoId);
    if (!tipo || tipo.empresaId !== empresaId || !tipo.activo) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un tipo de pedido activo.' };
    if (tipo.requiereLocal && !d.localId) return { ok: false, codigo: 'validacion', mensaje: 'Este tipo de pedido lleva el local.' };
    if (!(await tienePermisoDemo(empresaId, 'solicitudes.crear', d.localId, para))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para pedir esto.' };
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    const e = estado();
    if (!e.usuarios.some((x) => x.usuarioId === para && x.membresias[empresaId] && !x.inactivo?.[empresaId])) return error('Elegí una persona de la empresa.');
    if (d.localId && e.locales.get(d.localId)?.empresaId !== empresaId) return error('El local no es de la empresa.');
    if (d.items.length < 1 || d.items.length > 30) return error('Cargá entre 1 y 30 renglones.');
    const items: ItemSolicitudDemo[] = [];
    for (const i of d.items) {
      const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
      if (i.articuloId && (!a || a.empresaId !== empresaId || !a.activo)) return error('Elegí artículos activos de la empresa.');
      if (!a && !i.descripcion?.trim()) return error('Cada renglón lleva un artículo o una descripción.');
      if (!(i.cantidad > 0)) return error('La cantidad tiene que ser mayor que cero.');
      items.push({ articuloId: a?.id ?? null, descripcion: a?.nombre ?? i.descripcion!.trim().slice(0, 120),
        observaciones: i.observaciones?.trim().slice(0, 120).trim() || null, unidad: a?.unidad ?? 'u',
        cantidad: Math.round(i.cantidad * 100) / 100, talle: i.talle?.trim().slice(0, 10) || null, reservada: 0 });
    }
    const numero = Math.max(0, ...[...e.solicitudes.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
    const id = `sol-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    const x: SolicitudDemo = {
      id, empresaId, numero, categoria: tipo.categoria, tipoId: tipo.id, areaId: null, depositoId: null,
      solicitanteId: u.usuarioId, paraId: para, localId: d.localId, urgente: d.urgente,
      motivo: d.motivo?.trim().slice(0, 500) || null, estado: 'nueva', entregaId: null, items,
      historial: [{ estado: 'nueva', comentario: null, usuarioId: u.usuarioId, creadoEn: ahora }], creadoEn: ahora, version: 1,
    };
    e.solicitudes.set(id, x);
    if (tipo.requiereAprobacion) avisosSolicitudDemo(x, null, u.usuarioId);
    else {
      const d2 = destinoSolicitudDemo(x);
      moverSolicitudDemo(x, d2.estado, d2.areaId, null, u.usuarioId);
    }
    return { ok: true, datos: { id } };
  },

  async cambiarEstadoSolicitud(empresaId, id, accion, comentario, version) {
    // Como public.cambiar_estado_solicitud().
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId || !(await puedeVerSolicitudDemo(x, u.usuarioId))) return { ok: false, codigo: 'sin_permiso', mensaje: 'La solicitud no existe.' };
    if (x.version !== version) return CONFLICTO;
    const aprueba = await puedeEn(empresaId, 'solicitudes.aprobar', x.localId);
    const compras = await puedeEn(empresaId, 'solicitudes.gestionar_area');
    const panol = await puedeEn(empresaId, 'entregas.registrar');
    const propia = [x.solicitanteId, x.paraId].includes(u.usuarioId);
    const abierta = !['entregada', 'rechazada', 'cancelada'].includes(x.estado);
    const propiaPedida = x.solicitanteId === u.usuarioId;
    if (accion === 'aprobar' && x.estado === 'nueva' && aprueba && propiaPedida && otroApruebaDemo(x)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'La pediste vos: la tiene que aprobar otra persona.' };
    }
    const ok = {
      aprobar: x.estado === 'nueva' && aprueba,
      rechazar: (x.estado === 'nueva' && aprueba) || (x.estado === 'en_compras' && compras) || (['en_compras', 'en_panol'].includes(x.estado) && (panol || aprueba)),
      cancelar: ['nueva', 'en_compras', 'en_panol'].includes(x.estado) && (propia || panol || aprueba),
      a_compras: x.estado === 'en_panol' && panol,
      a_panol: x.estado === 'en_compras' && compras,
      comentar: abierta && (propia || aprueba || compras || panol),
    }[accion];
    if (!ok) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés hacer esto con la solicitud en este momento.' };
    const c = comentario?.trim().slice(0, 500) || null;
    if (['rechazar', 'comentar'].includes(accion) && !c) return { ok: false, codigo: 'validacion', mensaje: 'Escribí un comentario.' };
    if (accion === 'comentar') {
      x.historial.push({ estado: x.estado, comentario: c, usuarioId: u.usuarioId, creadoEn: new Date().toISOString() });
      return { ok: true, datos: { estado: x.estado } };
    }
    const areas = [...estado().areasSolicitud.values()].filter((a) => a.empresaId === empresaId && a.activo);
    const tipo = x.tipoId ? estado().tiposSolicitud.get(x.tipoId) : undefined;
    const destino: { estado: EstadoSolicitud; areaId: string | null } =
      accion === 'aprobar' ? destinoSolicitudDemo(x)
      : accion === 'a_compras' ? { estado: 'en_compras', areaId: areas.find((a) => a.funcion === 'compras')?.id ?? null }
      : accion === 'a_panol' ? {
          estado: 'en_panol',
          areaId: areas.find((a) => a.id === tipo?.areaId && a.funcion === 'entrega')?.id ?? areas.find((a) => a.funcion === 'entrega')?.id ?? null,
        }
      : { estado: accion === 'rechazar' ? 'rechazada' : 'cancelada', areaId: x.areaId };
    moverSolicitudDemo(x, destino.estado, destino.areaId, c, u.usuarioId);
    return { ok: true, datos: { estado: destino.estado } };
  },

  async prepararEntregaSolicitud(empresaId, id, d) {
    // Como public.entregar_solicitud() (ADR 129): todo lo que falta o lo elegido; para retirar (sale al firmar) o en mano (sale ahora).
    const x = estado().solicitudes.get(id);
    if (!(await puedeEn(empresaId, 'entregas.registrar')) || !x || x.empresaId !== empresaId) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para registrar entregas.' };
    }
    if (x.version !== d.version) return CONFLICTO;
    if (!['en_panol', 'en_compras', 'para_retirar'].includes(x.estado)) return { ok: false, codigo: 'validacion', mensaje: 'Este pedido ya no se puede entregar.' };
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    const indice = (itemId: string) => (itemId.startsWith(`${x.id}:`) ? Number(itemId.slice(x.id.length + 1)) : -1);
    if (d.items) {
      if (d.items.some((i) => !x.items[indice(i.itemId)])) return error('Elegí renglones de esta solicitud.');
      if (new Set(d.items.map((i) => i.itemId)).size !== d.items.length) return error('Cada renglón va una sola vez.');
    }
    const c = cantidadesSolicitudDemo(x);
    const elegidos = x.items.map((i, n) => {
      const pedido = d.items ? d.items.find((e) => indice(e.itemId) === n)?.cantidad ?? 0 : c[n]!.falta;
      return { n, i, cantidad: redondo(pedido), falta: c[n]!.falta, descripcion: `${i.descripcion}${i.talle ? ` (talle ${i.talle})` : ''}` };
    });
    if (elegidos.some((e) => e.cantidad < 0)) return error('La cantidad no puede ser negativa.');
    const demas = elegidos.find((e) => e.cantidad > e.falta);
    if (demas) return error(`De ${demas.descripcion} falta entregar ${demas.falta.toLocaleString('es-AR', { maximumFractionDigits: 2 })}.`);
    const salen = elegidos.filter((e) => e.cantidad > 0);
    if (salen.length === 0) return error('No queda nada para entregar: poné cuánto sale de cada renglón.');
    const conStock = usaStockDemo(empresaId) && salen.some((e) => e.i.articuloId);
    // Sin elegir: el depósito que tiene y el lugar de ese depósito (ADR 169).
    const dep = d.depositoId ? estado().depositos.get(d.depositoId) : conStock ? depositoParaDemo(empresaId, salen.map((e) => ({ articuloId: e.i.articuloId, cantidad: e.cantidad }))) : null;
    if (conStock && d.depositoId && (!dep || dep.empresaId !== empresaId || !dep.activo)) return error('Elegí un depósito activo de la empresa.');
    const nota = d.nota?.trim() || codigoSolicitud(x.numero);
    const items = salen.map((e) => ({
      articuloId: e.i.articuloId, descripcion: e.i.articuloId ? null : e.descripcion, observaciones: e.i.observaciones,
      categoria: (x.categoria === 'compra' ? 'otro' : x.categoria) as ItemEntrega['categoria'], cantidad: e.cantidad,
    }));
    let r: Resultado<{ id: string }>;
    if (d.modo === 'en_mano') {
      // Libera la reserva antes, así el saldo del depósito alcanza para lo que se entrega (después se vuelve a reservar).
      liberarReservasDemo(x);
      r = await repositorioDemo.registrarEntregaEnMano(empresaId, { tecnicoId: x.paraId, depositoId: conStock ? dep?.id ?? null : null, nota, items });
      if (!r.ok) reservarSolicitudDemo(x);
    } else {
      const lugares = [...estado().sitios.values()].filter((s) => s.empresaId === empresaId && s.activo);
      const sitioId = d.sitioId ?? lugares.find((s) => s.id === dep?.sitioId)?.id ?? lugares.find((s) => s.tipos.includes('panol'))?.id
        ?? lugares.find((s) => s.tipos.includes('deposito'))?.id ?? lugares[0]?.id;
      if (!sitioId) return error('Elegí dónde retira.');
      r = await repositorioDemo.guardarEntrega(empresaId, null, { tecnicoId: x.paraId, sitioId, nota, items }, null);
    }
    if (!r.ok) return r;
    for (const e of salen) {
      estado().entregasSolicitud.push({ solicitudId: x.id, item: e.n, entregaId: r.datos.id, cantidad: e.cantidad,
        depositoId: conStock && d.modo === 'retiro' && e.i.articuloId ? dep?.id ?? null : null });
    }
    const u = await usuarioActual();
    const actor = u?.usuarioId ?? null;
    const cambio = recalcularSolicitudDemo(x);
    const faltan = cantidadesSolicitudDemo(x).map((q, n) => ({ descripcion: x.items[n]!.descripcion, cantidad: q.falta, unidad: x.items[n]!.unidad })).filter((q) => q.cantidad > 0);
    const texto = `${d.modo === 'en_mano' ? 'Entregado' : 'Listo para retirar'}: ${textoCantidades(salen.map((e) => ({ descripcion: e.descripcion, cantidad: e.cantidad, unidad: e.i.unidad })))}.`
      + (faltan.length ? ` Falta: ${textoCantidades(faltan)}.` : '') + (d.nota?.trim() ? ` ${d.nota.trim()}` : '');
    x.historial.push({ estado: x.estado, comentario: texto.slice(0, 500), usuarioId: actor, creadoEn: new Date().toISOString() });
    if (cambio) avisosSolicitudDemo(x, null, actor);
    else if (x.solicitanteId !== x.paraId && x.solicitanteId !== actor) {
      notificarDemo(x.empresaId, x.solicitanteId, 'solicitud.estado', `Entregaron una parte del pedido ${codigoSolicitud(x.numero)}`, texto.slice(0, 300), `/admin/solicitudes/${x.id}`);
    }
    return { ok: true, datos: { entregaId: r.datos.id } };
  },

  async pedidos(empresaId, cerrados) {
    // Como public.pedidos() (ADR 169).
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    const e = estado();
    const cerrada = (x: EstadoSolicitud) => ['entregada', 'rechazada', 'cancelada'].includes(x);
    const panol = await puedeEn(empresaId, 'entregas.registrar');
    const veStock = usaStockDemo(empresaId) && (panol || (await puedeEn(empresaId, 'stock.ver')));
    const enDepositos = (articuloId: string) =>
      [...e.depositos.values()].filter((d) => d.activo && d.tipo !== 'movil_tecnico').reduce((t, d) => t + saldoDemo(articuloId, d.id), 0);
    const pendiente = (x: EntregaDemo) => ({ id: x.id, version: x.version, modo: x.modo, dada: esperaFirmaDemo(x),
      sitioNombre: x.sitioId ? e.sitios.get(x.sitioId)?.nombre ?? null : null, creadoEn: x.dadaEn ?? x.creadoEn });
    const lista: Pedido[] = [];
    for (const x of e.solicitudes.values()) {
      if (x.empresaId !== empresaId || cerrada(x.estado) !== cerrados || !(await puedeVerSolicitudDemo(x, u.usuarioId))) continue;
      const c = cantidadesSolicitudDemo(x);
      const suyas = [...new Set(e.entregasSolicitud.filter((l) => l.solicitudId === x.id).map((l) => l.entregaId))];
      lista.push({
        clase: 'pedido', id: x.id, numero: x.numero, estado: x.estado, version: x.version, categoria: x.categoria,
        tipoNombre: x.tipoId ? e.tiposSolicitud.get(x.tipoId)?.nombre ?? null : null, urgente: x.urgente, motivo: x.motivo, creadoEn: x.creadoEn,
        paraId: x.paraId, paraNombre: nombreDe(x.paraId) || 'Sin nombre', localNombre: x.localId ? e.locales.get(x.localId)?.nombre ?? null : null,
        solicitanteId: x.solicitanteId, puedoAprobar: await repositorioDemo.puedoAprobarSolicitud(empresaId, x.id),
        items: x.items.map((i, n) => ({
          id: `${x.id}:${n}`, articuloId: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, unidad: i.unidad, talle: i.talle,
          fotoId: i.articuloId ? e.articulos.get(i.articuloId)?.fotoId ?? null : null, cantidad: i.cantidad, entregada: c[n]!.entregada, enCamino: c[n]!.enCamino,
          stock: !cerrados && veStock && i.articuloId ? enDepositos(i.articuloId) : null,
        })),
        pendientes: suyas.map((id) => e.entregas.get(id)!).filter((y) => y?.estado === 'pendiente').map(pendiente),
      });
    }
    const dePedidos = new Set([...e.entregasSolicitud.map((l) => l.entregaId), ...[...e.solicitudes.values()].map((x) => x.entregaId)]);
    for (const { id } of await repositorioDemo.entregas(empresaId)) {
      const x = e.entregas.get(id)!;
      if (dePedidos.has(id) || (x.estado !== 'pendiente') !== cerrados) continue;
      lista.push({
        clase: 'entrega', id, numero: x.numero, estado: x.estado === 'pendiente' ? 'para_retirar' : x.estado, version: x.version, categoria: null, tipoNombre: null,
        urgente: false, motivo: x.nota, creadoEn: x.creadoEn, paraId: x.tecnicoId, paraNombre: nombreDe(x.tecnicoId) || 'Sin nombre', localNombre: null,
        solicitanteId: null, puedoAprobar: false,
        items: x.items.map((i, n) => {
          const a = i.articuloId ? e.articulos.get(i.articuloId) : undefined;
          return { id: `${id}:${n}`, articuloId: i.articuloId, descripcion: a?.nombre ?? i.descripcion ?? '', observaciones: i.observaciones, unidad: a?.unidad ?? 'u', talle: null,
            fotoId: a?.fotoId ?? null, cantidad: i.cantidad, entregada: x.estado === 'entregada' ? i.cantidad : 0, enCamino: x.estado === 'pendiente' ? i.cantidad : 0, stock: null };
        }),
        pendientes: x.estado === 'pendiente' ? [pendiente(x)] : [],
      });
    }
    return lista.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  },

  async tiposSolicitud(empresaId) {
    if (!(await usuarioActual())?.membresias[empresaId]) return [];
    return [...estado().tiposSolicitud.values()]
      .filter((t) => t.empresaId === empresaId)
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'))
      .map(({ empresaId: _e, orden: _o, ...t }) => ({ ...t }));
  },

  async areasSolicitud(empresaId) {
    if (!(await usuarioActual())?.membresias[empresaId]) return [];
    return [...estado().areasSolicitud.values()]
      .filter((a) => a.empresaId === empresaId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map(({ empresaId: _e, ...a }) => ({ ...a, miembros: [...a.miembros] }));
  },

  async guardarAreaSolicitud(empresaId, d) {
    // Como public.guardar_area_solicitud().
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const e = estado();
    const nombre = d.nombre.trim();
    if (nombre.length < 1 || nombre.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if ([...e.areasSolicitud.values()].some((a) => a.empresaId === empresaId && a.id !== d.id && a.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un área con ese nombre.' };
    }
    const miembros = [...new Set(d.miembros)];
    if (!miembros.every((m) => e.usuarios.some((u) => u.usuarioId === m && u.membresias[empresaId] && !u.inactivo?.[empresaId]))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí personas activas de la empresa.' };
    }
    if (!d.id) {
      const id = `area-sol-${crypto.randomUUID()}`;
      e.areasSolicitud.set(id, { id, empresaId, nombre, funcion: d.funcion, activo: d.activo, miembros, version: 1 });
      return { ok: true, datos: { id } };
    }
    const a = e.areasSolicitud.get(d.id);
    if (!a || a.empresaId !== empresaId) return SIN_PERMISO;
    if (a.version !== d.version) return CONFLICTO;
    Object.assign(a, { nombre, funcion: d.funcion, activo: d.activo, miembros, version: a.version + 1 });
    return { ok: true, datos: { id: a.id } };
  },

  async guardarTipoSolicitud(empresaId, d) {
    // Como public.guardar_tipo_solicitud().
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const e = estado();
    const nombre = d.nombre.trim();
    if (nombre.length < 1 || nombre.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if ([...e.tiposSolicitud.values()].some((t) => t.empresaId === empresaId && t.id !== d.id && t.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un tipo de pedido con ese nombre.' };
    }
    const area = e.areasSolicitud.get(d.areaId);
    if (!area || area.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un área de la empresa.' };
    const datos = { nombre, categoria: d.categoria, requiereAprobacion: d.requiereAprobacion, requiereLocal: d.requiereLocal, areaId: d.areaId, activo: d.activo };
    if (!d.id) {
      const id = `tipo-sol-${crypto.randomUUID()}`;
      const orden = Math.max(0, ...[...e.tiposSolicitud.values()].filter((t) => t.empresaId === empresaId).map((t) => t.orden)) + 1;
      e.tiposSolicitud.set(id, { id, empresaId, ...datos, orden, version: 1 });
      return { ok: true, datos: { id } };
    }
    const t = e.tiposSolicitud.get(d.id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    if (t.version !== d.version) return CONFLICTO;
    Object.assign(t, { ...datos, version: t.version + 1 });
    return { ok: true, datos: { id: t.id } };
  },

  async entregarHerramientaSolicitud(empresaId, id, d) {
    // Como public.entregar_herramienta_solicitud() (ADR 097).
    const u = await usuarioActual();
    const x = estado().solicitudes.get(id);
    if (!u || !x || x.empresaId !== empresaId
      || !(await puedeEn(empresaId, 'entregas.registrar')) || !(await puedeEn(empresaId, 'herramientas.administrar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para entregar herramientas.' };
    }
    if (x.version !== d.version) return CONFLICTO;
    if (x.estado !== 'en_panol' && x.estado !== 'en_compras') return { ok: false, codigo: 'validacion', mensaje: 'La solicitud no está en el pañol.' };
    const h = estado().herramientas.get(d.herramientaId);
    if (!h || h.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'Elegí una herramienta de la empresa.' };
    const r = await repositorioDemo.entregarHerramienta(empresaId, h.id, {
      tecnicoId: x.paraId, modalidad: d.modalidad, vence: d.vence, motivo: codigoSolicitud(x.numero),
    });
    if (!r.ok) return r;
    const e = estado();
    const ultima = e.asignacionesHerr[e.asignacionesHerr.length - 1];
    if (ultima) ultima.solicitudId = x.id;
    const hechas = e.asignacionesHerr.filter((a) => a.solicitudId === x.id && !a.rechazadaEn).length;
    const faltan = Math.max(Math.ceil(x.items.reduce((t, i) => t + i.cantidad, 0)), 1) - hechas;
    const texto = `Herramienta entregada: ${h.nombre} (${h.codigo}).`;
    if (faltan <= 0) {
      liberarReservasDemo(x);
      Object.assign(x, { estado: 'entregada', version: x.version + 1 });
      x.historial.push({ estado: 'entregada', comentario: texto, usuarioId: u.usuarioId, creadoEn: new Date().toISOString() });
      avisosSolicitudDemo(x, null, u.usuarioId);
    } else {
      x.version += 1;
      x.historial.push({
        estado: x.estado, comentario: `${texto} ${faltan === 1 ? 'Falta 1.' : `Faltan ${faltan}.`}`, usuarioId: u.usuarioId, creadoEn: new Date().toISOString(),
      });
    }
    return { ok: true, datos: { estado: x.estado } };
  },

  async herramientas(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await verTodasHerramientasDemo(empresaId);
    const e = estado();
    return [...e.herramientas.values()]
      .filter((h) => h.empresaId === empresaId
        && (todas || e.asignacionesHerr.some((a) => a.herramientaId === h.id && a.tecnicoId === u.usuarioId)))
      .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'))
      .map((h) => aHerramientaResumenDemo(h, todas ? null : u.usuarioId));
  },

  async herramienta(empresaId, id) {
    const u = await usuarioActual();
    const h = estado().herramientas.get(id);
    if (!u || !h || h.empresaId !== empresaId) return null;
    const todas = await verTodasHerramientasDemo(empresaId);
    if (!todas && !estado().asignacionesHerr.some((a) => a.herramientaId === id && a.tecnicoId === u.usuarioId)) return null;
    const { empresaId: _e, ...datos } = h;
    return {
      ...aHerramientaResumenDemo(h, todas ? null : u.usuarioId),
      notas: datos.notas,
      version: datos.version,
      fotoOrigen: (() => {
        const f = h.fotoId ? estado().archivos.get(h.fotoId) : undefined;
        return f ? { auditoria: f.entidad === 'auditoria_item', fecha: f.creadoEn } : null;
      })(),
      historial: estado()
        .movimientosHerr.filter((m) => m.herramientaId === id && (todas || m.tecnicoId === u.usuarioId))
        .sort((a, b) => b.horaServidor.localeCompare(a.horaServidor) || ordenMovimiento(b.tipo) - ordenMovimiento(a.tipo))
        .map(({ empresaId: _x, herramientaId: _h, tecnicoId, usuarioId, depositoId, asignacionId: _a, ...m }) => ({
          ...m, depositoNombre: depositoId ? estado().depositos.get(depositoId)?.nombre ?? null : null, tecnicoNombre: tecnicoId ? nombreDe(tecnicoId) : null, usuarioNombre: nombreDe(usuarioId),
        })),
      devolucionDeshacible: todas ? devolucionDeshacibleDemo(h) : null,
      ultimaAuditoria: (() => {
        const i = [...estado().itemsAud.values()].filter((x) => x.herramientaId === id && x.respondidoEn)
          .sort((a, b) => b.respondidoEn!.localeCompare(a.respondidoEn!))[0];
        return i ? { estado: i.estado, situacion: i.situacion, fecha: i.respondidoEn! } : null;
      })(),
    };
  },

  async guardarHerramienta(empresaId, id, d, version) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar herramientas.' };
    const e = estado();
    const codigo = d.codigo.toUpperCase();
    if ([...e.herramientas.values()].some((h) => h.empresaId === empresaId && h.codigo === codigo && h.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una herramienta con ese código.' };
    }
    if (id === null) {
      const nuevo = `her-${crypto.randomUUID()}`;
      const lugar = d.depositoId ? e.depositos.get(d.depositoId) : null;
      if (d.depositoId && (!lugar || lugar.empresaId !== empresaId || !lugar.activo || lugar.tipo === 'movil_tecnico')) {
        return { ok: false, codigo: 'validacion', mensaje: 'Elegí un pañol, depósito o taller activo de la empresa.' };
      }
      e.herramientas.set(nuevo, { id: nuevo, empresaId, ...d, codigo, modalidad: 'ambas', plazoDias: 7, estado: 'disponible', version: 1, fotoId: null });
      return { ok: true, datos: { id: nuevo } };
    }
    const h = e.herramientas.get(id);
    if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
    if (h.version !== version) return CONFLICTO;
    const { depositoId: _lugar, ...propios } = d;
    Object.assign(h, { ...propios, codigo, version: h.version + 1 });
    return { ok: true, datos: { id } };
  },

  async entregarHerramienta(empresaId, id, d) {
    // Como public.entregar_herramienta().
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para entregar herramientas.' };
    const problema = revisarEntregaDemo(empresaId, id, d);
    if (problema) return problema;
    const u = await usuarioActual();
    entregarUnaDemo(empresaId, id, d, u?.usuarioId ?? '', true);
    return { ok: true, datos: undefined };
  },

  async entregarHerramientas(empresaId, d) {
    // Como public.entregar_herramientas() (ADR 184): todas o ninguna.
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para entregar herramientas.' };
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.herramientaIds.length === 0) return error('Agregá al menos una herramienta.');
    if (d.herramientaIds.length > 50) return error('Entregá hasta 50 herramientas por vez.');
    if (new Set(d.herramientaIds).size !== d.herramientaIds.length) return error('Hay una herramienta repetida en la lista.');
    if (d.firma && !firmaValida(d.firma)) return error('Falta la firma del técnico.');
    for (const id of d.herramientaIds) {
      const problema = revisarEntregaDemo(empresaId, id, d);
      if (problema) return problema;
    }
    const u = await usuarioActual();
    const quien = u?.usuarioId ?? '';
    const nombre = nombreDe(d.tecnicoId) || 'Técnico';
    for (const id of d.herramientaIds) {
      const a = entregarUnaDemo(empresaId, id, d, quien, !d.firma);
      if (d.firma) {
        a.confirmadaEn = new Date().toISOString();
        a.version += 1;
        movimientoHerrDemo(estado().herramientas.get(id)!, 'recepcion', d.tecnicoId, { nombre, firma: d.firma },
          `Firmó en el mostrador.${a.motivo ? ` ${a.motivo}` : ''}`.slice(0, 300), a.vence, quien, false, a.id);
      }
    }
    if (d.firma) {
      const n = d.herramientaIds.length;
      notificarDemo(empresaId, d.tecnicoId, 'entrega.recibida', `Firmaste en el pañol: ${n} ${n === 1 ? 'herramienta' : 'herramientas'}`,
        d.herramientaIds.map((id) => estado().herramientas.get(id)!.nombre).join(', '), '/admin/herramientas/a-cargo');
    }
    return { ok: true, datos: { cantidad: d.herramientaIds.length } };
  },

  async deshacerDevolucion(empresaId, asignacionId) {
    // Como public.deshacer_devolucion() (ADR 184).
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para recibir herramientas.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    const h = e.herramientas.get(a.herramientaId)!;
    const d = devolucionDeshacibleDemo(h);
    if (!d || d.asignacionId !== a.id) return { ok: false, codigo: 'validacion', mensaje: 'Esta devolución ya no se puede deshacer.' };
    const como = a.estadoDevolucion!;
    const nota = a.nota;
    Object.assign(a, { devueltaEn: null, estadoDevolucion: null, nota: null, version: a.version + 1 });
    Object.assign(h, { estado: a.modalidad === 'prestamo' ? 'prestada' : 'asignada', version: h.version + 1 });
    for (const m of e.movimientosHerr) if (m.asignacionId === a.id && m.tipo === 'devolucion') m.esperaFirma = false;
    const u = await usuarioActual();
    movimientoHerrDemo(h, 'devolucion_anulada', a.tecnicoId, null, `Se deshizo: ${TEXTO_DEVOLUCION_DEMO[como]}${nota ? `. ${nota}` : ''}`.slice(0, 300),
      a.vence, u?.usuarioId ?? '', false, a.id);
    return { ok: true, datos: undefined };
  },

  async devolverHerramienta(empresaId, asignacionId, d) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para recibir herramientas.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (a.devueltaEn) return error('Esa herramienta ya se devolvió.');
    const nota = d.nota?.trim().slice(0, 300) || null;
    if (d.estado !== 'ok' && !nota) return error('Contá qué le pasó.');
    if (d.firma) {
      if (!firmaValida(d.firma)) return error('Falta la firma del técnico.');
      if (!a.confirmadaEn) return error('Nunca firmó que la recibió: registrá la devolución sin firma.');
      if (d.estado === 'no_devuelta') return error('Si no la devolvió, no hay nada para firmar.');
    }
    const h = e.herramientas.get(a.herramientaId)!;
    const nuevo: EstadoHerramienta = d.estado === 'ok' ? 'disponible' : d.estado === 'no_devuelta' ? 'extraviada' : 'en_reparacion';
    const ahora = new Date().toISOString();
    Object.assign(a, { devueltaEn: ahora, estadoDevolucion: d.estado, nota, version: a.version + 1 });
    Object.assign(h, { estado: nuevo, version: h.version + 1 });
    const u = await usuarioActual();
    const espera = d.estado !== 'no_devuelta' && !!a.confirmadaEn && !d.firma;
    movimientoHerrDemo(h, 'devolucion', a.tecnicoId, null, nota, null, u?.usuarioId ?? '', espera, a.id);
    if (d.firma) {
      a.devolucionFirmadaEn = ahora;
      movimientoHerrDemo(h, 'firma_devolucion', a.tecnicoId, { nombre: nombreDe(a.tecnicoId) || 'Técnico', firma: d.firma },
        `Firmó en el mostrador. ${TEXTO_DEVOLUCION_DEMO[d.estado]}${nota ? `. ${nota}` : ''}`.slice(0, 300), null, u?.usuarioId ?? '', false, a.id);
    }
    if (espera) {
      notificarDemo(empresaId, a.tecnicoId, 'herramienta.devuelta', `Devolviste: ${h.nombre}`, 'Revisá cómo quedó y firmá en tu app.', `/admin/herramientas/${h.id}`);
    }
    return { ok: true, datos: { estado: nuevo } };
  },

  async extenderPrestamo(empresaId, asignacionId, vence, motivo) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para extender préstamos.' };
    const e = estado();
    const a = e.asignacionesHerr.find((x) => x.id === asignacionId && x.empresaId === empresaId);
    if (!a) return SIN_PERMISO;
    if (a.devueltaEn || a.modalidad !== 'prestamo') return { ok: false, codigo: 'validacion', mensaje: 'Solo se extiende un préstamo abierto.' };
    const t = new Date(vence).getTime();
    if (!(t > Date.now()) || t <= new Date(a.vence!).getTime() || t > Date.now() + 366 * 86_400_000) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí una fecha posterior a la actual.' };
    }
    a.vence = new Date(t).toISOString();
    a.version += 1;
    const h = e.herramientas.get(a.herramientaId)!;
    const u = await usuarioActual();
    movimientoHerrDemo(h, 'extension', a.tecnicoId, null, motivo?.trim().slice(0, 300) || null, a.vence, u?.usuarioId ?? '');
    notificarDemo(empresaId, a.tecnicoId, 'herramienta.entregada', `Préstamo extendido: ${h.nombre}`,
      `Devolvela antes del ${fechaHoraAr(a.vence)}.`, `/admin/herramientas/${h.id}`);
    return { ok: true, datos: undefined };
  },

  async cambiarEstadoHerramienta(empresaId, id, nuevo, comentario, version) {
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar herramientas.' };
    const h = estado().herramientas.get(id);
    if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
    if (h.version !== version) return CONFLICTO;
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (h.estado === 'asignada' || h.estado === 'prestada') return error('Primero registrá la devolución.');
    if (!['disponible', 'en_reparacion', 'baja', 'extraviada'].includes(nuevo) || nuevo === h.estado) return error('Elegí otro estado.');
    const c = comentario?.trim().slice(0, 300) || null;
    if (nuevo !== 'disponible' && !c) return error('Contá el motivo.');
    Object.assign(h, { estado: nuevo, version: h.version + 1 });
    movimientoHerrDemo(h, 'estado', null, null, c, null, (await usuarioActual())?.usuarioId ?? '');
    return { ok: true, datos: undefined };
  },

  async moverHerramienta(empresaId, id, depositoId, comentario, version) {
    // Como public.mover_herramienta().
    if (!(await puedeEn(empresaId, 'herramientas.administrar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar herramientas.' };
    const e = estado();
    const h = e.herramientas.get(id);
    if (!h || h.empresaId !== empresaId) return SIN_PERMISO;
    if (h.version !== version) return CONFLICTO;
    if (h.estado === 'asignada' || h.estado === 'prestada') return { ok: false, codigo: 'validacion', mensaje: 'Primero registrá la devolución.' };
    if (depositoId === h.depositoId) return { ok: false, codigo: 'validacion', mensaje: 'Elegí otro lugar.' };
    const lugar = e.depositos.get(depositoId);
    if (!lugar || lugar.empresaId !== empresaId || !lugar.activo || lugar.tipo === 'movil_tecnico') {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí un pañol, depósito o taller activo de la empresa.' };
    }
    Object.assign(h, { depositoId, version: h.version + 1 });
    movimientoHerrDemo(h, 'traslado', null, null, comentario?.trim().slice(0, 300) || null, null, (await usuarioActual())?.usuarioId ?? '');
    return { ok: true, datos: undefined };
  },

  async aCargo(empresaId) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await verTodasHerramientasDemo(empresaId);
    const e = estado();
    const porTecnico = new Map<string, ACargoTecnico>();
    const de = (id: string) => {
      if (!porTecnico.has(id)) porTecnico.set(id, { tecnicoId: id, tecnicoNombre: nombreDe(id), herramientas: [], recibido: [] });
      return porTecnico.get(id)!;
    };
    for (const a of e.asignacionesHerr) {
      if (a.empresaId !== empresaId || a.devueltaEn || (!todas && a.tecnicoId !== u.usuarioId)) continue;
      de(a.tecnicoId).herramientas.push(aHerramientaResumenDemo(e.herramientas.get(a.herramientaId)!, null));
    }
    const verEntregas = await puedeEn(empresaId, 'entregas.ver') || await puedeEn(empresaId, 'entregas.registrar');
    for (const x of e.entregas.values()) {
      if (x.empresaId !== empresaId || x.estado !== 'entregada' || (!verEntregas && x.tecnicoId !== u.usuarioId)) continue;
      if (!todas && x.tecnicoId !== u.usuarioId) continue;
      for (const i of itemsVista(x.items)) {
        if (i.categoria !== 'epp' && i.categoria !== 'ropa') continue;
        de(x.tecnicoId).recibido.push({ nombre: i.nombre, categoria: i.categoria, cantidad: i.cantidad, unidad: i.unidad, fecha: x.entregadaEn ?? x.creadoEn, entregaId: x.id,
          reponerEl: reponerEl(x.entregadaEn ?? x.creadoEn, i.articuloId ? e.articulos.get(i.articuloId)?.reposicionDias ?? null : null),
        });
      }
    }
    return ordenarACargo([...porTecnico.values()]);
  },

  async empresasGior() {
    if (!(await usuarioActual())?.esSuperadmin) return [];
    const usuarios = estado().usuarios;
    return estado()
      .empresas.map((e) => {
        const admin = usuarios.filter((u) => {
          const rol = u.membresias[e.id];
          return rol && !u.inactivo?.[e.id] && estado().roles.get(rol)?.nombre === 'Gerente';
        });
        return {
          ...e,
          personas: usuarios.filter((u) => u.membresias[e.id] && !u.inactivo?.[e.id]).length,
          administradores: admin.filter((u) => !u.invitado || u.ultimoIngreso).map((u) => u.email).sort(),
          invitados: admin.filter((u) => u.invitado && !u.ultimoIngreso).map((u) => u.email).sort(),
        };
      })
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async altaEmpresa(d, administrador) {
    if (!(await usuarioActual())?.esSuperadmin) return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo el superadministrador puede crear empresas.' };
    const nombre = d.nombre.trim();
    if (!nombre || nombre.length > 120) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 120 letras).' };
    if (d.cuit && !/^\d{2}-?\d{8}-?\d$/.test(d.cuit)) return { ok: false, codigo: 'validacion', mensaje: 'El CUIT tiene 11 números (ej. 30-12345678-9).' };
    if (estado().empresas.some((e) => e.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una empresa con ese nombre.' };
    }
    const id = `emp-${crypto.randomUUID()}`;
    estado().empresas.push({ id, nombre, cuit: d.cuit, usaStock: false, activo: true, creadoEn: new Date().toISOString(), version: 1 });
    agregarConfigSolicitudes(id, estado().areasSolicitud, estado().tiposSolicitud);
    // Fichas de turno con las que arranca (como el trigger de la base, ADR 092).
    FICHAS_INICIALES.forEach(([nombreFicha, sigla, color, tipo, horaDesde, horaHasta], i) => {
      const idFicha = `ficha-${crypto.randomUUID()}`;
      estado().fichasTurno.set(idFicha, { id: idFicha, empresaId: id, nombre: nombreFicha, sigla, color, tipo, horaDesde, horaHasta, activo: true, orden: i + 1, version: 1 });
    });
    copiarPlantillas(estado().roles, id);
    if (!administrador) return { ok: true, datos: { id, invitacion: 'sin_invitar' } };
    const rolId = (await repositorioDemo.rolAdministrador(id))!;
    const inv = await repositorioDemo.invitarUsuario(id, { email: administrador.email, nombre: administrador.nombre, rolId, locales: [] }, '');
    if (!inv.ok) return { ok: true, datos: { id, invitacion: 'sin_invitar', aviso: inv.mensaje } };
    return { ok: true, datos: { id, invitacion: inv.datos.resultado === 'agregado' ? 'agregado' : 'invitado' } };
  },

  async rolAdministrador(empresaId) {
    return [...estado().roles.values()].find((r) => r.empresaId === empresaId && r.nombre === 'Gerente' && r.activo)?.id ?? null;
  },

  async guardarEmpresa(id, d, version) {
    if (!(await usuarioActual())?.esSuperadmin) return SIN_PERMISO;
    const e = estado().empresas.find((x) => x.id === id);
    if (!e) return SIN_PERMISO;
    if (e.version !== version) return CONFLICTO;
    const nombre = d.nombre.trim();
    if (!nombre || nombre.length > 120) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 120 letras).' };
    if (d.cuit && !/^\d{2}-?\d{8}-?\d$/.test(d.cuit)) return { ok: false, codigo: 'validacion', mensaje: 'El CUIT tiene 11 números (ej. 30-12345678-9).' };
    if (estado().empresas.some((x) => x.id !== id && x.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una empresa con ese nombre.' };
    }
    Object.assign(e, { nombre, cuit: d.cuit, activo: d.activo, version: e.version + 1 });
    return { ok: true };
  },

  async usuariosEmpresa(empresaId) {
    if (!(await puedeEn(empresaId, 'usuarios.ver'))) return [];
    const yo = (await usuarioActual())?.usuarioId;
    const personas = estado().usuarios.filter((u) => u.membresias[empresaId]);
    const gestionables = new Set<string>();
    for (const u of personas) if (u.usuarioId !== yo && (await puedeGestionar(empresaId, u))) gestionables.add(u.usuarioId);
    return personas
      .map((u) => ({
        membresiaId: `m-${u.usuarioId}`, usuarioId: u.usuarioId, nombre: u.nombre, apellido: u.apellido ?? '', email: u.email,
        rolId: u.membresias[empresaId]!, rolNombre: estado().roles.get(u.membresias[empresaId]!)?.nombre ?? '',
        locales: [...(u.locales?.[empresaId] ?? [])], activo: !u.inactivo?.[empresaId],
        ultimoIngreso: u.ultimoIngreso ?? (u.invitado ? null : '2026-12-01T12:00:00.000Z'), version: u.versiones?.[empresaId] ?? 1,
        nombreUsuario: nombreUsuarioDe(u), telefono: u.telefono ?? null, gestionable: gestionables.has(u.usuarioId),
        tecnicos: [...(u.tecnicosACargo?.[empresaId] ?? [])].sort(),
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async rolesAsignables(empresaId) {
    if (!(await puedeEn(empresaId, 'usuarios.invitar')) && !(await puedeEn(empresaId, 'usuarios.editar'))) return [];
    const roles = [...estado().roles.values()].filter((r) => r.empresaId === empresaId && r.activo);
    const menores: typeof roles = [];
    for (const r of roles) if (await rolMenor(empresaId, r.id)) menores.push(r);
    return menores
      .map((r) => ({ id: r.id, nombre: r.nombre, usaLocales: Object.values(r.permisos).includes('locales_asignados') }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async invitacionesPendientes() {
    // En la demo la persona se crea al invitar: no quedan invitaciones pendientes.
    return [];
  },

  async invitarUsuario(empresaId, d) {
    if (!(await puedeEn(empresaId, 'usuarios.invitar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para invitar usuarios.' };
    const canal = d.canal ?? 'mail';
    if (canal === 'contrasena' && !contrasenaValida(d.contrasena)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La contraseña lleva entre 8 y 72 caracteres.' };
    }
    let email = d.email.trim().toLowerCase();
    if (!email && canal !== 'mail') {
      if (!NOMBRE_USUARIO_VALIDO.test(d.nombreUsuario ?? '')) return { ok: false, codigo: 'validacion', mensaje: 'Revisá el nombre de usuario.' };
      email = `${d.nombreUsuario}${SIN_MAIL}`;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, codigo: 'validacion', mensaje: 'Escribí un email válido.' };
    if (!(await this.rolesAsignables(empresaId)).some((r) => r.id === d.rolId)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés dar este rol: es de tu mismo nivel o tiene permisos que no tenés.' };
    }
    if (d.locales.some((l) => estado().locales.get(l)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Uno de los locales no es de la empresa.' };
    }
    const existente = estado().usuarios.find((u) => u.email === email);
    if (existente?.membresias[empresaId]) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona ya es parte de la empresa.' };
    const u: UsuarioDemo = existente ?? {
      usuarioId: `usr-${crypto.randomUUID()}`, email, nombre: d.nombre.trim() || email.split('@')[0]!, membresias: {}, invitado: true,
      apellido: d.apellido?.trim() ?? '', telefono: d.telefono?.trim() || undefined,
    };
    if (!existente) {
      const pedido = (d.nombreUsuario ?? '').toLowerCase();
      if (NOMBRE_USUARIO_VALIDO.test(pedido) && !estado().usuarios.some((o) => nombreUsuarioDe(o) === pedido)) u.nombreUsuario = pedido;
      estado().usuarios.push(u);
    }
    u.membresias[empresaId] = d.rolId;
    u.locales = { ...(u.locales ?? {}), [empresaId]: [...new Set(d.locales)] };
    if (!existente && canal === 'contrasena') {
      // ADR 112: la cuenta queda lista para entrar con su usuario y esta contraseña.
      u.contrasena = d.contrasena;
      return { ok: true, datos: { resultado: 'creado', usuarioId: u.usuarioId } };
    }
    // En la demo el enlace lleva a la bienvenida (no hay mails ni enlaces de verdad).
    const enlace = !existente && canal === 'whatsapp' ? `/bienvenida?demo=${u.usuarioId}` : undefined;
    return { ok: true, datos: { resultado: existente ? 'agregado' : 'invitado', usuarioId: u.usuarioId, ...(enlace ? { enlace } : {}) } };
  },

  async ponerContrasena(empresaId, usuarioId, contrasena) {
    if (!(await puedeEn(empresaId, 'usuarios.invitar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para invitar usuarios.' };
    if (!contrasenaValida(contrasena)) return { ok: false, codigo: 'validacion', mensaje: 'Usá entre 8 y 72 caracteres.' };
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u || u.inactivo?.[empresaId]) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no está activa en la empresa.' };
    // Mismos límites que el enlace para clave nueva (ADR 109): nunca a uno mismo ni a un superadministrador.
    if (usuarioId === (await usuarioActual())?.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Tu propia clave la cambiás desde Mi legajo.' };
    if (u.esSuperadmin) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés cambiar la contraseña de esta persona.' };
    if (!(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    u.contrasena = contrasena;
    return { ok: true };
  },

  async cambiarMail(empresaId, usuarioId, email) {
    // Como public.mail_para_cambiar: el propio lo cambia cada uno; el de otros, quien gestiona usuarios (rol menor).
    const yo = await usuarioActual();
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es de la empresa.' };
    if (usuarioId !== yo?.usuarioId) {
      if (!(await puedeEn(empresaId, 'usuarios.editar')) && !(await puedeEn(empresaId, 'usuarios.invitar'))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
      }
      if (!yo?.esSuperadmin && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
      if (!yo?.esSuperadmin && Object.keys(u.membresias).length > 1) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Esta persona también está en otra empresa: el mail lo cambia un superadministrador.' };
      }
    }
    let nuevo = email.trim().toLowerCase();
    if (!nuevo) nuevo = `${nombreUsuarioDe(u)}${SIN_MAIL}`;
    else if (nuevo.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nuevo) || nuevo.endsWith(SIN_MAIL)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Escribí un email válido.' };
    }
    if (estado().usuarios.some((x) => x.usuarioId !== usuarioId && x.email.toLowerCase() === nuevo)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay otra cuenta con ese mail.' };
    }
    u.email = nuevo;
    return { ok: true };
  },

  async eliminarUsuario(empresaId, usuarioId) {
    if (!(await puedeEn(empresaId, 'usuarios.desactivar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    const yo = await usuarioActual();
    const e = estado();
    const u = e.usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es de la empresa.' };
    if (usuarioId === yo?.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés hacerlo con tu propio usuario.' };
    if (!yo?.esSuperadmin && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    const abiertas = [...e.ordenes.values()].filter((o) => o.empresaId === empresaId
      && ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'].includes(o.estado)
      && o.asignados.some((a) => a.id === usuarioId)).length;
    if (abiertas > 0) return { ok: false, codigo: 'validacion', mensaje: `Tiene ${abiertas} OT abiertas: reasignalas antes de eliminarlo.` };
    const herramientas = e.asignacionesHerr.filter((a) => a.empresaId === empresaId && a.tecnicoId === usuarioId && !a.devueltaEn).length;
    if (herramientas > 0) return { ok: false, codigo: 'validacion', mensaje: `Tiene ${herramientas} herramientas a cargo: que las devuelva antes de eliminarlo.` };
    const quedaAdmin = e.usuarios.some((x) => x.usuarioId !== usuarioId && !x.inactivo?.[empresaId]
      && e.roles.get(x.membresias[empresaId] ?? '')?.permisos['roles.administrar'] === 'empresa');
    if (!quedaAdmin) return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un gerente activo.' };
    for (const x of e.usuarios) {
      if (x.tecnicosACargo?.[empresaId]) x.tecnicosACargo[empresaId] = x.tecnicosACargo[empresaId]!.filter((t) => t !== usuarioId);
    }
    delete u.membresias[empresaId];
    delete u.locales?.[empresaId];
    delete u.tecnicosACargo?.[empresaId];
    delete u.inactivo?.[empresaId];
    e.perfiles.delete(`${empresaId}|${usuarioId}`);
    // Sin otra empresa, la cuenta se cierra: el mail y el usuario quedan libres.
    if (Object.keys(u.membresias).length === 0 && !u.esSuperadmin) {
      u.email = `eliminado-${usuarioId}${SIN_MAIL}`;
      u.nombreUsuario = `eliminado-${usuarioId.replace(/-/g, '').slice(0, 12)}`;
      u.contrasena = crypto.randomUUID();
    }
    return { ok: true };
  },

  async reenviarInvitacion(empresaId, usuarioId, _url, canal = 'mail') {
    if (!(await puedeEn(empresaId, 'usuarios.invitar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para invitar usuarios.' };
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u || u.inactivo?.[empresaId]) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no está activa en la empresa.' };
    // ADR 109: también para quien ya entró (clave nueva), nunca para uno mismo.
    if (usuarioId === (await usuarioActual())?.usuarioId) return { ok: false, codigo: 'sin_permiso', mensaje: 'Tu propia clave la cambiás desde Mi legajo.' };
    if (!(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    return { ok: true, datos: canal === 'whatsapp' || u.email.endsWith(SIN_MAIL) ? { enlace: `/bienvenida?demo=${u.usuarioId}` } : {} };
  },

  async legajo(empresaId, usuarioId) {
    const yo = await usuarioActual();
    if (usuarioId !== yo?.usuarioId && !(await puedeEn(empresaId, 'usuarios.ver'))) return null;
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return null;
    const clave = `${empresaId}|${usuarioId}`;
    const l = estado().legajos.get(clave);
    const perfil = estado().perfiles.get(clave);
    return {
      usuarioId, nombre: u.nombre, apellido: u.apellido ?? '', telefono: u.telefono ?? '', nombreUsuario: nombreUsuarioDe(u),
      email: u.email.endsWith(SIN_MAIL) ? '' : u.email, rol: estado().roles.get(u.membresias[empresaId]!)?.nombre ?? '',
      activo: !u.inactivo?.[empresaId], ultimoIngreso: u.ultimoIngreso ?? (u.invitado ? null : '2026-12-01T12:00:00.000Z'),
      ...(l?.datos ?? LEGAJO_VACIO),
      especialidades: (perfil?.especialidades ?? []).map((id) => ({ id, nombre: estado().areas.get(id)?.nombre ?? '' }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      fotoUrl: estado().fotosLegajo.get(clave) ?? null,
      version: l?.version ?? 0,
    } satisfies Legajo;
  },

  async guardarLegajo(empresaId, usuarioId, d, version) {
    const yo = await usuarioActual();
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return SIN_PERMISO;
    const propio = usuarioId === yo?.usuarioId;
    if (!propio && !(await puedeEn(empresaId, 'usuarios.editar')) && !(await puedeEn(empresaId, 'usuarios.invitar'))) return SIN_PERMISO;
    if (!propio && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    if (!d.nombre.trim()) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre.' };
    const usuario = d.nombreUsuario.trim().toLowerCase();
    if (!NOMBRE_USUARIO_VALIDO.test(usuario)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El nombre de usuario lleva de 3 a 30 letras o números, sin espacios.' };
    }
    if (estado().usuarios.some((o) => o !== u && nombreUsuarioDe(o) === usuario)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ese nombre de usuario ya lo usa otra persona.' };
    }
    const clave = `${empresaId}|${usuarioId}`;
    const actual = estado().legajos.get(clave);
    if ((actual?.version ?? 0) !== version) return CONFLICTO;
    Object.assign(u, { nombre: d.nombre.trim(), apellido: d.apellido.trim(), telefono: d.telefono.trim() || undefined, nombreUsuario: usuario });
    const { nombre: _n, apellido: _a, telefono: _t, nombreUsuario: _u, ...campos } = d;
    const nueva = version + 1;
    estado().legajos.set(clave, { datos: campos, version: nueva });
    return { ok: true, datos: { version: nueva } };
  },

  async guardarFotoLegajo(empresaId, usuarioId, foto) {
    const yo = await usuarioActual();
    if (usuarioId !== yo?.usuarioId && !(await puedeEn(empresaId, 'usuarios.editar')) && !(await puedeEn(empresaId, 'usuarios.invitar'))) {
      return SIN_PERMISO;
    }
    if (usuarioId !== yo?.usuarioId) {
      const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
      if (!u || !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    }
    if (foto.size > 1024 * 1024) return { ok: false, codigo: 'validacion', mensaje: 'No se pudo subir la foto. Probá con otra (JPG de menos de 1 MB).' };
    const datos = Buffer.from(await foto.arrayBuffer()).toString('base64');
    estado().fotosLegajo.set(`${empresaId}|${usuarioId}`, `data:${foto.type || 'image/jpeg'};base64,${datos}`);
    return { ok: true };
  },

  async proponerNombreUsuario(nombre, apellido) {
    return generarNombreUsuario(nombre, apellido, (x) => estado().usuarios.some((o) => nombreUsuarioDe(o) === x));
  },

  async sectoresLegajo(empresaId) {
    const sectores = [...estado().legajos].filter(([k]) => k.startsWith(`${empresaId}|`)).map(([, l]) => l.datos.sector).filter(Boolean);
    return [...new Set(sectores)].sort((a, b) => a.localeCompare(b, 'es'));
  },

  async cancelarInvitacion() {
    return SIN_PERMISO;
  },

  async guardarMembresia(empresaId, membresiaId, d, version) {
    const yo = await usuarioActual();
    const u = estado().usuarios.find((x) => `m-${x.usuarioId}` === membresiaId && !!x.membresias[empresaId]);
    if (!u || !(await puedeEn(empresaId, 'usuarios.ver'))) return SIN_PERMISO;
    if ((u.versiones?.[empresaId] ?? 1) !== version) return CONFLICTO;
    const cambiaRol = d.rolId !== u.membresias[empresaId];
    const cambiaActivo = d.activo === !!u.inactivo?.[empresaId];
    const cambiaLocales = [...(u.locales?.[empresaId] ?? [])].sort().join() !== [...new Set(d.locales)].sort().join();
    if (u.usuarioId === yo?.usuarioId && (cambiaRol || !d.activo)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés cambiar tu propio rol ni desactivarte.' };
    }
    if ((cambiaRol || cambiaLocales) && !(await puedeEn(empresaId, 'usuarios.editar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar el rol de este usuario.' };
    }
    if (cambiaActivo && !(await puedeEn(empresaId, 'usuarios.desactivar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para activar o desactivar usuarios.' };
    }
    if ((cambiaRol || cambiaActivo || cambiaLocales) && !(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
    if (cambiaRol && !(await this.rolesAsignables(empresaId)).some((r) => r.id === d.rolId)) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés dar este rol: es de tu mismo nivel o tiene permisos que no tenés.' };
    }
    if (d.locales.some((l) => estado().locales.get(l)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Uno de los locales no es de la empresa.' };
    }
    // ADR 132: técnicos a cargo (sin pasar = no se tocan).
    const antes = u.tecnicosACargo?.[empresaId] ?? [];
    const tecnicos = d.tecnicos ? [...new Set(d.tecnicos)] : antes;
    if (d.tecnicos && [...antes].sort().join() !== [...tecnicos].sort().join()) {
      if (!(await puedeEn(empresaId, 'usuarios.editar'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar los técnicos a cargo.' };
      if (!(await puedeGestionar(empresaId, u))) return NO_GESTIONA;
      if (tecnicos.includes(u.usuarioId)) return { ok: false, codigo: 'validacion', mensaje: 'Nadie puede tenerse a cargo a sí mismo.' };
      if (tecnicos.some((t) => !esTecnico(t, empresaId))) return { ok: false, codigo: 'validacion', mensaje: 'Uno de los técnicos no es técnico activo de la empresa.' };
    }
    // Cada técnico nuevo arranca con los locales de su supervisor (se suman a los suyos).
    for (const t of tecnicos.filter((x) => !antes.includes(x))) {
      const clave = `${empresaId}|${t}`;
      const perfil = estado().perfiles.get(clave) ?? { especialidades: [], locales: [] };
      estado().perfiles.set(clave, { ...perfil, locales: [...new Set([...perfil.locales, ...d.locales])] });
    }
    u.tecnicosACargo = { ...(u.tecnicosACargo ?? {}), [empresaId]: tecnicos };
    u.membresias[empresaId] = d.rolId;
    u.locales = { ...(u.locales ?? {}), [empresaId]: [...new Set(d.locales)] };
    u.inactivo = { ...(u.inactivo ?? {}), [empresaId]: !d.activo };
    const nueva = version + 1;
    u.versiones = { ...(u.versiones ?? {}), [empresaId]: nueva };
    return { ok: true, datos: { version: nueva } };
  },

  async cambiarContrasena(actual) {
    if (actual !== 'demo1234') return { ok: false, codigo: 'validacion', mensaje: 'La contraseña actual no es correcta.' };
    return { ok: false, codigo: 'error', mensaje: 'En la demo la contraseña no cambia: sigue siendo demo1234.' };
  },

  async definirContrasena() {
    return { ok: false, codigo: 'error', mensaje: 'En la demo no hace falta: la contraseña es demo1234.' };
  },

  async preferenciasAvisos(empresaId) {
    const u = await usuarioActual();
    const prefijo = `${empresaId}|${u?.usuarioId}|`;
    return Object.fromEntries([...estado().avisos].filter(([k]) => k.startsWith(prefijo)).map(([k, v]) => [k.slice(prefijo.length), v]));
  },

  async guardarPreferenciasAvisos(empresaId, valores) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return SIN_PERMISO;
    for (const [tipo, activo] of Object.entries(valores)) {
      if (!/^[a-z_]+\.[a-z_]+$/.test(tipo) || typeof activo !== 'boolean') return { ok: false, codigo: 'validacion', mensaje: 'Formato inválido.' };
    }
    for (const [tipo, activo] of Object.entries(valores)) estado().avisos.set(`${empresaId}|${u.usuarioId}|${tipo}`, activo);
    return { ok: true, datos: undefined };
  },

  async cierreOrden(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    const c = estado().cierres.get(ordenId);
    if (!c) return null;
    const { empresaId: _e, ...cierre } = c;
    return cierre;
  },

  async conformidades(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId) return [];
    if (!(await puedeEnOrden(o, 'ordenes.ver')) && !(await puedeEn(empresaId, 'tickets.firmar_conformidad', o.localId))) return [];
    return [...estado().conformidades.values()]
      .filter((c) => c.otId === ordenId)
      .sort((a, b) => b.horaServidor.localeCompare(a.horaServidor))
      .map(({ empresaId: _e, otId: _o, registradoPor, ...c }) => ({
        ...c,
        registradoPorNombre: estado().usuarios.find((u) => u.usuarioId === registradoPor)?.nombre ?? '',
      }));
  },

  async otParaConformidad(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId) return null;
    const encargado = await puedeEn(empresaId, 'tickets.firmar_conformidad', o.localId);
    if (!encargado && !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    const u = await usuarioActual();
    const tecnico = !!u && o.asignados.some((a) => a.id === u.usuarioId) && (await puedeEnOrden(o, 'ordenes.ejecutar'));
    const puedeFirmar: OtParaConformidad['puedeFirmar'] =
      (o.estado === 'en_curso' || o.estado === 'finalizada') && (encargado || (tecnico && o.estado === 'en_curso'));
    return { numero: o.numero, titulo: o.titulo, estado: o.estado, puedeFirmar };
  },

  async visitaDelPedido(empresaId, ticketId) {
    // Como public.visita_del_pedido(): quien ve el ticket ve el técnico y el día de su OT.
    const t = estado().tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !t.otId || !(await puedeVerTicket(t))) return null;
    const o = estado().ordenes.get(t.otId);
    if (!o || o.empresaId !== empresaId || o.estado === 'cancelada') return null;
    const tecnicos = [...o.asignados].sort((a, b) => Number(b.principal) - Number(a.principal)).map((a) => nombreDe(a.id)).filter(Boolean);
    return {
      otNumero: o.numero, estado: o.estado, programadaPara: o.programadaPara ?? null,
      iniciadaEn: o.iniciadaEn ?? null, finalizadaEn: o.finalizadaEn ?? null, tecnicos,
    };
  },

  async contactosDelPedido(empresaId, ticketId) {
    // Como public.contactos_del_pedido().
    const e = estado();
    const yo = await usuarioActual();
    const t = e.tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return [];
    const o = t.otId ? e.ordenes.get(t.otId) : undefined;
    const contacto = (id: string, referente: boolean) => {
      const u = e.usuarios.find((x) => x.usuarioId === id);
      const vale = u?.telefono && id !== yo?.usuarioId && u.membresias[empresaId] && !u.inactivo?.[empresaId];
      return vale ? [{ id, nombre: nombreDe(id), telefono: u.telefono!, referente }] : [];
    };
    const referentes = e.usuarios.filter((u) => u.locales?.[empresaId]?.includes(t.localId) && e.roles.get(u.membresias[empresaId] ?? '')?.nombre === 'Coordinador regional');
    const tecnicos = o && o.estado !== 'cancelada' && !o.finalizadaEn ? o.asignados.filter((a) => enTurnoAhoraDemo(empresaId, a.id)) : [];
    return [...tecnicos.flatMap((a) => contacto(a.id, false)), ...referentes.flatMap((u) => contacto(u.usuarioId, true))];
  },

  async tecnicosDelLocal(empresaId, localId) {
    // Como public.tecnicos_del_local(): referentes (Supervisor regional del local) y técnicos del local, con cómo están hoy.
    const e = estado();
    const local = e.locales.get(localId);
    if (!local || local.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', localId))) return [];
    const activo = (u: UsuarioDemo) => !!u.membresias[empresaId] && !u.inactivo?.[empresaId];
    const referentes = e.usuarios.filter(
      (u) => activo(u) && u.locales?.[empresaId]?.includes(localId) && e.roles.get(u.membresias[empresaId]!)?.nombre === 'Coordinador regional',
    );
    const tecnicos = e.usuarios.filter(
      (u) => activo(u) && !referentes.includes(u) && e.perfiles.get(`${empresaId}|${u.usuarioId}`)?.locales.includes(localId),
    );
    const hoy = diaDe(new Date());
    const inicioHoy = inicioDia(hoy);
    const fila = (u: UsuarioDemo, referente: boolean): TecnicoDelLocal => {
      const ultima = e.marcasVisita
        .filter((m) => m.empresaId === empresaId && m.usuarioId === u.usuarioId && m.fecha >= inicioHoy)
        .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      const turnos = [...e.turnos.values()]
        .filter((t) => t.empresaId === empresaId && t.usuarioId === u.usuarioId && (t.fecha ?? diaDe(t.inicio)) === hoy)
        .map((t) => {
          const f = t.fichaId ? e.fichasTurno.get(t.fichaId) : undefined;
          return { t, f, tipo: f?.tipo ?? t.tipo };
        })
        .sort((a, b) => Number(a.tipo === 'guardia_pasiva') - Number(b.tipo === 'guardia_pasiva') || a.t.inicio.localeCompare(b.t.inicio));
      const tur = turnos[0];
      const trabajando = [...e.ordenes.values()].some(
        (o) => o.empresaId === empresaId && o.estado === 'en_curso' && o.asignados.some((a) => a.id === u.usuarioId),
      );
      const enLocal = ultima?.tipo === 'llegada';
      const estadoHoy: EstadoTecnicoHoy = enLocal
        ? ultima.localId === localId ? 'en_este_local' : 'en_otro_local'
        : trabajando ? 'trabajando'
        : tur?.tipo === 'trabajo' || tur?.tipo === 'guardia_activa' ? 'de_turno'
        : tur?.tipo === 'guardia_pasiva' ? 'de_guardia'
        : tur?.tipo === 'franco' ? 'franco'
        : tur ? 'no_disponible' : 'sin_turno';
      const trabaja = !!tur && ['trabajo', 'guardia_activa', 'guardia_pasiva'].includes(tur.tipo);
      const hora = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(11, 16);
      return {
        id: u.usuarioId,
        nombre: [u.nombre, u.apellido].filter(Boolean).join(' '),
        telefono: referente || enTurnoAhoraDemo(empresaId, u.usuarioId) ? u.telefono ?? null : null,
        referente,
        especialidades: (e.perfiles.get(`${empresaId}|${u.usuarioId}`)?.especialidades ?? [])
          .map((id) => e.areas.get(id)?.nombre ?? '').filter(Boolean).sort((a, b) => a.localeCompare(b, 'es')),
        estado: estadoHoy,
        turno: trabaja ? tur!.f?.nombre ?? (tur!.tipo === 'trabajo' ? 'Turno' : 'Guardia') : null,
        horario: !trabaja ? null
          : tur!.f ? (tur!.f.horaDesde && tur!.f.horaHasta ? `${tur!.f.horaDesde} a ${tur!.f.horaHasta}` : null)
          : `${hora(tur!.t.inicio)} a ${hora(tur!.t.fin)}`,
        desde: enLocal ? ultima.fecha : null,
      };
    };
    const lista = [...referentes.map((u) => fila(u, true)), ...tecnicos.map((u) => fila(u, false))];
    return lista.sort((a, b) =>
      Number(b.referente) - Number(a.referente)
      || Number(b.estado === 'en_este_local') - Number(a.estado === 'en_este_local')
      || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async proximasVisitasLocal(empresaId, localId) {
    // Como public.proximas_visitas_local(): en curso, o programadas desde hoy y por 31 días.
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', localId))) return [];
    const hoy = diaDe(new Date());
    const desde = inicioDia(hoy);
    const hasta = inicioDia(sumarDias(hoy, 32));
    return [...estado().ordenes.values()]
      .filter((o) => o.empresaId === empresaId && o.localId === localId)
      .filter((o) => o.estado === 'en_curso'
        || (['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)
          && !!o.programadaPara && o.programadaPara >= desde && o.programadaPara < hasta))
      .sort((a, b) => Number(a.estado !== 'en_curso') - Number(b.estado !== 'en_curso')
        || (a.programadaPara ?? '9').localeCompare(b.programadaPara ?? '9') || a.numero - b.numero)
      .slice(0, 60)
      .map((o) => ({
        otId: o.id, otNumero: o.numero, titulo: o.titulo, tipo: o.tipo, estado: o.estado,
        programadaPara: o.programadaPara ?? null, iniciadaEn: o.iniciadaEn ?? null,
        tecnicos: [...o.asignados].sort((x, y) => Number(y.principal) - Number(x.principal)).map((x) => nombreDe(x.id)).filter(Boolean),
      }));
  },

  async clavePublicaAvisosWeb() {
    // En la demostración no hay servicio de avisos web.
    return null;
  },

  async registrarSuscripcionWeb(empresaId) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return SIN_PERMISO;
    return { ok: true };
  },

  async quitarSuscripcionWeb() {
    return { ok: true };
  },

  async firmarConformidad(empresaId, ordenId, datos) {
    const o = estado().ordenes.get(ordenId);
    const u = await usuarioActual();
    if (!o || o.empresaId !== empresaId || !u) return SIN_PERMISO;
    // Como public.firmar_conformidad().
    const encargado = await puedeEn(empresaId, 'tickets.firmar_conformidad', o.localId);
    const tecnico = o.asignados.some((a) => a.id === u.usuarioId) && (await puedeEnOrden(o, 'ordenes.ejecutar'));
    if (!encargado && !tecnico) return SIN_PERMISO;
    if (!(o.estado === 'en_curso' || (encargado && o.estado === 'finalizada'))) {
      return { ok: false, codigo: 'validacion', mensaje: 'La conformidad se firma con la OT en curso o recién finalizada.' };
    }
    const firma = datos.firmaEscrita ? null : datos.firma;
    if (!datos.firmaEscrita && !firmaValida(firma)) return { ok: false, codigo: 'validacion', mensaje: 'Dibujá la firma en el recuadro.' };
    if (datos.nombre.trim().length < 2) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre de quien firma.' };
    if (!datos.conforme && (datos.comentario ?? '').trim().length < 3) {
      return { ok: false, codigo: 'validacion', mensaje: 'Contá qué quedó mal.' };
    }
    const id = `conf-${crypto.randomUUID()}`;
    const horaServidor = new Date().toISOString();
    const hash = createHash('sha256')
      .update([id, o.id, datos.nombre, datos.cargo, datos.conforme, datos.calificacion, datos.comentario, JSON.stringify(firma), datos.firmaEscrita, u.usuarioId, horaServidor].join('|'))
      .digest('hex');
    estado().conformidades.set(id, {
      ...datos, firma, id, empresaId, otId: o.id, firmanteUsuarioId: encargado ? u.usuarioId : null,
      registradoPor: u.usuarioId, estadoOt: o.estado, horaServidor, hash,
    });
    return { ok: true, datos: { id } };
  },

  async formulariosOrden(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return o.formularios.flatMap((f): FormularioOrden[] => {
      const frm = estado().formularios.get(f.id);
      const v = frm?.versiones.find((x) => x.numero === f.version);
      if (!frm || !v) return [];
      const r = estado().respuestas.get(`${o.id}|${f.id}`);
      const respuesta: RespuestaFormulario | null = r
        ? { id: r.id, estado: r.estado, valores: structuredClone(r.valores), noConforme: r.noConforme, camposNoConformes: [...r.camposNoConformes],
            enviadaEn: r.enviadaEn, enviadaPor: r.enviadaPor, actualizadoEn: r.actualizadoEn, version: r.version }
        : null;
      return [{ id: `${o.id}|${f.id}`, formularioId: f.id, nombre: frm.nombre, versionNumero: v.numero, definicion: structuredClone(v.definicion), respuesta }];
    });
  },

  async guardarRespuesta(empresaId, otFormularioId, datos, enviar, version) {
    const [otId, formId] = otFormularioId.split('|');
    const o = estado().ordenes.get(otId ?? '');
    if (!o || o.empresaId !== empresaId || !o.formularios.some((f) => f.id === formId) || !(await puedeEnOrden(o, 'ordenes.ver'))) {
      return SIN_PERMISO;
    }
    const u = await usuarioActual();
    if (!u || !o.asignados.some((a) => a.id === u.usuarioId) || !(await puedeEnOrden(o, 'ordenes.ejecutar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo un técnico asignado puede completar los formularios de la OT.' };
    }
    if (o.estado !== 'en_curso') return { ok: false, codigo: 'validacion', mensaje: 'Los formularios se completan con la OT en curso.' };
    const actual = estado().respuestas.get(otFormularioId);
    if (actual?.estado === 'enviada') return { ok: false, codigo: 'validacion', mensaje: 'Este formulario ya se envió.' };
    if ((actual?.version ?? null) !== version) return CONFLICTO;
    const ahora = new Date().toISOString();
    const nueva = {
      id: actual?.id ?? crypto.randomUUID(),
      estado: enviar ? ('enviada' as const) : ('borrador' as const),
      valores: structuredClone(datos.valores) as Valores,
      noConforme: datos.noConforme,
      camposNoConformes: [...datos.camposNoConformes],
      enviadaEn: enviar ? ahora : null,
      enviadaPor: enviar ? u.nombre : null,
      enviadaPorId: enviar ? u.usuarioId : null,
      actualizadoEn: ahora,
      version: (actual?.version ?? 0) + 1,
    };
    estado().respuestas.set(otFormularioId, nueva);
    if (enviar) {
      const frm = estado().formularios.get(formId ?? '');
      const def = frm?.versiones.find((v) => v.numero === o.formularios.find((f) => f.id === formId)?.version)?.definicion;
      if (def) procesarRelevamientoDemo(o, nueva.id, def, nueva.valores, u.usuarioId);
    }
    return { ok: true, datos: { version: nueva.version } };
  },

  async formulariosRecorrida(empresaId) {
    const p = await permisosDe(empresaId);
    if (!p['recorridas.iniciar']) return [];
    return [...estado().formularios.values()]
      .filter((f) => f.empresaId === empresaId && f.estado === 'publicado' && f.uso === 'local')
      .map((f) => ({ id: f.id, nombre: f.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async eliminarRecorrida(empresaId, ordenId, version) {
    const o = estado().ordenes.get(ordenId);
    const u = await usuarioActual();
    if (!o || o.empresaId !== empresaId || !u || o.origen !== 'recorrida' || o.creadoPor !== u.usuarioId) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo quien empezó la recorrida la puede eliminar.' };
    }
    if (o.version !== version) return CONFLICTO;
    if (!['nueva', 'asignada', 'en_curso', 'pausada'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'La recorrida ya terminó: no se puede eliminar.' };
    }
    const claves = o.formularios.map((f) => `${o.id}|${f.id}`);
    if (claves.some((k) => estado().respuestas.get(k)?.estado === 'enviada')) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya enviaste el formulario y salieron tickets: no se puede eliminar.' };
    }
    for (const k of claves) estado().respuestas.delete(k);
    const ahora = new Date().toISOString();
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: 'cancelada', motivo: 'Recorrida eliminada por quien la empezó.', por: u.nombre });
    o.estado = 'cancelada';
    o.version += 1;
    return { ok: true };
  },

  async iniciarRecorrida(empresaId, localId, formularioId) {
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId || !(await puedeEn(empresaId, 'recorridas.iniciar', localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer recorridas en este local.' };
    }
    if (!(await permisosDe(empresaId))['ordenes.ejecutar']) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'Tu rol no puede completar órdenes de trabajo. Pedile a un gerente que lo habilite.' };
    }
    const f = estado().formularios.get(formularioId);
    if (!f || f.empresaId !== empresaId || f.estado !== 'publicado' || !f.versionPublicada) {
      return { ok: false, codigo: 'validacion', mensaje: 'Elegí un formulario publicado.' };
    }
    const u = (await usuarioActual())!;
    const numero = Math.max(0, ...[...estado().ordenes.values()].filter((x) => x.empresaId === empresaId).map((x) => x.numero)) + 1;
    const id = `ot-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    estado().ordenes.set(id, {
      id, empresaId, localId, numero, tipo: 'preventiva', estado: 'en_curso', atencion: 'programada',
      titulo: `Recorrida: ${local.nombre}`.slice(0, 120), descripcion: 'Recorrida general del local.', prioridad: 'media',
      areaId: null, programadaPara: null, venceEn: null, creadoEn: ahora, version: 1,
      equipos: [], formularios: [{ id: f.id, version: f.versionPublicada }], asignados: [{ id: u.usuarioId, principal: true }],
      iniciadaEn: ahora, finalizadaEn: null, validadaEn: null,
      historial: [
        { id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: u.nombre },
        { id: crypto.randomUUID(), fecha: ahora, de: 'nueva', a: 'en_curso', motivo: 'Recorrida iniciada por quien la hace.', por: u.nombre },
      ],
      comentarios: [], origen: 'recorrida', creadoPor: u.usuarioId,
    } as OrdenDemo);
    return { ok: true, datos: { id } };
  },

  async ticketsRelevados(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    const respuestas = new Set(
      [...estado().respuestas.entries()].filter(([k]) => k.startsWith(`${ordenId}|`)).map(([, r]) => r.id),
    );
    const lista: TicketRelevado[] = [];
    for (const t of estado().tickets.values()) {
      if (t.respuestaId && respuestas.has(t.respuestaId) && (await puedeVerTicket(t))) {
        lista.push({
          id: t.id, numero: t.numero, titulo: t.titulo, estado: t.estado,
          equipoNombre: t.equipoId ? (estado().equipos.get(t.equipoId)?.nombre ?? null) : null,
        });
      }
    }
    return lista.sort((a, b) => a.numero - b.numero);
  },

  async tecnicos(empresaId) {
    const alcance = (await permisosDe(empresaId))['ordenes.ver'];
    if (!alcance) return [];
    // ADR 132: quien no ve toda la empresa y tiene técnicos a cargo, ve los suyos.
    const mios = alcance === 'empresa' ? [] : aCargoDe(await usuarioActual(), empresaId);
    return estado()
      .usuarios.filter((u) => esTecnico(u.usuarioId, empresaId) && (mios.length === 0 || mios.includes(u.usuarioId)))
      .map((u) => ({ id: u.usuarioId, nombre: u.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async personal(empresaId) {
    const u = await usuarioActual();
    const p = await permisosDe(empresaId);
    const todos = !!(p['tecnicos.ver'] || p['tecnicos.administrar'] || p['turnos.ver'] === 'empresa' || p['turnos.editar']);
    return estado()
      .usuarios.filter((x) => x.membresias[empresaId] && (todos || x.usuarioId === u?.usuarioId))
      .map((x) => ({ id: x.usuarioId, nombre: x.nombre, esTecnico: esTecnico(x.usuarioId, empresaId) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async tecnicosDetalle(empresaId) {
    const u = await usuarioActual();
    const p = await permisosDe(empresaId);
    const todos = !!(p['tecnicos.ver'] || p['tecnicos.administrar'] || p['ordenes.asignar'] === 'empresa' || p['turnos.ver'] === 'empresa');
    const suyos = aCargoDe(u, empresaId);
    return estado()
      .usuarios.filter((x) => esTecnico(x.usuarioId, empresaId) && (todos || x.usuarioId === u?.usuarioId || suyos.includes(x.usuarioId)))
      .map((x) => {
        const perfil = estado().perfiles.get(`${empresaId}|${x.usuarioId}`);
        return { id: x.usuarioId, nombre: x.nombre, especialidades: [...(perfil?.especialidades ?? [])], locales: [...(perfil?.locales ?? [])] };
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarPerfilTecnico(empresaId, usuarioId, especialidades, locales) {
    if (!(await puedeEn(empresaId, 'tecnicos.administrar'))) return SIN_PERMISO;
    if (!esTecnico(usuarioId, empresaId)) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es técnico de la empresa.' };
    const e = estado();
    if (especialidades.some((id) => e.areas.get(id)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Alguna especialidad no es de la empresa.' };
    }
    if (locales.some((id) => e.locales.get(id)?.empresaId !== empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Algún local no es de la empresa.' };
    }
    e.perfiles.set(`${empresaId}|${usuarioId}`, { especialidades: [...new Set(especialidades)], locales: [...new Set(locales)] });
    return { ok: true };
  },

  async seguimientoTecnicos(empresaId) {
    const p = await permisosDe(empresaId);
    if (!(p['tecnicos.ver'] || p['tecnicos.administrar'] || p['configuracion.administrar'])) return {};
    return Object.fromEntries(
      estado()
        .usuarios.filter((x) => x.membresias[empresaId] && !x.inactivo?.[empresaId])
        .map((x) => {
          const propio = propioDemo(empresaId, x.usuarioId);
          return [x.usuarioId, { seguir24h: propio.seguir24h, conTurnos: conTurnosDemo(propio) }];
        }),
    );
  },

  async guardarSeguimiento24h(empresaId, usuarioId, valor) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es de la empresa.' };
    u.seguir24h = { ...u.seguir24h, [empresaId]: valor };
    return { ok: true };
  },

  async turnos(empresaId, desde, hasta, usuarioId) {
    const u = await usuarioActual();
    const alcance = (await permisosDe(empresaId))['turnos.ver'];
    if (!alcance || !u) return [];
    const ini = Date.parse(desde);
    const fin = Date.parse(hasta);
    // Quien ve toda la empresa ve el borrador; el resto, lo publicado (ADR 147).
    const fuente = alcance === 'empresa' ? estado().turnos : publicadosDemo();
    return [...fuente.values()]
      .filter((t) => t.empresaId === empresaId && (alcance === 'empresa' || t.usuarioId === u.usuarioId))
      .filter((t) => usuarioId === undefined || t.usuarioId === usuarioId)
      .filter((t) => Date.parse(t.inicio) < fin && Date.parse(t.fin) > ini)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map(aTurno);
  },

  async turno(empresaId, id) {
    const u = await usuarioActual();
    const t = estado().turnos.get(id);
    const alcance = (await permisosDe(empresaId))['turnos.ver'];
    if (!t || t.empresaId !== empresaId || !alcance || !u) return null;
    if (alcance !== 'empresa' && t.usuarioId !== u.usuarioId) return null;
    return aTurno(t);
  },

  async guardarTurno(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const previo = id ? e.turnos.get(id) : undefined;
    if (id && (!previo || previo.empresaId !== empresaId)) return SIN_PERMISO;
    if (previo && previo.version !== version) return CONFLICTO;
    const validacion = (mensaje: string) => ({ ok: false, codigo: 'validacion', mensaje }) as const;
    if (Date.parse(datos.fin) <= Date.parse(datos.inicio)) return validacion('El fin tiene que ser después del inicio.');
    if (!e.usuarios.find((x) => x.usuarioId === datos.usuarioId)?.membresias[empresaId]) {
      return validacion('La persona no es de la empresa.');
    }
    const pisa = [...e.turnos.values()].some(
      (t) =>
        t.empresaId === empresaId && t.usuarioId === datos.usuarioId && t.id !== id &&
        Date.parse(t.inicio) < Date.parse(datos.fin) && Date.parse(t.fin) > Date.parse(datos.inicio) &&
        !((t.tipo === 'franco' && datos.tipo === 'guardia_pasiva') || (t.tipo === 'guardia_pasiva' && datos.tipo === 'franco')),
    );
    if (pisa) return validacion('Ese horario se pisa con otro turno de la misma persona.');
    const nuevoId = id ?? `turno-${crypto.randomUUID()}`;
    e.turnos.set(nuevoId, { ...datos, id: nuevoId, empresaId, version: (previo?.version ?? 0) + 1 });
    return { ok: true, datos: { id: nuevoId } };
  },

  async borrarTurno(empresaId, id) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const t = estado().turnos.get(id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    estado().turnos.delete(id);
    return { ok: true };
  },

  async fichasTurno(empresaId) {
    if (!(await permisosDe(empresaId))['turnos.ver']) return [];
    return [...estado().fichasTurno.values()]
      .filter((f) => f.empresaId === empresaId)
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'))
      .map(({ empresaId: _e, ...f }) => f);
  },

  async guardarFichaTurno(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const previo = id ? e.fichasTurno.get(id) : undefined;
    if (id && (!previo || previo.empresaId !== empresaId)) return SIN_PERMISO;
    if (previo && previo.version !== version) return CONFLICTO;
    const repetida = [...e.fichasTurno.values()].some((f) => f.empresaId === empresaId && f.id !== id && f.nombre.toLowerCase() === datos.nombre.toLowerCase());
    if (repetida) return { ok: false, codigo: 'validacion', mensaje: 'Ya hay una ficha con ese nombre.' };
    const nuevoId = id ?? `ficha-${crypto.randomUUID()}`;
    const orden = previo?.orden ?? Math.max(0, ...[...e.fichasTurno.values()].filter((f) => f.empresaId === empresaId).map((f) => f.orden)) + 1;
    e.fichasTurno.set(nuevoId, { ...datos, id: nuevoId, empresaId, orden, version: (previo?.version ?? 0) + 1 });
    return { ok: true, datos: { id: nuevoId } };
  },

  async asignarFichaTurno(empresaId, usuarioId, fecha, fichaId) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const validacion = (mensaje: string) => ({ ok: false, codigo: 'validacion', mensaje }) as const;
    const ficha = fichaId ? e.fichasTurno.get(fichaId) : null;
    if (fichaId && (!ficha || ficha.empresaId !== empresaId || !ficha.activo)) return validacion('Esa ficha no existe o está dada de baja.');
    if (!e.usuarios.find((x) => x.usuarioId === usuarioId)?.membresias[empresaId]) return validacion('La persona no es de la empresa.');
    const anterior = [...e.turnos.values()].find((t) => t.empresaId === empresaId && t.usuarioId === usuarioId && t.fecha === fecha);
    if (!ficha) {
      if (anterior) e.turnos.delete(anterior.id);
      return { ok: true };
    }
    const { inicio, fin } = horarioFicha(fecha, ficha);
    const pisa = [...e.turnos.values()].some(
      (t) =>
        t.empresaId === empresaId && t.usuarioId === usuarioId && t.id !== anterior?.id &&
        !(t.fecha && t.fecha !== fecha) &&
        Date.parse(t.inicio) < Date.parse(fin) && Date.parse(t.fin) > Date.parse(inicio) &&
        !((t.tipo === 'franco' && ficha.tipo === 'guardia_pasiva') || (t.tipo === 'guardia_pasiva' && ficha.tipo === 'franco')),
    );
    if (pisa) return validacion('Ese horario se pisa con otro turno de la misma persona.');
    if (anterior) e.turnos.delete(anterior.id);
    const id = `celda-${crypto.randomUUID()}`;
    e.turnos.set(id, { id, empresaId, usuarioId, tipo: ficha.tipo, areaId: null, nota: null, version: 1, inicio, fin, fichaId: ficha.id, fecha });
    return { ok: true };
  },

  async turnosPorPublicar(empresaId) {
    const e = estado();
    const d = diferenciaTurnosDemo(empresaId);
    const ultima = e.publicacionesTurnos.filter((p) => p.empresaId === empresaId).at(-1) ?? null;
    return {
      cambios: d.length,
      personas: new Set(d.map((t) => t.usuarioId)).size,
      ultima: ultima?.en ?? null,
      ultimaPor: ultima?.por ? nombreUsuario(ultima.por) : null,
    };
  },

  async publicarTurnos(empresaId) {
    if (!(await puedeEn(empresaId, 'turnos.editar'))) return SIN_PERMISO;
    const e = estado();
    const yo = (await usuarioActual())?.usuarioId ?? null;
    const d = diferenciaTurnosDemo(empresaId);
    const hoy = diaDeDemo(new Date().toISOString());
    const personas = new Set(d.map((t) => t.usuarioId));
    const publicados = publicadosDemo();
    const teniaFuturos = (u: string) => [...publicados.values()].some((t) => t.empresaId === empresaId && t.usuarioId === u && diaDeDemo(t.inicio) >= hoy);
    const avisar = [...new Set(d.filter((t) => diaDeDemo(t.inicio) >= hoy).map((t) => t.usuarioId))].filter((u) => u !== yo);
    const titulos = new Map(avisar.map((u) => [u, teniaFuturos(u) ? 'Cambiaron tus turnos' : 'Ya están tus turnos']));
    for (const [id, t] of [...publicados]) if (t.empresaId === empresaId) publicados.delete(id);
    for (const t of e.turnos.values()) if (t.empresaId === empresaId) publicados.set(t.id, { ...t });
    e.publicacionesTurnos.push({ empresaId, en: new Date().toISOString(), por: yo });
    for (const u of avisar) {
      const dias = [...new Set(d.filter((t) => t.usuarioId === u && diaDeDemo(t.inicio) >= hoy).map((t) => diaDeDemo(t.inicio)))].sort();
      notificarDemo(empresaId, u, 'turnos.publicados', titulos.get(u)!, `Revisá ${dias.length === 1 ? 'el día' : `los ${dias.length} días`} desde el ${dias[0]!.slice(8, 10)}/${dias[0]!.slice(5, 7)} en Mis turnos.`, '/admin/turnos');
    }
    return { ok: true, datos: { cambios: d.length, personas: personas.size } };
  },

  async tickets(empresaId, filtro = {}) {
    const lista = [...estado().tickets.values()].filter((t) => t.empresaId === empresaId);
    const visibles: TicketResumen[] = [];
    for (const t of lista) {
      if (!(await puedeVerTicket(t))) continue;
      const r = aTicket(t);
      if (filtro.estados && !filtro.estados.includes(r.estado)) continue;
      if (filtro.localId && r.localId !== filtro.localId) continue;
      if (filtro.equipoId && r.equipoId !== filtro.equipoId) continue;
      if (filtro.otId && r.otId !== filtro.otId) continue;
      if (filtro.creadosDesde && r.creadoEn < filtro.creadosDesde) continue;
      if (filtro.creadosHasta && r.creadoEn >= filtro.creadosHasta) continue;
      visibles.push(r);
    }
    return visibles.sort((a, b) => b.numero - a.numero);
  },

  async ticket(empresaId, id) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return null;
    return aTicket(t);
  },

  async crearTicket(empresaId, datos) {
    if (!(await puedeEn(empresaId, 'tickets.crear', datos.localId))) return SIN_PERMISO;
    const e = estado();
    if (e.locales.get(datos.localId)?.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del ticket.' };
    if (datos.equipoId && e.equipos.get(datos.equipoId)?.localId !== datos.localId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no es de ese local.' };
    }
    if (datos.areaId && e.areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'La especialidad no es de la empresa.' };
    }
    const u = await usuarioActual();
    const numero = Math.max(0, ...[...e.tickets.values()].filter((t) => t.empresaId === empresaId).map((t) => t.numero)) + 1;
    const id = `tk-${crypto.randomUUID()}`;
    // Como en la base (ADR 131): con algún peligro el pedido es urgente y de atención inmediata.
    const peligro = (datos.reporte?.peligros.length ?? 0) > 0;
    e.tickets.set(id, {
      ...datos, id, numero, empresaId, estado: 'abierto', creadoEn: new Date().toISOString(), creadoPor: u?.usuarioId ?? null,
      urgencia: peligro ? 'urgente' : datos.urgencia,
      atencion: peligro ? 'inmediata' : (datos.atencion ?? 'programada'),
      reporte: datos.reporte ?? null,
      otId: null, motivo: null, unidoAId: null, resueltoEn: null, version: 1, mensajes: [],
    });
    const tk = e.tickets.get(id)!;
    avisarConPermisoDemo('tickets.gestionar', empresaId, tk.localId, {
      tipo: 'ticket.nuevo',
      titulo: `${tk.atencion === 'inmediata' ? 'Ticket urgente' : 'Ticket nuevo'}: ${tk.titulo}`,
      cuerpo: `${e.locales.get(tk.localId)?.nombre ?? ''} · ${codigoTicket(numero)}`, enlace: `/admin/tickets/${id}`,
    }, tk.creadoPor);
    ticketAlDespachoDemo(tk);
    return { ok: true, datos: { id } };
  },

  async clasificarTicket(empresaId, id, datos, version) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return SIN_PERMISO;
    if (t.version !== version) return CONFLICTO;
    if (['cerrado', 'rechazado', 'unido'].includes(t.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Un ticket cerrado, rechazado o unido ya no se puede modificar.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'La especialidad no es de la empresa.' };
    }
    Object.assign(t, datos, { version: t.version + 1 });
    return { ok: true };
  },

  async cambiarEstadoTicket(empresaId, id, nuevo, motivo, version, unidoA = null) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return SIN_PERMISO;
    if (t.version !== version) return CONFLICTO;
    const u = await usuarioActual();
    const gestion = await puedeEn(empresaId, 'tickets.gestionar', t.localId);
    const local = (await puedeEn(empresaId, 'tickets.crear', t.localId)) || t.creadoPor === u?.usuarioId;
    const m = motivo?.trim() || null;
    const validacion = (mensaje: string) => ({ ok: false, codigo: 'validacion', mensaje }) as const;
    let destino: TicketDemo | undefined;
    if (t.estado === 'abierto' && nuevo === 'en_revision') {
      if (!gestion) return SIN_PERMISO;
    } else if (['abierto', 'en_revision'].includes(t.estado) && nuevo === 'rechazado') {
      if (!gestion) return SIN_PERMISO;
      if (!m || m.length < 3) return validacion('Contá el motivo del rechazo.');
    } else if (['abierto', 'en_revision'].includes(t.estado) && nuevo === 'unido') {
      if (!gestion) return SIN_PERMISO;
      destino = unidoA ? estado().tickets.get(unidoA) : undefined;
      if (!destino || destino.empresaId !== empresaId || destino.id === t.id || ['rechazado', 'unido', 'cerrado'].includes(destino.estado)) {
        return validacion('Elegí un ticket abierto de la misma empresa para unirlo.');
      }
    } else if (t.estado === 'resuelto' && (nuevo === 'cerrado' || nuevo === 'en_revision')) {
      if (!gestion && !local) return SIN_PERMISO;
      if (nuevo === 'en_revision') {
        if (!m || m.length < 3) return validacion('Contá por qué sigue el problema.');
        if (t.resueltoEn && Date.parse(t.resueltoEn) < Date.now() - 7 * 86400_000) return validacion('Pasaron más de 7 días: creá un ticket nuevo.');
      }
    } else {
      return validacion('Ese cambio de estado no está permitido.');
    }
    const anterior = t.estado;
    t.estado = nuevo;
    if (['rechazado', 'unido', 'en_revision'].includes(nuevo)) t.motivo = m;
    if (nuevo === 'unido') t.unidoAId = unidoA;
    t.version += 1;
    avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
    const texto =
      anterior === 'resuelto' && nuevo === 'en_revision' ? 'Reabierto'
      : nuevo === 'unido' && destino ? `Unido al ticket ${codigoTicket(destino.numero)}`
      : TEXTO_ESTADO_TICKET[nuevo];
    mensajeSistema(t, m ? `${texto}: ${m}` : texto, u?.usuarioId ?? null);
    return { ok: true };
  },

  // Como public.trabajo_de_ordenes() (ADR 158).
  async trabajoDeOrdenes(empresaId, desde, hasta) {
    const r: Record<string, number> = {};
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId || o.creadoEn < desde || o.creadoEn >= hasta) continue;
      if ((o.estado !== 'finalizada' && o.estado !== 'validada') || !(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const ms = o.historial.reduce(
        (t, h, i) => (h.a === 'en_curso' && o.historial[i + 1] ? t + Math.max(0, Date.parse(o.historial[i + 1]!.fecha) - Date.parse(h.fecha)) : t),
        0,
      );
      if (o.historial.some((h) => h.a === 'en_curso')) r[o.id] = Math.round(ms / 60_000);
    }
    return r;
  },

  // Como el insert en ot_formularios con privado.validar_vinculo_ot() (ADR 158).
  async agregarFormulariosOrden(empresaId, ordenId, formularioIds) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', o.localId))) return SIN_PERMISO;
    if (o.estado !== 'nueva' && o.estado !== 'asignada') {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede cambiar una OT que todavía no empezó.' };
    }
    for (const f of formularioIds) {
      const x = estado().formularios.get(f);
      if (!x || x.empresaId !== empresaId || x.estado !== 'publicado' || !x.versionPublicada) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se pueden usar formularios publicados de la empresa.' };
      }
      if (!o.formularios.some((y) => y.id === f)) o.formularios.push({ id: f, version: x.versionPublicada });
    }
    return { ok: true };
  },

  async convertirTicketEnOt(empresaId, id, version) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    if (!(await puedeEn(empresaId, 'tickets.gestionar', t.localId)) || !(await puedeEn(empresaId, 'ordenes.crear', t.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para crear la OT de este ticket.' };
    }
    if (t.version !== version) return CONFLICTO;
    if (!['abierto', 'en_revision'].includes(t.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Este ticket ya no se puede convertir en OT.' };
    }
    const r = await this.crearOrden(
      empresaId, t.localId,
      { titulo: t.titulo, descripcion: t.descripcion, prioridad: t.urgencia, areaId: t.areaId, programadaPara: null, venceEn: null, atencion: t.atencion ?? 'programada' },
      t.equipoId ? [t.equipoId] : [], [],
    );
    if (!r.ok) return r;
    const o = estado().ordenes.get(r.datos.id)!;
    o.ticketId = t.id;
    t.estado = 'convertido_en_ot';
    t.otId = o.id;
    t.version += 1;
    const u = await usuarioActual();
    avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
    mensajeSistema(t, `Se creó la OT-${String(o.numero).padStart(6, '0')}`, u?.usuarioId ?? null);
    return { ok: true, datos: { otId: o.id } };
  },

  // Como public.sumar_tickets_a_ot (ADR 118).
  async sumarTicketsAOt(empresaId, ticketIds, otId, titulo) {
    const ids = [...new Set(ticketIds)];
    if (ids.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Elegí al menos un ticket.' };
    if (ids.length > 30) return { ok: false, codigo: 'validacion', mensaje: 'Podés juntar hasta 30 tickets en una OT.' };
    const lista = ids.map((i) => estado().tickets.get(i)).sort((a, b) => (a?.numero ?? 0) - (b?.numero ?? 0));
    const primero = lista[0];
    const sinPermiso = { ok: false as const, codigo: 'sin_permiso' as const, mensaje: 'No tenés permiso para crear la OT de este ticket.' };
    if (!primero || lista.some((t) => !t || t.empresaId !== empresaId)) return sinPermiso;
    if (!(await puedeEn(empresaId, 'tickets.gestionar', primero.localId)) || !(await puedeEn(empresaId, 'ordenes.crear', primero.localId))) return sinPermiso;
    const tickets = lista as NonNullable<(typeof lista)[number]>[];
    if (tickets.some((t) => t.localId !== primero.localId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se juntan en una OT tickets del mismo local.' };
    }
    if (tickets.some((t) => !['abierto', 'en_revision'].includes(t.estado))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Algún ticket ya no se puede pasar a OT. Volvé a cargar la página.' };
    }
    const ORDEN: PrioridadOrden[] = ['baja', 'media', 'alta', 'urgente'];
    const prioridad = tickets.reduce<PrioridadOrden>((m, t) => (ORDEN.indexOf(t.urgencia) > ORDEN.indexOf(m) ? t.urgencia : m), 'baja');
    const areas = new Set(tickets.map((t) => t.areaId));
    const area = areas.size === 1 ? primero.areaId : null;
    const texto = tickets
      .map((t) => `• ${codigoTicket(t.numero)}: ${t.titulo}${t.descripcion?.trim() ? ` – ${t.descripcion.trim()}` : ''}`)
      .join('\n');
    const equipos = [...new Set(tickets.map((t) => t.equipoId).filter((e): e is string => !!e))];
    let o: OrdenDemo;
    if (otId === null) {
      const n = tickets.length;
      const r = await this.crearOrden(
        empresaId, primero.localId,
        {
          titulo: titulo?.trim() ? titulo.trim().slice(0, 120) : n === 1 ? primero.titulo : `${primero.titulo.trim().slice(0, 108)} y ${n - 1} más`,
          descripcion: n === 1 ? primero.descripcion : `Tickets de esta OT:\n${texto}`.slice(0, 4000),
          prioridad, areaId: area, programadaPara: null, venceEn: null,
          atencion: tickets.some((t) => t.atencion === 'inmediata') ? 'inmediata' : 'programada',
        },
        equipos, [],
      );
      if (!r.ok) return r;
      o = estado().ordenes.get(r.datos.id)!;
      o.ticketId = primero.id;
    } else {
      const x = estado().ordenes.get(otId);
      if (!x || x.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', x.localId))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esa OT.' };
      }
      if (x.localId !== primero.localId) return { ok: false, codigo: 'validacion', mensaje: 'La OT es de otro local.' };
      if (!['nueva', 'asignada'].includes(x.estado)) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se suman tickets a una OT que todavía no empezó.' };
      }
      o = x;
      o.descripcion = `${o.descripcion?.trim() ? `${o.descripcion.trim()}\n\n` : ''}Tickets sumados:\n${texto}`.slice(0, 4000);
      if (ORDEN.indexOf(prioridad) > ORDEN.indexOf(o.prioridad)) o.prioridad = prioridad;
      o.ticketId = o.ticketId ?? primero.id;
      o.equipos = [...new Set([...o.equipos, ...equipos])];
      o.version += 1;
    }
    const u = await usuarioActual();
    for (const t of tickets) {
      t.estado = 'convertido_en_ot';
      t.otId = o.id;
      t.version += 1;
      avisoTicketEstadoDemo(t, u?.usuarioId ?? null);
      mensajeSistema(t, `${otId === null ? 'Se creó la OT-' : 'Se sumó a la OT-'}${String(o.numero).padStart(6, '0')}`, u?.usuarioId ?? null);
    }
    return { ok: true, datos: { otId: o.id } };
  },

  async mensajesTicket(empresaId, id) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return [];
    return t.mensajes.map((m) => ({
      id: m.id, autorNombre: m.autorId ? nombreUsuario(m.autorId) : '', autorTipo: m.autorTipo, texto: m.texto, creadoEn: m.creadoEn,
    }));
  },

  async enviarMensajeTicket(empresaId, id, texto) {
    const t = estado().tickets.get(id);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return SIN_PERMISO;
    const u = await usuarioActual();
    t.mensajes.push({ id: crypto.randomUUID(), autorId: u?.usuarioId ?? null, autorTipo: 'usuario', texto, creadoEn: new Date().toISOString() });
    // Como privado.avisos_ticket_mensaje().
    const cod = codigoTicket(t.numero);
    if ((u?.usuarioId ?? null) !== t.creadoPor) {
      notificarDemo(empresaId, t.creadoPor, 'ticket.mensaje', `Te respondieron: ${t.titulo}`, `${texto.slice(0, 280)} · ${cod}`, `/admin/tickets/${t.id}`);
    } else {
      avisarConPermisoDemo('tickets.gestionar', empresaId, t.localId,
        { tipo: 'ticket.mensaje', titulo: `Mensaje nuevo: ${t.titulo}`, cuerpo: `${texto.slice(0, 280)} · ${cod}`, enlace: `/admin/tickets/${t.id}` }, t.creadoPor);
    }
    return { ok: true };
  },

  async propuestasIa(empresaId, ticketId) {
    const t = estado().tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return [];
    return estado().propuestasIa
      .filter((p) => p.ticketId === ticketId && p.empresaId === empresaId)
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .slice(0, 10)
      .map(({ empresaId: _e, creadoPorId, resueltoPorId: _r, ...p }) => ({
        ...p,
        areaNombre: p.areaId ? estado().areas.get(p.areaId)?.nombre ?? null : null,
        tecnicoNombre: p.tecnicoId ? nombreDe(p.tecnicoId) || null : null,
        creadoPorNombre: creadoPorId ? nombreDe(creadoPorId) : '',
      }));
  },

  async registrarPropuestaIa(empresaId, ticketId, d) {
    const t = estado().tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return SIN_PERMISO;
    if (!['abierto', 'en_revision'].includes(t.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede pedir una sugerencia para un ticket abierto.' };
    }
    const justificacion = d.justificacion.trim().slice(0, 1000);
    if (!justificacion) return { ok: false, codigo: 'validacion', mensaje: 'La sugerencia vino vacía.' };
    const u = await usuarioActual();
    const ahora = new Date().toISOString();
    for (const p of estado().propuestasIa) {
      if (p.ticketId === ticketId && p.estado === 'pendiente') {
        p.estado = 'descartada';
        p.resueltoEn = ahora;
        p.resueltoPorId = u?.usuarioId ?? null;
      }
    }
    const areaId = d.areaId && estado().areas.get(d.areaId)?.empresaId === empresaId ? d.areaId : null;
    const tecnicoId = d.tecnicoId && estado().usuarios.some((x) => x.usuarioId === d.tecnicoId && x.membresias[empresaId]) ? d.tecnicoId : null;
    const id = `pia-${crypto.randomUUID()}`;
    const fila = {
      id, empresaId, ticketId, estado: 'pendiente' as const, areaId, urgencia: d.urgencia, atencion: d.atencion, tecnicoId,
      borrador: d.borrador?.trim().slice(0, 2000) || null, justificacion, modelo: d.modelo.slice(0, 80),
      creadoEn: ahora, creadoPorId: u?.usuarioId ?? null, resueltoEn: null, resueltoPorId: null,
    };
    estado().propuestasIa.push(fila);
    // Como privado.auditar() con app.actor_tipo = 'agente_ia'.
    registrarCambioDemo(empresaId, u?.usuarioId ?? null, 'INSERT', 'propuestas_ia', id, null, { ticketId, areaId, urgencia: d.urgencia, atencion: d.atencion });
    const ultimo = estado().historial[estado().historial.length - 1];
    if (ultimo) ultimo.actorTipo = 'agente_ia';
    return { ok: true, datos: { id } };
  },

  async resolverPropuestaIa(empresaId, id, aplicada) {
    const p = estado().propuestasIa.find((x) => x.id === id && x.empresaId === empresaId);
    const t = p ? estado().tickets.get(p.ticketId) : undefined;
    if (!p || !t || !(await puedeEn(empresaId, 'tickets.gestionar', t.localId))) return SIN_PERMISO;
    if (p.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Esta sugerencia ya se resolvió.' };
    const u = await usuarioActual();
    p.estado = aplicada ? 'aplicada' : 'descartada';
    p.resueltoEn = new Date().toISOString();
    p.resueltoPorId = u?.usuarioId ?? null;
    return { ok: true };
  },

  async preferencia(clave, empresaId) {
    const u = await usuarioActual();
    return u ? estado().preferencias.get(`${u.usuarioId}|${empresaId ?? ''}|${clave}`) ?? null : null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const u = await usuarioActual();
    if (u) estado().preferencias.set(`${u.usuarioId}|${empresaId ?? ''}|${clave}`, valor);
  },

  async reportarError(r) {
    const mensaje = r.mensaje.slice(0, LIMITES_ERROR.mensaje);
    const huella = huellaDemo(r.origen, mensaje, r.pila);
    const errores = estado().errores;
    let g = [...errores.values()].find((x) => x.huella === huella);
    const ahora = new Date().toISOString();
    if (!g) {
      g = {
        id: `err-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, huella, origen: r.origen, mensaje,
        cantidad: 0, primeraVez: ahora, ultimaVez: ahora, ultimaVersion: null, estado: 'nuevo', issueNumero: null, nota: null,
        version: 1, casos: [],
      };
      errores.set(g.id, g);
    }
    g.cantidad += 1;
    g.ultimaVez = ahora;
    g.ultimaVersion = r.version ?? g.ultimaVersion;
    if (g.estado === 'resuelto') g.estado = 'nuevo';
    if (g.casos.length < 50) {
      g.casos.unshift({
        id: `${g.id}-${g.cantidad}`, mensaje, pila: r.pila, ruta: r.ruta, versionSistema: r.version, dispositivo: r.dispositivo,
        ocurridoEn: r.ocurridoEn ?? ahora,
      });
    }
  },

  async gruposErrores() {
    const u = await usuarioActual();
    if (!u?.esSuperadmin) return [];
    return [...estado().errores.values()]
      .map(({ huella: _h, casos: _c, ...g }) => ({ ...g }))
      .sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez));
  },

  async grupoError(id) {
    const u = await usuarioActual();
    const g = estado().errores.get(id);
    if (!u?.esSuperadmin || !g) return null;
    const { huella: _h, casos, ...grupo } = g;
    return { grupo: { ...grupo }, casos: casos.slice(0, 20).map((c) => ({ ...c })) };
  },

  async cambiarEstadoError(id, d, version) {
    const u = await usuarioActual();
    const g = estado().errores.get(id);
    if (!u?.esSuperadmin || !g) return SIN_PERMISO;
    if (g.version !== version) return CONFLICTO;
    g.estado = d.estado;
    g.nota = d.nota;
    g.issueNumero = d.issueNumero;
    g.version += 1;
    return { ok: true, datos: { version: g.version } };
  },
};

export type { PermisoAsignado };
