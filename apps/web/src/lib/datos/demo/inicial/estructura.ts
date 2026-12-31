import 'server-only';
import type { Area, Traslado } from '@/lib/datos/tipos';
import type { CamposLegajo, EquipoDemo, EstadoDemo, LocalDemo } from '../tipos';

export const CONTRASENA_DEMO = 'demo1234';
export const LEGAJO_VACIO: CamposLegajo = {
  sector: '', vehiculo: '', talleRemera: '', tallePantalon: '', talleCalzado: '', talleCampera: '',
};

/** Locales, áreas y equipos de ejemplo. */
export function crearEstructura() {
  const locales = new Map<string, LocalDemo>();
  const local = (empresaId: string, id: string, nombre: string, extra: Partial<LocalDemo> = {}) =>
    locales.set(id, {
      id, empresaId, nombre, codigo: null, direccion: null, telefono: null, horario: null, lat: null, lng: null,
      radioM: 150, activo: true, ubicacionEstado: 'sin_ubicacion', ubicacionOrigen: null, version: 1,
      marca: null, localidad: null, razonSocial: null, cuit: null, ...extra,
    });
  local('emp-demo-1', 'loc-palermo', 'Palermo Soho', {
    codigo: 'PAL', direccion: 'Honduras 4800, CABA', telefono: '11 4831-0000', horario: 'Lun a dom 8 a 24',
    marca: 'Parrilla Sur', localidad: 'CABA', razonSocial: 'Sur Gastronómica SA', cuit: '30712345671',
    lat: -34.5885, lng: -58.4305, ubicacionEstado: 'validada', ubicacionOrigen: 'panel',
  });
  local('emp-demo-1', 'loc-belgrano', 'Belgrano', {
    codigo: 'BEL', direccion: 'Av. Cabildo 2200, CABA', lat: -34.5627, lng: -58.4565,
    marca: 'Parrilla Sur', localidad: 'CABA', razonSocial: 'Sur Gastronómica SA', cuit: '30712345671',
    ubicacionEstado: 'provisoria', ubicacionOrigen: 'tecnico',
  });
  local('emp-demo-1', 'loc-caballito', 'Caballito', {
    codigo: 'CAB', direccion: 'Av. Rivadavia 5100, CABA', marca: 'Café del Barrio', localidad: 'CABA',
    razonSocial: 'Barrio Norte SRL', cuit: '30709988774',
  });
  local('emp-demo-1', 'loc-recoleta', 'Recoleta Shopping Gastronómico Patio Norte', {
    codigo: 'REC', direccion: 'Vicente López 2050, CABA', lat: -34.5875, lng: -58.3935, radioM: 80,
    ubicacionEstado: 'validada', ubicacionOrigen: 'panel',
  });
  local('emp-demo-2', 'loc-cafe-centro', 'Café Centro', { codigo: 'CEN', direccion: 'Florida 300, CABA' });

  const areas = new Map<string, Area & { empresaId: string }>();
  const colores = ['#0284c7', '#ea580c', '#ca8a04', '#dc2626', '#16a34a'];
  ['Refrigeración', 'Gas', 'Electricidad', 'Cocción', 'Agua y sanitarios'].forEach((nombre, i) => {
    const id = `area-${i}`;
    areas.set(id, { id, empresaId: 'emp-demo-1', nombre, color: colores[i]!, activo: true, version: 1 });
  });
  areas.set('area-cafe', { id: 'area-cafe', empresaId: 'emp-demo-2', nombre: 'Máquinas de café', color: '#7c2d12', activo: true, version: 1 });

  const equipos = new Map<string, EquipoDemo>();
  const contadores = new Map<string, number>();
  const equipo = (empresaId: string, localId: string, areaId: string | null, nombre: string, extra: Partial<EquipoDemo> = {}) => {
    const n = (contadores.get(empresaId) ?? 0) + 1;
    contadores.set(empresaId, n);
    const id = `eq-${empresaId}-${n}`;
    equipos.set(id, {
      id, empresaId, localId, areaId, nombre, codigo: `EQ-${String(n).padStart(6, '0')}`,
      codigoQr: `${id.replace(/[^a-z0-9]/g, '')}${'0'.repeat(32)}`.slice(0, 32),
      tipo: null, marca: null, modelo: null, nroSerie: null, fechaInstalacion: null, garantiaHasta: null,
      ubicacionInterna: null, estado: 'operativo', notas: null, activo: true, version: 1, ...extra,
    });
  };
  equipo('emp-demo-1', 'loc-palermo', 'area-0', 'Cámara frigorífica', {
    tipo: 'Cámara', marca: 'Frío Sur', modelo: 'CF-300', nroSerie: 'FS-2021-0042', fechaInstalacion: '2021-03-15',
    garantiaHasta: '2024-03-15', ubicacionInterna: 'Depósito, fondo',
  });
  equipo('emp-demo-1', 'loc-palermo', 'area-3', 'Horno convector', {
    tipo: 'Horno', marca: 'Rational', modelo: 'iCombi Pro 6-1/1', nroSerie: 'E61SH21031234', ubicacionInterna: 'Cocina caliente',
  });
  equipo('emp-demo-1', 'loc-palermo', 'area-1', 'Freidora doble', { tipo: 'Freidora', marca: 'Morelli', estado: 'con_falla' });
  equipo('emp-demo-1', 'loc-palermo', 'area-0', 'Heladera exhibidora de postres', { tipo: 'Heladera', marca: 'Inelro' });
  equipo('emp-demo-1', 'loc-belgrano', 'area-0', 'Cámara de congelados', { tipo: 'Cámara', marca: 'Frío Sur', modelo: 'CC-200' });
  equipo('emp-demo-1', 'loc-belgrano', 'area-2', 'Tablero eléctrico principal', { tipo: 'Tablero', ubicacionInterna: 'Pasillo de servicio' });
  equipo('emp-demo-1', 'loc-belgrano', 'area-4', 'Termotanque', { tipo: 'Termotanque', marca: 'Rheem', estado: 'fuera_de_servicio' });
  equipo('emp-demo-1', 'loc-caballito', 'area-3', 'Plancha bifera', { tipo: 'Plancha', marca: 'Morelli' });
  equipo('emp-demo-1', 'loc-recoleta', 'area-0', 'Máquina de hielo', { tipo: 'Fabricadora de hielo', marca: 'Scotsman' });
  equipo('emp-demo-1', 'loc-recoleta', null, 'Lavavajillas industrial', { tipo: 'Lavavajillas', marca: 'Winterhalter' });
  equipo('emp-demo-2', 'loc-cafe-centro', 'area-cafe', 'Cafetera espresso 2 grupos', { tipo: 'Cafetera', marca: 'La Marzocco' });

  return { locales, areas, equipos, traslados: [] as Array<Traslado & { equipoId: string }>, contadores };
}

