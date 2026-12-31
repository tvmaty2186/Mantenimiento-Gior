/**
 * Color y dibujo de cada aviso (ADR 161 para la app, ADR 182 para el panel y el portal): se entiende sin leer.
 * Mismo criterio que la app de técnicos (`apps/mobile/src/utils/avisos.ts`): rojo urgente o vencido, azul trabajo
 * nuevo, verde listo, amarillo espera tu respuesta o falta algo, gris para enterarte.
 * El dibujo es una clave: cada aplicación la cambia por su ícono (Lucide en el panel, Material en la app).
 */
export type ColorAviso = 'rojo' | 'azul' | 'verde' | 'ambar' | 'gris';
export type DibujoAviso =
  | 'urgente' | 'trabajo' | 'firma' | 'paquete' | 'calendario' | 'grupo' | 'listo' | 'cancelado' | 'devuelto' | 'reloj'
  | 'vehiculo' | 'revisar' | 'mensaje' | 'herramienta' | 'aviso' | 'llegada' | 'salida' | 'sin_senal' | 'pedido'
  | 'compras' | 'documento' | 'stock' | 'tecnico';

const URGENTES = ['ot.asignada_urgente', 'ot.inmediata', 'ot.sin_atender', 'ot.sin_confirmar', 'local.urgencia'];
/** Lo urgente sin leer va arriba, con la tarjeta entera en rojo. */
export const esAvisoUrgente = (tipo: string) => URGENTES.includes(tipo);

type Dibujo = { color: ColorAviso; dibujo: DibujoAviso };

const POR_TIPO: Record<string, Dibujo> = {
  // Igual que en la app (ADR 161).
  'ot.asignada': { color: 'azul', dibujo: 'trabajo' },
  'ot.para_asignar': { color: 'ambar', dibujo: 'grupo' },
  'ot.devuelta': { color: 'ambar', dibujo: 'devuelto' },
  'ot.cancelada': { color: 'gris', dibujo: 'cancelado' },
  'ot.vencida': { color: 'rojo', dibujo: 'reloj' },
  'ot.vencida_gestion': { color: 'rojo', dibujo: 'reloj' },
  'ot.finalizada': { color: 'ambar', dibujo: 'revisar' },
  'turnos.publicados': { color: 'gris', dibujo: 'calendario' },
  'cuadrilla.invitacion': { color: 'ambar', dibujo: 'grupo' },
  'entrega.asignada': { color: 'verde', dibujo: 'paquete' },
  'entrega.cerca': { color: 'verde', dibujo: 'paquete' },
  'entrega.cancelada': { color: 'gris', dibujo: 'cancelado' },
  'entrega.para_confirmar': { color: 'ambar', dibujo: 'firma' },
  'entrega.recibida': { color: 'verde', dibujo: 'listo' },
  'entrega.rechazada': { color: 'rojo', dibujo: 'cancelado' },
  'herramienta.entregada': { color: 'ambar', dibujo: 'firma' },
  'herramienta.devuelta': { color: 'ambar', dibujo: 'firma' },
  'herramienta.por_vencer': { color: 'ambar', dibujo: 'reloj' },
  'herramienta.vencida': { color: 'rojo', dibujo: 'reloj' },
  'herramienta.plazo_negado': { color: 'ambar', dibujo: 'reloj' },
  'auditoria.revisada': { color: 'verde', dibujo: 'listo' },
  'solicitud.retirar': { color: 'verde', dibujo: 'paquete' },
  'solicitud.estado': { color: 'gris', dibujo: 'paquete' },
  'ticket.mensaje': { color: 'azul', dibujo: 'mensaje' },
  // Los de la oficina y del local.
  'ticket.nuevo': { color: 'azul', dibujo: 'pedido' },
  'ticket.estado': { color: 'gris', dibujo: 'pedido' },
  'local.ot_nueva': { color: 'azul', dibujo: 'trabajo' },
  'local.tecnico': { color: 'azul', dibujo: 'tecnico' },
  'local.ot_estado': { color: 'azul', dibujo: 'trabajo' },
  'ot.sin_tecnico': { color: 'rojo', dibujo: 'grupo' },
  'tecnico.llego': { color: 'verde', dibujo: 'llegada' },
  'tecnico.se_fue': { color: 'gris', dibujo: 'salida' },
  'tecnico.sin_ubicacion': { color: 'ambar', dibujo: 'sin_senal' },
  'cuadrilla.gestion': { color: 'gris', dibujo: 'grupo' },
  'cuadrilla.cambio': { color: 'gris', dibujo: 'grupo' },
  'solicitud.nueva': { color: 'ambar', dibujo: 'pedido' },
  'solicitud.panol': { color: 'azul', dibujo: 'paquete' },
  'solicitud.compras': { color: 'azul', dibujo: 'compras' },
  'epp.reponer_panol': { color: 'ambar', dibujo: 'herramienta' },
  'herramienta.vencida_panol': { color: 'rojo', dibujo: 'reloj' },
  'herramienta.pide_plazo': { color: 'ambar', dibujo: 'reloj' },
  'auditoria.respondida': { color: 'ambar', dibujo: 'revisar' },
  'stock.bajo_minimo': { color: 'ambar', dibujo: 'stock' },
  // Una copia que no se guardó: mismo rojo que en la app (ADR 178).
  'sistema.copia': { color: 'rojo', dibujo: 'urgente' },
  'documento.vence': { color: 'ambar', dibujo: 'documento' },
};

