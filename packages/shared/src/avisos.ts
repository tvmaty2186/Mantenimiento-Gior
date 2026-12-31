/**
 * Catálogo de avisos (ADR 030). Cada persona elige cuáles recibe en "Mis avisos".
 * - `permisos`: el aviso se muestra en la configuración si la persona tiene alguno.
 * - `destino`:
 *   - `propio`: le llega solo si es suyo (su OT, su ticket, su entrega).
 *   - `gestion`: a quien gestiona ese tema (empresa o locales a cargo).
 *   - `local`: a quien tiene el local a cargo (alcance "locales asignados"). Quien ve toda la empresa
 *     (ej. gerencia) no lo recibe salvo que lo active.
 * La base aplica lo mismo en privado.notificar y privado.avisar_local; la demo, en demo.ts.
 */
import type { Alcance, CodigoPermiso, PermisosEfectivos } from './permisos';

export const GRUPOS_AVISO = ['mis_tareas', 'entregas', 'mis_tickets', 'mi_local', 'gestion', 'solicitudes', 'panol', 'documentos'] as const;
export type GrupoAviso = (typeof GRUPOS_AVISO)[number];

export type DestinoAviso = 'propio' | 'gestion' | 'local';

export interface TipoAviso {
  grupo: GrupoAviso;
  etiqueta: string;
  permisos: readonly CodigoPermiso[];
  /** Solo para quien gestiona a otros: con alcance "propio" no alcanza (ADR 154). */
  ajeno?: boolean;
  destino: DestinoAviso;
  /** No se puede apagar (ADR 130): la OT asignada puede ser una urgencia de vida o muerte. */
  siempre?: true;
}

