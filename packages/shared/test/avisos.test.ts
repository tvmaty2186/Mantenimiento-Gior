import { describe, expect, it } from 'vitest';
import { CODIGOS_AVISO, avisoActivo, avisosDisponibles, crearPermisosEfectivos, esCodigoPermiso, TIPOS_AVISO } from '../src';

const tecnico = crearPermisosEfectivos([
  { permiso: 'ordenes.ver', alcance: 'propio' },
  { permiso: 'ordenes.ejecutar', alcance: 'propio' },
  { permiso: 'entregas.ver', alcance: 'propio' },
]);
const encargado = crearPermisosEfectivos([
  { permiso: 'ordenes.ver', alcance: 'locales_asignados' },
  { permiso: 'tickets.crear', alcance: 'locales_asignados' },
]);
const gerente = crearPermisosEfectivos([
  { permiso: 'ordenes.ver', alcance: 'empresa' },
  { permiso: 'ordenes.asignar', alcance: 'empresa' },
]);

describe('catálogo de avisos', () => {
  it('cada aviso usa permisos que existen y un código válido', () => {
    for (const c of CODIGOS_AVISO) {
      expect(c).toMatch(/^[a-z_]+\.[a-z_]+$/);
      for (const p of TIPOS_AVISO[c].permisos) expect(esCodigoPermiso(p)).toBe(true);
    }
  });

  it('a cada uno le muestra lo suyo', () => {
    expect(avisosDisponibles(tecnico)).toContain('ot.asignada');
    expect(avisosDisponibles(tecnico)).toContain('entrega.asignada');
    expect(avisosDisponibles(tecnico)).not.toContain('stock.bajo_minimo');
    expect(avisosDisponibles(encargado)).toContain('local.urgencia');
    expect(avisosDisponibles(encargado)).toContain('ticket.estado');
    expect(avisosDisponibles(encargado)).not.toContain('ot.asignada');
  });

  it('"mi local" viene prendido para el encargado y apagado para la gerencia, que lo puede prender', () => {
    expect(avisoActivo('local.urgencia', {}, encargado)).toBe(true);
    expect(avisoActivo('local.urgencia', {}, gerente)).toBe(false);
    expect(avisoActivo('local.urgencia', { 'local.urgencia': true }, gerente)).toBe(true);
    expect(avisoActivo('ot.inmediata', {}, gerente)).toBe(true);
    expect(avisoActivo('ot.inmediata', { 'ot.inmediata': false }, gerente)).toBe(false);
  });
});
