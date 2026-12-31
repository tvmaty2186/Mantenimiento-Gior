import type {
  ConfigDespacho, ConfigSeguimiento, DefinicionFormulario, EntregaVehiculo, EstadoIntegrante, EventoVehiculo,
  MaterialTarea, MultaVehiculo, ReglaVehiculo, Vehiculo,
} from '@gior/shared';
import type {
  Area, AreaSolicitud, Cambio, CasoError, CategoriaSolicitud, CierreOrden, ComentarioOrden, Conformidad,
  DatosArticulo, DatosDeposito, DatosDocumento, DatosLegajo, DatosPlan, DatosTurno, EmpresaResumen, EntidadArchivo,
  EntregaResumen, Equipo, EstadoDevolucion, EstadoHerrAuditada, EstadoRespuestaAuditoria, EstadoSolicitud, FichaTurno,
  Formulario, GrupoError, Herramienta, ItemAuditoria, ItemEntrega, ItemSolicitud, Local, MarcaVisita, MensajeTicket,
  ModoEntrega, MovimientoHerramienta, MovimientoStock, Notificacion, Orden, PasoHistorialOrden, PedidoUbicacion,
  PosicionTecnico, ProgramaAuditoria, PropuestaIa, Proveedor, ProveedorOrden, RecepcionEntrega, RespuestaFormulario,
  RolConPermisos, Sesion, Sitio, Ticket, TipoAuditoria, TipoAuditoriaGeneral, TipoEntregaHerramienta, TipoEquipo,
  TipoSolicitud, Traslado,
} from '@/lib/datos/tipos';

/** Como public.cuadrillas y public.cuadrilla_integrantes (ADR 154). */
export interface CuadrillaDemo {
  id: string; empresaId: string; fecha: string; numero: number; creadoEn: string; creadoPor: string; desdePanel: boolean; terminadaEn: string | null;
  integrantes: Array<{ id: string; usuarioId: string; estado: EstadoIntegrante; desde: string | null; hasta: string | null }>;
}

/** Como public.vehiculos y las tablas del ADR 156: un responsable por vehículo, eventos y multas. */
export type VehiculoDemo = Vehiculo & { empresaId: string; activo: boolean; version: number; kilometros: number | null };
export type EntregaVehiculoDemo = Omit<EntregaVehiculo, 'quien' | 'anterior' | 'pedidaPor'> & { anteriorId: string | null };
export type EventoVehiculoDemo = Omit<EventoVehiculo, 'automatico' | 'toca' | 'pidio' | 'cerradoPor'> & { reglaId: string | null; avisoAntes: number; creadoPor: string | null; cerradoPorId: string | null };
type MultaVehiculoDemo = Omit<MultaVehiculo, 'vehiculo' | 'quien'>;

