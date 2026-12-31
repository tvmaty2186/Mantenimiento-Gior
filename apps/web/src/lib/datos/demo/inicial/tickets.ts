import 'server-only';
import type { TicketDemo } from '../tipos';

/** Tickets de ejemplo hechos por los locales. */
export function crearTickets(): Map<string, TicketDemo> {
  const tickets = new Map<string, TicketDemo>();
  const hace = (horas: number) => new Date(Date.now() - horas * 3600_000).toISOString();
  const ticket = (id: string, numero: number, datos: Partial<TicketDemo> & Pick<TicketDemo, 'localId' | 'titulo'>, mensajes: Array<[string | null, string, number]> = []) => {
    tickets.set(id, {
      id, numero, empresaId: 'emp-demo-1', equipoId: null, areaId: null, descripcion: null, urgencia: 'media', estado: 'abierto',
      creadoEn: hace(30), creadoPor: 'usr-enc', otId: null, motivo: null, unidoAId: null, resueltoEn: null, version: 1,
      tipo: 'local', haceFalta: null, reportadoEnOtId: null,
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
  // Tickets técnicos (ADR 202): problemas que encontró un técnico y no pudo resolver.
  ticket('tk-12', 12, {
    localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-3', areaId: 'area-1', titulo: 'La llave de gas de la freidora pierde', urgencia: 'alta',
    descripcion: 'La llave de gas de la freidora pierde. La cerré y puse un cartel. Hay que cambiarla con un gasista matriculado.',
    creadoPor: 'usr-tec', creadoEn: hace(2), tipo: 'tecnico', haceFalta: 'proveedor', reportadoEnOtId: 'ot-1',
  });
  ticket('tk-13', 13, {
    localId: 'loc-belgrano', areaId: 'area-2', titulo: 'El tablero de la cocina está recalentado', urgencia: 'media', estado: 'en_revision',
    descripcion: 'El tablero de la cocina está recalentado. Conviene que lo vea un electricista.',
    creadoPor: 'usr-tec', creadoEn: hace(28), version: 2, tipo: 'tecnico', haceFalta: 'otro_tecnico',
  }, [[null, 'En revisión', 26]]);
  return tickets;
}
