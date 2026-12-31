import { BLOQUE_DE_TONO, estado, type TonoEstado } from '@gior/ui';
import { fechaLatina, type Atencion, type CategoriaDocumento, type EstadoDocumento, type HaceFalta, type TipoSitio, type TipoTicket } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { EstadoHerrAuditada, EstadoRespuestaAuditoria, SituacionAuditada, TipoAuditoriaGeneral, EstadoDevolucion, EstadoHerramienta, TipoEntregaHerramienta, CategoriaArticulo, CategoriaSolicitud, EstadoSolicitud, EstadoEntrega, TipoDeposito, TipoMovimientoStock, EstadoEquipo, EstadoFormulario, UsoFormulario, EstadoOrden, EstadoUbicacion, EstadoTicket, PrioridadOrden, TipoTurno, EstadoTecnicoHoy } from '@/lib/datos/tipos';

/**
 * Estado = color + ícono + texto (doc 11): un solo lugar para que todas las pantallas coincidan. El color sale del
 * significado (`estado('espera', …)`, ADR 182): rojo urgente o vencido, amarillo espera o falta algo, azul nuevo o en
 * curso, verde terminado, gris informativo o cancelado. La tabla completa está en el doc 11 §3.3.
 */
const conBloque = (e: { tono: TonoEstado; texto: string }) => ({ ...e, bloque: BLOQUE_DE_TONO[e.tono] });
export const ESTADO_UBICACION: Record<EstadoUbicacion, { tono: TonoEstado; texto: string }> = {
  sin_ubicacion: estado('info', textos.estados.sinUbicacion),
  provisoria: estado('espera', textos.estados.provisoria),
  validada: estado('listo', textos.estados.validada),
};

export const ESTADO_EQUIPO: Record<EstadoEquipo, { tono: TonoEstado; texto: string }> = {
  operativo: estado('listo', textos.estados.operativo),
  con_falla: estado('espera', textos.estados.conFalla),
  fuera_de_servicio: estado('urgente', textos.estados.fueraDeServicio),
  de_baja: estado('info', textos.estados.deBaja),
};

/** Para qué se usa un formulario (ADR 051). */
export const TEXTO_USO: Record<UsoFormulario, string> = {
  general: textos.etiquetas.usoGeneral,
  equipo: textos.etiquetas.usoEquipo,
  local: textos.etiquetas.usoLocal,
};

export const ESTADO_FORMULARIO: Record<EstadoFormulario, { tono: TonoEstado; texto: string }> = {
  borrador: estado('info', textos.estados.borrador),
  publicado: estado('listo', textos.estados.publicado),
  archivado: estado('info', textos.estados.archivado),
};

export const ESTADO_ORDEN: Record<EstadoOrden, { tono: TonoEstado; texto: string }> = {
  nueva: estado('curso', textos.estados.nueva),
  asignada: estado('curso', textos.estados.asignada),
  en_curso: estado('curso', textos.estados.enCurso),
  pausada: estado('espera', textos.estados.pausada),
  finalizada: estado('listo', textos.estados.finalizada),
  validada: estado('listo', textos.estados.validada),
  devuelta: estado('espera', textos.estados.devuelta),
  cancelada: estado('info', textos.estados.cancelada),
};

export const PRIORIDAD_ORDEN: Record<PrioridadOrden, { tono: TonoEstado; texto: string }> = {
  baja: estado('info', textos.estados.baja),
  media: estado('info', textos.estados.media),
  alta: estado('espera', textos.estados.alta),
  urgente: estado('urgente', textos.estados.urgente),
};

/** Respuesta a "Mandar a la guardia" (ADR 158). Suelta, sin la pregunta al lado, va `textos.estados.inmediata`. */
export const ATENCION: Record<Atencion, { tono: TonoEstado; texto: string }> = {
  programada: estado('info', textos.estados.guardiaNo),
  inmediata: estado('urgente', textos.estados.guardiaSi),
};

/** OT-000001 */
export const codigoOrden = (numero: number) => `OT-${String(numero).padStart(6, '0')}`;

/** dd/mm/aaaa (día de Argentina), sin depender del idioma del navegador (ADR 082). */
export const fechaCorta = (iso: string | null) => fechaLatina(iso);

/** Tipo de turno: texto, tono de la insignia y clases del bloque en la grilla semanal (borde de color + fondo suave). */
export const TIPO_TURNO: Record<TipoTurno, { tono: TonoEstado; texto: string; bloque: string }> = {
  // Una guardia no es un error (ADR 182): activa en amarillo (atento a que lo llamen), pasiva en gris.
  trabajo: conBloque(estado('curso', textos.estados.trabajo)),
  guardia_activa: conBloque(estado('espera', textos.estados.guardiaActiva)),
  guardia_pasiva: conBloque(estado('info', textos.estados.guardiaPasiva)),
  vacaciones: conBloque(estado('info', textos.estados.vacaciones)),
  licencia: conBloque(estado('info', textos.estados.licencia)),
  franco: { ...estado('info', textos.estados.franco), bloque: 'border-l-borde-campo bg-superficie' },
};

