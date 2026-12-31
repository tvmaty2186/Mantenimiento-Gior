import { horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { devolucionDeAviso, entregaDeAviso } from './entregas';

/** Datos que viajan en cada aviso push (ver privado.enviar_push, ADR 061). */
export interface DatosAviso {
  notificacion_id?: string;
  tipo?: string;
  enlace?: string | null;
  entidad?: string | null;
  entidad_id?: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pantalla de la app que abre un aviso: la OT si es de una OT, el vehículo si es del vehículo; si no, la lista de mis OTs. */
export function rutaDeAviso(datos: DatosAviso | null | undefined): `/ot/${string}` | '/vehiculo' | '/' {
  if (!datos) return '/';
  // Entrega, pendientes y multas del vehículo (ADR 156); los de coordinación se ven en el panel.
  if (datos.entidad === 'vehiculos' && datos.tipo !== 'vehiculo.gestion') return '/vehiculo';
  if (datos.entidad === 'ordenes_trabajo' && datos.entidad_id && UUID.test(datos.entidad_id)) return `/ot/${datos.entidad_id}`;
  const m = /^\/admin\/ordenes\/([^/?#]+)/.exec(datos.enlace ?? '');
  if (m && UUID.test(m[1])) return `/ot/${m[1]}`;
  return '/';
}

/** Al tocar un aviso push se abre el aviso (para confirmar la lectura, ADR 066); si no trae id, como antes. */
export function pantallaDePush(datos: DatosAviso | null | undefined): `/aviso/${string}` | `/ot/${string}` | '/vehiculo' | '/' {
  if (datos?.notificacion_id && UUID.test(datos.notificacion_id)) return `/aviso/${datos.notificacion_id}`;
  return rutaDeAviso(datos);
}

/** Lo que hace falta de un aviso para dibujarlo en la lista. */
export interface AvisoParaMostrar {
  id: string;
  tipo: string;
  titulo: string;
  cuerpo: string | null;
  entidad: string | null;
  entidad_id: string | null;
  enlace: string | null;
  creado_en: string;
  leida_en: string | null;
}

export type ColorAviso = 'rojo' | 'azul' | 'verde' | 'ambar' | 'gris';
export type IconoAviso =
  | 'notification-important' | 'build' | 'draw' | 'inventory-2' | 'calendar-month' | 'groups' | 'check-circle' | 'block' | 'undo'
  | 'schedule' | 'local-shipping' | 'fact-check' | 'chat' | 'handyman' | 'notifications';

const URGENTES = ['ot.asignada_urgente', 'ot.inmediata', 'ot.sin_atender', 'ot.sin_confirmar', 'local.urgencia'];
/** Lo urgente sin leer va arriba, con la tarjeta entera en rojo (ADR 161). */
export const esUrgente = (tipo: string) => URGENTES.includes(tipo);

const DIBUJO: Record<string, { color: ColorAviso; icono: IconoAviso }> = {
  'ot.asignada': { color: 'azul', icono: 'build' },
  'ot.para_asignar': { color: 'ambar', icono: 'groups' },
  'ot.devuelta': { color: 'ambar', icono: 'undo' },
  'ot.cancelada': { color: 'gris', icono: 'block' },
  'ot.vencida': { color: 'rojo', icono: 'schedule' },
  'ot.vencida_gestion': { color: 'rojo', icono: 'schedule' },
  'sistema.copia': { color: 'rojo', icono: 'notification-important' },
  'ot.finalizada': { color: 'ambar', icono: 'fact-check' },
  'turnos.publicados': { color: 'gris', icono: 'calendar-month' },
  'cuadrilla.invitacion': { color: 'ambar', icono: 'groups' },
  'entrega.asignada': { color: 'verde', icono: 'inventory-2' },
  'entrega.cerca': { color: 'verde', icono: 'inventory-2' },
  'entrega.cancelada': { color: 'gris', icono: 'block' },
  'entrega.para_confirmar': { color: 'ambar', icono: 'draw' },
  'entrega.recibida': { color: 'verde', icono: 'check-circle' },
  'entrega.rechazada': { color: 'rojo', icono: 'block' },
  'herramienta.entregada': { color: 'ambar', icono: 'draw' },
  'herramienta.devuelta': { color: 'ambar', icono: 'draw' },
  'herramienta.por_vencer': { color: 'ambar', icono: 'schedule' },
  'herramienta.vencida': { color: 'rojo', icono: 'schedule' },
  'herramienta.plazo_negado': { color: 'ambar', icono: 'schedule' },
  'herramienta.pide_plazo': { color: 'ambar', icono: 'schedule' },
  'auditoria.revisada': { color: 'verde', icono: 'check-circle' },
  'solicitud.retirar': { color: 'verde', icono: 'inventory-2' },
  'solicitud.estado': { color: 'gris', icono: 'inventory-2' },
  'ticket.mensaje': { color: 'azul', icono: 'chat' },
};
const POR_TEMA: Record<string, { color: ColorAviso; icono: IconoAviso }> = {
  ot: { color: 'azul', icono: 'build' },
  local: { color: 'gris', icono: 'build' },
  cuadrilla: { color: 'gris', icono: 'groups' },
  vehiculo: { color: 'ambar', icono: 'local-shipping' },
  auditoria: { color: 'ambar', icono: 'fact-check' },
  herramienta: { color: 'ambar', icono: 'handyman' },
  epp: { color: 'ambar', icono: 'handyman' },
  solicitud: { color: 'azul', icono: 'inventory-2' },
  ticket: { color: 'azul', icono: 'chat' },
};

/** Color y dibujo según de qué se trata: se entiende sin leer. Un tipo nuevo cae en el de su tema. */
export function dibujoAviso(tipo: string): { color: ColorAviso; icono: IconoAviso } {
  if (esUrgente(tipo)) return { color: 'rojo', icono: 'notification-important' };
  return DIBUJO[tipo] ?? POR_TEMA[tipo.split('.')[0]!] ?? { color: 'gris', icono: 'notifications' };
}

/** El aviso pide firmar una entrega o una devolución: cuál es. */
const paraFirmar = (a: AvisoParaMostrar) => devolucionDeAviso(a) ?? entregaDeAviso(a);
/** Todavía falta la firma, aunque el aviso esté leído. `sinFirmar` null: no se pudo averiguar. */
export function faltaFirmar(a: AvisoParaMostrar, sinFirmar: ReadonlySet<string> | null): boolean {
  const id = paraFirmar(a);
  return !!id && !!sinFirmar?.has(id);
}

export interface AccionAviso {
  texto: string;
  ruta: string;
}

/** El botón del aviso: lleva directo a lo que hay que hacer. Null: no hay nada para abrir. */
export function accionDeAviso(a: AvisoParaMostrar, sinFirmar: ReadonlySet<string> | null): AccionAviso | null {
  const b = textos.botones;
  const firma = paraFirmar(a);
  if (firma) {
    // Ya firmada, cancelada o todavía sin entregar: no hay nada para firmar.
    if (sinFirmar ? !sinFirmar.has(firma) : !!a.leida_en) return null;
    return devolucionDeAviso(a) ? { texto: b.firmarDevolucion, ruta: `/devolucion/${firma}` } : { texto: b.confirmarYFirmar, ruta: `/entrega/${firma}` };
  }
  const destino = rutaDeAviso(a);
  if (destino === '/vehiculo') return { texto: textos.vehiculos.verVehiculoBoton, ruta: destino };
  if (destino !== '/') return { texto: b.verTrabajo, ruta: destino };
  if (a.tipo === 'turnos.publicados') return { texto: b.verMisTurnos, ruta: '/turnos' };
  if (a.tipo === 'cuadrilla.invitacion') return { texto: b.verCuadrilla, ruta: '/' };
  if (a.tipo === 'solicitud.retirar' || a.tipo === 'solicitud.estado') return { texto: b.verPedido, ruta: '/materiales' };
  // Cómo va un problema que reportó (ADR 202).
  if (a.tipo === 'ticket.estado' || (a.tipo === 'ticket.mensaje' && a.titulo.startsWith('Te respondieron'))) return { texto: textos.problemas.verInforme, ruta: '/informe' };
  if (a.tipo === 'auditoria.prestamo') return { texto: b.verAuditoria, ruta: '/auditorias' };
  if (a.entidad === 'auditoria_respuestas' && a.tipo !== 'auditoria.respondida' && a.entidad_id) return { texto: b.verAuditoria, ruta: `/auditoria/${a.entidad_id}` };
  if (['herramienta.por_vencer', 'herramienta.vencida', 'herramienta.plazo_negado', 'herramienta.entregada', 'epp.reponer'].includes(a.tipo)) return { texto: b.verLoQueTengo, ruta: '/a-cargo' };
  return null;
}

const DIA = 86_400_000;
/** Día de Argentina (UTC-3, sin horario de verano) como aaaa-mm-dd, sin depender del celular. */
const diaAr = (ms: number) => new Date(ms - 3 * 3_600_000).toISOString().slice(0, 10);
const diaMes = (ms: number) => `${diaAr(ms).slice(8)}/${diaAr(ms).slice(5, 7)}`;

/** Separa el código del final ("OT-000128") y dice "hoy" o "mañana" en lugar de la fecha. */
export function partirCuerpo(cuerpo: string | null, ahora: number): { detalle: string; codigo: string } {
  const m = /^(.*?)\s*·\s*([A-Z]{2,4}-\d+)$/s.exec(cuerpo ?? '');
  const detalle = (m ? m[1]! : (cuerpo ?? '')).replace(/ · (\d\d\/\d\d)( a las \d\d:\d\d)?$/, (_, dia: string, hora = '') => {
    const cual = dia === diaMes(ahora) ? textos.inicio.hoy : dia === diaMes(ahora + DIA) ? textos.inicio.manana : dia;
    return `. ${cual}${hora}`;
  });
  return { detalle, codigo: m?.[2] ?? '' };
}

/** "Hace 5 min", "Hace 2 h", "Ayer 18:05", "20/12 11:00". */
export function hace(iso: string, ahora: number): string {
  const t = Date.parse(iso);
  const min = Math.floor((ahora - t) / 60_000);
  if (min < 1) return textos.inicio.recien;
  if (min < 60) return textos.inicio.haceMin.replace('{n}', String(min));
  if (diaAr(t) === diaAr(ahora)) return textos.inicio.haceHoras.replace('{n}', String(Math.floor(min / 60)));
  if (diaAr(t) === diaAr(ahora - DIA)) return `${textos.inicio.ayer} ${horaLatina(iso)}`;
  return `${diaMes(t)} ${horaLatina(iso)}`;
}

export interface SeccionAvisos<A> {
  titulo: string;
  avisos: A[];
}

/** Hoy, Ayer, Esta semana (los últimos 7 días) y Antes. Lo urgente sin leer va primero en Hoy; si es de antes, arriba de todo. */
export function agruparAvisos<A extends AvisoParaMostrar>(lista: readonly A[], ahora: number): SeccionAvisos<A>[] {
  const t = textos.inicio;
  const grupos: SeccionAvisos<A>[] = [textos.estados.urgente, t.hoy, t.ayer, t.estaSemana, t.antes].map((titulo) => ({ titulo, avisos: [] }));
  for (const a of lista) {
    const dia = diaAr(Date.parse(a.creado_en));
    const urgente = esUrgente(a.tipo) && !a.leida_en;
    const n = urgente && dia < diaAr(ahora) ? 0 : dia >= diaAr(ahora) ? 1 : dia === diaAr(ahora - DIA) ? 2 : dia > diaAr(ahora - 7 * DIA) ? 3 : 4;
    grupos[n]!.avisos.push(a);
  }
  const primero = (a: A) => (esUrgente(a.tipo) && !a.leida_en ? 0 : 1);
  grupos[1]!.avisos.sort((a, b) => primero(a) - primero(b));
  return grupos.filter((g) => g.avisos.length > 0);
}

/**
 * Título corto para la tarjeta (ADR 180): lo importante en las primeras palabras y en dos renglones como mucho.
 * "Te asignaron la OT-000077: Cambiar tubos" → "OT nueva: Cambiar tubos". El detalle completo sigue en el aviso.
 */
export function tituloCorto(titulo: string): string {
  return titulo
    .replace(/^Te asignaron (?:la|una)\s+OT(?:[- ]?\d+)?\s*(?:urgente)?\s*:\s*/i, 'OT nueva: ')
    .replace(/^Te prestaron:\s*/i, 'Préstamo: ')
    .replace(/^Te devolvieron:\s*/i, 'Devuelta: ');
}