const POR_TEMA: Record<string, Dibujo> = {
  ot: { color: 'azul', dibujo: 'trabajo' },
  local: { color: 'gris', dibujo: 'trabajo' },
  cuadrilla: { color: 'gris', dibujo: 'grupo' },
  vehiculo: { color: 'ambar', dibujo: 'vehiculo' },
  auditoria: { color: 'ambar', dibujo: 'revisar' },
  herramienta: { color: 'ambar', dibujo: 'herramienta' },
  epp: { color: 'ambar', dibujo: 'herramienta' },
  solicitud: { color: 'azul', dibujo: 'paquete' },
  ticket: { color: 'azul', dibujo: 'mensaje' },
  tecnico: { color: 'gris', dibujo: 'tecnico' },
  documento: { color: 'ambar', dibujo: 'documento' },
  stock: { color: 'ambar', dibujo: 'stock' },
};

/**
 * Algunos tipos cuentan cosas distintas según cómo terminó: lo dice el principio del título, que arma la base
 * (privado.avisos_ot_estado y privado.avisos_ticket, ADR 182).
 */
const POR_TITULO: Array<{ tipo: string; empieza: string; d: Dibujo }> = [
  { tipo: 'local.ot_estado', empieza: 'Terminaron', d: { color: 'verde', dibujo: 'listo' } },
  { tipo: 'local.ot_estado', empieza: 'En pausa', d: { color: 'ambar', dibujo: 'reloj' } },
  { tipo: 'ticket.estado', empieza: 'Resuelto', d: { color: 'verde', dibujo: 'listo' } },
  { tipo: 'ticket.estado', empieza: 'Cerrado', d: { color: 'verde', dibujo: 'listo' } },
  { tipo: 'ticket.estado', empieza: 'Rechazado', d: { color: 'gris', dibujo: 'cancelado' } },
];

/** Color y dibujo del aviso. Un tipo nuevo cae en el de su tema; si no, gris. */
export function dibujoDeAviso(tipo: string, titulo = ''): Dibujo {
  if (esAvisoUrgente(tipo)) return { color: 'rojo', dibujo: 'urgente' };
  const t = POR_TITULO.find((x) => x.tipo === tipo && titulo.startsWith(x.empieza));
  if (t) return t.d;
  return POR_TIPO[tipo] ?? POR_TEMA[tipo.split('.')[0]!] ?? { color: 'gris', dibujo: 'aviso' };
}
