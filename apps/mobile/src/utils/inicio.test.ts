import { describe, expect, it } from 'vitest';
import { RESUMEN_VACIO, agruparOrdenes, botonesInicio, cuando, fechaLarga, grupoOrden } from './inicio';
import { diasDelMes, nombreMes, sumarMes } from './turnos';
import type { OrdenApp } from './ordenes';

const TECNICO = new Set(['agenda.ver', 'entregas.ver', 'herramientas.ver', 'ordenes.ejecutar', 'ordenes.ver', 'solicitudes.crear', 'solicitudes.ver', 'turnos.ver', 'informe_diario.cargar', 'informe_diario.ver']);
const SUPERVISOR = new Set(['ordenes.ejecutar', 'ordenes.ver', 'recorridas.iniciar', 'tickets.ver']);

const ot = (estado: OrdenApp['estado'], programadaPara: string | null): OrdenApp => ({
  id: estado + programadaPara, numero: 1, titulo: 'x', descripcion: null, estado, prioridad: 'media', tipo: 'correctiva',
  local: 'L', programadaPara, venceEn: null, version: 1,
});

describe('botones del inicio (ADR 121)', () => {
  it('el técnico ve sus funciones con la burbuja de lo pendiente', () => {
    const b = botonesInicio(TECNICO, { ...RESUMEN_VACIO, avisos: 3, entregas: 1, devoluciones: 1, herramientas_vencidas: 1, auditorias: 2, pedidos_para_retirar: 1, locales: 4 }, 5);
    expect(b.map((x) => x.ruta)).toEqual(['/almanaque', '/informe', '/avisos', '/a-cargo', '/auditorias', '/materiales', '/pedir', '/turnos', '/locales', '/perfil']);
    expect(b.find((x) => x.ruta === '/almanaque')).toMatchObject({ titulo: 'Mis OT', cantidad: 0, detalle: '5 abiertas', alerta: false, grupo: 'trabajo' });
    expect(b.find((x) => x.ruta === '/a-cargo')).toMatchObject({ alerta: true, grupo: 'cosas' });
    expect(b.find((x) => x.ruta === '/a-cargo')).toMatchObject({ cantidad: 3, detalle: '3 para revisar' });
    expect(b.find((x) => x.ruta === '/auditorias')?.cantidad).toBe(2);
    expect(b.find((x) => x.ruta === '/locales')?.detalle).toBe('4 locales');
    expect(b.find((x) => x.ruta === '/informe')).toMatchObject({ titulo: 'Informe diario', detalle: 'OT y tareas del día' });
  });
  it('la burbuja roja de Mis OT es solo para las atrasadas (ADR 180)', () => {
    const b = botonesInicio(TECNICO, RESUMEN_VACIO, 4, 1).find((x) => x.ruta === '/almanaque');
    expect(b).toMatchObject({ cantidad: 1, detalle: '1 atrasada', alerta: true });
  });
  it('sin pendientes no hay burbuja y el detalle lo dice', () => {
    const v = botonesInicio(TECNICO, { ...RESUMEN_VACIO, vehiculo: { nombre: 'Kangoo 1', pendientes: 2 } }, 0).find((x) => x.ruta === '/vehiculo');
    expect(v).toMatchObject({ titulo: 'Vehículo asignado', detalle: 'Kangoo 1', cantidad: 2 });
    const b = botonesInicio(TECNICO, RESUMEN_VACIO, 0);
    expect(b.some((x) => x.ruta === '/vehiculo')).toBe(false);
    expect(b.every((x) => x.cantidad === 0)).toBe(true);
    expect(b.find((x) => x.ruta === '/almanaque')?.detalle).toBe('Sin OT abiertas');
    expect(b.find((x) => x.ruta === '/locales')).toBeUndefined();
  });
  it('quien no tiene un permiso no ve ese botón', () => {
    const rutas = botonesInicio(SUPERVISOR, { ...RESUMEN_VACIO, locales: 2 }, 0).map((x) => x.ruta);
    expect(rutas).toEqual(['/almanaque', '/avisos', '/locales', '/perfil']);
  });
  it('el turno de hoy aparece en el botón de turnos', () => {
    const b = botonesInicio(TECNICO, { ...RESUMEN_VACIO, turno_hoy: { nombre: 'Mañana', sigla: 'M', color: '#000', tipo: 'trabajo', inicio: null, fin: null } }, 0);
    expect(b.find((x) => x.ruta === '/turnos')?.detalle).toBe('Hoy: Mañana');
  });
});

describe('Mis OT agrupadas', () => {
  const hoy = '2026-12-19';
  it('cada OT va a su grupo', () => {
    expect(grupoOrden(ot('en_curso', null), hoy)).toBe('ahora');
    expect(grupoOrden(ot('asignada', '2026-12-19T22:00:00Z'), hoy)).toBe('hoy');
    expect(grupoOrden(ot('asignada', '2026-12-20T02:00:00Z'), hoy)).toBe('hoy'); // 23:00 del 19 en Argentina
    expect(grupoOrden(ot('asignada', '2026-12-18T12:00:00Z'), hoy)).toBe('hoy'); // atrasada
    expect(grupoOrden(ot('asignada', '2026-12-21T12:00:00Z'), hoy)).toBe('proximas');
    expect(grupoOrden(ot('pausada', null), hoy)).toBe('pausadas');
  });
  it('los grupos vacíos no aparecen', () => {
    expect(agruparOrdenes([ot('pausada', null)], hoy).map((g) => g.grupo)).toEqual(['pausadas']);
  });
  it('cuándo: hoy, mañana, ayer o el día con dd/mm y 24 h', () => {
    expect(cuando('2026-12-19T16:00:00Z', hoy)).toBe('Hoy 13:00');
    expect(cuando('2026-12-20T12:30:00Z', hoy)).toBe('Mañana 09:30');
    expect(cuando('2026-12-18T23:00:00Z', hoy)).toBe('Ayer 20:00');
    expect(cuando('2026-12-22T17:00:00Z', hoy)).toBe('Mar 22/12 14:00');
    expect(cuando(null, hoy)).toBe('');
  });
  it('cuándo de una OT sin hora (ADR 133): solo el día', () => {
    expect(cuando('2026-12-19T03:00:00Z', hoy)).toBe('Hoy');
    expect(cuando('2026-12-22T03:00:00Z', hoy)).toBe('Mar 22/12');
  });
  it('fecha larga del saludo', () => {
    expect(fechaLarga('2026-12-19')).toBe('Sábado 19/12/2026');
  });
});

describe('calendario de turnos', () => {
  it('días del mes, nombre y meses corridos', () => {
    expect(diasDelMes('2026-02')).toHaveLength(28);
    expect(diasDelMes('2026-12')[0]).toEqual({ fecha: '2026-12-01', nombre: 'Martes' });
    expect(nombreMes('2026-12')).toBe('Diciembre 2026');
    expect(sumarMes('2026-12', 1)).toBe('2027-01');
    expect(sumarMes('2026-01', -1)).toBe('2025-12');
  });
});
