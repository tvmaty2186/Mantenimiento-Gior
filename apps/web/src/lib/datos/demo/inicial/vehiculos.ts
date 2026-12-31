import 'server-only';
import { diaDe } from '@/lib/fechas';
import type { EntregaVehiculoDemo, EstadoDemo, EventoVehiculoDemo, VehiculoDemo } from '../tipos';

/**
 * Con GIOR_DEMO_GENTE=1 la demo tiene un día cargado en Cuadrillas en vivo (ADR 155): más locales y técnicos, en todos
 * los estados. Es para las capturas y los videos del manual; las pruebas usan la demo de siempre.
 */
/** Vehículos (ADR 156): Tomás tiene la Kangoo 1 desde hoy (antes la tuvo Tamara), con pendientes y una multa; la Partner está libre. */
export function crearVehiculos(ahora: number): Pick<EstadoDemo, 'vehiculos' | 'entregasVehiculo' | 'reglasVehiculo' | 'eventosVehiculo' | 'multasVehiculo'> {
  const hace = (dias: number, horas = 0) => new Date(ahora - dias * 86_400_000 - horas * 3_600_000).toISOString();
  const v = (id: string, nombre: string, patente: string | null, modelo: string | null, kilometros: number | null, activo = true): VehiculoDemo =>
    ({ id, empresaId: 'emp-demo-1', nombre, patente, modelo, activo, version: 1, kilometros });
  const bien = { limpieza: true, combustible: true, aceite: true, agua: true, ruedas: true };
  const evento = (id: string, vehiculoId: string, titulo: string, otros: Partial<EventoVehiculoDemo>): EventoVehiculoDemo => ({
    id, vehiculoId, titulo, detalle: null, reglaId: null, avisoAntes: 0, venceKm: null, venceEl: null, estado: 'pendiente', creadoEn: hace(1), creadoPor: 'usr-coord',
    cerradoEn: null, cerradoPorId: null, cerradoKm: null, ...otros,
  });
  return {
    vehiculos: [
      v('veh-1', 'Kangoo 1', 'AB123CD', 'Renault Kangoo', 99640), v('veh-2', 'Partner 2', 'AC456DE', 'Peugeot Partner', 61208), v('veh-3', 'Kangoo 3', null, null, null, false),
    ],
    entregasVehiculo: [
      entregaDemo('evh-1', 'veh-1', 'usr-tec', hace(0, 0.5), { anteriorId: 'usr-tec2', kilometros: 99640, control: { ...bien, combustible: false }, nota: 'Vino con el tanque en reserva', conforme: true }),
      entregaDemo('evh-2', 'veh-1', 'usr-tec2', hace(14), { anteriorId: 'usr-tec', estado: 'terminada', hasta: hace(0, 0.5), kilometros: 96310, conforme: true }),
      entregaDemo('evh-3', 'veh-1', 'usr-tec', hace(22), { estado: 'terminada', hasta: hace(14), kilometros: 94120, control: { ...bien, limpieza: false } }),
      entregaDemo('evh-4', 'veh-2', 'usr-tec', hace(30), { estado: 'terminada', hasta: hace(22), kilometros: 61208 }),
    ],
    reglasVehiculo: [
      { id: 'reg-1', empresaId: 'emp-demo-1', vehiculoId: null, titulo: 'Cambio de aceite', tipo: 'cada_km', valor: 10000, avisoAntes: 500, activo: true, version: 1 },
      { id: 'reg-2', empresaId: 'emp-demo-1', vehiculoId: null, titulo: 'Cambiar matafuego', tipo: 'cada_meses', valor: 12, avisoAntes: 15, activo: true, version: 1 },
    ],
    eventosVehiculo: [
      evento('evt-1', 'veh-1', 'Lavar la unidad', { venceEl: diaDe(new Date(ahora + 2 * 86_400_000)) }),
      evento('evt-2', 'veh-1', 'Cambio de aceite', { reglaId: 'reg-1', avisoAntes: 500, venceKm: 100000, creadoPor: null }),
      evento('evt-3', 'veh-1', 'Cambiar matafuego', { reglaId: 'reg-2', avisoAntes: 15, venceEl: diaDe(new Date(ahora + 200 * 86_400_000)), creadoPor: null }),
      evento('evt-4', 'veh-2', 'Cambio de aceite', { reglaId: 'reg-1', avisoAntes: 500, venceKm: 70000, creadoPor: null }),
      evento('evt-5', 'veh-2', 'Cambiar matafuego', { reglaId: 'reg-2', avisoAntes: 15, venceEl: diaDe(new Date(ahora + 120 * 86_400_000)), creadoPor: null }),
      evento('evt-6', 'veh-1', 'Arreglar luz de freno', { estado: 'hecho', creadoEn: hace(12), cerradoEn: hace(10), cerradoPorId: 'usr-tec2', cerradoKm: 97100 }),
    ],
    multasVehiculo: [
      {
        id: 'mul-1', vehiculoId: 'veh-1', usuarioId: 'usr-tec2', fecha: diaDe(new Date(ahora - 8 * 86_400_000)), hora: '10:32', motivo: 'Exceso de velocidad', lugar: 'Av. General Paz 4500',
        acta: 'B-0012345', importe: 185000, venceEl: diaDe(new Date(ahora + 22 * 86_400_000)), pagadaEn: null, anulada: false, eraYo: true, version: 1,
      },
    ],
  };
}
/** Una entrega ya recibida, con todo bien salvo lo que se diga. */
export function entregaDemo(id: string, vehiculoId: string, usuarioId: string, desde: string, otros: Partial<EntregaVehiculoDemo> = {}): EntregaVehiculoDemo {
  return {
    id, vehiculoId, usuarioId, anteriorId: null, estado: 'vigente', desdePanel: false, desde, hasta: null, kilometros: 0,
    control: { limpieza: true, combustible: true, aceite: true, agua: true, ruedas: true }, nota: null, conforme: null, ...otros,
  };
}
