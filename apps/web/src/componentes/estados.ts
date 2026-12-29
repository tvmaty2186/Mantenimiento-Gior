import type { TonoEstado } from '@gior/ui';
import { fechaLatina, type Atencion, type CategoriaDocumento, type EstadoDocumento, type TipoSitio } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { EstadoHerrAuditada, EstadoRespuestaAuditoria, SituacionAuditada, TipoAuditoriaGeneral, EstadoDevolucion, EstadoHerramienta, TipoEntregaHerramienta, CategoriaArticulo, CategoriaSolicitud, EstadoSolicitud, EstadoEntrega, TipoDeposito, TipoMovimientoStock, EstadoEquipo, EstadoFormulario, UsoFormulario, EstadoOrden, EstadoUbicacion, EstadoTicket, PrioridadOrden, TipoTurno, EstadoTecnicoHoy } from '@/lib/datos/tipos';

/** Estado = color + ícono + texto (doc 11): un solo lugar para que todas las pantallas coincidan. */
export const ESTADO_UBICACION: Record<EstadoUbicacion, { tono: TonoEstado; texto: string }> = {
  sin_ubicacion: { tono: 'neutro', texto: textos.estados.sinUbicacion },
  provisoria: { tono: 'alerta', texto: textos.estados.provisoria },
  validada: { tono: 'exito', texto: textos.estados.validada },
};

export const ESTADO_EQUIPO: Record<EstadoEquipo, { tono: TonoEstado; texto: string }> = {
  operativo: { tono: 'exito', texto: textos.estados.operativo },
  con_falla: { tono: 'alerta', texto: textos.estados.conFalla },
  fuera_de_servicio: { tono: 'peligro', texto: textos.estados.fueraDeServicio },
  de_baja: { tono: 'neutro', texto: textos.estados.deBaja },
};

/** Para qué se usa un formulario (ADR 051). */
export const TEXTO_USO: Record<UsoFormulario, string> = {
  general: textos.etiquetas.usoGeneral,
  equipo: textos.etiquetas.usoEquipo,
  local: textos.etiquetas.usoLocal,
};

export const ESTADO_FORMULARIO: Record<EstadoFormulario, { tono: TonoEstado; texto: string }> = {
  borrador: { tono: 'neutro', texto: textos.estados.borrador },
  publicado: { tono: 'exito', texto: textos.estados.publicado },
  archivado: { tono: 'alerta', texto: textos.estados.archivado },
};

export const ESTADO_ORDEN: Record<EstadoOrden, { tono: TonoEstado; texto: string }> = {
  nueva: { tono: 'info', texto: textos.estados.nueva },
  asignada: { tono: 'info', texto: textos.estados.asignada },
  en_curso: { tono: 'alerta', texto: textos.estados.enCurso },
  pausada: { tono: 'alerta', texto: textos.estados.pausada },
  finalizada: { tono: 'exito', texto: textos.estados.finalizada },
  validada: { tono: 'exito', texto: textos.estados.validada },
  devuelta: { tono: 'peligro', texto: textos.estados.devuelta },
  cancelada: { tono: 'neutro', texto: textos.estados.cancelada },
};

export const PRIORIDAD_ORDEN: Record<PrioridadOrden, { tono: TonoEstado; texto: string }> = {
  baja: { tono: 'neutro', texto: textos.estados.baja },
  media: { tono: 'info', texto: textos.estados.media },
  alta: { tono: 'alerta', texto: textos.estados.alta },
  urgente: { tono: 'peligro', texto: textos.estados.urgente },
};

/** Respuesta a "Mandar a la guardia" (ADR 158). Suelta, sin la pregunta al lado, va `textos.estados.inmediata`. */
export const ATENCION: Record<Atencion, { tono: TonoEstado; texto: string }> = {
  programada: { tono: 'neutro', texto: textos.estados.guardiaNo },
  inmediata: { tono: 'peligro', texto: textos.estados.guardiaSi },
};

/** OT-000001 */
export const codigoOrden = (numero: number) => `OT-${String(numero).padStart(6, '0')}`;

/** dd/mm/aaaa (día de Argentina), sin depender del idioma del navegador (ADR 082). */
export const fechaCorta = (iso: string | null) => fechaLatina(iso);

/** Tipo de turno: texto, tono de la insignia y clases del bloque en la grilla semanal (borde de color + fondo suave). */
export const TIPO_TURNO: Record<TipoTurno, { tono: TonoEstado; texto: string; bloque: string }> = {
  trabajo: { tono: 'info', texto: textos.estados.trabajo, bloque: 'border-l-info bg-info-suave' },
  guardia_activa: { tono: 'peligro', texto: textos.estados.guardiaActiva, bloque: 'border-l-peligro bg-peligro-suave' },
  guardia_pasiva: { tono: 'alerta', texto: textos.estados.guardiaPasiva, bloque: 'border-l-alerta bg-alerta-suave' },
  vacaciones: { tono: 'exito', texto: textos.estados.vacaciones, bloque: 'border-l-exito bg-exito-suave' },
  licencia: { tono: 'neutro', texto: textos.estados.licencia, bloque: 'border-l-neutro bg-neutro-suave' },
  franco: { tono: 'neutro', texto: textos.estados.franco, bloque: 'border-l-borde-campo bg-superficie' },
};