export interface UsuarioDemo extends Sesion {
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

export type CamposLegajo = Omit<DatosLegajo, 'nombre' | 'apellido' | 'telefono' | 'nombreUsuario'>;

export type EmpresaDemo = Omit<EmpresaResumen, 'logoUrl'> & { cuit: string | null; activo: boolean; creadoEn: string; version: number };

export type LocalDemo = Omit<Local, 'cantidadEquipos' | 'imagenUrl' | 'logoMarcaUrl'> & { empresaId: string };
export type EquipoDemo = Omit<Equipo, 'localNombre' | 'areaNombre'> & { empresaId: string };
export interface OrdenDemo extends Omit<Orden, 'localNombre' | 'areaNombre' | 'tecnicos' | 'tecnicoIds' | 'equipos' | 'formularios' | 'asignados' | 'proveedor'> {
  empresaId: string;
  equipos: string[];
  formularios: Array<{ id: string; version: number }>;
  asignados: Array<{ id: string; principal: boolean }>;
  historial: PasoHistorialOrden[];
  comentarios: ComentarioOrden[];
  proveedores?: ProveedorOrden[];
}
export type FormularioDemo = Omit<Formulario, 'areaNombre' | 'cantidadCampos'> & {
  empresaId: string;
  versiones: Array<{ numero: number; publicadaEn: string; definicion: DefinicionFormulario }>;
};

export interface EstadoDemo {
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

export interface HerramientaDemo extends Omit<Herramienta, 'tenencia' | 'historial' | 'depositoNombre' | 'fotoOrigen' | 'devolucionDeshacible' | 'ultimaAuditoria'> {
  empresaId: string;
}
export interface AsignacionHerrDemo {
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
  /** Pidió tenerla más días y falta contestarle (ADR 195). */
  pide?: { hasta: string; motivo: string | null } | null;
  /** Firmó la devolución (en el mostrador, en el demo – ADR 184). */
  devolucionFirmadaEn?: string;
}
export type MovimientoHerrDemo = Omit<MovimientoHerramienta, 'tecnicoNombre' | 'usuarioNombre' | 'depositoNombre'> & {
  depositoId: string | null;
  asignacionId?: string | null;
  empresaId: string;
  herramientaId: string;
  tecnicoId: string | null;
  usuarioId: string;
};

export type ItemSolicitudDemo = Omit<ItemSolicitud, 'id' | 'entregada' | 'enCamino'>;

/** Qué renglón (por posición) y cuánto salió en cada entrega de una solicitud (ADR 129). */
interface EntregaSolicitudDemo {
  solicitudId: string;
  item: number;
  entregaId: string;
  cantidad: number;
  /** Para retirar con control de stock: de dónde sale al firmar. */
  depositoId: string | null;
}

export interface SolicitudDemo {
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
  /** OT desde la que se pidió (ADR 200). */
  otId?: string;
  items: ItemSolicitudDemo[];
  historial: Array<{ estado: EstadoSolicitud; comentario: string | null; usuarioId: string | null; creadoEn: string }>;
  creadoEn: string;
  version: number;
}

export interface EntregaDemo {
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

export type PlanDemo = DatosPlan & { id: string; empresaId: string; generadas: number; version: number };
export type ArticuloDemo = DatosArticulo & { id: string; empresaId: string; version: number; fotoId: string | null };
export type DepositoDemo = DatosDeposito & { id: string; empresaId: string; version: number };
export type MovimientoDemo = Omit<MovimientoStock, 'articuloNombre' | 'unidad' | 'depositoNombre' | 'registradoPorNombre' | 'otNumero'> & {
  empresaId: string;
  registradoPor: string;
};
type ConformidadDemo = Omit<Conformidad, 'registradoPorNombre'> & { empresaId: string; otId: string; registradoPor: string };
export type DocumentoDemo = DatosDocumento & { id: string; empresaId: string; actualizadoEn: string; version: number };
export type AuditoriaDemo = {
  id: string; empresaId: string; tipo: TipoAuditoriaGeneral; mensaje: string | null; origen: 'manual' | 'programada';
  programaId: string | null; venceEn: string; creadoEn: string; creadoPor: string | null;
};
export type RespuestaAudDemo = {
  id: string; empresaId: string; auditoriaId: string; tecnicoId: string; tipo: TipoAuditoria; estado: EstadoRespuestaAuditoria; enviadaEn: string | null;
  lat: number | null; lng: number | null; precisionM: number | null; revisadaEn: string | null; version: number;
};
export type ItemAudDemo = Omit<ItemAuditoria, 'prestadaANombre' | 'fotoAnteriorId'> & { empresaId: string; respuestaId: string };
export type DeclaradaDemo = {
  id: string; empresaId: string; tecnicoId: string; descripcion: string; modalidad: TipoEntregaHerramienta;
  estado: EstadoHerrAuditada; situacion: 'activa' | 'perdida'; fotoId: string | null; version: number;
};
export type ArchivoDemo = {
  id: string; empresaId: string; entidad: EntidadArchivo; entidadId: string; nombre: string; tipoMime: string;
  datos: Uint8Array; sha256: string; subidoPor: string; creadoEn: string;
};

export type TurnoDemo = DatosTurno & { id: string; empresaId: string; version: number; fichaId?: string | null; fecha?: string | null };

interface MensajeDemo {
  id: string;
  autorId: string | null;
  autorTipo: MensajeTicket['autorTipo'];
  texto: string;
  creadoEn: string;
}
export type TicketDemo = Omit<Ticket, 'localNombre' | 'equipoNombre' | 'areaNombre' | 'creadoPorNombre' | 'otNumero' | 'unidoANumero' | 'reportadoEnOtNumero'> & {
  empresaId: string;
  /** Respuesta e ítem de la recorrida de la que salió (ADR 114). */
  respuestaId?: string | null;
  origenItem?: string | null;
  mensajes: MensajeDemo[];
};
