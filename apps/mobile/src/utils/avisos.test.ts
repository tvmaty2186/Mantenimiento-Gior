import { describe, expect, it } from 'vitest';
import { AVISOS_PARA_SABER, CODIGOS_AVISO } from '@gior/shared';
import { accionDeAviso, agruparAvisos, dibujoAviso, faltaFirmar, hace, tituloCorto, pantallaDePush, partirCuerpo, rutaDeAviso, type AvisoParaMostrar } from './avisos';

const ID = '3f1c2a9e-1b2c-4d5e-8f90-123456789abc';

describe('rutaDeAviso', () => {
  it('abre la OT del aviso', () => {
    expect(rutaDeAviso({ entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/ot/${ID}`);
    expect(rutaDeAviso({ enlace: `/admin/ordenes/${ID}` })).toBe(`/ot/${ID}`);
  });
  it('los del vehículo abren Vehículo asignado; los de coordinación no', () => {
    expect(rutaDeAviso({ tipo: 'vehiculo.multa', entidad: 'vehiculos', entidad_id: ID })).toBe('/vehiculo');
    expect(rutaDeAviso({ tipo: 'vehiculo.gestion', entidad: 'vehiculos', entidad_id: ID })).toBe('/');
  });
  it('sin OT, va a la lista', () => {
    expect(rutaDeAviso({ entidad: 'entregas', entidad_id: ID, enlace: '/admin/entregas' })).toBe('/');
    expect(rutaDeAviso({ enlace: '/admin/ordenes/nueva' })).toBe('/');
    expect(rutaDeAviso(null)).toBe('/');
  });
});

describe('pantallaDePush', () => {
  it('abre el aviso para confirmar la lectura', () => {
    expect(pantallaDePush({ notificacion_id: ID, entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/aviso/${ID}`);
  });
  it('sin id del aviso, abre la OT o la lista', () => {
    expect(pantallaDePush({ entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/ot/${ID}`);
    expect(pantallaDePush({ notificacion_id: 'x' })).toBe('/');
  });
});

describe('lista de avisos (ADR 161)', () => {
  // 24/12/2026 11:00 en Argentina.
  const AHORA = Date.parse('2026-12-24T14:00:00Z');
  const av = (x: Partial<AvisoParaMostrar>): AvisoParaMostrar => ({
    id: 'a', tipo: 'ot.asignada', titulo: 'x', cuerpo: null, entidad: null, entidad_id: null, enlace: null, creado_en: '2026-12-24T13:00:00Z', leida_en: null, ...x,
  });

  it('separa el código y dice hoy o mañana', () => {
    expect(partirCuerpo('Palermo, Honduras 4800 · 25/12 a las 09:00 · OT-000128', AHORA)).toEqual({ detalle: 'Palermo, Honduras 4800. Mañana a las 09:00', codigo: 'OT-000128' });
    expect(partirCuerpo('Palermo · 24/12 · OT-000128', AHORA).detalle).toBe('Palermo. Hoy');
    expect(partirCuerpo('Palermo · 28/12 · OT-000128', AHORA).detalle).toBe('Palermo. 28/12');
    expect(partirCuerpo('Venció ayer. Devolvela al pañol.', AHORA)).toEqual({ detalle: 'Venció ayer. Devolvela al pañol.', codigo: '' });
    expect(partirCuerpo(null, AHORA)).toEqual({ detalle: '', codigo: '' });
  });

  it('lo que pasó con un problema que reportó lleva al informe; el ticket nuevo de otro no (ADR 202)', () => {
    expect(accionDeAviso(av({ tipo: 'ticket.estado', entidad: 'tickets', entidad_id: ID }), null)?.ruta).toBe('/informe');
    expect(accionDeAviso(av({ tipo: 'ticket.mensaje', titulo: 'Te respondieron: x', entidad: 'tickets', entidad_id: ID }), null)?.ruta).toBe('/informe');
    expect(accionDeAviso(av({ tipo: 'ticket.nuevo', entidad: 'tickets', entidad_id: ID }), null)).toBeNull();
  });

  it('dice hace cuánto, con el día de Argentina', () => {
    expect(hace('2026-12-24T13:59:40Z', AHORA)).toBe('Recién');
    expect(hace('2026-12-24T13:55:00Z', AHORA)).toBe('Hace 5 min');
    expect(hace('2026-12-24T12:00:00Z', AHORA)).toBe('Hace 2 h');
    expect(hace('2026-12-24T02:05:00Z', AHORA)).toBe('Ayer 23:05');
    expect(hace('2026-12-20T14:00:00Z', AHORA)).toBe('20/12 11:00');
  });

  it('agrupa por día y pone lo urgente sin leer primero', () => {
    const g = agruparAvisos([
      av({ id: '1' }), av({ id: '2', tipo: 'ot.asignada_urgente', creado_en: '2026-12-24T12:00:00Z' }),
      av({ id: '3', creado_en: '2026-12-24T01:00:00Z' }), av({ id: '4', creado_en: '2026-12-20T14:00:00Z' }), av({ id: '5', creado_en: '2026-12-01T14:00:00Z' }),
      av({ id: '6', tipo: 'ot.asignada_urgente', creado_en: '2026-12-23T12:00:00Z' }),
    ], AHORA);
    expect(g.map((s) => [s.titulo, s.avisos.map((a) => a.id).join('')])).toEqual([['Urgente', '6'], ['Hoy', '21'], ['Ayer', '3'], ['Esta semana', '4'], ['Antes', '5']]);
  });

  it('el botón lleva a lo que hay que hacer', () => {
    expect(accionDeAviso(av({ entidad: 'ordenes_trabajo', entidad_id: ID }), null)).toEqual({ texto: 'Ver trabajo', ruta: `/ot/${ID}` });
    expect(accionDeAviso(av({ tipo: 'solicitud.retirar', entidad: 'solicitudes', entidad_id: ID }), null)).toEqual({ texto: 'Ver pedido', ruta: '/materiales' });
    expect(accionDeAviso(av({ tipo: 'tecnico.llego' }), null)).toBeNull();
  });

  it('pide la firma solo mientras falta', () => {
    const e = av({ tipo: 'herramienta.entregada', entidad: 'asignaciones_herramienta', entidad_id: ID, leida_en: '2026-12-24T13:30:00Z' });
    expect(accionDeAviso(e, new Set([ID]))).toEqual({ texto: 'Confirmar y firmar', ruta: `/entrega/${ID}` });
    expect(accionDeAviso({ ...e, tipo: 'herramienta.devuelta' }, new Set([ID]))).toEqual({ texto: 'Firmar devolución', ruta: `/devolucion/${ID}` });
    expect(faltaFirmar(e, new Set([ID]))).toBe(true);
    expect(accionDeAviso(e, new Set())).toBeNull();
    expect(faltaFirmar(e, new Set())).toBe(false);
  });

  it('todos los tipos tienen dibujo y lo que es para saber no va en rojo entero salvo urgencias', () => {
    for (const c of CODIGOS_AVISO) expect(dibujoAviso(c).icono, c).toBeTruthy();
    expect(dibujoAviso('ot.asignada_urgente').color).toBe('rojo');
    expect((AVISOS_PARA_SABER as readonly string[]).includes('solicitud.retirar')).toBe(false);
  });
});

describe('tituloCorto', () => {
  it('lo importante primero', () => {
    expect(tituloCorto('Te asignaron una OT: Preventivo mensual cámara de frío')).toBe('OT nueva: Preventivo mensual cámara de frío');
    expect(tituloCorto('Te asignaron la OT-000077: Cambiar tubos')).toBe('OT nueva: Cambiar tubos');
    expect(tituloCorto('Te prestaron: Amoladora')).toBe('Préstamo: Amoladora');
  });
  it('lo demás queda igual', () => {
    expect(tituloCorto('Te asignaron la limpieza del depósito')).toBe('Te asignaron la limpieza del depósito');
    expect(tituloCorto('Tu pedido está listo para retirar')).toBe('Tu pedido está listo para retirar');
  });
});