export const TIPOS_AVISO = {
  // Técnicos: sus tareas.
  'ot.asignada': { grupo: 'mis_tareas', etiqueta: 'Me asignan una OT', permisos: ['ordenes.ejecutar'], destino: 'propio', siempre: true },
  'ot.asignada_urgente': { grupo: 'mis_tareas', etiqueta: 'Me asignan una urgencia', permisos: ['ordenes.ejecutar'], destino: 'propio', siempre: true },
  'ot.devuelta': { grupo: 'mis_tareas', etiqueta: 'Me devuelven una OT para corregir', permisos: ['ordenes.ejecutar'], destino: 'propio' },
  'ot.cancelada': { grupo: 'mis_tareas', etiqueta: 'Cancelan una OT mía', permisos: ['ordenes.ejecutar'], destino: 'propio' },
  'ot.vencida': { grupo: 'mis_tareas', etiqueta: 'Una OT mía venció sin terminar', permisos: ['ordenes.ejecutar'], destino: 'propio' },
  // Turnos (ADR 147): al publicar, a quien le cambió algo de hoy en adelante.
  'turnos.publicados': { grupo: 'mis_tareas', etiqueta: 'Publican o cambian mis turnos', permisos: ['turnos.ver'], destino: 'propio' },
  // Cuadrillas (ADR 154).
  'cuadrilla.invitacion': { grupo: 'mis_tareas', etiqueta: 'Me suman a una cuadrilla', permisos: ['informe_diario.cargar'], destino: 'propio' },
  'cuadrilla.cambio': { grupo: 'mis_tareas', etiqueta: 'Cambia mi cuadrilla', permisos: ['informe_diario.cargar'], destino: 'propio' },
  // Vehículos (ADR 156).
  'vehiculo.entrega': { grupo: 'mis_tareas', etiqueta: 'Me entregan o reciben un vehículo', permisos: ['informe_diario.cargar'], destino: 'propio' },
  'vehiculo.evento': { grupo: 'mis_tareas', etiqueta: 'Hay algo para hacerle a mi vehículo', permisos: ['informe_diario.cargar'], destino: 'propio' },
  'vehiculo.multa': { grupo: 'mis_tareas', etiqueta: 'Llega una multa de un día que manejé', permisos: ['informe_diario.cargar'], destino: 'propio' },
  // Técnicos: herramientas, ropa, EPP y repuestos.
  'entrega.asignada': { grupo: 'entregas', etiqueta: 'Tengo cosas para retirar', permisos: ['entregas.ver', 'entregas.registrar'], destino: 'propio' },
  'entrega.cerca': { grupo: 'entregas', etiqueta: 'Estoy (o el técnico está) donde se retira', permisos: ['entregas.ver', 'entregas.registrar'], destino: 'propio' },
  'entrega.cancelada': { grupo: 'entregas', etiqueta: 'Cancelan una entrega mía', permisos: ['entregas.ver'], destino: 'propio' },
  'entrega.para_confirmar': { grupo: 'entregas', etiqueta: 'Me entregaron algo y tengo que confirmarlo', permisos: ['entregas.ver'], destino: 'propio' },
  // Herramientas a cargo y préstamos (ADR 036).
  'epp.reponer': { grupo: 'entregas', etiqueta: 'Me toca reponer ropa o EPP', permisos: ['entregas.ver'], destino: 'propio' },
  'herramienta.entregada': { grupo: 'entregas', etiqueta: 'Me dan una herramienta y tengo que confirmarla', permisos: ['herramientas.ver'], destino: 'propio' },
  'herramienta.devuelta': { grupo: 'entregas', etiqueta: 'Devolví una herramienta y tengo que firmarla', permisos: ['herramientas.ver'], destino: 'propio' },
  'herramienta.por_vencer': { grupo: 'entregas', etiqueta: 'Un préstamo mío está por vencer', permisos: ['herramientas.ver'], destino: 'propio' },
  'herramienta.vencida': { grupo: 'entregas', etiqueta: 'Un préstamo mío venció', permisos: ['herramientas.ver'], destino: 'propio' },
  'herramienta.plazo_negado': { grupo: 'entregas', etiqueta: 'No me dan más días para una herramienta', permisos: ['herramientas.ver'], destino: 'propio' },
  // Auditorías de herramientas (ADR 041).
  'auditoria.recibida': { grupo: 'entregas', etiqueta: 'Me piden una auditoría de herramientas', permisos: ['herramientas.ver'], destino: 'propio' },
  'auditoria.por_vencer': { grupo: 'entregas', etiqueta: 'Mi auditoría de herramientas está por vencer', permisos: ['herramientas.ver'], destino: 'propio' },
  'auditoria.prestamo': { grupo: 'entregas', etiqueta: 'Otro técnico dice que me prestó una herramienta', permisos: ['herramientas.ver'], destino: 'propio' },
  'auditoria.revisada': { grupo: 'entregas', etiqueta: 'Revisaron mi auditoría de herramientas', permisos: ['herramientas.ver'], destino: 'propio' },
  // Encargados: sus tickets.
  'ticket.estado': { grupo: 'mis_tickets', etiqueta: 'Cambia el estado de mi ticket', permisos: ['tickets.crear'], destino: 'propio' },
  'ticket.mensaje': { grupo: 'mis_tickets', etiqueta: 'Me escriben en un ticket', permisos: ['tickets.crear', 'tickets.gestionar'], destino: 'propio' },
  // Encargados: lo que pasa en su local y con los técnicos que van.
  'local.urgencia': { grupo: 'mi_local', etiqueta: 'Urgencia en mi local', permisos: ['ordenes.ver'], destino: 'local' },
  'local.ot_nueva': { grupo: 'mi_local', etiqueta: 'OT nueva en mi local', permisos: ['ordenes.ver'], destino: 'local' },
  'local.tecnico': { grupo: 'mi_local', etiqueta: 'Asignan un técnico en mi local', permisos: ['ordenes.ver'], destino: 'local' },
  'local.ot_estado': { grupo: 'mi_local', etiqueta: 'Una OT de mi local empieza, se pausa o termina', permisos: ['ordenes.ver'], destino: 'local' },
  // Quien gestiona (coordinación, gerencia).
  'ticket.nuevo': { grupo: 'gestion', etiqueta: 'Llega un ticket nuevo', permisos: ['tickets.gestionar'], destino: 'gestion' },
  'ot.para_asignar': { grupo: 'gestion', etiqueta: 'Entra una OT en mis locales para asignar', permisos: ['ordenes.asignar'], destino: 'gestion' },
  'ot.inmediata': { grupo: 'gestion', etiqueta: 'Hay una urgencia para asignar', permisos: ['ordenes.asignar'], destino: 'gestion' },
  'ot.sin_tecnico': { grupo: 'gestion', etiqueta: 'El sistema no encontró técnico', permisos: ['ordenes.asignar'], destino: 'gestion' },
  'ot.sin_atender': { grupo: 'gestion', etiqueta: 'Una urgencia no empezó a tiempo', permisos: ['ordenes.asignar'], destino: 'gestion' },
  'ot.sin_confirmar': { grupo: 'gestion', etiqueta: 'Un técnico no confirmó una OT asignada', permisos: ['ordenes.asignar'], destino: 'gestion', siempre: true },
  'ot.vencida_gestion': { grupo: 'gestion', etiqueta: 'Una OT venció sin terminar', permisos: ['ordenes.asignar'], destino: 'gestion' },
  // Recorrido de los técnicos (ADR 145): lo marca el sistema con el GPS.
  'tecnico.llego': { grupo: 'gestion', etiqueta: 'Un técnico llegó a un local', permisos: ['tecnicos.consultar_ubicacion'], destino: 'gestion' },
  'tecnico.se_fue': { grupo: 'gestion', etiqueta: 'Un técnico se fue de un local', permisos: ['tecnicos.consultar_ubicacion'], destino: 'gestion' },
  'tecnico.sin_ubicacion': { grupo: 'gestion', etiqueta: 'Un técnico dejó de mandar su ubicación', permisos: ['tecnicos.consultar_ubicacion'], destino: 'gestion' },
  'cuadrilla.gestion': { grupo: 'gestion', etiqueta: 'Un técnico cambia o sale de una cuadrilla', permisos: ['tecnicos.administrar', 'cuadrillas.gestionar'], destino: 'gestion', ajeno: true },
  'vehiculo.gestion': { grupo: 'gestion', etiqueta: 'Un vehículo necesita algo', permisos: ['vehiculos.administrar'], destino: 'gestion' },
  'ot.finalizada': { grupo: 'gestion', etiqueta: 'Una OT terminó y falta validarla', permisos: ['ordenes.validar'], destino: 'gestion' },
  // Solicitudes de ropa, EPP, herramientas, repuestos y compras (ADR 035).
  'solicitud.estado': { grupo: 'solicitudes', etiqueta: 'Hay novedades de mi pedido', permisos: ['solicitudes.crear', 'solicitudes.ver'], destino: 'propio' },
  'solicitud.retirar': { grupo: 'solicitudes', etiqueta: 'Mi pedido está listo para retirar', permisos: ['solicitudes.crear', 'solicitudes.ver'], destino: 'propio' },
  'solicitud.nueva': { grupo: 'solicitudes', etiqueta: 'Hay un pedido para aprobar', permisos: ['solicitudes.aprobar'], destino: 'gestion' },
  'solicitud.panol': { grupo: 'solicitudes', etiqueta: 'Hay un pedido para entregar', permisos: ['entregas.registrar'], destino: 'gestion' },
  'solicitud.compras': { grupo: 'solicitudes', etiqueta: 'Hay un pedido para comprar', permisos: ['solicitudes.gestionar_area'], destino: 'gestion' },
  // Pañol, administración y compras.
  'entrega.recibida': { grupo: 'panol', etiqueta: 'El técnico recibió una entrega', permisos: ['entregas.registrar'], destino: 'propio' },
  'entrega.rechazada': { grupo: 'panol', etiqueta: 'El técnico dice que no recibió una entrega', permisos: ['entregas.registrar'], destino: 'propio' },
  'epp.reponer_panol': { grupo: 'panol', etiqueta: 'A un técnico le toca reponer ropa o EPP', permisos: ['entregas.registrar'], destino: 'gestion' },
  'herramienta.vencida_panol': { grupo: 'panol', etiqueta: 'Un técnico no devolvió un préstamo', permisos: ['herramientas.administrar'], destino: 'gestion' },
  'herramienta.pide_plazo': { grupo: 'panol', etiqueta: 'Un técnico pide más días para una herramienta', permisos: ['herramientas.administrar'], destino: 'gestion' },
  'auditoria.respondida': { grupo: 'panol', etiqueta: 'Un técnico respondió una auditoría', permisos: ['herramientas.administrar'], destino: 'gestion' },
  'stock.bajo_minimo': { grupo: 'panol', etiqueta: 'Un artículo quedó bajo el mínimo', permisos: ['stock.mover', 'stock.ajustar'], destino: 'gestion' },
  // El sistema mismo (ADR 178).
  'sistema.copia': { grupo: 'gestion', etiqueta: 'No se guardó la copia de seguridad', permisos: ['configuracion.administrar'], destino: 'gestion', siempre: true },
  // Documentos (habilitaciones, certificados).
  'documento.vence': { grupo: 'documentos', etiqueta: 'Un documento está por vencer', permisos: ['documentos.administrar', 'documentos.ver'], destino: 'gestion' },
} as const satisfies Record<string, TipoAviso>;

