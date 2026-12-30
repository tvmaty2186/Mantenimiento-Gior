import { textos } from '@gior/ui/textos';
import { horaLatina, horaProgramada } from '@gior/shared';
import type { OrdenApp } from './ordenes';

/** Cantidades pendientes que manda la base (public.resumen_app, ADR 121). Las OT se cuentan en el celular. */
export interface ResumenApp {
  avisos: number;
  auditorias: number;
  entregas: number;
  /** Herramientas que devolvió y falta firmar (ADR 160). */
  devoluciones: number;
  herramientas_vencidas: number;
  epp_a_reponer: number;
  pedidos_para_retirar: number;
  locales: number;
  turno_hoy: TurnoApp | null;
  /** Qué vehículo lleva y cuántas cosas esperan (ADR 156). Null: no lleva vehículos o la empresa no tiene. */
  vehiculo: { nombre: string | null; pendientes: number } | null;
}

export interface TurnoApp {
  nombre: string;
  sigla: string;
  color: string;
  tipo: string;
  inicio: string | null;
  fin: string | null;
}

export const RESUMEN_VACIO: ResumenApp = {
  avisos: 0,
  auditorias: 0,
  entregas: 0,
  devoluciones: 0,
  herramientas_vencidas: 0,
  epp_a_reponer: 0,
  pedidos_para_retirar: 0,
  locales: 0,
  turno_hoy: null,
  vehiculo: null,
};

export type RutaInicio = '/almanaque' | '/informe' | '/avisos' | '/auditorias' | '/a-cargo' | '/materiales' | '/pedir' | '/turnos' | '/locales' | '/perfil' | '/vehiculo';

export type IconoInicio =
  | 'assignment' | 'notifications' | 'fact-check' | 'handyman' | 'inventory-2' | 'add-shopping-cart'
  | 'calendar-month' | 'storefront' | 'badge' | 'today' | 'event' | 'local-shipping' | 'build';

/** Los botones del inicio van en dos grupos con título (ADR 180). */
export type GrupoInicio = 'trabajo' | 'cosas';

/** Un botón del inicio: ícono, nombre, una línea de detalle y la burbuja roja (0 = sin burbuja). */
export interface BotonInicio {
  ruta: RutaInicio;
  titulo: string;
  detalle: string;
  icono: IconoInicio;
  cantidad: number;
  grupo: GrupoInicio;
  /** El detalle va en rojo solo si es urgente o está vencido (ADR 180); si no, en el color de la marca. */
  alerta: boolean;
}

const t = textos.inicio;
const conN = (plantilla: string, n: number) => plantilla.replace('{n}', String(n));
const contar = (n: number, uno: string, varios: string, ninguno: string) => (n === 0 ? ninguno : conN(n === 1 ? uno : varios, n));

/** Horario de un turno: "08:00 a 17:00"; todo el día (franco, vacaciones) sin horario. */
export function horarioTurno(turno: TurnoApp): string {
  return turno.inicio && turno.fin ? `${horaLatina(turno.inicio)} a ${horaLatina(turno.fin)}` : '';
}

/**
 * Los botones que ve cada persona según sus permisos (public.mis_permisos), en un orden fijo:
 * primero el trabajo, después lo que tiene encima, después lo de la cuenta.
 */
