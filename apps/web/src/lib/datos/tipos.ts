import type { CuadrillasDelDia, DiaConActividad, EnVivo, EstadoVehiculo, GrupoLista, HistorialVehiculo, InformeDiario, ReglaVehiculo } from '@gior/shared';
import type { HaceFalta, ReporteLocal, TipoTicket } from '@gior/shared';
import type {
  OrigenError,
  ReporteError,
  Alcance,
  Atencion,
  ConfigDespacho,
  CategoriaDocumento,
  CodigoPermiso,
  ConfigSeguimiento,
  DefinicionFormulario,
  FrecuenciaPlan,
  TipoSitio,
  Trazos,
  Valores,
  TipoArchivo,
  TipoVideo,
} from '@gior/shared';

export interface Sesion {
  usuarioId: string;
  nombre: string;
  email: string;
  /** Superadministrador de Gior: crea empresas (ADR 034). */
  esSuperadmin?: boolean;
}

export interface EmpresaResumen {
  id: string;
  nombre: string;
  /** Logo propio de la empresa (ADR 040). */
  logoUrl: string | null;
  /** Lleva el control de stock (ADR 083). Sin él, se entregan artículos sin controlar cantidades. */
  usaStock: boolean;
}

/** Solicitudes de ropa, EPP, herramientas, repuestos, insumos y compras (ADR 035). */
export const CATEGORIAS_SOLICITUD = ['ropa', 'epp', 'herramienta', 'repuesto', 'insumo', 'compra'] as const;
export type CategoriaSolicitud = (typeof CATEGORIAS_SOLICITUD)[number];
export const ESTADOS_SOLICITUD = ['nueva', 'en_compras', 'en_panol', 'para_retirar', 'entregada', 'rechazada', 'cancelada'] as const;
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];
export type AccionSolicitud = 'aprobar' | 'rechazar' | 'cancelar' | 'a_compras' | 'a_panol' | 'comentar';
/** Qué hace un área de solicitudes (ADR 096): entrega del depósito o compra. */
export type FuncionAreaSolicitud = 'entrega' | 'compras';

export interface AreaSolicitud {
  id: string;
  nombre: string;
  funcion: FuncionAreaSolicitud;
  activo: boolean;
  /** Integrantes: reciben los avisos de lo que llega al área. */
  miembros: string[];
  version: number;
}

export interface TipoSolicitud {
  id: string;
  nombre: string;
  categoria: CategoriaSolicitud;
  requiereAprobacion: boolean;
  requiereLocal: boolean;
  areaId: string;
  activo: boolean;
  version: number;
}

export interface DatosAreaSolicitud {
  id: string | null;
  nombre: string;
  funcion: FuncionAreaSolicitud;
  activo: boolean;
  miembros: string[];
  version: number | null;
}

export interface DatosTipoSolicitud {
  id: string | null;
  nombre: string;
  categoria: CategoriaSolicitud;
  requiereAprobacion: boolean;
  requiereLocal: boolean;
  areaId: string;
  activo: boolean;
  version: number | null;
}

export interface ItemSolicitud {
  /** Renglón de la solicitud (para elegir cuánto sale en cada entrega – ADR 129). */
  id: string;
  articuloId: string | null;
  descripcion: string;
  /** Lo que aclaró quien pide sobre un artículo del catálogo (ADR 167). */
  observaciones: string | null;
  unidad: string;
  cantidad: number;
  talle: string | null;
  /** Cuánto quedó apartado en el depósito (ADR 096). */
  reservada: number;
  /** En entregas firmadas o confirmadas (ADR 129). */
  entregada: number;
  /** En entregas que todavía no se firmaron. */
  enCamino: number;
}

/** Lo que falta preparar de un renglón: lo pedido menos lo entregado y lo que está en camino. */
export const faltaItem = (i: Pick<ItemSolicitud, 'cantidad' | 'entregada' | 'enCamino'>) =>
  Math.max(0, Math.round((i.cantidad - i.entregada - i.enCamino) * 100) / 100);

/** Una entrega armada desde la solicitud y cuánto de cada renglón salió en ella (ADR 129). */
export interface EntregaDeSolicitud {
  id: string;
  numero: number;
  modo: 'retiro' | 'en_mano';
  estado: 'pendiente' | 'entregada' | 'cancelada';
  /** Ya se la dieron: falta que el técnico la firme en su app (ADR 159). */
  esperaFirma: boolean;
  creadoEn: string;
  items: Array<{ itemId: string; cantidad: number }>;
}

/** Un renglón de la pantalla Pedidos (ADR 169). */
export interface ItemPedido {
  id: string;
  articuloId: string | null;
  descripcion: string;
  observaciones: string | null;
  unidad: string;
  talle: string | null;
  fotoId: string | null;
  cantidad: number;
  entregada: number;
  enCamino: number;
  /** Lo que figura en los depósitos; null: sin control de stock, sin artículo del catálogo o sin permiso. */
  stock: number | null;
}

/** Entrega que espera la firma del técnico (o que la retire). */
export interface EntregaPendiente {
  id: string;
  version: number;
  modo: 'retiro' | 'en_mano';
  /** En mano, o retirada en el pañol. */
  dada: boolean;
  sitioNombre: string | null;
  creadoEn: string;
}

/** La pantalla única de Pedidos (ADR 169): lo que se pidió, y lo que se entregó sin que nadie lo pida (clase "entrega"). */
export interface Pedido {
  clase: 'pedido' | 'entrega';
  id: string;
  numero: number;
  estado: EstadoSolicitud;
  version: number;
  categoria: CategoriaSolicitud | null;
  tipoNombre: string | null;
  urgente: boolean;
  motivo: string | null;
  creadoEn: string;
  paraId: string;
  paraNombre: string;
  localNombre: string | null;
  solicitanteId: string | null;
  puedoAprobar: boolean;
  items: ItemPedido[];
  pendientes: EntregaPendiente[];
}

/** Lo pedido para una OT, como se ve en su ficha (ADR 200). */
export interface PedidoDeOt {
  id: string;
  numero: number;
  estado: EstadoSolicitud;
  urgente: boolean;
  items: Array<{ id: string; descripcion: string; observaciones: string | null; unidad: string; cantidad: number }>;
}

export interface SolicitudResumen {
  id: string;
  numero: number;
  categoria: CategoriaSolicitud;
  tipoId: string | null;
  tipoNombre: string | null;
  areaId: string | null;
  areaNombre: string | null;
  solicitanteId: string;
  solicitanteNombre: string;
  paraId: string;
  paraNombre: string;
  localId: string | null;
  localNombre: string | null;
  urgente: boolean;
  estado: EstadoSolicitud;
  /** "2 par Guantes, 1 u Gorra". */
  resumen: string;
  creadoEn: string;
}

export interface MovimientoSolicitud {
  estado: EstadoSolicitud;
  comentario: string | null;
  usuarioNombre: string;
  creadoEn: string;
}

/** Herramienta entregada desde la solicitud (ADR 097). */
export interface HerramientaDeSolicitud {
  asignacionId: string;
  herramientaId: string;
  codigo: string;
  nombre: string;
  modalidad: TipoEntregaHerramienta;
  vence: string | null;
  /** El técnico la firmó en su app (ADR 159). */
  confirmada: boolean;
  devuelta: boolean;
}

export interface DatosHerramientaSolicitud {
  herramientaId: string;
  modalidad: TipoEntregaHerramienta;
  /** ISO; null = el plazo de la herramienta (solo préstamos). */
  vence: string | null;
  version: number;
}

export interface Solicitud extends SolicitudResumen {
  motivo: string | null;
  otId: string | null;
  /** La tarea propia del informe diario de la que salió (ADR 151). */
  tarea: { id: string; fecha: string; descripcion: string; usuarioId: string } | null;
  entregaId: string | null;
  items: ItemSolicitud[];
  entregas: EntregaDeSolicitud[];
  herramientas: HerramientaDeSolicitud[];
  historial: MovimientoSolicitud[];
  version: number;
}

export interface DatosSolicitud {
  tipoId: string;
  /** null: para quien la pide. */
  paraId: string | null;
  localId: string | null;
  urgente: boolean;
  motivo: string | null;
  items: Array<{ articuloId: string | null; descripcion: string | null; observaciones: string | null; cantidad: number; talle: string | null }>;
}

export interface DatosPrepararSolicitud {
  /** retiro: la retira en un sitio y firma; en_mano: se la dan ahí y sale del depósito al registrarla. */
  modo: 'retiro' | 'en_mano';
  /** null: los elige la base (el depósito que tiene, y el lugar de ese depósito). */
  sitioId: string | null;
  depositoId: string | null;
  nota: string | null;
  /** Cuánto sale de cada renglón (ADR 129); null = todo lo que falta. */
  items: Array<{ itemId: string; cantidad: number }> | null;
  version: number;
}

export interface ArticuloCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  categoria: CategoriaArticulo;
  unidad: string;
  /** Foto de referencia (ADR 163); se abre en /admin/archivos/[id]. */
  fotoId: string | null;
}

/** Herramientas con identificación individual, asignaciones y préstamos (ADR 036). */
export const ESTADOS_HERRAMIENTA = ['disponible', 'asignada', 'prestada', 'en_reparacion', 'baja', 'extraviada'] as const;
export type EstadoHerramienta = (typeof ESTADOS_HERRAMIENTA)[number];
export const MODALIDADES_HERRAMIENTA = ['ambas', 'prestamo', 'asignacion'] as const;
export type ModalidadHerramienta = (typeof MODALIDADES_HERRAMIENTA)[number];
export type TipoEntregaHerramienta = 'asignacion' | 'prestamo';
export const ESTADOS_DEVOLUCION = ['ok', 'danada', 'incompleta', 'no_devuelta'] as const;
export type EstadoDevolucion = (typeof ESTADOS_DEVOLUCION)[number];

/** Quién tiene la herramienta ahora. */
export interface TenenciaHerramienta {
  asignacionId: string;
  tecnicoId: string;
  tecnicoNombre: string;
  modalidad: TipoEntregaHerramienta;
  motivo: string | null;
  desde: string;
  /** Solo préstamos: hasta cuándo. */
  vence: string | null;
  /** Falso: todavía no la firmó en su app (ADR 159). */
  confirmada: boolean;
  /** El técnico pidió tenerla más días y falta contestarle (ADR 195). */
  pide: { hasta: string; motivo: string | null } | null;
  version: number;
}

export interface HerramientaResumen {
  id: string;
  codigo: string;
  nombre: string;
  marca: string | null;
  nroSerie: string | null;
  modalidad: ModalidadHerramienta;
  plazoDias: number;
  estado: EstadoHerramienta;
  /** Dónde se guarda cuando nadie la tiene (pañol, depósito o taller). */
  depositoId: string | null;
  depositoNombre: string | null;
  tenencia: TenenciaHerramienta | null;
  /** La última foto: de la auditoría o cargada en el panel (ADR 163). */
  fotoId: string | null;
}

export interface MovimientoHerramienta {
  tipo: 'entrega' | 'recepcion' | 'rechazo' | 'devolucion' | 'firma_devolucion' | 'objecion_devolucion' | 'devolucion_anulada' | 'extension' | 'estado' | 'traslado';
  estado: EstadoHerramienta;
  depositoNombre: string | null;
  tecnicoNombre: string | null;
  nombreFirma: string | null;
  firma: Trazos | null;
  firmaEscrita: boolean;
  comentario: string | null;
  venceEn: string | null;
  usuarioNombre: string;
  horaServidor: string;
  hash: string;
  /** Devolución que el técnico todavía no firmó en su app (ADR 160). */
  esperaFirma: boolean;
}