export const ESTADO_TICKET: Record<EstadoTicket, { tono: TonoEstado; texto: string }> = {
  abierto: { tono: 'info', texto: textos.estados.abierto },
  en_revision: { tono: 'alerta', texto: textos.estados.enRevision },
  convertido_en_ot: { tono: 'info', texto: textos.estados.conOt },
  resuelto: { tono: 'exito', texto: textos.estados.resuelto },
  cerrado: { tono: 'neutro', texto: textos.estados.cerrado },
  rechazado: { tono: 'peligro', texto: textos.estados.rechazado },
  unido: { tono: 'neutro', texto: textos.estados.unido },
};

/** TK-000001 */
export const codigoTicket = (numero: number) => `TK-${String(numero).padStart(6, '0')}`;

export const ESTADO_DOCUMENTO: Record<EstadoDocumento, { tono: TonoEstado; texto: string }> = {
  vencido: { tono: 'peligro', texto: textos.estados.documentoVencido },
  por_vencer: { tono: 'alerta', texto: textos.estados.porVencer },
  vigente: { tono: 'exito', texto: textos.estados.vigente },
  sin_vencimiento: { tono: 'neutro', texto: textos.estados.sinVencimiento },
};

/** De qué es un documento: del vehículo, del equipo y su local, del local o de toda la empresa. */
export const deQueEsDocumento = (d: { vehiculoNombre: string | null; equipoNombre: string | null; localNombre: string | null }) =>
  d.vehiculoNombre ?? ([d.equipoNombre, d.localNombre].filter(Boolean).join(' · ') || textos.etiquetas.todaLaEmpresa);

export const CATEGORIA_DOCUMENTO: Record<CategoriaDocumento, string> = {
  habilitacion: 'Habilitación',
  certificado: 'Certificado',
  seguro: 'Seguro',
  contrato: 'Contrato',
  manual: 'Manual',
  garantia: 'Garantía',
  plano: 'Plano',
  otro: 'Otro',
  cedula_verde: 'Cédula verde',
  cedula_azul: 'Cédula azul',
  vtv: 'VTV',
  patente: 'Patente',
  titulo: 'Título del vehículo',
};

export const CATEGORIA_ARTICULO: Record<CategoriaArticulo, string> = {
  repuesto: 'Repuesto',
  insumo: 'Insumo',
  herramienta: 'Herramienta',
  epp: 'EPP',
  ropa: 'Ropa de trabajo',
  otro: 'Otro',
};

export const TIPO_DEPOSITO: Record<TipoDeposito, string> = {
  central: 'Central',
  secundario: 'Secundario',
  movil_tecnico: 'Móvil del técnico',
};

export const TIPO_MOVIMIENTO: Record<TipoMovimientoStock, string> = {
  ingreso: 'Ingreso',
  egreso: 'Egreso',
  ajuste: 'Ajuste',
  transferencia_salida: 'Transferencia (sale)',
  transferencia_entrada: 'Transferencia (entra)',
};

/** Estado del stock de un artículo frente a su mínimo. */
export function estadoStock(total: number, minimo: number): { tono: TonoEstado; texto: string } {
  // En negativo: se entregó algo que no estaba cargado (ADR 169).
  if (total < 0) return { tono: 'peligro', texto: textos.estados.faltaIngreso };
  if (total <= 0) return { tono: 'peligro', texto: textos.estados.sinStock };
  if (total < minimo) return { tono: 'alerta', texto: textos.estados.bajoMinimo };
  return { tono: 'exito', texto: textos.estados.conStock };
}

/** Cantidad con coma decimal y la unidad (ej.: "5,5 m"). */
export const cantidadConUnidad = (n: number, unidad: string) => `${n.toLocaleString('es-AR', { maximumFractionDigits: 2 })} ${unidad}`;

export const TIPO_SITIO: Record<TipoSitio, string> = {
  oficina: 'Oficina',
  taller: 'Taller',
  deposito: 'Depósito',
  panol: 'Pañol',
  otro: 'Otro',
};

export const ESTADO_ENTREGA: Record<EstadoEntrega, { tono: TonoEstado; texto: string }> = {
  pendiente: { tono: 'alerta', texto: textos.estados.entregaPendiente },
  entregada: { tono: 'exito', texto: textos.estados.entregada },
  cancelada: { tono: 'neutro', texto: textos.estados.cancelada },
};

/** Estado a la vista: lo que ya se dio y falta que el técnico firme está "Por confirmar" (ADR 083 y 159). */
export function estadoDeEntrega(x: { estado: EstadoEntrega; esperaFirma: boolean }): { tono: TonoEstado; texto: string } {
  return x.esperaFirma ? { tono: 'info', texto: textos.estados.porConfirmar } : ESTADO_ENTREGA[x.estado];
}