/** Proveedores (ADR 164): uno habilitado para el supervisor regional, uno solo de coordinación y uno que ya no se usa. */
export const crearProveedores = (): EstadoDemo['proveedores'] => [
  { id: 'prov-destapes', empresaId: 'emp-demo-1', nombre: 'Destapes del Sur', telefono: '11 5555-0303', notas: 'Atiende las 24 horas.', especialidades: ['area-4'], paraSupervisor: true, activo: true, version: 1 },
  { id: 'prov-frio', empresaId: 'emp-demo-1', nombre: 'Frío Norte Service', telefono: '11 5555-0404', notas: null, especialidades: ['area-0', 'area-2'], paraSupervisor: false, activo: true, version: 1 },
  { id: 'prov-gas', empresaId: 'emp-demo-1', nombre: 'Rubén Paz Gasista', telefono: '11 5555-0505', notas: null, especialidades: ['area-1'], paraSupervisor: false, activo: false, version: 1 },
];

/** Lista inicial de tipos de equipo, como privado.tipos_equipo_iniciales() (ADR 111). */
export const TIPOS_EQUIPO_INICIALES = [
  'Aire acondicionado', 'Anafe', 'Bomba de agua', 'Cafetera', 'Cámara frigorífica', 'Campana', 'Exhibidora',
  'Fabricadora de hielo', 'Freezer', 'Freidora', 'Grupo electrógeno', 'Heladera', 'Horno', 'Lavavajillas',
  'Matafuego', 'Plancha', 'Tablero eléctrico', 'Termotanque',
];