export interface Herramienta extends HerramientaResumen {
  /** De dónde salió la foto; null si no tiene. */
  fotoOrigen: { auditoria: boolean; fecha: string } | null;
  notas: string | null;
  version: number;
  historial: MovimientoHerramienta[];
  /** La última devolución, si todavía se puede deshacer (ADR 184): 24 h, sin firma del técnico y sin otro movimiento. */
  devolucionDeshacible: { asignacionId: string; tecnicoNombre: string; como: EstadoDevolucion } | null;
  /** Lo que dijo de ella la última auditoría respondida (para avisar al recibirla – ADR 184). */
  ultimaAuditoria: { estado: EstadoHerrAuditada | null; situacion: SituacionAuditada | null; fecha: string } | null;
}

/** Datos propios de la herramienta. El lugar se elige al crearla; después se cambia con moverHerramienta. */
export interface DatosHerramienta {
  codigo: string;
  nombre: string;
  marca: string | null;
  nroSerie: string | null;
  notas: string | null;
  depositoId: string | null;
}

export interface DatosEntregaHerramienta {
  tecnicoId: string;
  modalidad: TipoEntregaHerramienta;
  /** ISO; null = el plazo de la herramienta (solo préstamos). */
  vence: string | null;
  motivo: string | null;
}

export interface DatosDevolucion {
  estado: EstadoDevolucion;
  nota: string | null;
  /** Firma del técnico en el mostrador (ADR 184). Sin firma: la firma en su app (ADR 160). */
  firma?: Trazos | null;
}

/** Varias herramientas a un técnico, de una vez, en el mostrador (ADR 184). */
export interface DatosEntregaMostrador {
  tecnicoId: string;
  herramientaIds: string[];
  modalidad: TipoEntregaHerramienta;
  /** ISO; null = el plazo de cada herramienta (solo préstamos). */
  vence: string | null;
  motivo: string | null;
  /** Firma del técnico en el mostrador. null: firma en su app (ADR 159). */
  firma: Trazos | null;
}

/** Lo que tiene a cargo cada técnico: herramientas y la ropa o EPP que recibió. */
export interface ACargoTecnico {
  tecnicoId: string;
  tecnicoNombre: string;
  herramientas: HerramientaResumen[];
  /** reponerEl: día (hora argentina) en que toca reponerlo; solo en la última entrega de cada artículo con plazo (RF-STK-09). */
  recibido: Array<{ nombre: string; categoria: CategoriaArticulo; cantidad: number; unidad: string; fecha: string; entregaId: string; reponerEl: string | null }>;
}

/** Empresa vista por el superadministrador (ADR 034). */
export interface EmpresaGior {
  id: string;
  nombre: string;
  cuit: string | null;
  activo: boolean;
  creadoEn: string;
  personas: number;
  administradores: string[];
  /** Invitados como administradores que todavía no crearon su cuenta. */
  invitados: string[];
  version: number;
}

export interface DatosEmpresa {
  nombre: string;
  cuit: string | null;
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
  /** Grupo con varias marcas y sociedades (ADR 085). */
  marca: string | null;
  localidad: string | null;
  razonSocial: string | null;
  /** Solo números (11). */
  cuit: string | null;
}

export interface Local extends DatosLocal {
  id: string;
  /** Imagen del local: foto del frente o su logo (ADR 040). */
  imagenUrl: string | null;
  /** Logo de su marca (ADR 113), si la marca tiene uno cargado. */
  logoMarcaUrl: string | null;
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
  version: number;
}

export interface DatosVehiculo {
  nombre: string;
  /** Sin espacios ni guiones, en mayúsculas. */
  patente: string | null;
  modelo: string | null;
  kilometros: number | null;
  activo: boolean;
}
/** Evento automático (ADR 156) sin lo que pone la base. */
export type DatosRegla = Omit<ReglaVehiculo, 'id' | 'version'>;
/** Quién tenía un vehículo en una fecha (y hora). */
export interface TeniaVehiculo {
  id: string;
  nombre: string;
  desde: string;
  hasta: string | null;
}
export interface DatosMulta {
  vehiculoId: string;
  usuarioId: string | null;
  fecha: string;
  hora: string | null;
  motivo: string;
  lugar: string | null;
  acta: string | null;
  importe: number | null;
  venceEl: string | null;
  pagadaEn: string | null;
  anulada: boolean;
}

/** Tipo de equipo de la lista de la empresa (ADR 111). El equipo guarda el nombre. */
export interface TipoEquipo {
  id: string;
  nombre: string;
  activo: boolean;
  version: number;
}