export function botonesInicio(permisos: ReadonlySet<string>, r: ResumenApp, otAbiertas: number, otAtrasadas = 0): BotonInicio[] {
  const lista: Array<Omit<BotonInicio, 'grupo' | 'alerta'> & { alerta?: boolean }> = [];
  const b = lista;
  if (permisos.has('ordenes.ejecutar') || permisos.has('ordenes.ver')) {
    // Mis OT (el almanaque, ADR 146). Tener OT abiertas es lo normal: la burbuja roja es solo para las atrasadas (ADR 180).
    b.push({
      ruta: '/almanaque', titulo: t.misOt, icono: 'build', cantidad: otAtrasadas, alerta: otAtrasadas > 0,
      detalle: otAtrasadas > 0 ? contar(otAtrasadas, textos.tecnicos.atrasadaUna, textos.tecnicos.atrasadasVarias, '') : contar(otAbiertas, t.otUna, t.otVarias, t.otNinguna),
    });
  }
  // Informe diario (ADR 144): las OT del día y las otras tareas que carga el técnico.
  if (permisos.has('informe_diario.cargar')) {
    b.push({ ruta: '/informe', titulo: t.informeDiario, icono: 'today', cantidad: 0, detalle: t.informeDetalle });
  }
  // Vehículo asignado (ADR 156): el que lleva, para tomarlo, entregarlo y ver lo pendiente.
  if (r.vehiculo) {
    const v = textos.vehiculos;
    const n = r.vehiculo.pendientes;
    b.push({ ruta: '/vehiculo', titulo: v.asignado, icono: 'local-shipping', cantidad: n, detalle: r.vehiculo.nombre ?? (n > 0 ? contar(n, v.lePido1, v.lePidoN, '') : v.sinAsignado) });
  }
  b.push({ ruta: '/avisos', titulo: t.avisos, icono: 'notifications', cantidad: r.avisos, detalle: contar(r.avisos, t.avisosUno, t.avisosVarios, t.alDia) });
  if (permisos.has('herramientas.ver')) {
    const aCargo = r.entregas + r.devoluciones + r.herramientas_vencidas + r.epp_a_reponer;
    b.push({ ruta: '/a-cargo', titulo: t.herramientas, icono: 'handyman', cantidad: aCargo, detalle: contar(aCargo, t.revisarUno, t.revisarVarios, t.alDia) });
    b.push({ ruta: '/auditorias', titulo: t.auditorias, icono: 'fact-check', cantidad: r.auditorias, detalle: contar(r.auditorias, t.responderUna, t.responderVarias, t.nadaPendiente) });
  }
  if (permisos.has('solicitudes.ver')) {
    // Lo que hay para retirar se firma en A cargo: ahí va la burbuja, para no contarlo dos veces (ADR 169).
    b.push({ ruta: '/materiales', titulo: t.misPedidos, icono: 'inventory-2', cantidad: permisos.has('herramientas.ver') ? 0 : r.pedidos_para_retirar, detalle: contar(r.pedidos_para_retirar, t.retirarUno, t.retirarVarios, t.verEstado) });
  }
  if (permisos.has('solicitudes.crear')) {
    b.push({ ruta: '/pedir', titulo: t.pedir, icono: 'add-shopping-cart', cantidad: 0, detalle: t.pedirDetalle });
  }
  if (permisos.has('turnos.ver')) {
    const hoy = r.turno_hoy;
    b.push({ ruta: '/turnos', titulo: t.turnos, icono: 'calendar-month', cantidad: 0, detalle: hoy ? `${t.hoy}: ${hoy.nombre}` : t.verMes });
  }
  if (r.locales > 0) {
    b.push({ ruta: '/locales', titulo: t.locales, icono: 'storefront', cantidad: 0, detalle: contar(r.locales, t.localUno, t.localesVarios, '') });
  }
  b.push({ ruta: '/perfil', titulo: t.credencial, icono: 'badge', cantidad: 0, detalle: t.credencialDetalle });
  return lista.map((x) => ({ ...x, grupo: GRUPO[x.ruta], alerta: x.alerta ?? (x.cantidad > 0 && ALERTA_SI_HAY.includes(x.ruta)) }));
}

const GRUPO: Record<RutaInicio, GrupoInicio> = {
  '/almanaque': 'trabajo', '/informe': 'trabajo', '/avisos': 'trabajo', '/pedir': 'trabajo', '/materiales': 'trabajo',
  '/vehiculo': 'cosas', '/a-cargo': 'cosas', '/auditorias': 'cosas', '/turnos': 'cosas', '/locales': 'cosas', '/perfil': 'cosas',
};
/** Donde lo pendiente es algo que ya hay que hacer (firmar, devolver, responder): el detalle va en rojo. */
const ALERTA_SI_HAY: RutaInicio[] = ['/a-cargo', '/auditorias', '/vehiculo'];

/** La OT para "Ahora": la que está en curso; si no, la devuelta; si no, la próxima por fecha y prioridad. */
export function ordenDeAhora(ordenadas: OrdenApp[]): OrdenApp | null {
  return ordenadas[0] ?? null;
}

export type GrupoOrden = 'ahora' | 'hoy' | 'proximas' | 'pausadas';

/** Fecha AAAA-MM-DD en Argentina de un instante. */
export function diaArgentina(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

/** En qué grupo va cada OT en Mis OT: en curso, para hoy (o atrasada o sin fecha), próximas y pausadas. */
export function grupoOrden(o: OrdenApp, hoy: string): GrupoOrden {
  if (o.estado === 'en_curso' || o.estado === 'devuelta') return 'ahora';
  if (o.estado === 'pausada') return 'pausadas';
  const f = o.programadaPara ?? o.venceEn;
  return !f || diaArgentina(f) <= hoy ? 'hoy' : 'proximas';
}

export function agruparOrdenes(ordenadas: OrdenApp[], hoy: string): Array<{ grupo: GrupoOrden; ordenes: OrdenApp[] }> {
  const orden: GrupoOrden[] = ['ahora', 'hoy', 'proximas', 'pausadas'];
  return orden
    .map((grupo) => ({ grupo, ordenes: ordenadas.filter((o) => grupoOrden(o, hoy) === grupo) }))
    .filter((g) => g.ordenes.length > 0);
}

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** "Hoy 13:00", "Mañana 09:00", "Ayer 10:00" o "Lun 22/12 11:00" (24 h, dd/mm). */
export function cuando(iso: string | null, hoy: string): string {
  if (!iso) return '';
  const dia = diaArgentina(iso);
  // OT sin hora (ADR 133): solo el día.
  const hora = horaProgramada(iso);
  const dif = Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86400000);
  if (dif === 0) return `${t.hoy} ${hora}`.trim();
  if (dif === 1) return `${t.manana} ${hora}`.trim();
  if (dif === -1) return `${t.ayer} ${hora}`.trim();
  const [, m, d] = dia.split('-');
  return `${DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${d}/${m} ${hora}`.trim();
}

/** "Sábado 19/12/2026" para el saludo. */
export function fechaLarga(hoy: string): string {
  const nombres = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const [a, m, d] = hoy.split('-');
  return `${nombres[new Date(`${hoy}T12:00:00Z`).getUTCDay()]} ${d}/${m}/${a}`;
}