export const ESTADO_TICKET: Record<EstadoTicket, { tono: TonoEstado; texto: string }> = {
  abierto: estado('curso', textos.estados.abierto),
  en_revision: estado('curso', textos.estados.enRevision),
  convertido_en_ot: estado('curso', textos.estados.conOt),
  resuelto: estado('listo', textos.estados.resuelto),
  cerrado: estado('listo', textos.estados.cerrado),
  rechazado: estado('urgente', textos.estados.rechazado),
  unido: estado('info', textos.estados.unido),
};

/** De quién es el ticket (ADR 202). */
export const TIPO_TICKET: Record<TipoTicket, string> = {
  local: textos.problemas.tipoLocal,
  tecnico: textos.problemas.tipoTecnico,
};

/** Qué hace falta, según el técnico que encontró el problema (ADR 202). */
export const HACE_FALTA_TEXTO: Record<HaceFalta, string> = {
  otro_tecnico: textos.problemas.hace_otro_tecnico,
  proveedor: textos.problemas.hace_proveedor,
  repuesto: textos.problemas.hace_repuesto,
  coordinador: textos.problemas.hace_coordinador,
};

/** TK-000001 */
export const codigoTicket = (numero: number) => `TK-${String(numero).padStart(6, '0')}`;

export const ESTADO_DOCUMENTO: Record<EstadoDocumento, { tono: TonoEstado; texto: string }> = {
  vencido: estado('urgente', textos.estados.documentoVencido),
  por_vencer: estado('espera', textos.estados.porVencer),
  vigente: estado('listo', textos.estados.vigente),
  sin_vencimiento: estado('info', textos.estados.sinVencimiento),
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
  pendiente: estado('espera', textos.estados.entregaPendiente),
  entregada: estado('listo', textos.estados.entregada),
  cancelada: estado('info', textos.estados.cancelada),
};

/** Estado a la vista: lo que ya se dio y falta que el técnico firme está "Por confirmar" (ADR 083 y 159). */
export function estadoDeEntrega(x: { estado: EstadoEntrega; esperaFirma: boolean }): { tono: TonoEstado; texto: string } {
  return x.esperaFirma ? estado('espera', textos.estados.porConfirmar) : ESTADO_ENTREGA[x.estado];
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
  nueva: estado('curso', textos.estados.nueva),
  en_panol: estado('curso', textos.estados.enPanol),
  en_compras: estado('curso', textos.estados.enCompras),
  para_retirar: estado('espera', textos.estados.paraRetirar),
  entregada: estado('listo', textos.estados.entregada),
  rechazada: estado('urgente', textos.estados.solRechazada),
  cancelada: estado('info', textos.estados.cancelada),
};

export const codigoSolicitud = (numero: number) => `SOL-${String(numero).padStart(6, '0')}`;

/** Herramientas (ADR 036). */
export const ESTADO_HERRAMIENTA: Record<EstadoHerramienta, { tono: TonoEstado; texto: string }> = {
  disponible: estado('listo', textos.estados.herrDisponible),
  asignada: estado('curso', textos.estados.asignada),
  prestada: estado('curso', textos.estados.prestada),
  en_reparacion: estado('espera', textos.estados.enReparacion),
  baja: estado('info', textos.estados.deBaja),
  extraviada: estado('urgente', textos.estados.extraviada),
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
  pendiente: estado('espera', textos.estados.audPendiente),
  enviada: estado('curso', textos.estados.audEnviada),
  revisada: estado('listo', textos.estados.audRevisada),
};

export const TIPO_AUDITORIA: Record<TipoAuditoriaGeneral, string> = {
  inicial: textos.estados.audInicial,
  control: textos.estados.audControl,
  mixta: textos.estados.audMixta,
};

export const ESTADO_HERR_AUDITADA: Record<EstadoHerrAuditada, { tono: TonoEstado; texto: string }> = {
  bien: estado('listo', textos.estados.herrBien),
  danada: estado('urgente', textos.estados.herrDanada),
  incompleta: estado('espera', textos.estados.herrIncompleta),
};

export const SITUACION_AUDITADA: Record<SituacionAuditada, { tono: TonoEstado; texto: string }> = {
  la_tengo: estado('listo', textos.estados.laTengo),
  perdida: estado('urgente', textos.estados.laPerdi),
  prestada: estado('curso', textos.estados.laPreste),
};

export const CONFIRMACION_PRESTAMO: Record<'pendiente' | 'confirmada' | 'rechazada', { tono: TonoEstado; texto: string }> = {
  pendiente: estado('espera', textos.estados.prestamoSinConfirmar),
  confirmada: estado('listo', textos.estados.prestamoConfirmado),
  rechazada: estado('urgente', textos.estados.prestamoRechazado),
};

/** Cómo está hoy un técnico, visto desde el local (ADR 128). */
export const ESTADO_TECNICO_HOY: Record<EstadoTecnicoHoy, { tono: TonoEstado; texto: string }> = {
  en_este_local: estado('listo', textos.estados.tecEnTuLocal),
  en_otro_local: estado('curso', textos.estados.tecEnOtroLocal),
  trabajando: estado('curso', textos.estados.tecTrabajando),
  de_turno: estado('listo', textos.estados.tecDisponible),
  de_guardia: estado('espera', textos.estados.tecDeGuardia),
  franco: estado('info', textos.estados.tecFranco),
  no_disponible: estado('info', textos.estados.tecNoDisponible),
  sin_turno: estado('info', textos.estados.tecSinTurno),
};
