import 'server-only';
import { MARCA_INICIAL } from '@/lib/datos/marca';
import type { RolConPermisos } from '@/lib/datos/tipos';
import { diaDe } from '@/lib/fechas';
import { crearArchivos, crearDocumentos, crearImagenes } from './inicial/archivos';
import { crearEstructura, crearProveedores, LEGAJO_VACIO } from './inicial/estructura';
import { crearFormularios, crearRespuestas } from './inicial/formularios';
import { crearErrores } from './inicial/historial';
import { crearOrdenes, crearPlanes } from './inicial/ordenes';
import { copiarPlantillas } from './inicial/roles';
import { crearSeguimiento } from './inicial/seguimiento';
import { crearStock } from './inicial/stock';
import { crearTickets } from './inicial/tickets';
import { crearFichasTurno, crearTurnos } from './inicial/turnos';
import { entregaDemo } from './inicial/vehiculos';
import type { EmpresaDemo, EstadoDemo } from './tipos';

function crearEstado(): EstadoDemo {
  const empresas: EmpresaDemo[] = [
    { id: 'emp-demo-1', nombre: 'Gastronomía Demo S.A.', cuit: '30-71234567-8', usaStock: true, activo: true, creadoEn: '2026-11-02T12:00:00.000Z', version: 1 },
    { id: 'emp-demo-2', nombre: 'Cadena de Cafeterías Ejemplo', cuit: null, usaStock: false, activo: true, creadoEn: '2026-11-20T12:00:00.000Z', version: 1 },
    // Empresa dada de baja: se ve solo en la lista del superadministrador (ADR 034).
    { id: 'emp-demo-3', nombre: 'Bodegón Cerrado S.R.L.', cuit: '30-70000000-1', usaStock: false, activo: false, creadoEn: '2026-10-01T12:00:00.000Z', version: 1 },
  ];
  const roles = new Map<string, RolConPermisos & { empresaId: string }>();
  for (const e of empresas) copiarPlantillas(roles, e.id);
  const rol = (empresaId: string, nombre: string) =>
    [...roles.values()].find((r) => r.empresaId === empresaId && r.nombre === nombre)!.id;
  const estructura = crearEstructura();
  return conMasGente({
    empresas,
    roles,
    preferencias: new Map(),
    tiposEquipo: new Map(),
    errores: crearErrores(),
    ...estructura,
    formularios: crearFormularios(),
    ordenes: crearOrdenes(),
    proveedores: crearProveedores(),
    perfiles: new Map([
      ['emp-demo-1|usr-tec', { especialidades: ['area-0', 'area-2'], locales: ['loc-palermo', 'loc-belgrano'] }],
      ['emp-demo-1|usr-tec2', { especialidades: ['area-1', 'area-3', 'area-4'], locales: ['loc-belgrano', 'loc-caballito', 'loc-recoleta'] }],
    ]),
    turnos: crearTurnos(),
    turnosPublicados: new Map(),
    publicacionesTurnos: [],
    fichasTurno: crearFichasTurno(),
    legajos: new Map([
      ['emp-demo-1|usr-tec', {
        version: 1,
        datos: {
          ...LEGAJO_VACIO, sector: 'Mantenimiento', vehiculo: 'AB123CD Renault Kangoo',
          talleRemera: 'L', tallePantalon: '44', talleCalzado: '42', talleCampera: 'L',
        },
      }],
    ]),
    fotosLegajo: new Map(),
    tickets: crearTickets(),
    propuestasIa: [],
    respuestas: crearRespuestas(),
    planes: crearPlanes(),
    documentos: crearDocumentos(),
    archivos: crearArchivos(),
    marca: { nombre: MARCA_INICIAL, logo: null, version: 1 },
    imagenes: crearImagenes(),
    conformidades: new Map(),
    // Cierre de ejemplo (ADR 149): la OT-6 se finalizó desde la app nueva y no había nadie para firmar.
    cierres: new Map([
      ['ot-6', {
        empresaId: 'emp-demo-1', tecnicoNombre: 'Tamara Técnica', fecha: '2026-12-02T15:10:00.000Z',
        comentario: 'Cambié la térmica de la línea 3 y probé todo el tablero. Quedó andando.',
        firmaTecnico: [[[40, 120], [80, 60], [120, 140], [160, 70], [200, 130], [240, 80], [280, 120], [320, 90], [360, 110], [400, 100]]],
        motivoSinFirma: 'El local estaba cerrado; avisé por teléfono al encargado.',
        materiales: [
          { descripcion: 'Térmica bipolar 32 A', unidad: 'u', cantidad: 1, deLoEntregado: true },
          { descripcion: 'Precintos', unidad: 'u', cantidad: 6, deLoEntregado: false },
        ],
      }],
    ]),
    ...crearStock(),
    ...crearSeguimiento(),
    usuarios: [
      {
        usuarioId: 'usr-admin', nombre: 'Ana Administradora', email: 'admin@demo.gior', esSuperadmin: true,
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Gerente'), 'emp-demo-2': rol('emp-demo-2', 'Gerente') },
      },
      {
        usuarioId: 'usr-coord', nombre: 'Carlos Coordinador', email: 'coordinador@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Jefe de área') },
      },
      {
        usuarioId: 'usr-tec', nombre: 'Tomás Técnico', email: 'tecnico@demo.gior', telefono: '11 5555-0202',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Técnico') },
      },
      {
        usuarioId: 'usr-tec2', nombre: 'Tamara Técnica', email: 'tecnico2@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Técnico') },
      },
      {
        usuarioId: 'usr-enc', nombre: 'Elena Encargada', email: 'encargado@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Encargado de local') },
        locales: { 'emp-demo-1': ['loc-palermo'] },
      },
      {
        usuarioId: 'usr-sup', nombre: 'Sergio Supervisor', email: 'supervisor@demo.gior', telefono: '11 5555-0101',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Coordinador regional') },
        locales: { 'emp-demo-1': ['loc-palermo', 'loc-belgrano'] },
        tecnicosACargo: { 'emp-demo-1': ['usr-tec2'] },
      },
    ],
  });
}

