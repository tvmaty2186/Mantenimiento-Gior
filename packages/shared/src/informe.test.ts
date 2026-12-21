import { describe, expect, it } from 'vitest';
import { diaEditable, dondeTarea, leerDias, leerInforme, sumarDias, validarTarea } from './informe';

describe('informe diario (ADR 144)', () => {
  it('lee el JSON de la base', () => {
    const i = leerInforme({
      fecha: '2026-12-21', tecnico: 'Tomás',
      tareas: [{ id: 't1', local_id: null, local: null, lugar: 'Taller', descripcion: 'Ordené', version: 2, creado_en: 'x' }],
      ordenes: [{ id: 'o1', numero: 12, titulo: 'Freidora', estado: 'en_curso', local: 'Palermo', de_ticket: true }],
      visitas: [{ tipo: 'salida', local: 'Palermo', registrada_en: 'y' }],
    });
    expect(i.tareas[0]).toMatchObject({ lugar: 'Taller', version: 2 });
    expect(dondeTarea(i.tareas[0]!)).toBe('Taller');
    expect(i.ordenes[0]).toMatchObject({ numero: 12, deTicket: true, programadaPara: null });
    expect(i.visitas[0]!.tipo).toBe('salida');
    expect(leerInforme(null).tareas).toEqual([]);
    expect(leerDias([{ fecha: '2026-12-20', tareas: 1, ordenes: 2, visitas: 0 }])[0]!.ordenes).toBe(2);
  });
  it('valida qué y dónde como la base', () => {
    expect(validarTarea({ localId: null, lugar: ' ', descripcion: 'x' })).toBe('donde');
    expect(validarTarea({ localId: 'l', lugar: '', descripcion: '  ' })).toBe('descripcion');
    expect(validarTarea({ localId: null, lugar: 'Taller', descripcion: 'Ordené' })).toBeNull();
  });
  it('días: se edita hoy y ayer', () => {
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(diaEditable('2026-12-20', '2026-12-21')).toBe(true);
    expect(diaEditable('2026-12-19', '2026-12-21')).toBe(false);
  });
});
