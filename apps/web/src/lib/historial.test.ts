import { describe, expect, it } from 'vitest';
import { camposCambiados, nombreCampo, resumenCambios, tituloRegistro, valorLegible } from './historial';

describe('historial legible (informe 16/12)', () => {
  it('nombra los campos sin nombres internos', () => {
    expect(nombreCampo('ticket_id')).toBe('Ticket');
    expect(nombreCampo('alguna_cosa_id')).toBe('Alguna cosa');
    expect(camposCambiados('INSERT', null, { titulo: 'x', hash_contenido: 'a' })).toEqual(['titulo']);
  });

  it('muestra antes → después con palabras comunes', () => {
    const antes = { estado: 'asignada', titulo: 'A' };
    const despues = { estado: 'en_curso', titulo: 'B' };
    expect(resumenCambios('UPDATE', antes, despues, camposCambiados('UPDATE', antes, despues))).toBe(
      'Estado: Asignada → En curso; Título: A → B',
    );
    expect(valorLegible('en_panol')).toBe('En pañol');
    expect(valorLegible('de_baja')).toBe('De baja');
    expect(valorLegible('2026-12-16')).toBe('16/12/2026');
    expect(valorLegible('0b8c0b5e-1f1a-4c2b-9a51-6a0e1d2c3b4a')).toBe('Otro registro (vinculado)');
  });

  it('dice de qué es cada fila', () => {
    expect(tituloRegistro(null, { numero: 1, titulo: 'Pedido' }, { tabla: 'solicitudes' })).toBe('SOL-000001 · Pedido');
    const nombres = new Map([['u1', 'Matías']]);
    const codigos = new Map([['o1', 'OT-000012']]);
    expect(tituloRegistro(null, { usuario_id: 'u1', fecha: '2026-12-16' }, { tabla: 'turnos', nombres })).toBe('Matías · 16/12/2026');
    expect(tituloRegistro(null, { ot_id: 'o1', texto: '' }, { tabla: 'ot_comentarios', codigos })).toBe('OT-000012');
  });
});