/**
 * Avisos que solo cuentan algo: no piden hacer nada (ADR 158). En Avisos van en "Para enterarte", aparte de "Para hacer".
 * Un aviso nuevo que no esté acá se muestra en "Para hacer": ante la duda, a la vista.
 */
export const AVISOS_PARA_SABER = [
  'tecnico.llego', 'tecnico.se_fue', 'tecnico.sin_ubicacion', 'cuadrilla.gestion', 'cuadrilla.cambio', 'turnos.publicados', 'ot.cancelada',
  'ticket.estado', 'local.urgencia', 'local.ot_nueva', 'local.tecnico', 'local.ot_estado',
  'entrega.cancelada', 'entrega.recibida', 'auditoria.revisada', 'solicitud.estado',
] as const satisfies ReadonlyArray<keyof typeof TIPOS_AVISO>;
export type GrupoLista = 'hacer' | 'saber';

export type CodigoAviso = keyof typeof TIPOS_AVISO;
export const CODIGOS_AVISO = Object.keys(TIPOS_AVISO) as CodigoAviso[];

export function esCodigoAviso(x: string): x is CodigoAviso {
  return Object.prototype.hasOwnProperty.call(TIPOS_AVISO, x);
}

/** Los avisos que le corresponden a alguien según sus permisos (para la configuración). */
export function avisosDisponibles(permisos: PermisosEfectivos): CodigoAviso[] {
  return CODIGOS_AVISO.filter((c) => TIPOS_AVISO[c].permisos.some((p) => permisos.has(p) && !((TIPOS_AVISO[c] as TipoAviso).ajeno && permisos.get(p) === 'propio')));
}