export const codigoEntrega = (numero: number) => `ENT-${String(numero).padStart(6, '0')}`;

/** Solicitudes (ADR 035). */
export const CATEGORIA_SOLICITUD: Record<CategoriaSolicitud, string> = {
  ropa: 'Ropa de trabajo',
  epp: 'EPP',
  herramienta: 'Herramienta',
  repuesto: 'Repuesto',
  insumo: 'Insumo',
  compra: 'Compra',
};

export const ESTADO_SOLICITUD: Record<EstadoSolicitud, { tono: TonoEstado; texto: string }> = {
  nueva: { tono: 'info', texto: textos.estados.nueva },
  en_panol: { tono: 'alerta', texto: textos.estados.enPanol },
  en_compras: { tono: 'alerta', texto: textos.estados.enCompras },
  para_retirar: { tono: 'info', texto: textos.estados.paraRetirar },
  entregada: { tono: 'exito', texto: textos.estados.entregada },
  rechazada: { tono: 'peligro', texto: textos.estados.solRechazada },
  cancelada: { tono: 'neutro', texto: textos.estados.cancelada },
};

export const codigoSolicitud = (numero: number) => `SOL-${String(numero).padStart(6, '0')}`;

/** Herramientas (ADR 036). */
export const ESTADO_HERRAMIENTA: Record<EstadoHerramienta, { tono: TonoEstado; texto: string }> = {
  disponible: { tono: 'exito', texto: textos.estados.herrDisponible },
  asignada: { tono: 'info', texto: textos.estados.asignada },
  prestada: { tono: 'info', texto: textos.estados.prestada },
  en_reparacion: { tono: 'alerta', texto: textos.estados.enReparacion },
  baja: { tono: 'neutro', texto: textos.estados.deBaja },
  extraviada: { tono: 'peligro', texto: textos.estados.extraviada },
};


export const TIPO_ENTREGA_HERRAMIENTA: Record<TipoEntregaHerramienta, string> = {
  prestamo: 'Préstamo',
  asignacion: 'Asignación',
};

export const ESTADO_DEVOLUCION: Record<EstadoDevolucion, string> = {
  ok: 'Volvió bien',
  danada: 'Dañada',
  incompleta: 'Incompleta',
  no_devuelta: 'No la devolvió',
};

/** Auditorías de herramientas (ADR 041). */
export const ESTADO_RESPUESTA_AUDITORIA: Record<EstadoRespuestaAuditoria, { tono: TonoEstado; texto: string }> = {
  pendiente: { tono: 'info', texto: textos.estados.audPendiente },
  enviada: { tono: 'alerta', texto: textos.estados.audEnviada },
  revisada: { tono: 'exito', texto: textos.estados.audRevisada },
};

export const TIPO_AUDITORIA: Record<TipoAuditoriaGeneral, string> = {
  inicial: textos.estados.audInicial,
  control: textos.estados.audControl,
  mixta: textos.estados.audMixta,
};

export const ESTADO_HERR_AUDITADA: Record<EstadoHerrAuditada, { tono: TonoEstado; texto: string }> = {
  bien: { tono: 'exito', texto: textos.estados.herrBien },
  danada: { tono: 'peligro', texto: textos.estados.herrDanada },
  incompleta: { tono: 'alerta', texto: textos.estados.herrIncompleta },
};

export const SITUACION_AUDITADA: Record<SituacionAuditada, { tono: TonoEstado; texto: string }> = {
  la_tengo: { tono: 'exito', texto: textos.estados.laTengo },
  perdida: { tono: 'peligro', texto: textos.estados.laPerdi },
  prestada: { tono: 'info', texto: textos.estados.laPreste },
};

export const CONFIRMACION_PRESTAMO: Record<'pendiente' | 'confirmada' | 'rechazada', { tono: TonoEstado; texto: string }> = {
  pendiente: { tono: 'alerta', texto: textos.estados.prestamoSinConfirmar },
  confirmada: { tono: 'exito', texto: textos.estados.prestamoConfirmado },
  rechazada: { tono: 'peligro', texto: textos.estados.prestamoRechazado },
};

/** Cómo está hoy un técnico, visto desde el local (ADR 128). */
export const ESTADO_TECNICO_HOY: Record<EstadoTecnicoHoy, { tono: TonoEstado; texto: string }> = {
  en_este_local: { tono: 'exito', texto: textos.estados.tecEnTuLocal },
  en_otro_local: { tono: 'info', texto: textos.estados.tecEnOtroLocal },
  trabajando: { tono: 'info', texto: textos.estados.tecTrabajando },
  de_turno: { tono: 'exito', texto: textos.estados.tecDisponible },
  de_guardia: { tono: 'alerta', texto: textos.estados.tecDeGuardia },
  franco: { tono: 'neutro', texto: textos.estados.tecFranco },
  no_disponible: { tono: 'neutro', texto: textos.estados.tecNoDisponible },
  sin_turno: { tono: 'neutro', texto: textos.estados.tecSinTurno },
};