// Un solo estado por proceso (sobrevive a recargas en desarrollo).
const global = globalThis as unknown as { __giorDemo?: EstadoDemo };
export const estado = () => (global.__giorDemo ??= crearEstado());

function conMasGente(e: EstadoDemo): EstadoDemo {
  if (process.env.GIOR_DEMO_GENTE !== '1') return e;
  const ahora = Date.now();
  const hoy = diaDe(new Date(ahora));
  const hace = (min: number) => new Date(ahora - min * 60_000).toISOString();
  const base = e.locales.get('loc-palermo')!;
  const local = (id: string, nombre: string, marca: string, lat: number, lng: number) => e.locales.set(id, { ...base, id, nombre, marca, lat, lng, radioM: 100, codigo: null });
  local('loc-flores', 'Kentucky Flores', 'Kentucky', -34.6287, -58.4635);
  local('loc-dandy', 'Dandy Palermo', 'Dandy', -34.5802, -58.4242);
  local('loc-abasto', 'Sbarro Abasto', 'Sbarro', -34.6037, -58.4105);
  local('loc-once', 'Kentucky Once', 'Kentucky', -34.6092, -58.4065);
  local('loc-chill', 'Chicken Chill Caballito', 'Chicken Chill', -34.6188, -58.4412);
  const tecnico = e.usuarios.find((u) => u.usuarioId === 'usr-tec')!;
  const gente: Array<[string, string, string | null, number, [number, number] | null]> = [
    ['juan', 'Juan Pérez', 'loc-flores', 1, null], ['lucia', 'Lucía Ruiz', 'loc-flores', 3, null], ['martin', 'Martín Silva', 'loc-dandy', 12, null],
    ['bruno', 'Bruno Paz', 'loc-dandy', 6, null], ['ana', 'Ana Torres', 'loc-abasto', 2, null], ['jorge', 'Jorge Vera', 'loc-abasto', 2, null],
    ['pedro', 'Pedro Gómez', null, 1, [-34.615, -58.43]], ['diego', 'Diego Sosa', null, 1, [-34.615, -58.43]], ['sofia', 'Sofía Paz', null, 18, [-34.60, -58.45]],
    ['carlos', 'Carlos Díaz', 'sit-taller', 4, null], ['luis', 'Luis Mora', null, 40, [-34.59, -58.44]], ['raul', 'Raúl Benítez', null, 55, [-34.62, -58.40]], ['nico', 'Nicolás Ferro', null, -1, null],
  ];
  for (const [id, nombre, lugar, min, punto] of gente) {
    const usuarioId = `usr-g-${id}`;
    e.usuarios.push({ usuarioId, nombre, email: `${id}@demo.gior`, membresias: { ...tecnico.membresias } });
    const l = lugar ? (e.locales.get(lugar) ?? e.sitios.get(lugar)) : null;
    const p = l ? [l.lat!, l.lng!] : punto;
    if (p) {
      e.posiciones.push({ id: `pos-g-${id}`, empresaId: 'emp-demo-1', usuarioId, lat: p[0]!, lng: p[1]!, precisionM: 10, origen: 'seguimiento', simulada: false, sinConexion: false, registradaEn: hace(min) });
    }
    if (lugar?.startsWith('loc-')) {
      e.marcasVisita.push({ id: `vis-g-${id}`, empresaId: 'emp-demo-1', usuarioId, localId: lugar, tipo: 'llegada', fecha: hace(95 + id.length), distanciaLocalM: 10, sinConexion: false });
    }
  }
  const cuadrilla = (numero: number, ids: string[], vehiculoId: string | null) => {
    const id = `cua-g-${numero}`;
    e.cuadrillas.push({
      id, empresaId: 'emp-demo-1', fecha: hoy, numero, creadoEn: hace(180), creadoPor: 'usr-coord', desdePanel: true, terminadaEn: null,
      integrantes: ids.map((x) => ({ id: `cin-g-${x}`, usuarioId: `usr-g-${x}`, estado: 'confirmado' as const, desde: hace(170), hasta: null })),
    });
    if (vehiculoId) e.entregasVehiculo.push(entregaDemo(`evh-${vehiculoId}`, vehiculoId, `usr-g-${ids[0]}`, hace(200), { kilometros: e.vehiculos.find((v) => v.id === vehiculoId)?.kilometros ?? 0 }));
  };
  for (const [n, nombre] of [[4, 'Kangoo 4'], [5, 'Kangoo 5'], [6, 'Fiorino 6']] as const) {
    e.vehiculos.push({ id: `veh-${n}`, empresaId: 'emp-demo-1', nombre, patente: `AE10${n}FG`, modelo: null, activo: true, version: 1, kilometros: 20000 + n * 3100 });
  }
  cuadrilla(2, ['pedro', 'diego'], 'veh-4');
  cuadrilla(3, ['juan', 'lucia'], 'veh-5');
  cuadrilla(4, ['ana', 'jorge'], 'veh-2');
  cuadrilla(5, ['martin', 'bruno'], null);
  cuadrilla(6, ['luis', 'raul'], null);
  const modelo = [...e.ordenes.values()][0]!;
  const orden = (id: string, numero: number, titulo: string, localId: string, estadoOt: 'en_curso' | 'asignada', quienes: string[]) =>
    e.ordenes.set(id, {
      ...modelo, id, numero, titulo, localId, estado: estadoOt, equipos: [], ticketId: null, historial: [], programadaPara: hace(0), iniciadaEn: estadoOt === 'en_curso' ? hace(90) : null, finalizadaEn: null,
      asignados: quienes.map((x, i) => ({ id: `usr-g-${x}`, principal: i === 0 })),
    });
  orden('ot-g-1', 1042, 'La heladera no enfría', 'loc-flores', 'en_curso', ['juan', 'lucia']);
  orden('ot-g-2', 1045, 'Cambiar luces del salón', 'loc-dandy', 'en_curso', ['martin']);
  orden('ot-g-3', 1039, 'El horno se apaga solo', 'loc-abasto', 'en_curso', ['ana']);
  orden('ot-g-4', 1047, 'Pérdida de agua en el baño', 'loc-once', 'asignada', ['pedro', 'diego']);
  const pedido = [...e.tickets.values()].find((t) => t.estado === 'abierto')!;
  e.tickets.set('tic-g-1', { ...pedido, id: 'tic-g-1', numero: 901, localId: 'loc-chill', titulo: 'No cierra la puerta del baño' });
  return e;
}