export interface DatosArea {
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
/** Para qué se usa un formulario (ADR 051): sirve para sugerirlo al armar una OT o un plan. */
export type UsoFormulario = 'general' | 'equipo' | 'local';
export const USOS_FORMULARIO: readonly UsoFormulario[] = ['general', 'equipo', 'local'];

export interface DatosFormulario {
  nombre: string;
  descripcion: string | null;
  areaId: string | null;
  uso?: UsoFormulario;
  /** Tipos de equipo (como en el equipo) para los que se sugiere; solo con uso 'equipo'. */
  tiposEquipo?: string[];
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

export interface UsosFormulario {
  planes: Array<{ id: string; titulo: string; localNombre: string; equipoNombre: string | null; activo: boolean }>;
  /** OTs sin terminar (nueva, asignada, en curso, pausada, devuelta), hasta 200. */
  ordenes: Array<{ id: string; numero: number; titulo: string; localNombre: string; estado: EstadoOrden }>;
}

export interface VersionFormulario {
  numero: number;
  publicadaEn: string; // ISO
  cantidadCampos: number;
}

export type EstadoOrden =
  | 'nueva' | 'asignada' | 'en_curso' | 'pausada' | 'finalizada' | 'validada' | 'devuelta' | 'cancelada';
export const ESTADOS_ORDEN: readonly EstadoOrden[] = [
  'nueva', 'asignada', 'en_curso', 'pausada', 'finalizada', 'validada', 'devuelta', 'cancelada',
];
export type PrioridadOrden = 'baja' | 'media' | 'alta' | 'urgente';
export const PRIORIDADES_ORDEN: readonly PrioridadOrden[] = ['baja', 'media', 'alta', 'urgente'];

/** Datos editables de una OT (el local se elige al crearla y no cambia). */
export interface DatosOrden {
  titulo: string;
  descripcion: string | null;
  prioridad: PrioridadOrden;
  areaId: string | null;
  programadaPara: string | null; // ISO
  venceEn: string | null; // ISO
  /** Programada (con fecha) o inmediata (asistencia ya). Sin dato: programada (ADR 029). */
  atencion?: Atencion;
}

export interface OrdenResumen extends DatosOrden {
  atencion: Atencion;
  id: string;
  numero: number;
  tipo: 'preventiva' | 'correctiva';
  localId: string;
  localNombre: string;
  areaNombre: string | null;
  estado: EstadoOrden;
  tecnicos: string[]; // nombres
  tecnicoIds: string[];
  /** Proveedor que hace la OT, si va uno (ADR 164). */
  proveedor: string | null;
  creadoEn: string;
  version: number;
  /** Plan preventivo del que salió (ADR 020). */
  planId?: string | null;
  iniciadaEn: string | null;
  finalizadaEn: string | null;
  /** De dónde salió: manual, programada o recorrida (ADR 114). */
  origen?: string;
}

/** Proveedor de la empresa (ADR 164). */
export interface DatosProveedor {
  nombre: string;
  telefono: string;
  notas: string | null;
  /** Áreas de gestión: las mismas especialidades que los técnicos. */
  especialidades: string[];
  /** Lo puede asignar quien asigna solo en sus locales (supervisor regional). */
  paraSupervisor: boolean;
  activo: boolean;
}
export interface Proveedor extends DatosProveedor {
  id: string;
  version: number;
}
/** Un proveedor que hace o hizo una OT; el actual tiene `hasta` en null. */
export interface ProveedorOrden {
  id: string;
  proveedorId: string;
  nombre: string;
  motivo: string | null;
  desde: string;
  hasta: string | null;
}

/** OT del almanaque (ADR 127): la OT con sus equipos (y su tipo) para filtrar sin abrirla. */
export interface OrdenAgenda extends OrdenResumen {
  equipos: Array<{ id: string; codigo: string; nombre: string; tipo: string | null }>;
}

export interface Orden extends OrdenResumen {
  equipos: Array<{ id: string; codigo: string; nombre: string }>;
  formularios: Array<{ id: string; nombre: string; version: number }>;
  asignados: Array<{ id: string; nombre: string; principal: boolean }>;
  validadaEn: string | null;
  /** Ticket del que salió la OT (si salió de uno). */
  ticketId?: string | null;
  /** Quién la creó (para eliminar una recorrida sin terminar, ADR 115). */
  creadoPor?: string | null;
  /** Si la asignó el sistema (ADR 029): a quién y por qué. */
  asignacionAutomatica?: AsignacionAutomatica | null;
}

export interface AsignacionAutomatica {
  usuarioId: string;
  cobertura: 'local' | 'toda' | 'fuera';
  turno: string | null;
  distanciaM: number | null;
  carga: number;
  en: string; // ISO
}

export type ConfigDespachoGuardada = ConfigDespacho & { version: number | null };

/** Plan de mantenimiento preventivo (ADR 020). Fechas AAAA-MM-DD y hora HH:MM de Argentina. */
export interface DatosPlan {
  titulo: string;
  descripcion: string | null;
  localId: string;
  equipoId: string | null;
  areaId: string | null;
  formularioId: string | null;
  /** ADR 108: las OT del plan salen asignadas a este técnico (opcional). */
  tecnicoId?: string | null;
  prioridad: PrioridadOrden;
  frecuencia: FrecuenciaPlan;
  cada: number;
  fechaInicio: string;
  hora: string;
  anticipacionDias: number;
  toleranciaDias: number;
  /** ADR 075: la próxima se calcula desde el día en que se hizo la anterior (una OT abierta a la vez). */
  desdeRealizada: boolean;
  activo: boolean;
}

export interface Plan extends DatosPlan {
  id: string;
  localNombre: string;
  equipoNombre: string | null;
  areaNombre: string | null;
  formularioNombre: string | null;
  tecnicoNombre?: string | null;
  proximaFecha: string;
  generadas: number;
  version: number;
}

/** Documento con vencimiento (ADR 022). Sin local ni equipo es de la empresa. Fechas AAAA-MM-DD. */
export interface DatosDocumento {
  nombre: string;
  categoria: CategoriaDocumento;
  localId: string | null;
  equipoId: string | null;
  /** De un vehículo (ADR 174): sin local ni equipo. */
  vehiculoId: string | null;
  numero: string | null;
  emitidoEn: string | null;
  venceEn: string | null;
  avisoDias: number;
  enlace: string | null;
  notas: string | null;
  activo: boolean;
}

export interface Documento extends DatosDocumento {
  id: string;
  localNombre: string | null;
  equipoNombre: string | null;
  vehiculoNombre: string | null;
  actualizadoEn: string;
  version: number;
}

/** Archivo guardado en Storage (ADR 038). Inmutable: uno nuevo es una versión nueva. */
export type EntidadArchivo = 'documento' | 'auditoria_item' | 'ticket' | 'orden' | 'solicitud' | EntidadConFoto;

/** Lo que lleva una foto opcional en su ficha (ADR 163). */
export type EntidadConFoto = 'articulo' | 'herramienta';

/** Lo que se puede borrar de verdad si nunca se usó (ADR 105). */
export type TipoEliminable = 'plan' | 'equipo' | 'articulo' | 'documento' | 'formulario';

export interface Archivo {
  id: string;
  nombre: string;
  tipoMime: string;
  tamano: number;
  sha256: string;
  subidoPorNombre: string | null;
  creadoEn: string;
}

/** Ya validado en el servidor: tipo real por contenido, tamaño y huella. */
export interface ArchivoNuevo {
  nombre: string;
  tipoMime: TipoArchivo;
  bytes: Uint8Array;
  sha256: string;
}

/** Video que el navegador ya subió directo a Storage (ADR 135): falta registrarlo en el pedido. */
export interface VideoSubido {
  ruta: string;
  nombre: string;
  tipoMime: TipoVideo;
  tamano: number;
  sha256: string;
}

/** Para mostrarlo: una URL firmada corta (Supabase) o el contenido (demo). */
export type ArchivoAbierto =
  | { tipo: 'url'; url: string }
  | { tipo: 'datos'; datos: Uint8Array; mime: string; nombre: string };

/** Marca del sistema (ADR 039): nombre y logo. El logo es una URL pública (o una ruta del panel en demo). */
/** Lo que muestra la verificación pública de una credencial (QR de la app, ADR 067). */
export interface CredencialVerificada {
  nombre: string;
  empresa: string;
  rol: string;
  vigente: boolean;
}

export interface Marca {
  nombre: string;
  logoUrl: string | null;
  version: number;
}

export interface DatosMarca {
  nombre: string;
  /** Logo nuevo ya validado (PNG, JPG o WEBP, hasta 1 MB). */
  logo: { tipoMime: 'image/png' | 'image/jpeg' | 'image/webp'; bytes: Uint8Array } | null;
  quitarLogo: boolean;
}

/** Dónde va una imagen de marca: el logo de una empresa o la imagen de un local (ADR 040). */
export type DestinoImagen =
  | { tipo: 'empresa'; empresaId: string }
  | { tipo: 'local'; empresaId: string; localId: string }
  /** Logo de una marca de locales (ADR 113): la marca es el texto de locales.marca. */
  | { tipo: 'marca_local'; empresaId: string; marca: string };

/** Una marca de locales con su logo (ADR 113). */
export interface MarcaLocal {
  nombre: string;
  logoUrl: string | null;
  /** Locales activos con esa marca. */
  locales: number;
}

/** Historial de cambios (ADR 042): una fila de public.auditoria, lista para mostrar. */
export interface CambioResumen {
  id: string;
  creadoEn: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE';
  tabla: string;
  registroId: string | null;
  actorId: string | null;
  actorNombre: string | null;
  /** usuario, sistema o agente (IA). */
  actorTipo: string;
  titulo: string;
  campos: string[];
  /** "Estado: Asignada → En curso; Prioridad: Media → Alta" (informe 16/12). */
  resumen: string;
}

/** Filtros especiales de persona en el historial: cambios automáticos y de personas que ya no están. */
export const ACTOR_SISTEMA = 'sistema';
export const ACTOR_BORRADAS = 'borradas';

export interface Cambio extends CambioResumen {
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
}

export interface FiltroHistorial {
  /** Día (AAAA-MM-DD, hora de Argentina) desde y hasta, incluidos. */
  desde: string;
  hasta: string;
  tabla: string | null;
  /** Una persona, ACTOR_SISTEMA o ACTOR_BORRADAS. */
  actorId: string | null;
  /** 1 = la más nueva (ADR 158). */
  pagina?: number;
}

/** Auditorías de herramientas (ADR 041). */
export type TipoAuditoria = 'inicial' | 'control';
export type EstadoRespuestaAuditoria = 'pendiente' | 'enviada' | 'revisada';
export const ESTADOS_HERR_AUDITADA = ['bien', 'danada', 'incompleta'] as const;
export type EstadoHerrAuditada = (typeof ESTADOS_HERR_AUDITADA)[number];
export const SITUACIONES_AUDITADA = ['la_tengo', 'perdida', 'prestada'] as const;
export type SituacionAuditada = (typeof SITUACIONES_AUDITADA)[number];

/** De una auditoría: 'mixta' si a unos técnicos les tocó la inicial y a otros el control (ADR 048). */
export type TipoAuditoriaGeneral = TipoAuditoria | 'mixta';

export interface AuditoriaResumen {
  id: string;
  tipo: TipoAuditoriaGeneral;
  mensaje: string | null;
  origen: 'manual' | 'programada';
  venceEn: string;
  creadoEn: string;
  creadoPorNombre: string | null;
  total: number;
  enviadas: number;
  revisadas: number;
}

export interface RespuestaAuditoriaResumen {
  id: string;
  auditoriaId: string;
  tipo: TipoAuditoria;
  mensaje: string | null;
  tecnicoId: string;
  tecnicoNombre: string;
  estado: EstadoRespuestaAuditoria;
  venceEn: string;
  enviadaEn: string | null;
  cantidadItems: number;
  /** Ítems que el pañol observó (para el técnico). */
  observados: number;
}

export interface ItemAuditoria {
  id: string;
  descripcion: string;
  esNueva: boolean;
  herramientaId: string | null;
  declaradaId: string | null;
  modalidad: TipoEntregaHerramienta | null;
  estado: EstadoHerrAuditada | null;
  situacion: SituacionAuditada | null;
  prestadaA: string | null;
  prestadaANombre: string | null;
  confirmacionPrestamo: 'pendiente' | 'confirmada' | 'rechazada' | null;
  fotoId: string | null;
  /** La última foto aceptada de esa herramienta, para compararla con la nueva. */
  fotoAnteriorId: string | null;
  respondidoEn: string | null;
  lat: number | null;
  lng: number | null;
  revision: 'aceptada' | 'observada' | null;
  notaRevision: string | null;
  version: number;
}

export interface RespuestaAuditoria extends RespuestaAuditoriaResumen {
  lat: number | null;
  lng: number | null;
  precisionM: number | null;
  revisadaEn: string | null;
  items: ItemAuditoria[];
}

export interface PrestamoPorConfirmar {
  itemId: string;
  descripcion: string;
  deNombre: string;
  fotoId: string | null;
  respondidoEn: string | null;
}

export interface DatosProgramaAuditoria {
  nombre: string;
  /** Vacío: todos los técnicos. */
  tecnicos: string[];
  porMes: number;
  horaDesde: number;
  horaHasta: number;
  plazoHoras: number;
  activo: boolean;
}

export interface ProgramaAuditoria extends DatosProgramaAuditoria {
  id: string;
  proximaEn: string | null;
  version: number;
}

export interface DatosItemAuditoria {
  estado: EstadoHerrAuditada;
  situacion: SituacionAuditada;
  prestadaA: string | null;
  fotoId: string | null;
  lat: number | null;
  lng: number | null;
}

/** Conformidad del encargado sobre una OT (ADR 023). Inmutable: una corrección es una firma nueva. */
export interface DatosConformidad {
  nombre: string;
  cargo: string | null;
  conforme: boolean;
  /** 1 a 5 estrellas, opcional. */
  calificacion: number | null;
  comentario: string | null;
  /** Trazos de la firma; null si firmó escribiendo el nombre. */
  firma: Trazos | null;
  firmaEscrita: boolean;
}

export interface Conformidad extends DatosConformidad {
  id: string;
  /** Con sesión propia; null si firmó en el celular del técnico. */
  firmanteUsuarioId: string | null;
  registradoPorNombre: string;
  estadoOt: EstadoOrden;
  horaServidor: string;
  hash: string;
}

/** Cierre que el técnico manda al finalizar desde la app (ADR 149). Inmutable. */
export interface CierreOrden {
  tecnicoNombre: string;
  fecha: string;
  comentario: string | null;
  firmaTecnico: Trazos;
  /** Si nadie del local firmó, por qué; null si firmó (la firma está en la conformidad). */
  motivoSinFirma: string | null;
  materiales: { descripcion: string; unidad: string; cantidad: number; deLoEntregado: boolean }[];
}

/** Lo mínimo de una OT para firmar su conformidad (el encargado no ve las OT completas). */
export interface OtParaConformidad {
  numero: number;
  titulo: string;
  estado: EstadoOrden;
  puedeFirmar: boolean;
}

/** Técnico y día de la OT de un pedido, como lo ve el encargado (ADR 125). */
export interface VisitaPedido {
  otNumero: number;
  estado: EstadoOrden;
  programadaPara: string | null;
  iniciadaEn: string | null;
  finalizadaEn: string | null;
  tecnicos: string[];
}

/** A quién le puede escribir el local por un pedido (ADR 157): el técnico en turno y el supervisor regional. */
export interface ContactoPedido {
  id: string;
  nombre: string;
  telefono: string;
  referente: boolean;
}

/** Cómo está hoy un técnico, visto desde el local (ADR 128). Nunca el motivo de una ausencia. */
export type EstadoTecnicoHoy =
  | 'en_este_local'
  | 'en_otro_local'
  | 'trabajando'
  | 'de_turno'
  | 'de_guardia'
  | 'franco'
  | 'no_disponible'
  | 'sin_turno';

/** Referente técnico (Supervisor regional) o técnico del local, para el portal (ADR 128). */
export interface TecnicoDelLocal {
  id: string;
  nombre: string;
  /** Del referente, siempre; de un técnico, solo mientras está en turno (ADR 157). */
  telefono: string | null;
  referente: boolean;
  especialidades: string[];
  estado: EstadoTecnicoHoy;
  /** Nombre de la ficha de hoy (Mañana, Noche...) y su horario, si trabaja o está de guardia. */
  turno: string | null;
  horario: string | null;
  /** Hora en que llegó a un local hoy. */
  desde: string | null;
}

/** OT del local en curso o programada para el próximo mes, para el portal (ADR 128). */
export interface VisitaProgramada {
  otId: string;
  otNumero: number;
  titulo: string;
  tipo: 'preventiva' | 'correctiva';
  estado: EstadoOrden;
  programadaPara: string | null;
  iniciadaEn: string | null;
  tecnicos: string[];
}

/** Navegador que recibe avisos (Web Push, ADR 125). */
export interface SuscripcionWeb {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export const CATEGORIAS_ARTICULO = ['repuesto', 'insumo', 'herramienta', 'epp', 'ropa', 'otro'] as const;
export type CategoriaArticulo = (typeof CATEGORIAS_ARTICULO)[number];
export const TIPOS_DEPOSITO = ['central', 'secundario', 'movil_tecnico'] as const;
export type TipoDeposito = (typeof TIPOS_DEPOSITO)[number];

/** Artículo del catálogo de stock (ADR 025). */
export interface DatosArticulo {
  codigo: string;
  nombre: string;
  categoria: CategoriaArticulo;
  unidad: string;
  marca: string | null;
  descripcion: string | null;
  stockMinimo: number;
  /** Cada cuántos días se repone la ropa o el EPP entregado (RF-STK-09); null si no vence. */
  reposicionDias: number | null;
  activo: boolean;
}

export interface Articulo extends DatosArticulo {
  id: string;
  /** Suma de todos los depósitos. */
  stockTotal: number;
  /** Foto de referencia, opcional (ADR 163). */
  fotoId: string | null;
  version: number;
}

export interface DatosDeposito {
  nombre: string;
  tipo: TipoDeposito;
  /** Solo en el depósito móvil (caja o camioneta del técnico). */
  tecnicoId: string | null;
  /** Dónde está: el sitio (ADR 107). El móvil no tiene. */
  sitioId: string | null;
  activo: boolean;
}

export interface Deposito extends DatosDeposito {
  id: string;
  tecnicoNombre: string | null;
  sitioNombre: string | null;
  version: number;
}

export interface SaldoStock {
  articuloId: string;
  depositoId: string;
  cantidad: number;
}

export type TipoMovimientoStock = 'ingreso' | 'egreso' | 'ajuste' | 'transferencia_salida' | 'transferencia_entrada';

/** Movimiento inmutable de stock. La cantidad lleva signo (+ entra, − sale). */
export interface MovimientoStock {
  id: string;
  grupoId: string;
  articuloId: string;
  articuloNombre: string;
  unidad: string;
  depositoId: string;
  depositoNombre: string;
  tipo: TipoMovimientoStock;
  cantidad: number;
  motivo: string | null;
  registradoPorNombre: string;
  creadoEn: string;
  /** OT en la que se usó (ADR 076). */
  otId: string | null;
  otNumero: number | null;
}

/** Repuestos usados en OTs, sumados por local y artículo (ADR 076). Cantidad en positivo. */
export interface RepuestoUsado {
  localId: string;
  localNombre: string;
  articuloId: string;
  articuloNombre: string;
  unidad: string;
  cantidad: number;
  ordenes: number;
}

/** Sitio de la gestión de mantenimiento: oficina, taller, depósito o pañol, con ubicación y radio (ADR 027). */
export interface DatosSitio {
  nombre: string;
  /** Uno o más: el pañol y el taller pueden estar en el mismo lugar. */
  tipos: TipoSitio[];
  direccion: string | null;
  lat: number;
  lng: number;
  radioM: number;
  activo: boolean;
}

export interface Sitio extends DatosSitio {
  id: string;
  version: number;
}

export type MotivoPosicion = 'seguimiento' | 'consulta' | 'accion';

/** Posición que mandó el celular de un técnico (evidencia inmutable). */
export interface PosicionTecnico {
  id: string;
  usuarioId: string;
  usuarioNombre: string;
  lat: number;
  lng: number;
  precisionM: number | null;
  origen: MotivoPosicion;
  simulada: boolean;
  sinConexion: boolean;
  registradaEn: string;
}

export interface DatosPosicion {
  lat: number;
  lng: number;
  precisionM: number | null;
  origen: MotivoPosicion;
  simulada: boolean;
}

export type ConfigSeguimientoGuardada = ConfigSeguimiento & { version: number | null };

export const ESTADOS_ENTREGA = ['pendiente', 'entregada', 'cancelada'] as const;
export type EstadoEntrega = (typeof ESTADOS_ENTREGA)[number];

/** Renglón de una entrega: un artículo del catálogo o una descripción libre (una herramienta, por ejemplo). */
export interface ItemEntrega {
  articuloId: string | null;
  descripcion: string | null;
  /** Aclaración, sobre todo si es un artículo del catálogo (ADR 167). */
  observaciones: string | null;
  categoria: CategoriaArticulo;
  cantidad: number;
}

export interface ItemEntregaVista extends ItemEntrega {
  nombre: string;
  codigo: string | null;
  unidad: string;
}

export interface DatosEntrega {
  tecnicoId: string;
  sitioId: string;
  nota: string | null;
  items: ItemEntrega[];
}

/** 'retiro': la retira en un sitio. 'en_mano': se la dan en el momento. En los dos casos el técnico firma en su app (ADR 083 y 159). */
export type ModoEntrega = 'retiro' | 'en_mano';

/** Entrega en mano: sin sitio; con control de stock, sale del depósito elegido. */
export interface DatosEntregaEnMano {
  tecnicoId: string;
  depositoId: string | null;
  nota: string | null;
  items: ItemEntrega[];
}

export interface EntregaResumen {
  id: string;
  numero: number;
  tecnicoId: string;
  tecnicoNombre: string;
  modo: ModoEntrega;
  sitioId: string | null;
  sitioNombre: string;
  estado: EstadoEntrega;
  /** Ya se la dieron: falta que el técnico la firme en su app (ADR 159). */
  esperaFirma: boolean;
  cantidadItems: number;
  avisadoCercaEn: string | null;
  creadoEn: string;
  creadoPorNombre: string;
}

export interface RecepcionEntrega {
  nombreRecibe: string;
  firma: Trazos | null;
  firmaEscrita: boolean;
  horaServidor: string;
  entregadoPorNombre: string;
  hash: string;
}

export interface Entrega extends EntregaResumen {
  nota: string | null;
  items: ItemEntregaVista[];
  entregadaEn: string | null;
  motivoCancelacion: string | null;
  recepcion: RecepcionEntrega | null;
  version: number;
}

export interface Notificacion {
  id: string;
  tipo: string;
  titulo: string;
  cuerpo: string | null;
  enlace: string | null;
  /** De qué es (la OT, el ticket…): para mostrar un solo aviso por hecho (ADR 182). */
  entidadId: string | null;
  leida: boolean;
  creadoEn: string;
}

/** Lo que se carga en "Registrar movimiento". Ajuste: `cantidad` es lo que se contó. */
export interface DatosMovimiento {
  tipo: 'ingreso' | 'egreso' | 'ajuste' | 'transferencia';
  articuloId: string;
  depositoId: string;
  cantidad: number;
  destinoId: string | null;
  motivo: string | null;
  /** Solo en egresos: la OT en la que se usa (ADR 076). */
  otId?: string | null;
}

/** Un remito o recuento con varios artículos (ADR 184): mismo tipo, depósito y motivo para todos. */
export interface DatosMovimientoVarios extends Omit<DatosMovimiento, 'articuloId' | 'cantidad'> {
  renglones: Array<{ articuloId: string; cantidad: number }>;
}

export type EstadoRespuesta = 'borrador' | 'enviada';

/** Respuesta de un formulario de la OT (ADR 019). */
export interface RespuestaFormulario {
  id: string;
  estado: EstadoRespuesta;
  valores: Valores;
  noConforme: boolean;
  camposNoConformes: string[];
  enviadaEn: string | null;
  enviadaPor: string | null;
  actualizadoEn: string;
  version: number;
}

/** Formulario incluido en una OT, con la versión fijada y su respuesta (si ya se empezó). */
/** Ticket creado desde una recorrida (ADR 114). */
export interface TicketRelevado {
  id: string;
  numero: number;
  titulo: string;
  estado: EstadoTicket;
  equipoNombre: string | null;
}

export interface FormularioOrden {
  /** id del vínculo OT–formulario (ot_formularios). */
  id: string;
  formularioId: string;
  nombre: string;
  versionNumero: number;
  definicion: DefinicionFormulario;
  respuesta: RespuestaFormulario | null;
}

export interface DatosRespuesta {
  valores: Valores;
  noConforme: boolean;
  camposNoConformes: string[];
}

export interface PasoHistorialOrden {
  id: string;
  fecha: string;
  de: EstadoOrden | null;
  a: EstadoOrden;
  motivo: string | null;
  por: string | null;
  /** Sello de ubicación de la app (ADR 060): dónde estaba el técnico al iniciar, pausar o finalizar. */
  ubicacion?: { lat: number; lng: number; precisionM: number | null; distanciaLocalM: number | null } | null;
  /** Hecho en la app sin señal (ADR 062): hora del celular; `fecha` es cuando llegó. */
  horaCelular?: string | null;
}

/** Más lejos que esto del local, el historial lo marca (ADR 060). */
export const LEJOS_DEL_LOCAL_M = 200;

/** Acción de la OT hecha en la app con sello de ubicación (ADR 060), para el control de visitas (ADR 071). */
export interface AccionConUbicacion {
  id: string;
  fecha: string;
  otId: string;
  otNumero: number;
  otTitulo: string;
  localNombre: string;
  estado: EstadoOrden;
  por: string | null;
  distanciaLocalM: number | null;
}

/** Marca de "llegué" o "me fui" del técnico en un local, hecha en la app (ADR 094). */
export interface MarcaVisita {
  id: string;
  /** Hora del celular al marcar. */
  fecha: string;
  tipo: 'llegada' | 'salida';
  localId: string;
  localNombre: string;
  usuarioId: string;
  tecnico: string;
  distanciaLocalM: number | null;
  /** Se marcó sin señal y llegó después. */
  sinConexion: boolean;
}

/** Pedido de ubicación en vivo hecho desde el panel al celular del técnico (ADR 095). */
export interface PedidoUbicacion {
  id: string;
  usuarioId: string;
  tecnico: string;
  pedidoPor: string;
  pedidoEn: string;
  /** enviado: salió el aviso al celular; sin_celular: no tiene la app con avisos en ningún celular. */
  pushEstado: 'enviado' | 'sin_celular';
  respondidoEn: string | null;
  lat: number | null;
  lng: number | null;
  precisionM: number | null;
}

export interface ComentarioOrden {
  id: string;
  fecha: string;
  texto: string;
  interno: boolean;
  por: string | null;
}

export interface Persona {
  id: string;
  nombre: string;
}

export const ESTADOS_TICKET = ['abierto', 'en_revision', 'convertido_en_ot', 'resuelto', 'cerrado', 'rechazado', 'unido'] as const;
export type EstadoTicket = (typeof ESTADOS_TICKET)[number];

/** Lo que carga el local al crear un ticket. `areaId` = especialidad que necesita. */
export interface DatosTicket {
  localId: string;
  equipoId: string | null;
  areaId: string | null;
  titulo: string;
  descripcion: string | null;
  urgencia: PrioridadOrden;
  /** ¿Necesita que vengan ya? (ADR 029). Sin dato: programada. */
  atencion?: Atencion;
  /** Lo que contó el local con el reporte guiado (ADR 131). No se edita después. */
  reporte?: ReporteLocal | null;
}

export interface TicketResumen extends DatosTicket {
  id: string;
  numero: number;
  localNombre: string;
  equipoNombre: string | null;
  areaNombre: string | null;
  estado: EstadoTicket;
  creadoEn: string;
  creadoPorNombre: string;
  otId: string | null;
  otNumero: number | null;
  /** Lo pidió un local o lo reportó un técnico (ADR 202). */
  tipo: TipoTicket;
  /** Qué hace falta, según el técnico que lo encontró; null si no lo reportó desde la app. */
  haceFalta: HaceFalta | null;
  /** La OT que estaba haciendo cuando lo encontró. */
  reportadoEnOtId: string | null;
  reportadoEnOtNumero: number | null;
}

export interface Ticket extends TicketResumen {
  creadoPor: string | null;
  motivo: string | null;
  unidoAId: string | null;
  unidoANumero: number | null;
  resueltoEn: string | null;
  version: number;
}

export interface MensajeTicket {
  id: string;
  autorNombre: string;
  autorTipo: 'usuario' | 'sistema' | 'agente_ia';
  texto: string;
  creadoEn: string;
}

/** Lo que propone la IA para un ticket (ADR 099). Una persona lo aplica o lo descarta. */
export interface DatosPropuestaIa {
  areaId: string | null;
  urgencia: PrioridadOrden | null;
  atencion: Atencion | null;
  tecnicoId: string | null;
  borrador: string | null;
  justificacion: string;
  modelo: string;
}

export interface PropuestaIa extends DatosPropuestaIa {
  id: string;
  ticketId: string;
  estado: 'pendiente' | 'aplicada' | 'descartada';
  areaNombre: string | null;
  tecnicoNombre: string | null;
  creadoEn: string;
  creadoPorNombre: string;
  resueltoEn: string | null;
}

/** Persona de la empresa con sus especialidades (áreas) y locales de trabajo (ADR 016). */
/** Cómo se sigue a un técnico (ADR 152). */
export interface SeguimientoTecnico {
  seguir24h: boolean;
  conTurnos: boolean;
}

export interface Tecnico extends Persona {
  especialidades: string[];
  locales: string[];
}

export const TIPOS_TURNO = ['trabajo', 'guardia_activa', 'guardia_pasiva', 'vacaciones', 'licencia', 'franco'] as const;
export type TipoTurno = (typeof TIPOS_TURNO)[number];

export interface DatosTurno {
  usuarioId: string;
  tipo: TipoTurno;
  /** ISO 8601 con zona. */
  inicio: string;
  fin: string;
  areaId: string | null;
  nota: string | null;
}

export interface Turno extends DatosTurno {
  id: string;
  usuarioNombre: string;
  areaNombre: string | null;
  version: number;
  /** Cargado desde la planilla del mes (ADR 092): la ficha y el día de la celda. */
  fichaId?: string | null;
  fecha?: string | null;
}

/** Lo que falta publicar de los turnos (ADR 147). */
export interface EstadoPublicacionTurnos {
  cambios: number;
  personas: number;
  ultima: string | null;
  ultimaPor: string | null;
}

/** Ficha de color de la planilla de turnos (ADR 092): un turno ("M 08 a 17") o una ausencia (Franco, Vacaciones...). */
export interface DatosFichaTurno {
  nombre: string;
  /** 1 a 5 letras: lo que se ve en la celda. */
  sigla: string;
  /** #rrggbb */
  color: string;
  tipo: TipoTurno;
  /** HH:MM; las dos nulas = todo el día. Si "hasta" ≤ "desde", termina al día siguiente. */
  horaDesde: string | null;
  horaHasta: string | null;
  activo: boolean;
}

export interface FichaTurno extends DatosFichaTurno {
  id: string;
  orden: number;
  version: number;
}

export type CodigoError = 'credenciales' | 'sin_permiso' | 'conflicto' | 'ultimo_admin' | 'validacion' | 'error';

/** Persona de la empresa (ADR 032). `ultimoIngreso` null: todavía no entró (invitación sin aceptar). */
export interface UsuarioEmpresa {
  membresiaId: string;
  usuarioId: string;
  nombre: string;
  apellido: string;
  email: string;
  rolId: string;
  rolNombre: string;
  locales: string[];
  activo: boolean;
  ultimoIngreso: string | null;
  version: number;
  /** Para entrar sin mail (ADR 093). */
  nombreUsuario?: string | null;
  telefono?: string | null;
  /** Quien mira la lista lo puede cambiar: tiene un rol menor que el suyo (ADR 116). */
  gestionable?: boolean;
  /** Técnicos a cargo (ADR 132): el supervisor ve sus OT y pedidos aunque trabajen en otros locales. */
  tecnicos?: string[];
}

/** Mail interno de quien no tiene mail (ADR 093): no se muestra. */
export const SIN_MAIL = '@sin-mail.invalid';

/** Datos del legajo que se cargan y guardan (ADR 093). Vacío = sin dato. Sin datos personales sensibles. */
export interface DatosLegajo {
  nombre: string;
  apellido: string;
  telefono: string;
  nombreUsuario: string;
  sector: string;
  vehiculo: string;
  talleRemera: string;
  tallePantalon: string;
  talleCalzado: string;
  talleCampera: string;
}

export interface Legajo extends DatosLegajo {
  usuarioId: string;
  /** Vacío si no tiene mail. */
  email: string;
  rol: string;
  activo: boolean;
  ultimoIngreso: string | null;
  especialidades: Array<{ id: string; nombre: string }>;
  fotoUrl: string | null;
  /** 0 = todavía no tenía legajo. */
  version: number;
}

export interface RolAsignable {
  id: string;
  nombre: string;
  usaLocales: boolean;
}

export interface InvitacionPendiente {
  id: string;
  email: string;
  nombre: string;
  rolNombre: string;
  creadoEn: string;
  version: number;
}

export interface DatosInvitacion {
  /** Vacío: sin mail (solo por WhatsApp). */
  email: string;
  nombre: string;
  apellido?: string;
  telefono?: string;
  nombreUsuario?: string;
  /** Por defecto, mail. "contrasena": la cuenta queda creada con la contraseña que se le pone (ADR 112). */
  canal?: 'mail' | 'whatsapp' | 'contrasena';
  /** Solo con canal "contrasena": entre 8 y 72 caracteres. */
  contrasena?: string;
  rolId: string;
  locales: string[];
}

export type Resultado<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { datos: T }))
  | { ok: false; codigo: CodigoError; mensaje: string };

/** Errores de todos los sistemas (ADR 064). */
export type EstadoErrorSistema = 'nuevo' | 'revisando' | 'resuelto' | 'ignorado';
export interface GrupoError {
  id: string;
  origen: OrigenError;
  mensaje: string;
  cantidad: number;
  primeraVez: string;
  ultimaVez: string;
  ultimaVersion: string | null;
  estado: EstadoErrorSistema;
  issueNumero: number | null;
  nota: string | null;
  version: number;
}
export interface CasoError {
  id: string;
  mensaje: string;
  pila: string | null;
  ruta: string | null;
  versionSistema: string | null;
  dispositivo: string | null;
  ocurridoEn: string;
}

/** Acceso a datos del panel. Implementaciones: Supabase (real) y demostración (desarrollo/pruebas). */
/** Qué OT traer. Todo lo que se indica se cumple a la vez. Fechas ISO, [desde, hasta). */
export interface FiltroOrdenes {
  estados?: readonly EstadoOrden[];
  tipo?: OrdenResumen['tipo'];
  localId?: string;
  equipoId?: string;
  planId?: string;
  creadasDesde?: string;
  creadasHasta?: string;
  programadasDesde?: string;
  programadasHasta?: string;
}

/** Qué tickets traer. Todo lo que se indica se cumple a la vez. Fechas ISO, [desde, hasta). */
export interface FiltroTickets {
  estados?: readonly EstadoTicket[];
  localId?: string;
  equipoId?: string;
  otId?: string;
  creadosDesde?: string;
  creadosHasta?: string;
}

export interface Repositorio {
  readonly modo: 'supabase' | 'demo';
  ingresar(email: string, contrasena: string): Promise<Resultado>;
  salir(): Promise<void>;
  sesion(): Promise<Sesion | null>;
  empresas(): Promise<EmpresaResumen[]>;
  /** Activa o no el control de stock de la empresa (Mi empresa, ADR 083). */
  guardarUsoStock(empresaId: string, usaStock: boolean): Promise<Resultado>;
  misPermisos(empresaId: string): Promise<PermisoAsignado[]>;
  roles(empresaId: string): Promise<RolConPermisos[]>;
  guardarPermisosRol(rolId: string, permisos: PermisoAsignado[], version: number): Promise<Resultado<{ version: number }>>;
  crearRol(empresaId: string, nombre: string, descripcion: string, copiarDe: string | null): Promise<Resultado>;
  locales(empresaId: string): Promise<Local[]>;
  /** Marcas de los locales activos, con su logo (ADR 113). */
  marcasLocales(empresaId: string): Promise<MarcaLocal[]>;
  local(empresaId: string, id: string): Promise<Local | null>;
  /** Crea (id = null) o modifica un local. Devuelve el id. */
  guardarLocal(empresaId: string, id: string | null, datos: DatosLocal, version: number | null): Promise<Resultado<{ id: string }>>;
  validarUbicacion(empresaId: string, id: string, version: number): Promise<Resultado>;
  areas(empresaId: string): Promise<Area[]>;
  crearArea(empresaId: string, nombre: string, color: string): Promise<Resultado<{ id: string }>>;
  guardarArea(empresaId: string, id: string, datos: DatosArea, version: number): Promise<Resultado>;
  /** Tipos de equipo de la empresa (ADR 111), activos y dados de baja, por nombre. */
  tiposEquipo(empresaId: string): Promise<TipoEquipo[]>;
  crearTipoEquipo(empresaId: string, nombre: string): Promise<Resultado<{ id: string }>>;
  /** Renombrar también renombra el tipo en sus equipos y formularios. */
  guardarTipoEquipo(empresaId: string, id: string, datos: { nombre: string; activo: boolean }, version: number): Promise<Resultado>;
  equipos(empresaId: string, localId?: string): Promise<Equipo[]>;
  equipo(empresaId: string, id: string): Promise<Equipo | null>;
  /** Crea (id = null) o modifica un equipo. Al modificar, el local no cambia (usar trasladarEquipo). */
  guardarEquipo(empresaId: string, id: string | null, datos: DatosEquipo, version: number | null): Promise<Resultado<{ id: string }>>;
  trasladarEquipo(empresaId: string, id: string, localDestino: string, motivo: string, version: number): Promise<Resultado>;
  traslados(empresaId: string, equipoId: string): Promise<Traslado[]>;
  /** Alta masiva desde una planilla: se guardan todas las filas o ninguna. */
  importarLocales(empresaId: string, filas: DatosLocal[]): Promise<Resultado<{ cantidad: number }>>;
  importarEquipos(empresaId: string, filas: DatosEquipo[]): Promise<Resultado<{ cantidad: number }>>;
  /** Alta de varios artículos de stock juntos (ADR 080): todo o nada. */
  importarArticulos(empresaId: string, filas: DatosArticulo[]): Promise<Resultado<{ cantidad: number }>>;
  /** Asigna una etiqueta ya impresa (código escaneado o escrito) o genera una nueva al azar (codigo = null). */
  asignarQrEquipo(empresaId: string, id: string, codigo: string | null, version: number): Promise<Resultado<{ version: number }>>;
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
  /** Pedir solo lo que se muestra (ADR 186): sin filtro trae toda la historia y es solo para exportar. */
  ordenes(empresaId: string, filtro?: FiltroOrdenes): Promise<OrdenResumen[]>;
  /** Cuándo se hizo la última recorrida de cada local (id del local → fecha), sin traer su historia (ADR 186). */
  ultimasRecorridas(empresaId: string): Promise<Record<string, string>>;
  /** Cuándo terminó su última OT cada técnico (id → fecha), sin traer su historia (ADR 186). */
  ultimasTerminadas(empresaId: string): Promise<Record<string, string>>;
  /**
   * Almanaque (ADR 127): OT programadas entre `desde` y `hasta` (ISO, cualquier estado), más las abiertas atrasadas
   * (programadas antes de `desde`) y las abiertas sin fecha. Con sus equipos. No trae toda la historia de la empresa.
   */
  ordenesAgenda(empresaId: string, desde: string, hasta: string): Promise<OrdenAgenda[]>;
  /** Planes preventivos que el usuario puede ver. */
  planes(empresaId: string): Promise<Plan[]>;
  plan(empresaId: string, id: string): Promise<Plan | null>;
  /** Crea (id null) o edita un plan. */
  guardarPlan(empresaId: string, id: string | null, datos: DatosPlan, version: number | null): Promise<Resultado<{ id: string }>>;
  /** Crea varios planes juntos (ADR 052): o se crean todos o ninguno. */
  crearPlanes(empresaId: string, lista: DatosPlan[]): Promise<Resultado<{ creados: number }>>;
  /** Dónde se usa un formulario (ADR 051): planes y OTs sin terminar que lo tienen. */
  usosFormulario(empresaId: string, formularioId: string): Promise<UsosFormulario>;
  /** Genera ahora las OT preventivas que caen dentro de la anticipación de cada plan activo. */
  generarPreventivas(empresaId: string): Promise<Resultado<{ creadas: number }>>;
  /** Documentos que el usuario puede ver (los de la empresa y los de sus locales). */
  documentos(empresaId: string, filtro?: { localId?: string; equipoId?: string; vehiculoId?: string }): Promise<Documento[]>;
  documento(empresaId: string, id: string): Promise<Documento | null>;
  /** Crea (id null) o edita un documento. Si tiene equipo, el local es el del equipo; si es de un vehículo, no lleva local. */
  guardarDocumento(
    empresaId: string,
    id: string | null,
    datos: DatosDocumento,
    version: number | null,
  ): Promise<Resultado<{ id: string }>>;
  /** Marca del sistema. Se puede leer sin sesión (pantalla de ingreso). */
  marca(): Promise<Marca>;
  /** Verifica el QR de la credencial de la app. Sin sesión; null si el código no existe. */
  verificarCredencial(codigo: string): Promise<CredencialVerificada | null>;
  /** Reporte de errores (ADR 064): lo puede mandar cualquiera; verlos y cambiarlos, solo el superadministrador. */
  reportarError(r: ReporteError): Promise<void>;
  gruposErrores(): Promise<GrupoError[]>;
  grupoError(id: string): Promise<{ grupo: GrupoError; casos: CasoError[] } | null>;
  cambiarEstadoError(id: string, d: { estado: EstadoErrorSistema; nota: string | null; issueNumero: number | null }, version: number): Promise<Resultado<{ version: number }>>;
  /** Solo el superadministrador. */
  guardarMarca(datos: DatosMarca, version: number): Promise<Resultado<{ version: number }>>;
  /** Logo de empresa o imagen de local. Sin imagen (null) la quita. */
  guardarImagen(destino: DestinoImagen, imagen: DatosMarca['logo']): Promise<Resultado<null>>;
  /** Solo demo: una imagen de marca guardada en memoria ("sistema", "empresa:id" o "local:id"). Con Supabase sale de Storage. */
  logoMarca(clave: string): Promise<{ datos: Uint8Array; mime: string } | null>;
  /** Archivos de una entidad, el más nuevo primero (solo los que el usuario puede ver). */
  archivos(empresaId: string, entidad: EntidadArchivo, entidadId: string): Promise<Archivo[]>;
  /** Sube el archivo y lo registra. Quién puede subir sale de la entidad. */
  subirArchivo(empresaId: string, entidad: EntidadArchivo, entidadId: string, archivo: ArchivoNuevo): Promise<Resultado<{ id: string }>>;
  abrirArchivo(empresaId: string, id: string): Promise<ArchivoAbierto | null>;
  /** Saca la foto de la ficha (ADR 163). La de la auditoría no se borra: solo deja de mostrarse. */
  quitarFoto(empresaId: string, entidad: EntidadConFoto, id: string): Promise<Resultado>;
  /**
   * Registra en un pedido un video corto que el navegador subió directo a Storage (ADR 135) y revisa que sea de verdad
   * un video del tipo y tamaño que dice; si no, lo saca.
   */
  registrarVideo(empresaId: string, ticketId: string, video: VideoSubido): Promise<Resultado<{ id: string }>>;
  /** Saca un archivo subido por error (ADR 105): documento, o ticket, OT o solicitud abiertos. */
  quitarArchivo(empresaId: string, id: string): Promise<Resultado>;
  /** Borra de verdad algo que nunca se usó (ADR 105). Si ya se usó, avisa que hay que darlo de baja. */
  eliminarSinUso(empresaId: string, tipo: TipoEliminable, id: string): Promise<Resultado>;
  /** Historial de cambios de la empresa (ADR 042): una página de POR_PAGINA_HISTORIAL (y uno más si hay otra página), el más nuevo primero. Pide auditoria.ver. */
  historial(empresaId: string, filtro: FiltroHistorial): Promise<CambioResumen[]>;
  cambio(empresaId: string, id: string): Promise<Cambio | null>;
  /** Auditorías de herramientas (ADR 041). Quien gestiona: todas; el técnico: las suyas. */
  /** Técnicos a los que se les puede mandar una auditoría o prestar una herramienta (cualquiera de la empresa los ve). */
  tecnicosAuditoria(empresaId: string): Promise<Persona[]>;
  auditorias(empresaId: string): Promise<AuditoriaResumen[]>;
  auditoria(empresaId: string, id: string): Promise<{ auditoria: AuditoriaResumen; respuestas: RespuestaAuditoriaResumen[] } | null>;
  misAuditorias(empresaId: string): Promise<RespuestaAuditoriaResumen[]>;
  respuestaAuditoria(empresaId: string, id: string): Promise<RespuestaAuditoria | null>;
  prestamosPorConfirmar(empresaId: string): Promise<PrestamoPorConfirmar[]>;
  crearAuditoria(empresaId: string, datos: { tecnicos: string[]; venceEn: string; mensaje: string | null }): Promise<Resultado<{ id: string }>>;
  agregarItemAuditoria(empresaId: string, respuestaId: string, descripcion: string, modalidad: TipoEntregaHerramienta): Promise<Resultado<{ id: string }>>;
  quitarItemAuditoria(empresaId: string, itemId: string): Promise<Resultado<null>>;
  responderItemAuditoria(empresaId: string, itemId: string, datos: DatosItemAuditoria, version: number): Promise<Resultado<null>>;
  enviarAuditoria(empresaId: string, respuestaId: string, ubicacion: { lat: number; lng: number; precision: number | null } | null): Promise<Resultado<null>>;
  confirmarPrestamoAuditoria(empresaId: string, itemId: string, laTengo: boolean): Promise<Resultado<null>>;
  revisarItemAuditoria(empresaId: string, itemId: string, resultado: 'aceptada' | 'observada', nota: string | null, version: number): Promise<Resultado<null>>;
  programasAuditoria(empresaId: string): Promise<ProgramaAuditoria[]>;
  guardarProgramaAuditoria(empresaId: string, id: string | null, datos: DatosProgramaAuditoria, version: number | null): Promise<Resultado<{ id: string }>>;
  /** Conformidades de la OT, la más nueva primero. */
  conformidades(empresaId: string, ordenId: string): Promise<Conformidad[]>;
  /** El último cierre del técnico (ADR 149), o null si la OT no se finalizó desde la app nueva. */
  cierreOrden(empresaId: string, ordenId: string): Promise<CierreOrden | null>;
  otParaConformidad(empresaId: string, ordenId: string): Promise<OtParaConformidad | null>;
  firmarConformidad(empresaId: string, ordenId: string, datos: DatosConformidad): Promise<Resultado<{ id: string }>>;
  /** Portal (ADR 125): técnico y día de la visita del pedido; null si no tiene OT (o está cancelada). */
  visitaDelPedido(empresaId: string, ticketId: string): Promise<VisitaPedido | null>;
  contactosDelPedido(empresaId: string, ticketId: string): Promise<ContactoPedido[]>;
  /** Referente y técnicos del local con cómo están hoy (ADR 128). Vacío si no ve el local. */
  tecnicosDelLocal(empresaId: string, localId: string): Promise<TecnicoDelLocal[]>;
  /** OT del local en curso o programadas para los próximos 31 días (ADR 128). */
  proximasVisitasLocal(empresaId: string, localId: string): Promise<VisitaProgramada[]>;
  /** Avisos al navegador del celular (ADR 125). La clave pública es null si no están preparados. */
  clavePublicaAvisosWeb(): Promise<string | null>;
  registrarSuscripcionWeb(empresaId: string, suscripcion: SuscripcionWeb): Promise<Resultado>;
  quitarSuscripcionWeb(endpoint: string): Promise<Resultado>;
  /** Stock (ADR 025): catálogo, depósitos, saldos y movimientos. */
  articulos(empresaId: string): Promise<Articulo[]>;
  articulo(empresaId: string, id: string): Promise<Articulo | null>;
  guardarArticulo(empresaId: string, id: string | null, datos: DatosArticulo, version: number | null): Promise<Resultado<{ id: string }>>;
  depositos(empresaId: string): Promise<Deposito[]>;
  guardarDeposito(empresaId: string, id: string | null, datos: DatosDeposito, version: number | null): Promise<Resultado<{ id: string }>>;
  saldosStock(empresaId: string): Promise<SaldoStock[]>;
  /** Los más nuevos primero (hasta 200). */
  movimientosStock(empresaId: string, filtro?: { articuloId?: string; otId?: string }): Promise<MovimientoStock[]>;
  /** Egresos con OT entre dos fechas ISO, por local y artículo (ADR 076). */
  repuestosUsados(empresaId: string, desdeIso: string, hastaIso: string): Promise<RepuestoUsado[]>;
  moverStock(empresaId: string, datos: DatosMovimiento): Promise<Resultado<{ grupoId: string | null }>>;
  /** Varios renglones de una vez, todo o nada (ADR 184). `hechos`: los que cambiaron algo. */
  moverStockVarios(empresaId: string, datos: DatosMovimientoVarios): Promise<Resultado<{ hechos: number }>>;
  /** Sitios de la gestión (ADR 027). */
  sitios(empresaId: string): Promise<Sitio[]>;
  guardarSitio(empresaId: string, id: string | null, datos: DatosSitio, version: number | null): Promise<Resultado<{ id: string }>>;
  /** Seguimiento GPS: configuración y posiciones (de más vieja a más nueva) entre dos instantes ISO. */
  configSeguimiento(empresaId: string): Promise<ConfigSeguimientoGuardada>;
  /** Despacho de OTs y tickets (ADR 029). */
  configDespacho(empresaId: string): Promise<ConfigDespachoGuardada>;
  guardarConfigDespacho(empresaId: string, datos: ConfigDespacho, version: number | null): Promise<Resultado>;
  guardarConfigSeguimiento(empresaId: string, datos: ConfigSeguimiento, version: number | null): Promise<Resultado>;
  posiciones(empresaId: string, desde: string, hasta: string, usuarioId?: string): Promise<PosicionTecnico[]>;
  /** Acciones de OT con sello de ubicación entre `desde` y `hasta` (ISO), para el control de visitas (ADR 071). */
  accionesConUbicacion(empresaId: string, desde: string, hasta: string): Promise<AccionConUbicacion[]>;
  /** Llegadas y salidas marcadas en la app entre `desde` y `hasta` (ISO), de más vieja a más nueva (ADR 094). */
  marcasVisita(empresaId: string, desde: string, hasta: string): Promise<MarcaVisita[]>;
  /** Informe diario de un técnico (ADR 144): sus OT, llegadas y tareas del día. null si no lo puede ver. */
  informeDiario(empresaId: string, usuarioId: string, fecha: string): Promise<InformeDiario | null>;
  /** Días con actividad del técnico entre dos fechas (AAAA-MM-DD, hasta 92 días), del más nuevo al más viejo. */
  informeDiarioDias(empresaId: string, usuarioId: string, desde: string, hasta: string): Promise<DiaConActividad[]>;
  /** Cuadrillas de un día y técnicos sin cuadrilla (ADR 154). null si no gestiona cuadrillas. */
  cuadrillasDelDia(empresaId: string, fecha: string): Promise<CuadrillasDelDia | null>;
  /** Arma una cuadrilla (de hoy o de un día que viene); si alguno está en otra ese día, sale de esa. */
  armarCuadrilla(empresaId: string, tecnicos: string[], fecha: string): Promise<Resultado>;
  /** Suma técnicos a una cuadrilla (los mueve si están en otra). */
  sumarACuadrilla(cuadrillaId: string, tecnicos: string[]): Promise<Resultado>;
  /** Saca a un técnico de su cuadrilla (id del integrante). Si queda uno solo, la cuadrilla termina. */
  sacarDeCuadrilla(integranteId: string): Promise<Resultado>;
  terminarCuadrilla(cuadrillaId: string): Promise<Resultado>;
  /** Dónde está cada técnico ahora (ADR 155). null si no puede verlo; el supervisor regional ve a sus técnicos a cargo. */
  cuadrillasEnVivo(empresaId: string): Promise<EnVivo | null>;
  /** Proveedores que la persona puede ver, por nombre: todos quien administra; los habilitados, el supervisor regional. */
  proveedores(empresaId: string): Promise<Proveedor[]>;
  guardarProveedor(empresaId: string, id: string | null, datos: DatosProveedor, version: number | null): Promise<Resultado<{ id: string }>>;
  /** El actual y los anteriores de la OT, el último primero. */
  proveedoresOrden(empresaId: string, ordenId: string): Promise<ProveedorOrden[]>;
  /** Asigna, cambia o (con null) quita el proveedor de la OT. */
  asignarProveedor(empresaId: string, ordenId: string, proveedorId: string | null, motivo: string | null, version: number): Promise<Resultado<{ version: number }>>;
  /** El proveedor terminó: la OT queda finalizada, para validar. */
  terminarProveedor(empresaId: string, ordenId: string, comentario: string, version: number): Promise<Resultado<{ version: number }>>;
  /** Todos los vehículos, activos o no, por nombre. */
  /** Vehículos (ADR 156): quién tiene cada uno, cómo lo recibió y qué le falta. Null sin permiso. */
  estadoVehiculos(empresaId: string): Promise<EstadoVehiculo[] | null>;
  historialVehiculo(empresaId: string, vehiculoId: string): Promise<HistorialVehiculo | null>;
  guardarVehiculo(empresaId: string, id: string | null, datos: DatosVehiculo, version: number | null): Promise<Resultado<{ id: string }>>;
  /** Le toca a esa persona (lo recibe cuando completa el control) o, con null, queda libre. */
  entregarVehiculo(empresaId: string, vehiculoId: string, usuarioId: string | null): Promise<Resultado>;
  /** Arrepentirse de una entrega que todavía no se recibió. */
  cancelarEntregaVehiculo(entregaId: string): Promise<Resultado>;
  quienTeniaVehiculo(empresaId: string, vehiculoId: string, fecha: string, hora: string | null): Promise<TeniaVehiculo[]>;
  reglasVehiculo(empresaId: string): Promise<ReglaVehiculo[]>;
  guardarReglaVehiculo(empresaId: string, id: string | null, datos: DatosRegla, version: number | null): Promise<Resultado>;
  crearEventoVehiculo(empresaId: string, vehiculoId: string, datos: { titulo: string; detalle: string | null; venceEl: string | null }): Promise<Resultado>;
  /** Hecho o cancelado. */
  cerrarEventoVehiculo(eventoId: string, hecho: boolean): Promise<Resultado>;
  guardarMultaVehiculo(empresaId: string, id: string | null, datos: DatosMulta, version: number | null): Promise<Resultado>;
  /** Pedidos de ubicación en vivo hechos desde `desde` (ISO), del más nuevo al más viejo (ADR 095). */
  pedidosUbicacion(empresaId: string, desde: string): Promise<PedidoUbicacion[]>;
  /** Le pide la ubicación al celular de una persona (solo en el horario de seguimiento). */
  pedirUbicacion(empresaId: string, usuarioId: string): Promise<Resultado<{ id: string; sinCelular: boolean; repetido: boolean }>>;
  /**
   * Guarda una posición del usuario actual (lo hace la app). `simularComo` solo existe en el modo demo,
   * para probar los avisos de cercanía sin celular.
   */
  registrarPosicion(
    empresaId: string,
    datos: DatosPosicion,
    simularComo?: string,
  ): Promise<Resultado<{ guardada: boolean; avisos: number; motivo?: string }>>;
  /** Entregas a técnicos (herramientas, insumos, EPP). */
  entregas(empresaId: string): Promise<EntregaResumen[]>;
  entrega(empresaId: string, id: string): Promise<Entrega | null>;
  guardarEntrega(empresaId: string, id: string | null, datos: DatosEntrega, version: number | null): Promise<Resultado<{ id: string }>>;
  cancelarEntrega(empresaId: string, id: string, motivo: string, version: number): Promise<Resultado>;
  /** Entrega en mano: avisa al técnico para que confirme y firme (ADR 083). */
  registrarEntregaEnMano(empresaId: string, datos: DatosEntregaEnMano): Promise<Resultado<{ id: string }>>;
  /** El técnico de la entrega confirma con su firma. */
  confirmarEntrega(empresaId: string, id: string, firma: Trazos): Promise<Resultado>;
  /** El técnico dice que no la recibió: se cancela y vuelve el stock. */
  rechazarEntrega(empresaId: string, id: string, motivo: string): Promise<Resultado>;
  /** Avisos del usuario actual, los más nuevos primero (hasta 100). `grupo`: solo para hacer o solo para saber (ADR 158). */
  notificaciones(empresaId: string, grupo?: GrupoLista): Promise<Notificacion[]>;
  /** Cuántos avisos sin leer tiene el usuario actual (la campanita de la barra; consulta liviana). */
  avisosSinLeer(empresaId: string): Promise<number>;
  /** Marca como leídas las indicadas (o todas si `ids` es null; con `grupo`, todas las de ese grupo). */
  leerNotificaciones(empresaId: string, ids: string[] | null, grupo?: GrupoLista): Promise<void>;
  /** Avisos que eligió recibir o no la persona actual (lo que no eligió usa el valor por defecto, ADR 030). */
  usuariosEmpresa(empresaId: string): Promise<UsuarioEmpresa[]>;
  solicitud(empresaId: string, id: string): Promise<Solicitud | null>;
  /** Lo que se pidió para una OT, en el orden en que se pidió (ADR 200). */
  pedidosDeOt(empresaId: string, otId: string): Promise<PedidoDeOt[]>;
  /** Si la persona actual puede aprobarla: quien la pidió no, salvo que no haya otra persona que apruebe (ADR 103). */
  puedoAprobarSolicitud(empresaId: string, id: string): Promise<boolean>;
  /** Artículos activos para pedir (no hace falta ver el stock). */
  catalogoSolicitudes(empresaId: string): Promise<ArticuloCatalogo[]>;
  crearSolicitud(empresaId: string, datos: DatosSolicitud): Promise<Resultado<{ id: string }>>;
  cambiarEstadoSolicitud(
    empresaId: string, id: string, accion: AccionSolicitud, comentario: string | null, version: number,
  ): Promise<Resultado<{ estado: EstadoSolicitud }>>;
  /** El pañol arma la entrega programada con los renglones (ADR 027). */
  prepararEntregaSolicitud(empresaId: string, id: string, datos: DatosPrepararSolicitud): Promise<Resultado<{ entregaId: string }>>;
  /** Solicitudes con algo para entregar o en camino (ADR 129); quien tiene entregas.registrar. */
  /** Pedidos y entregas sin pedido, abiertos o cerrados (ADR 169). */
  pedidos(empresaId: string, cerrados: boolean): Promise<Pedido[]>;
  /** Tipos de pedido y áreas (ADR 096): todos los ven; los cambia quien administra la configuración. */
  tiposSolicitud(empresaId: string): Promise<TipoSolicitud[]>;
  areasSolicitud(empresaId: string): Promise<AreaSolicitud[]>;
  guardarTipoSolicitud(empresaId: string, datos: DatosTipoSolicitud): Promise<Resultado<{ id: string }>>;
  guardarAreaSolicitud(empresaId: string, datos: DatosAreaSolicitud): Promise<Resultado<{ id: string }>>;
  /** El pañol entrega una herramienta disponible a quien es la solicitud (ADR 097). Con todas, queda entregada. */
  entregarHerramientaSolicitud(
    empresaId: string, id: string, datos: DatosHerramientaSolicitud,
  ): Promise<Resultado<{ estado: EstadoSolicitud }>>;
  /** Herramientas (ADR 036): el pañol ve todas; el técnico, las que tiene o tuvo. */
  herramientas(empresaId: string): Promise<HerramientaResumen[]>;
  herramienta(empresaId: string, id: string): Promise<Herramienta | null>;
  guardarHerramienta(empresaId: string, id: string | null, datos: DatosHerramienta, version: number | null): Promise<Resultado<{ id: string }>>;
  entregarHerramienta(empresaId: string, id: string, datos: DatosEntregaHerramienta): Promise<Resultado>;
  /** Registra cómo volvió. Si corresponde, al técnico le llega para firmarla en su app (ADR 160). */
  devolverHerramienta(empresaId: string, asignacionId: string, datos: DatosDevolucion): Promise<Resultado<{ estado: EstadoHerramienta }>>;
  /** Mostrador (ADR 184): varias herramientas a un técnico, todas o ninguna, con firma ahí o en su app. */
  entregarHerramientas(empresaId: string, datos: DatosEntregaMostrador): Promise<Resultado<{ cantidad: number }>>;
  /** Deshace una devolución mal registrada (ADR 184). Queda en el historial. */
  deshacerDevolucion(empresaId: string, asignacionId: string): Promise<Resultado>;
  extenderPrestamo(empresaId: string, asignacionId: string, vence: string, motivo: string | null): Promise<Resultado>;
  /** Contesta el pedido de más días del técnico (ADR 195): se los da o le avisa que no. */
  responderMasDias(empresaId: string, asignacionId: string, dar: boolean, comentario: string | null): Promise<Resultado>;
  cambiarEstadoHerramienta(empresaId: string, id: string, estado: EstadoHerramienta, comentario: string | null, version: number): Promise<Resultado>;
  /** Cambia dónde se guarda (solo si nadie la tiene). */
  moverHerramienta(empresaId: string, id: string, depositoId: string, comentario: string | null, version: number): Promise<Resultado>;
  /** Lo que tiene a cargo cada técnico (el técnico ve solo lo suyo). */
  aCargo(empresaId: string): Promise<ACargoTecnico[]>;
  /** Todas las empresas (solo superadministrador, ADR 034). */
  empresasGior(): Promise<EmpresaGior[]>;
  /** Crea la empresa y, si se indica, invita a su primer administrador. */
  altaEmpresa(
    datos: DatosEmpresa, administrador: { email: string; nombre: string } | null, urlBienvenida: string,
  ): Promise<Resultado<{ id: string; invitacion: 'agregado' | 'invitado' | 'sin_invitar'; aviso?: string }>>;
  /** Rol "Administrador" de la empresa (para invitar a quien la administra). */
  rolAdministrador(empresaId: string): Promise<string | null>;
  guardarEmpresa(id: string, datos: DatosEmpresa & { activo: boolean }, version: number): Promise<Resultado>;
  rolesAsignables(empresaId: string): Promise<RolAsignable[]>;
  invitacionesPendientes(empresaId: string): Promise<InvitacionPendiente[]>;
  /** Invita por mail (o suma a la empresa si ya tiene cuenta). `urlBienvenida`: adonde lleva el mail. */
  invitarUsuario(
    empresaId: string, datos: DatosInvitacion, urlBienvenida: string,
  ): Promise<Resultado<{ resultado: 'agregado' | 'invitado' | 'creado'; usuarioId: string | null; enlace?: string }>>;
  /** Pone una contraseña nueva a una persona de la empresa (ADR 112): mismos límites que el enlace para clave nueva. */
  ponerContrasena(empresaId: string, usuarioId: string, contrasena: string): Promise<Resultado>;
  reenviarInvitacion(empresaId: string, usuarioId: string, urlBienvenida: string, canal?: 'mail' | 'whatsapp'): Promise<Resultado<{ enlace?: string }>>;
  /** Cambia el mail de una persona (ADR 139). Vacío: queda sin mail y entra con su usuario. */
  cambiarMail(empresaId: string, usuarioId: string, email: string): Promise<Resultado>;
  /** Saca a una persona de la empresa (ADR 139): sin OT abiertas ni herramientas a cargo. El historial queda. */
  eliminarUsuario(empresaId: string, usuarioId: string): Promise<Resultado>;
  /** Legajo de una persona de la empresa (ADR 093): ella misma o quien ve usuarios. */
  legajo(empresaId: string, usuarioId: string): Promise<Legajo | null>;
  guardarLegajo(empresaId: string, usuarioId: string, datos: DatosLegajo, version: number): Promise<Resultado<{ version: number }>>;
  /** Foto JPG del legajo (la misma de "Mi perfil"). */
  guardarFotoLegajo(empresaId: string, usuarioId: string, foto: File): Promise<Resultado>;
  proponerNombreUsuario(nombre: string, apellido: string): Promise<string>;
  sectoresLegajo(empresaId: string): Promise<string[]>;
  cancelarInvitacion(empresaId: string, id: string, version: number): Promise<Resultado>;
  /** `tecnicos` sin pasar: no se tocan. Cada técnico nuevo arranca con los locales de la persona (ADR 132). */
  guardarMembresia(
    empresaId: string, membresiaId: string, datos: { rolId: string; locales: string[]; activo: boolean; tecnicos?: string[] }, version: number,
  ): Promise<Resultado<{ version: number }>>;
  /** Primera contraseña de quien llega por el mail de invitación (solo Supabase). */
  definirContrasena(accessToken: string, refreshToken: string, contrasena: string): Promise<Resultado>;
  /** La persona con sesión cambia su contraseña confirmando la actual (informe de prueba 15/12). */
  cambiarContrasena(actual: string, nueva: string): Promise<Resultado>;
  preferenciasAvisos(empresaId: string): Promise<Record<string, boolean>>;
  guardarPreferenciasAvisos(empresaId: string, valores: Record<string, boolean>): Promise<Resultado>;
  orden(empresaId: string, id: string): Promise<Orden | null>;
  /** Crea la OT con sus equipos (del mismo local) y formularios publicados, todo junto. */
  crearOrden(
    empresaId: string,
    localId: string,
    datos: DatosOrden,
    equipos: string[],
    formularios: string[],
  ): Promise<Resultado<{ id: string }>>;
  guardarOrden(empresaId: string, id: string, datos: DatosOrden, version: number): Promise<Resultado<{ version: number }>>;
  /** Reemplaza la lista de técnicos. nueva → asignada (o vuelve a nueva si queda vacía). */
  asignarTecnicos(
    empresaId: string,
    id: string,
    tecnicos: string[],
    principal: string | null,
    version: number,
  ): Promise<Resultado<{ version: number }>>;
  cambiarEstadoOrden(
    empresaId: string,
    id: string,
    estado: EstadoOrden,
    motivo: string | null,
    version: number,
  ): Promise<Resultado<{ version: number }>>;
  historialOrden(empresaId: string, id: string): Promise<PasoHistorialOrden[]>;
  /** Formularios de la OT con su definición y respuesta. */
  formulariosOrden(empresaId: string, ordenId: string): Promise<FormularioOrden[]>;
  /** Formularios publicados con uso "Local", para empezar una recorrida (ADR 114). */
  formulariosRecorrida(empresaId: string): Promise<Array<{ id: string; nombre: string }>>;
  /** Empieza una recorrida: OT en curso, a nombre de quien la inicia, con el formulario elegido (ADR 114). */
  iniciarRecorrida(empresaId: string, localId: string, formularioId: string): Promise<Resultado<{ id: string }>>;
  /** Quien empezó una recorrida sin terminar la elimina: queda cancelada (ADR 115). */
  eliminarRecorrida(empresaId: string, ordenId: string, version: number): Promise<Resultado>;
  /** Tickets que se crearon al enviar los formularios de la OT (tareas y equipos relevados, ADR 114). */
  ticketsRelevados(empresaId: string, ordenId: string): Promise<TicketRelevado[]>;
  /** Guarda (borrador) o envía la respuesta. `version`: null si todavía no hay respuesta. Técnico asignado, OT en curso. */
  guardarRespuesta(
    empresaId: string,
    otFormularioId: string,
    datos: DatosRespuesta,
    enviar: boolean,
    version: number | null,
  ): Promise<Resultado<{ version: number }>>;
  /** Personas que pueden ejecutar órdenes (para asignar). */
  tecnicos(empresaId: string): Promise<Persona[]>;
  /** Personas activas de la empresa (para turnos). Sin permisos de equipo, solo uno mismo. */
  personal(empresaId: string): Promise<Array<Persona & { esTecnico: boolean }>>;
  /** Técnicos con sus especialidades y locales (todos, o solo uno mismo según permisos). */
  tecnicosDetalle(empresaId: string): Promise<Tecnico[]>;
  /** Reemplaza especialidades y locales de un técnico. */
  guardarPerfilTecnico(empresaId: string, usuarioId: string, especialidades: string[], locales: string[]): Promise<Resultado>;
  /** Cómo se sigue a cada técnico (ADR 152): con el tilde de 24 horas y si tiene turnos publicados cerca. */
  seguimientoTecnicos(empresaId: string): Promise<Record<string, SeguimientoTecnico>>;
  /** El tilde "Seguir las 24 horas" (lo cambia quien configura el seguimiento). */
  guardarSeguimiento24h(empresaId: string, usuarioId: string, valor: boolean): Promise<Resultado>;
  /** Turnos que se cruzan con [desde, hasta). Con alcance propio, solo los de uno. */
  turnos(empresaId: string, desde: string, hasta: string, usuarioId?: string): Promise<Turno[]>;
  turno(empresaId: string, id: string): Promise<Turno | null>;
  /** Crea (id = null) o modifica un turno. */
  guardarTurno(empresaId: string, id: string | null, datos: DatosTurno, version: number | null): Promise<Resultado<{ id: string }>>;
  borrarTurno(empresaId: string, id: string): Promise<Resultado>;
  /** Fichas de la planilla de turnos (ADR 092), activas e inactivas. */
  fichasTurno(empresaId: string): Promise<FichaTurno[]>;
  guardarFichaTurno(empresaId: string, id: string | null, datos: DatosFichaTurno, version: number | null): Promise<Resultado<{ id: string }>>;
  /** Pone, cambia o (con fichaId nulo) borra la ficha de un técnico en un día (AAAA-MM-DD). */
  asignarFichaTurno(empresaId: string, usuarioId: string, fecha: string, fichaId: string | null): Promise<Resultado>;
  /** Publicar turnos (ADR 147): cuántos cambios del borrador faltan publicar y cuándo se publicó la última vez. */
  turnosPorPublicar(empresaId: string): Promise<EstadoPublicacionTurnos>;
  /** Publica el borrador: los técnicos ven sus turnos y, a quien le cambió algo, le llega un aviso. */
  publicarTurnos(empresaId: string): Promise<Resultado<{ cambios: number; personas: number }>>;
  /** Pedir solo lo que se muestra (ADR 186): sin filtro trae toda la historia y es solo para exportar. */
  tickets(empresaId: string, filtro?: FiltroTickets): Promise<TicketResumen[]>;
  ticket(empresaId: string, id: string): Promise<Ticket | null>;
  crearTicket(empresaId: string, datos: DatosTicket): Promise<Resultado<{ id: string }>>;
  /** Administración clasifica: especialidad, urgencia, título y descripción. */
  clasificarTicket(
    empresaId: string,
    id: string,
    datos: Pick<DatosTicket, 'areaId' | 'urgencia' | 'titulo' | 'descripcion' | 'atencion'>,
    version: number,
  ): Promise<Resultado>;
  cambiarEstadoTicket(
    empresaId: string,
    id: string,
    estado: EstadoTicket,
    motivo: string | null,
    version: number,
    unidoA?: string | null,
  ): Promise<Resultado>;
  /**
   * Minutos trabajados (en curso, sin las pausas) de cada OT terminada que se creó en [desde, hasta) (ADR 158).
   * Sale del historial de estados: vale también para las de antes.
   */
  trabajoDeOrdenes(empresaId: string, desde: string, hasta: string): Promise<Record<string, number>>;
  /** Suma formularios publicados a una OT que todavía no empezó (ADR 158). */
  agregarFormulariosOrden(empresaId: string, ordenId: string, formularioIds: string[]): Promise<Resultado>;
  convertirTicketEnOt(empresaId: string, id: string, version: number): Promise<Resultado<{ otId: string }>>;
  /**
   * Junta tickets del mismo local en una OT (ADR 118): nueva (`otId` null, con `titulo` opcional) o una que
   * todavía no empezó. Devuelve la OT.
   */
  sumarTicketsAOt(empresaId: string, ticketIds: string[], otId: string | null, titulo?: string | null): Promise<Resultado<{ otId: string }>>;
  mensajesTicket(empresaId: string, id: string): Promise<MensajeTicket[]>;
  enviarMensajeTicket(empresaId: string, id: string, texto: string): Promise<Resultado>;
  /** Sugerencias de la IA para un ticket, la más nueva primero (solo quien gestiona tickets). */
  propuestasIa(empresaId: string, ticketId: string): Promise<PropuestaIa[]>;
  registrarPropuestaIa(empresaId: string, ticketId: string, datos: DatosPropuestaIa): Promise<Resultado<{ id: string }>>;
  resolverPropuestaIa(empresaId: string, id: string, aplicada: boolean): Promise<Resultado>;
  preferencia(clave: string, empresaId: string | null): Promise<unknown>;
  guardarPreferencia(clave: string, valor: unknown, empresaId: string | null): Promise<void>;
}
