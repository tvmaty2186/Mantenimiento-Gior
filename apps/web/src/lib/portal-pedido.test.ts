import { describe, expect, it } from 'vitest';
import type { VisitaPedido } from './datos/tipos';
import { cuandoVa, estadoDelPedido, quienesVan, textoEventoPortal } from './portal-pedido';

// Lunes 28/12/2026 12:00 en Argentina.
const AHORA = new Date('2026-12-28T15:00:00Z');
const visita = (v: Partial<VisitaPedido>): VisitaPedido => ({
  otNumero: 12, estado: 'asignada', programadaPara: null, iniciadaEn: null, finalizadaEn: null, tecnicos: ['Tomás Técnico'], ...v,
});
const base = { motivo: null, puedeFirmar: false, firma: null };

describe('cuandoVa', () => {
  it('dice hoy, mañana o el día, con la hora si la tiene', () => {
    expect(cuandoVa('2026-12-28T20:00:00Z', AHORA)).toBe('hoy a las 17:00');
    expect(cuandoVa('2026-12-29T13:00:00Z', AHORA)).toBe('mañana a las 10:00');
    expect(cuandoVa('2026-12-31T13:00:00Z', AHORA)).toMatch(/^el \S+ 31\/12 a las 10:00$/);
    // Sin hora (00:00 en Argentina): solo el día.
    expect(cuandoVa('2026-12-29T03:00:00Z', AHORA)).toBe('mañana');
  });
});

describe('quienesVan', () => {
  it('usa el nombre de pila', () => {
    expect(quienesVan(['Tomás Técnico'])).toBe('Tomás');
    expect(quienesVan(['Tomás Técnico', 'Tamara Técnica'])).toBe('Tomás y Tamara');
    expect(quienesVan([])).toBe('El técnico');
  });
});

describe('estadoDelPedido', () => {
  it('sin técnico: recibido', () => {
    expect(estadoDelPedido({ ...base, estado: 'abierto', visita: null }, AHORA)).toEqual({ estado: 'recibido', proximo: 'Todavía no asignamos técnico' });
    expect(estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: visita({ tecnicos: [] }) }, AHORA).estado).toBe('recibido');
  });
  it('con técnico y día: quién va y cuándo', () => {
    const e = estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: visita({ programadaPara: '2026-12-29T13:00:00Z' }) }, AHORA);
    expect(e).toEqual({ estado: 'asignado', proximo: 'Tomás va mañana a las 10:00' });
  });
  it('si el día ya pasó, no dice que va', () => {
    const e = estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: visita({ programadaPara: '2026-12-26T13:00:00Z' }) }, AHORA);
    expect(e.proximo).toMatch(/^Tomás tenía que ir el \S+ 26\/12 a las 10:00\. Te avisamos el día nuevo\.$/);
  });
  it('trabajando, para firmar, firmado y con problema', () => {
    expect(estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: visita({ estado: 'en_curso', iniciadaEn: '2026-12-28T13:30:00Z' }) }, AHORA).proximo)
      .toBe('Tomás está trabajando desde las 10:30');
    const terminada = visita({ estado: 'finalizada', finalizadaEn: '2026-12-26T14:20:00Z' });
    expect(estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: terminada, puedeFirmar: true }, AHORA).estado).toBe('firmar');
    // ADR 202: lo que reportó un técnico no se le pide firmar ni cerrar al encargado.
    expect(estadoDelPedido({ ...base, tipo: 'tecnico', estado: 'convertido_en_ot', visita: terminada, puedeFirmar: true }, AHORA).estado).toBe('terminado');
    expect(estadoDelPedido({ ...base, tipo: 'tecnico', estado: 'resuelto', visita: terminada, puedeFirmar: true }, AHORA)).toEqual({ estado: 'terminado', proximo: 'Terminado el 26/12' });
    expect(estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: terminada, puedeFirmar: false }, AHORA)).toEqual({ estado: 'terminado', proximo: 'Terminado el 26/12' });
    expect(estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: terminada, puedeFirmar: true, firma: { conforme: true } }, AHORA).estado).toBe('terminado');
    expect(estadoDelPedido({ ...base, estado: 'convertido_en_ot', visita: terminada, puedeFirmar: true, firma: { conforme: false } }, AHORA).estado).toBe('revisar');
  });
  it('un pedido terminado nunca dice "todavía sin día"', () => {
    const e = estadoDelPedido({ ...base, estado: 'cerrado', visita: visita({ estado: 'validada', finalizadaEn: '2026-12-26T14:20:00Z' }) }, AHORA);
    expect(e.proximo).toBe('Terminado el 26/12');
  });
  it('rechazado muestra el motivo', () => {
    expect(estadoDelPedido({ ...base, estado: 'rechazado', motivo: 'Lo arregla el shopping', visita: null }, AHORA).proximo).toBe('No se hará: Lo arregla el shopping');
  });
});

describe('textoEventoPortal', () => {
  it('pasa los mensajes automáticos a palabras del encargado', () => {
    expect(textoEventoPortal('Se creó la OT-000012')).toBe('Pasamos tu pedido a los técnicos');
    expect(textoEventoPortal('Se creó la OT-000012 automáticamente')).toBe('Pasamos tu pedido a los técnicos');
    expect(textoEventoPortal('Con OT')).toBe('Pasamos tu pedido a los técnicos');
    expect(textoEventoPortal('Resuelto: la OT se terminó y se validó')).toBe('Terminaron el trabajo');
    expect(textoEventoPortal('Rechazado: no corresponde')).toBe('No se hará: no corresponde');
    expect(textoEventoPortal('Unido al ticket TK-000003')).toBe('Lo juntamos con otro pedido igual');
    expect(textoEventoPortal('Algo del ticket (OT-000004)')).toBe('Algo del pedido');
  });
});