/** Alcance con el que la persona tiene el tema del aviso (el más amplio de sus permisos). */
function alcanceDe(codigo: CodigoAviso, permisos: PermisosEfectivos): Alcance | undefined {
  const orden: Alcance[] = ['empresa', 'locales_asignados', 'propio'];
  const tiene = TIPOS_AVISO[codigo].permisos.map((p) => permisos.get(p)).filter((a): a is Alcance => !!a);
  return orden.find((a) => tiene.includes(a));
}

/**
 * Si el aviso está activo cuando la persona no eligió nada.
 * Los de "mi local" solo vienen activos para quien tiene locales a cargo.
 */
export function avisoActivoPorDefecto(codigo: CodigoAviso, permisos: PermisosEfectivos): boolean {
  if (TIPOS_AVISO[codigo].destino !== 'local') return true;
  return alcanceDe(codigo, permisos) === 'locales_asignados';
}

/** Los avisos que no se pueden apagar (ADR 130; la base usa privado.aviso_critico). */
export function avisoObligatorio(codigo: string): boolean {
  return esCodigoAviso(codigo) && (TIPOS_AVISO[codigo] as TipoAviso).siempre === true;
}

/** Valor final: lo que eligió o, si no eligió, el valor por defecto. Los obligatorios, siempre activos. */
export function avisoActivo(codigo: CodigoAviso, elegidos: Readonly<Record<string, boolean>>, permisos: PermisosEfectivos): boolean {
  if (avisoObligatorio(codigo)) return true;
  return elegidos[codigo] ?? avisoActivoPorDefecto(codigo, permisos);
}

/** Los avisos del trabajo de campo: sus OT, su cuadrilla, su vehículo y lo que tiene a cargo. */
const GRUPOS_DE_CAMPO: readonly GrupoAviso[] = ['mis_tareas', 'entregas'];

/** Como privado.es_tecnico (ADR 105): ejecuta OT y no administra roles. */
export function trabajaEnCampo(permisos: PermisosEfectivos): boolean {
  return permisos.has('ordenes.ejecutar') && !permisos.has('roles.administrar');
}

/**
 * Los avisos que la persona ve en "Mis avisos" (ADR 182): los de su rol. A quien no trabaja en la calle no se le
 * ofrecen los del técnico (cuadrilla, vehículo, auditorías de herramientas); igual le llegan si le asignan una OT,
 * porque esos vienen activos.
 */
export function avisosParaElegir(permisos: PermisosEfectivos): CodigoAviso[] {
  const campo = trabajaEnCampo(permisos);
  return avisosDisponibles(permisos).filter((c) => campo || !GRUPOS_DE_CAMPO.includes(TIPOS_AVISO[c].grupo));
}
