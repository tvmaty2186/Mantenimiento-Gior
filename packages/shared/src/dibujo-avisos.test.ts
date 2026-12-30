import { describe, expect, it } from 'vitest';
import { dibujoDeAviso, esAvisoUrgente } from './dibujo-avisos';
import { avisosDisponibles, avisosParaElegir, CODIGOS_AVISO, TIPOS_AVISO } from './avisos';
import { crearPermisosEfectivos, CODIGOS_PERMISO } from './permisos';

describe('dibujo de los avisos (ADR 182)', () => {
  it('mismo criterio que la app: urgente rojo, trabajo nuevo azul, firma amarilla, listo verde, info gris', () => {
    expect(dibujoDeAviso('ot.inmediata')).toEqual({ color: 'rojo', dibujo: 'urgente' });
    expect(dibujoDeAviso('ot.asignada')).toEqual({ color: 'azul', dibujo: 'trabajo' });
    expect(dibujoDeAviso('entrega.para_confirmar').color).toBe('ambar');
    expect(dibujoDeAviso('entrega.recibida').color).toBe('verde');
    expect(dibujoDeAviso('tecnico.se_fue').color).toBe('gris');
    expect(esAvisoUrgente('local.urgencia')).toBe(true);
  });
  it('cómo terminó lo dice el título', () => {
    expect(dibujoDeAviso('local.ot_estado', 'Terminaron: Pierde agua').color).toBe('verde');
    expect(dibujoDeAviso('local.ot_estado', 'Empezaron: Pierde agua').color).toBe('azul');
    expect(dibujoDeAviso('ticket.estado', 'Resuelto: X').color).toBe('verde');
  });
  it('todo aviso del catálogo tiene color propio o de su tema', () => {
    for (const c of CODIGOS_AVISO) expect(dibujoDeAviso(c).dibujo, c).not.toBe('aviso');
    expect(dibujoDeAviso('algo.nuevo')).toEqual({ color: 'gris', dibujo: 'aviso' });
  });
});

describe('Mis avisos según el rol (ADR 182)', () => {
  const todo = crearPermisosEfectivos(CODIGOS_PERMISO.map((permiso) => ({ permiso, alcance: 'empresa' as const })));
  const tecnico = crearPermisosEfectivos([
    { permiso: 'ordenes.ejecutar', alcance: 'propio' },
    { permiso: 'informe_diario.cargar', alcance: 'propio' },
    { permiso: 'herramientas.ver', alcance: 'propio' },
  ]);
  it('al administrador no se le ofrecen los del técnico', () => {
    const elegir = avisosParaElegir(todo);
    expect(elegir).not.toContain('cuadrilla.invitacion');
    expect(elegir).not.toContain('vehiculo.multa');
    expect(elegir).toContain('ticket.nuevo');
    expect(elegir.length).toBeLessThan(avisosDisponibles(todo).length);
  });
  it('al técnico sí', () => {
    const elegir = avisosParaElegir(tecnico);
    expect(elegir).toContain('cuadrilla.invitacion');
    expect(elegir.every((c) => ['mis_tareas', 'entregas'].includes(TIPOS_AVISO[c].grupo))).toBe(true);
  });
});
