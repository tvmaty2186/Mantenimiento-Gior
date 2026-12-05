import 'server-only';
import { cookies } from 'next/headers';
import {
  CODIGOS_PERMISO,
  normalizarCodigoQr,
  PERMISOS,
  todosLosCampos,
  type Alcance,
  type CodigoPermiso,
  type DefinicionFormulario,
} from '@gior/shared';
import type {
  Area,
  DatosEquipo,
  DatosLocal,
  EmpresaResumen,
  Equipo,
  ComentarioOrden,
  EstadoOrden,
  Formulario,
  FormularioResumen,
  Orden,
  OrdenResumen,
  PasoHistorialOrden,
  Local,
  PermisoAsignado,
  Repositorio,
  Resultado,
  RolConPermisos,
  Sesion,
  Traslado,
  VersionFormulario,
} from './tipos';

/**
 * Repositorio de DEMOSTRACIÓN: datos en memoria para desarrollar y probar la interfaz sin Supabase.
 * No es seguro ni persistente: solo se activa con GIOR_MODO_DEMO=1 y nunca en producción.
 * Replica las reglas principales de la base (alcances permitidos, último administrador)
 * para que la interfaz muestre los mismos mensajes.
 */

const COOKIE_SESION = 'gior_demo_sesion';
export const CONTRASENA_DEMO = 'demo1234';

interface UsuarioDemo extends Sesion {
  membresias: Record<string, string>; // empresaId -> rolId
  locales?: Record<string, string[]>; // empresaId -> locales asignados
}

type LocalDemo = Omit<Local, 'cantidadEquipos'> & { empresaId: string };
type EquipoDemo = Omit<Equipo, 'localNombre' | 'areaNombre'> & { empresaId: string };
interface OrdenDemo extends Omit<Orden, 'localNombre' | 'areaNombre' | 'tecnicos' | 'equipos' | 'formularios' | 'asignados'> {
  empresaId: string;
  equipos: string[];
  formularios: Array<{ id: string; version: number }>;
  asignados: Array<{ id: string; principal: boolean }>;
  historial: PasoHistorialOrden[];
  comentarios: ComentarioOrden[];
}
type FormularioDemo = Omit<Formulario, 'areaNombre' | 'cantidadCampos'> & {
  empresaId: string;
  versiones: Array<{ numero: number; publicadaEn: string; definicion: DefinicionFormulario }>;
};

interface EstadoDemo {
  empresas: EmpresaResumen[];
  roles: Map<string, RolConPermisos & { empresaId: string }>;
  usuarios: UsuarioDemo[];
  preferencias: Map<string, unknown>;
  locales: Map<string, LocalDemo>;
  areas: Map<string, Area & { empresaId: string }>;
  equipos: Map<string, EquipoDemo>;
  traslados: Array<Traslado & { equipoId: string }>;
  contadores: Map<string, number>;
  formularios: Map<string, FormularioDemo>;
  ordenes: Map<string, OrdenDemo>;
}

const todos = (alcance: Alcance) =>
  Object.fromEntries(CODIGOS_PERMISO.map((c) => [c, alcance])) as Record<CodigoPermiso, Alcance>;

const PLANTILLAS: Array<{ nombre: string; descripcion: string; permisos: Partial<Record<CodigoPermiso, Alcance>> }> = [
  { nombre: 'Administrador', descripcion: 'Acceso completo a la empresa', permisos: todos('empresa') },
  {
    nombre: 'Coordinador',
    descripcion: 'Recibe tickets, crea y asigna órdenes, agenda y seguimiento',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'usuarios.ver': 'empresa', 'formularios.ver': 'empresa',
      'ordenes.ver': 'empresa', 'ordenes.crear': 'empresa', 'ordenes.asignar': 'empresa', 'ordenes.validar': 'empresa',
      'planes.ver': 'empresa', 'planes.administrar': 'empresa', 'tickets.ver': 'empresa', 'tickets.gestionar': 'empresa',
      'agenda.ver': 'empresa', 'agenda.editar': 'empresa', 'tecnicos.ver': 'empresa',
      'tecnicos.consultar_ubicacion': 'empresa', 'visitas.auditar': 'empresa', 'solicitudes.ver': 'empresa',
      'solicitudes.aprobar': 'empresa', 'documentos.ver': 'empresa', 'reportes.ver': 'empresa', 'reportes.exportar': 'empresa',
    },
  },
  {
    nombre: 'Técnico',
    descripcion: 'Ejecuta sus órdenes de trabajo y hace solicitudes',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'formularios.ver': 'empresa', 'ordenes.ver': 'propio',
      'ordenes.ejecutar': 'propio', 'agenda.ver': 'propio', 'solicitudes.ver': 'propio', 'solicitudes.crear': 'propio',
      'herramientas.ver': 'propio', 'entregas.ver': 'propio',
    },
  },
  {
    nombre: 'Encargado de local',
    descripcion: 'Crea tickets y firma conformidades de sus locales',
    permisos: {
      'locales.ver': 'locales_asignados', 'equipos.ver': 'locales_asignados', 'tickets.ver': 'locales_asignados',
      'tickets.crear': 'locales_asignados', 'tickets.firmar_conformidad': 'locales_asignados',
      'documentos.ver': 'locales_asignados',
    },
  },
  {
    nombre: 'Pañol / Suministro',
    descripcion: 'Stock, herramientas, préstamos y entregas',
    permisos: {
      'usuarios.ver': 'empresa', 'tecnicos.ver': 'empresa', 'solicitudes.ver': 'empresa',
      'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa', 'stock.mover': 'empresa',
      'stock.ajustar': 'empresa', 'articulos.administrar': 'empresa', 'herramientas.ver': 'empresa',
      'herramientas.administrar': 'empresa', 'entregas.ver': 'empresa', 'entregas.registrar': 'empresa',
    },
  },
  {
    nombre: 'Compras',
    descripcion: 'Recibe solicitudes derivadas sin stock',
    permisos: { 'solicitudes.ver': 'empresa', 'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa' },
  },
  {
    nombre: 'Solo lectura',
    descripcion: 'Consulta información sin modificar',
    permisos: Object.fromEntries(
      CODIGOS_PERMISO.filter((c) => c.endsWith('.ver') && PERMISOS[c].alcances.some((a) => a === 'empresa')).map((c) => [c, 'empresa']),
    ),
  },
];

function crearEstado(): EstadoDemo {
  const empresas: EmpresaResumen[] = [
    { id: 'emp-demo-1', nombre: 'Gastronomía Demo S.A.' },
    { id: 'emp-demo-2', nombre: 'Cadena de Cafeterías Ejemplo' },
  ];
  const roles = new Map<string, RolConPermisos & { empresaId: string }>();
  for (const e of empresas) {
    PLANTILLAS.forEach((p, i) => {
      const id = `${e.id}-rol-${i}`;
      roles.set(id, { id, empresaId: e.id, nombre: p.nombre, descripcion: p.descripcion, activo: true, version: 1, permisos: { ...p.permisos } });
    });
  }
  const rol = (empresaId: string, nombre: string) =>
    [...roles.values()].find((r) => r.empresaId === empresaId && r.nombre === nombre)!.id;
  const estructura = crearEstructura();
  return {
    empresas,
    roles,
    preferencias: new Map(),
    ...estructura,
    formularios: crearFormularios(),
    ordenes: crearOrdenes(),
    usuarios: [
      {
        usuarioId: 'usr-admin', nombre: 'Ana Administradora', email: 'admin@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Administrador'), 'emp-demo-2': rol('emp-demo-2', 'Administrador') },
      },
      {
        usuarioId: 'usr-coord', nombre: 'Carlos Coordinador', email: 'coordinador@demo.gior',
        membresias: { 'emp-demo-1': rol('emp-demo-1', 'Coordinador') },
      },
      {
        usuarioId: 'usr-tec', nombre: 'Tomás Técnico', email: 'tecnico@demo.gior',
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
    ],
  };
}

/** Locales, áreas y equipos de ejemplo. */
function crearEstructura() {
  const locales = new Map<string, LocalDemo>();
  const local = (empresaId: string, id: string, nombre: string, extra: Partial<LocalDemo> = {}) =>
    locales.set(id, {
      id, empresaId, nombre, codigo: null, direccion: null, telefono: null, horario: null, lat: null, lng: null,
      radioM: 150, activo: true, ubicacionEstado: 'sin_ubicacion', ubicacionOrigen: null, version: 1, ...extra,
    });
  local('emp-demo-1', 'loc-palermo', 'Palermo Soho', {
    codigo: 'PAL', direccion: 'Honduras 4800, CABA', telefono: '11 4831-0000', horario: 'Lun a dom 8 a 24',
    lat: -34.5885, lng: -58.4305, ubicacionEstado: 'validada', ubicacionOrigen: 'panel',
  });
  local('emp-demo-1', 'loc-belgrano', 'Belgrano', {
    codigo: 'BEL', direccion: 'Av. Cabildo 2200, CABA', lat: -34.5627, lng: -58.4565,
    ubicacionEstado: 'provisoria', ubicacionOrigen: 'tecnico',
  });
  local('emp-demo-1', 'loc-caballito', 'Caballito', { codigo: 'CAB', direccion: 'Av. Rivadavia 5100, CABA' });
  local('emp-demo-1', 'loc-recoleta', 'Recoleta Shopping Gastronómico Patio Norte', {
    codigo: 'REC', direccion: 'Vicente López 2050, CABA', lat: -34.5875, lng: -58.3935, radioM: 80,
    ubicacionEstado: 'validada', ubicacionOrigen: 'panel',
  });
  local('emp-demo-2', 'loc-cafe-centro', 'Café Centro', { codigo: 'CEN', direccion: 'Florida 300, CABA' });

  const areas = new Map<string, Area & { empresaId: string }>();
  const colores = ['#0284c7', '#ea580c', '#ca8a04', '#dc2626', '#16a34a'];
  ['Refrigeración', 'Gas', 'Electricidad', 'Cocción', 'Agua y sanitarios'].forEach((nombre, i) => {
    const id = `area-${i}`;
    areas.set(id, { id, empresaId: 'emp-demo-1', nombre, color: colores[i]!, activo: true });
  });
  areas.set('area-cafe', { id: 'area-cafe', empresaId: 'emp-demo-2', nombre: 'Máquinas de café', color: '#7c2d12', activo: true });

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

/** Formularios de ejemplo: uno publicado con condiciones, uno en borrador y uno archivado. */
function crearFormularios() {
  const formularios = new Map<string, FormularioDemo>();
  const camara: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_general',
        titulo: 'Estado general',
        campos: [
          { id: 'c_funciona', tipo: 'si_no', etiqueta: '¿El equipo funciona?', obligatorio: true, config: {} },
          {
            id: 'c_falla', tipo: 'texto_largo', etiqueta: 'Describí la falla', obligatorio: true, config: { max_largo: 2000 },
            condicion: { campo: 'c_funciona', operador: 'igual', valor: false, accion: 'mostrar' },
          },
          {
            id: 'c_temp', tipo: 'medicion', etiqueta: 'Temperatura interior', obligatorio: true,
            ayuda: 'Medila con el termómetro de la puerta.', config: { unidad: '°C', min_ok: -2, max_ok: 4, decimales: 1 },
          },
        ],
      },
      {
        id: 's_control',
        titulo: 'Controles',
        campos: [
          {
            id: 'c_check', tipo: 'checklist', etiqueta: 'Revisión', obligatorio: true,
            config: {
              permitir_na: true,
              items: [
                { id: 'o_burletes', texto: 'Burletes de la puerta' },
                { id: 'o_condensador', texto: 'Condensador limpio' },
                { id: 'o_ventilador', texto: 'Ventiladores funcionando' },
              ],
            },
          },
          {
            id: 'c_foto', tipo: 'imagen', etiqueta: 'Foto del problema', obligatorio: false,
            config: { max: 5, origen: ['camara', 'galeria'] },
            condicion: { campo: 'c_check', operador: 'fuera_de_rango', accion: 'obligar' },
          },
          { id: 'c_obs', tipo: 'texto_corto', etiqueta: 'Observaciones', obligatorio: false, config: { max_largo: 200 } },
        ],
      },
    ],
  };
  const visita: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_visita',
        titulo: 'Visita',
        campos: [
          {
            id: 'c_tipo', tipo: 'opcion_unica', etiqueta: 'Tipo de trabajo', obligatorio: true,
            config: { opciones: [{ id: 'o_rep', texto: 'Reparación' }, { id: 'o_aj', texto: 'Ajuste' }, { id: 'o_cambio', texto: 'Cambio de pieza' }] },
          },
          { id: 'c_horas', tipo: 'numero', etiqueta: 'Horas trabajadas', obligatorio: false, config: { min: 0, max: 24, decimales: 1 } },
          { id: 'c_firma', tipo: 'firma', etiqueta: 'Firma del encargado', obligatorio: true, config: {} },
        ],
      },
    ],
  };
  const vacio: DefinicionFormulario = { version_esquema: 1, secciones: [{ id: 's_1', titulo: 'Sección 1', campos: [] }] };
  const base = (id: string, empresaId: string, nombre: string, extra: Partial<FormularioDemo>): FormularioDemo => ({
    id, empresaId, nombre, descripcion: null, areaId: null, estado: 'borrador', versionPublicada: null,
    cambiosSinPublicar: true, actualizadoEn: '2026-11-20T12:00:00.000Z', version: 1, borrador: vacio, versiones: [], ...extra,
  });
  formularios.set('frm-camara', base('frm-camara', 'emp-demo-1', 'Control de cámara frigorífica', {
    descripcion: 'Control mensual de temperatura y estado.', areaId: 'area-0', estado: 'publicado', versionPublicada: 1,
    cambiosSinPublicar: false, borrador: camara, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-11-20T12:00:00.000Z', definicion: structuredClone(camara) }],
  }));
  formularios.set('frm-visita', base('frm-visita', 'emp-demo-1', 'Visita correctiva', {
    descripcion: 'Registro de una reparación.', borrador: visita,
  }));
  formularios.set('frm-viejo', base('frm-viejo', 'emp-demo-1', 'Checklist de apertura (anterior)', {
    estado: 'archivado', versionPublicada: 1, cambiosSinPublicar: false, borrador: visita,
    versiones: [{ numero: 1, publicadaEn: '2026-06-01T12:00:00.000Z', definicion: structuredClone(visita) }],
  }));
  formularios.set('frm-cafe', base('frm-cafe', 'emp-demo-2', 'Limpieza de cafetera', { borrador: vacio }));
  return formularios;
}

/** Órdenes de trabajo de ejemplo en distintos estados. */
function crearOrdenes() {
  const ordenes = new Map<string, OrdenDemo>();
  let n = 0;
  const orden = (
    id: string,
    empresaId: string,
    localId: string,
    titulo: string,
    extra: Partial<OrdenDemo> & { pasos?: Array<[EstadoOrden, string | null]> } = {},
  ) => {
    const { pasos = [], ...resto } = extra;
    n += 1;
    const creadoEn = `2026-11-${String(10 + n).padStart(2, '0')}T12:00:00.000Z`;
    const historial: PasoHistorialOrden[] = [{ id: `${id}-h0`, fecha: creadoEn, de: null, a: 'nueva', motivo: null, por: 'Carlos Coordinador' }];
    let anterior: EstadoOrden = 'nueva';
    pasos.forEach(([a, motivo], i) => {
      historial.push({ id: `${id}-h${i + 1}`, fecha: creadoEn, de: anterior, a, motivo, por: a === 'validada' || a === 'asignada' ? 'Carlos Coordinador' : 'Tomás Técnico' });
      anterior = a;
    });
    ordenes.set(id, {
      id, empresaId, localId, titulo, numero: empresaId === 'emp-demo-1' ? n : 1, tipo: 'correctiva', descripcion: null,
      prioridad: 'media', areaId: null, programadaPara: null, venceEn: null, estado: anterior, creadoEn, version: 1,
      equipos: [], formularios: [], asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
      historial, comentarios: [], ...resto,
    });
  };
  const tec = [{ id: 'usr-tec', principal: true }];
  orden('ot-1', 'emp-demo-1', 'loc-palermo', 'Freidora no calienta', {
    prioridad: 'alta', areaId: 'area-1', equipos: ['eq-emp-demo-1-3'], asignados: tec,
    descripcion: 'El encargado avisa que la cuba derecha no llega a temperatura.',
    programadaPara: '2026-12-08T13:00:00.000Z', venceEn: '2026-12-09T21:00:00.000Z', pasos: [['asignada', null]],
  });
  orden('ot-2', 'emp-demo-1', 'loc-belgrano', 'Termotanque sin agua caliente', {
    prioridad: 'urgente', areaId: 'area-4', equipos: ['eq-emp-demo-1-7'], asignados: tec,
    iniciadaEn: '2026-12-04T14:00:00.000Z', pasos: [['asignada', null], ['en_curso', null]],
  });
  orden('ot-3', 'emp-demo-1', 'loc-palermo', 'Cámara con temperatura alta', {
    areaId: 'area-0', equipos: ['eq-emp-demo-1-1'], formularios: [{ id: 'frm-camara', version: 1 }], asignados: tec,
    iniciadaEn: '2026-12-03T14:00:00.000Z', finalizadaEn: '2026-12-03T16:30:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['pausada', 'Falta el burlete'], ['en_curso', null], ['finalizada', null]],
    comentarios: [{ id: 'c-1', fecha: '2026-12-03T16:30:00.000Z', texto: 'Cambié el burlete de la puerta.', interno: false, por: 'Tomás Técnico' }],
  });
  orden('ot-4', 'emp-demo-1', 'loc-recoleta', 'Revisar pérdida del lavavajillas', {
    prioridad: 'baja', equipos: ['eq-emp-demo-1-10'],
  });
  orden('ot-5', 'emp-demo-1', 'loc-caballito', 'Plancha con encendido intermitente', {
    areaId: 'area-3', equipos: ['eq-emp-demo-1-8'], asignados: [{ id: 'usr-tec2', principal: true }],
    iniciadaEn: '2026-11-20T14:00:00.000Z', finalizadaEn: '2026-11-20T15:00:00.000Z', validadaEn: '2026-11-21T12:00:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null], ['validada', null]],
  });
  orden('ot-6', 'emp-demo-1', 'loc-belgrano', 'Cambiar térmica del tablero', {
    prioridad: 'alta', areaId: 'area-2', equipos: ['eq-emp-demo-1-6'], asignados: [{ id: 'usr-tec2', principal: true }],
    iniciadaEn: '2026-12-02T14:00:00.000Z', finalizadaEn: '2026-12-02T15:10:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null]],
  });
  orden('ot-cafe', 'emp-demo-2', 'loc-cafe-centro', 'Descalcificar cafetera', { equipos: ['eq-emp-demo-2-1'] });
  return ordenes;
}

// Un solo estado por proceso (sobrevive a recargas en desarrollo).
const global = globalThis as unknown as { __giorDemo?: EstadoDemo };
const estado = () => (global.__giorDemo ??= crearEstado());

/** Solo para pruebas automáticas: vuelve los datos al estado inicial. */
export function reiniciarDemo() {
  global.__giorDemo = crearEstado();
}

async function usuarioActual(): Promise<UsuarioDemo | null> {
  const id = (await cookies()).get(COOKIE_SESION)?.value;
  return estado().usuarios.find((u) => u.usuarioId === id) ?? null;
}

async function permisosDe(empresaId: string): Promise<Partial<Record<CodigoPermiso, Alcance>>> {
  const u = await usuarioActual();
  const rolId = u?.membresias[empresaId];
  const rol = rolId ? estado().roles.get(rolId) : undefined;
  return rol?.activo ? rol.permisos : {};
}

const RANGO: Record<Alcance, number> = { propio: 1, locales_asignados: 2, empresa: 3 };

/** Igual que privado.tiene_permiso() de la base: empresa, o locales asignados si se indica el local. */
async function puedeEn(empresaId: string, permiso: CodigoPermiso, localId?: string | null): Promise<boolean> {
  const alcance = (await permisosDe(empresaId))[permiso];
  if (alcance === 'empresa') return true;
  if (alcance === 'locales_asignados' && localId) {
    const u = await usuarioActual();
    return !!u?.locales?.[empresaId]?.includes(localId);
  }
  return false;
}

const SIN_PERMISO = { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' } as const;
const CONFLICTO = {
  ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este registro. Recargá la página y volvé a intentar.',
} as const;

function aLocal(l: LocalDemo): Local {
  const { empresaId: _e, ...resto } = l;
  const cantidadEquipos = [...estado().equipos.values()].filter((e) => e.localId === l.id && e.activo).length;
  return { ...resto, cantidadEquipos };
}

function aEquipo(e: EquipoDemo): Equipo {
  const { empresaId: _e, ...resto } = e;
  return {
    ...resto,
    localNombre: estado().locales.get(e.localId)?.nombre ?? '',
    areaNombre: e.areaId ? estado().areas.get(e.areaId)?.nombre ?? null : null,
  };
}

function aFormulario(f: FormularioDemo): Formulario {
  const { empresaId: _e, versiones: _v, ...resto } = f;
  return {
    ...structuredClone(resto),
    areaNombre: f.areaId ? estado().areas.get(f.areaId)?.nombre ?? null : null,
    cantidadCampos: todosLosCampos(f.borrador).length,
  };
}

const nombreUsuario = (id: string) => estado().usuarios.find((u) => u.usuarioId === id)?.nombre ?? '';

function aOrden(o: OrdenDemo): Orden {
  const { empresaId: _e, historial: _h, comentarios: _c, equipos, formularios, asignados, ...resto } = o;
  const ordenados = [...asignados].sort((a, b) => Number(b.principal) - Number(a.principal));
  return {
    ...resto,
    localNombre: estado().locales.get(o.localId)?.nombre ?? '',
    areaNombre: o.areaId ? estado().areas.get(o.areaId)?.nombre ?? null : null,
    tecnicos: ordenados.map((a) => nombreUsuario(a.id)),
    asignados: ordenados.map((a) => ({ ...a, nombre: nombreUsuario(a.id) })),
    equipos: equipos.flatMap((id) => {
      const e = estado().equipos.get(id);
      return e ? [{ id, codigo: e.codigo, nombre: e.nombre }] : [];
    }),
    formularios: formularios.map((f) => ({ ...f, nombre: estado().formularios.get(f.id)?.nombre ?? '' })),
  };
}

/** Como privado.puede_en_ot(): empresa, local asignado o técnico asignado a la OT. */
async function puedeEnOrden(o: OrdenDemo, permiso: CodigoPermiso): Promise<boolean> {
  if (await puedeEn(o.empresaId, permiso, o.localId)) return true;
  const u = await usuarioActual();
  const alcance = (await permisosDe(o.empresaId))[permiso];
  return !!alcance && !!u && o.asignados.some((a) => a.id === u.usuarioId);
}

/** Como privado.es_tecnico(): miembro con un rol que tiene ordenes.ejecutar. */
const esTecnico = (usuarioId: string, empresaId: string) => {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  const rolId = u?.membresias[empresaId];
  return !!rolId && !!estado().roles.get(rolId)?.permisos['ordenes.ejecutar'];
};

/** Transiciones del doc 07 §1 y el permiso que pide cada una. */
function permisoTransicion(de: EstadoOrden, a: EstadoOrden): CodigoPermiso | null {
  if (['asignada', 'pausada', 'devuelta'].includes(de) && a === 'en_curso') return 'ordenes.ejecutar';
  if (de === 'en_curso' && (a === 'pausada' || a === 'finalizada')) return 'ordenes.ejecutar';
  if (de === 'finalizada' && (a === 'validada' || a === 'devuelta')) return 'ordenes.validar';
  if ((de === 'nueva' || de === 'asignada') && a === 'cancelada') return 'ordenes.crear';
  return null;
}

function aplicarUbicacion(l: LocalDemo, datos: DatosLocal, puedeValidar: boolean, nuevo: boolean) {
  const cambio = nuevo || datos.lat !== l.lat || datos.lng !== l.lng;
  if (!cambio) return;
  if (datos.lat === null || datos.lng === null) {
    l.ubicacionEstado = 'sin_ubicacion';
    l.ubicacionOrigen = null;
  } else {
    l.ubicacionOrigen = 'panel';
    l.ubicacionEstado = puedeValidar ? 'validada' : 'provisoria';
  }
}

export const repositorioDemo: Repositorio = {
  modo: 'demo',

  async ingresar(email, contrasena) {
    const u = estado().usuarios.find((x) => x.email === email.trim().toLowerCase());
    if (!u || contrasena !== CONTRASENA_DEMO) {
      return { ok: false, codigo: 'credenciales', mensaje: 'Email o contraseña incorrectos. Revisalos y probá de nuevo.' };
    }
    (await cookies()).set(COOKIE_SESION, u.usuarioId, { httpOnly: true, sameSite: 'lax', path: '/' });
    return { ok: true };
  },

  async salir() {
    (await cookies()).delete(COOKIE_SESION);
  },

  async sesion() {
    const u = await usuarioActual();
    return u ? { usuarioId: u.usuarioId, nombre: u.nombre, email: u.email } : null;
  },

  async empresas() {
    const u = await usuarioActual();
    if (!u) return [];
    return estado().empresas.filter((e) => e.id in u.membresias);
  },

  async misPermisos(empresaId) {
    const permisos = await permisosDe(empresaId);
    return Object.entries(permisos).map(([permiso, alcance]) => ({ permiso: permiso as CodigoPermiso, alcance }));
  },

  async roles(empresaId) {
    const mios = await permisosDe(empresaId);
    if (!mios['roles.ver']) return [];
    return [...estado().roles.values()]
      .filter((r) => r.empresaId === empresaId)
      .map(({ empresaId: _e, ...r }) => ({ ...r, permisos: { ...r.permisos } }));
  },

  async guardarPermisosRol(rolId, permisos, version): Promise<Resultado<{ version: number }>> {
    const rol = estado().roles.get(rolId);
    if (!rol) return { ok: false, codigo: 'error', mensaje: 'El rol no existe.' };
    const mios = await permisosDe(rol.empresaId);
    if (mios['roles.administrar'] !== 'empresa') {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar roles.' };
    }
    if (rol.version !== version) {
      return { ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este rol. Recargá la página y volvé a intentar.' };
    }
    for (const { permiso, alcance } of permisos) {
      if (!PERMISOS[permiso].alcances.some((a) => a === alcance)) {
        return { ok: false, codigo: 'validacion', mensaje: `El alcance elegido no está permitido para "${PERMISOS[permiso].descripcion}".` };
      }
      const mio = mios[permiso];
      if (!mio || RANGO[mio] < RANGO[alcance]) {
        return { ok: false, codigo: 'sin_permiso', mensaje: `No podés otorgar "${PERMISOS[permiso].descripcion}" porque no lo tenés.` };
      }
    }
    const nuevos = Object.fromEntries(permisos.map((p) => [p.permiso, p.alcance]));
    // Último administrador: alguna membresía debe seguir teniendo roles.administrar con alcance empresa.
    const quedaAdmin = estado().usuarios.some((u) => {
      const r = u.membresias[rol.empresaId];
      if (!r) return false;
      const permisosRol = r === rolId ? nuevos : estado().roles.get(r)?.permisos;
      return permisosRol?.['roles.administrar'] === 'empresa';
    });
    if (!quedaAdmin) {
      return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un administrador activo.' };
    }
    rol.permisos = nuevos;
    rol.version += 1;
    return { ok: true, datos: { version: rol.version } };
  },

  async crearRol(empresaId, nombre, descripcion, copiarDe) {
    const mios = await permisosDe(empresaId);
    if (mios['roles.administrar'] !== 'empresa') {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para crear roles.' };
    }
    const existe = [...estado().roles.values()].some(
      (r) => r.empresaId === empresaId && r.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un rol con ese nombre.' };
    const origen = copiarDe ? estado().roles.get(copiarDe) : undefined;
    const id = `${empresaId}-rol-${crypto.randomUUID()}`;
    estado().roles.set(id, {
      id, empresaId, nombre, descripcion, activo: true, version: 1,
      permisos: origen ? { ...origen.permisos } : {},
    });
    return { ok: true };
  },

  async locales(empresaId) {
    const lista = [...estado().locales.values()].filter((l) => l.empresaId === empresaId);
    const visibles = [];
    for (const l of lista) if (await puedeEn(empresaId, 'locales.ver', l.id)) visibles.push(aLocal(l));
    return visibles.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async local(empresaId, id) {
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', id))) return null;
    return aLocal(l);
  },

  async guardarLocal(empresaId, id, datos, version): Promise<Resultado<{ id: string }>> {
    const repetido = (codigo: string | null, propio: string | null) =>
      codigo !== null &&
      [...estado().locales.values()].some((x) => x.empresaId === empresaId && x.codigo === codigo && x.id !== propio);
    if (datos.lat === null !== (datos.lng === null)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Completá latitud y longitud, o dejá las dos vacías.' };
    }
    if (repetido(datos.codigo, id)) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un local con ese código.' };
    if (id === null) {
      if (!(await puedeEn(empresaId, 'locales.crear'))) return SIN_PERMISO;
      const nuevoId = `loc-${crypto.randomUUID()}`;
      const l: LocalDemo = { ...datos, id: nuevoId, empresaId, ubicacionEstado: 'sin_ubicacion', ubicacionOrigen: null, version: 1 };
      aplicarUbicacion(l, datos, await puedeEn(empresaId, 'locales.validar_ubicacion'), true);
      estado().locales.set(nuevoId, l);
      return { ok: true, datos: { id: nuevoId } };
    }
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.editar', id))) return SIN_PERMISO;
    if (l.version !== version) return CONFLICTO;
    aplicarUbicacion(l, datos, await puedeEn(empresaId, 'locales.validar_ubicacion', id), false);
    Object.assign(l, datos, { version: l.version + 1 });
    return { ok: true, datos: { id } };
  },

  async validarUbicacion(empresaId, id, version) {
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.validar_ubicacion', id))) return SIN_PERMISO;
    if (l.version !== version) return CONFLICTO;
    if (l.ubicacionEstado !== 'provisoria') {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede validar una ubicación provisoria.' };
    }
    l.ubicacionEstado = 'validada';
    l.version += 1;
    return { ok: true };
  },

  async areas(empresaId) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    return [...estado().areas.values()]
      .filter((a) => a.empresaId === empresaId)
      .map(({ empresaId: _e, ...a }) => a)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearArea(empresaId, nombre, color) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const existe = [...estado().areas.values()].some(
      (a) => a.empresaId === empresaId && a.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un área con ese nombre.' };
    const id = `area-${crypto.randomUUID()}`;
    estado().areas.set(id, { id, empresaId, nombre, color, activo: true });
    return { ok: true };
  },

  async equipos(empresaId, localId) {
    const lista = [...estado().equipos.values()].filter(
      (e) => e.empresaId === empresaId && (localId === undefined || e.localId === localId),
    );
    const visibles = [];
    for (const e of lista) if (await puedeEn(empresaId, 'equipos.ver', e.localId)) visibles.push(aEquipo(e));
    return visibles.sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'));
  },

  async equipo(empresaId, id) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.ver', e.localId))) return null;
    return aEquipo(e);
  },

  async guardarEquipo(empresaId, id, datos, version): Promise<Resultado<{ id: string }>> {
    const local = estado().locales.get(datos.localId);
    if (!local || local.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa.' };
    }
    if (datos.fechaInstalacion && datos.garantiaHasta && datos.garantiaHasta < datos.fechaInstalacion) {
      return { ok: false, codigo: 'validacion', mensaje: 'La garantía no puede vencer antes de la instalación.' };
    }
    const codigoRepetido = (codigo: string, propio: string | null) =>
      [...estado().equipos.values()].some((x) => x.empresaId === empresaId && x.codigo === codigo && x.id !== propio);
    if (id === null) {
      if (!(await puedeEn(empresaId, 'equipos.crear', datos.localId))) return SIN_PERMISO;
      let codigo = datos.codigo;
      if (!codigo) {
        do {
          const n = (estado().contadores.get(empresaId) ?? 0) + 1;
          estado().contadores.set(empresaId, n);
          codigo = `EQ-${String(n).padStart(6, '0')}`;
        } while (codigoRepetido(codigo, null));
      } else if (codigoRepetido(codigo, null)) {
        return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un equipo con ese código.' };
      }
      const nuevoId = `eq-${crypto.randomUUID()}`;
      estado().equipos.set(nuevoId, {
        ...datos, id: nuevoId, empresaId, codigo, codigoQr: crypto.randomUUID().replaceAll('-', ''), version: 1,
      });
      return { ok: true, datos: { id: nuevoId } };
    }
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.editar', e.localId))) return SIN_PERMISO;
    if (e.version !== version) return CONFLICTO;
    const codigo = datos.codigo || e.codigo;
    if (codigoRepetido(codigo, id)) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un equipo con ese código.' };
    Object.assign(e, datos, { localId: e.localId, codigo, version: e.version + 1 });
    return { ok: true, datos: { id } };
  },

  async trasladarEquipo(empresaId, id, localDestino, motivo, version) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId) return SIN_PERMISO;
    if (!(await puedeEn(empresaId, 'equipos.trasladar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para trasladar equipos entre locales.' };
    }
    const destino = estado().locales.get(localDestino);
    if (!destino || destino.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del equipo.' };
    }
    if (e.version !== version) return CONFLICTO;
    if (destino.id === e.localId) return { ok: false, codigo: 'validacion', mensaje: 'El equipo ya está en ese local.' };
    const u = await usuarioActual();
    estado().traslados.push({
      id: crypto.randomUUID(), equipoId: id, fecha: new Date().toISOString(),
      origen: estado().locales.get(e.localId)?.nombre ?? '', destino: destino.nombre,
      motivo: motivo || null, por: u?.nombre ?? null,
    });
    e.localId = destino.id;
    e.version += 1;
    return { ok: true };
  },

  async traslados(empresaId, equipoId) {
    if (!(await repositorioDemo.equipo(empresaId, equipoId))) return [];
    return estado()
      .traslados.filter((t) => t.equipoId === equipoId)
      .map(({ equipoId: _e, ...t }) => t)
      .reverse();
  },

  async importarLocales(empresaId, filas) {
    if (!(await puedeEn(empresaId, 'locales.crear'))) return SIN_PERMISO;
    const creados: string[] = [];
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarLocal(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().locales.delete(id); // todo o nada
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async importarEquipos(empresaId, filas) {
    const creados: string[] = [];
    const contador = estado().contadores.get(empresaId);
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarEquipo(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().equipos.delete(id); // todo o nada
        if (contador !== undefined) estado().contadores.set(empresaId, contador);
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async asignarQrEquipo(empresaId, id, codigo, version) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.editar', e.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar la etiqueta de este equipo.' };
    }
    if (e.version !== version) return CONFLICTO;
    const nuevo = codigo === null ? crypto.randomUUID().replaceAll('-', '') : normalizarCodigoQr(codigo);
    if (!nuevo) {
      return {
        ok: false, codigo: 'validacion',
        mensaje: 'El código de la etiqueta no es válido: usá de 3 a 64 letras, números, punto, guion o guion bajo.',
      };
    }
    if (nuevo === e.codigoQr) return { ok: false, codigo: 'validacion', mensaje: 'El equipo ya tiene esa etiqueta.' };
    if ([...estado().equipos.values()].some((x) => x.codigoQr === nuevo)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Esa etiqueta ya está en uso en otro equipo. Usá otra.' };
    }
    e.codigoQr = nuevo;
    e.version += 1;
    return { ok: true, datos: { version: e.version } };
  },

  async equipoPorQr(codigoQr) {
    const codigo = normalizarCodigoQr(codigoQr);
    const e = [...estado().equipos.values()].find((x) => x.codigoQr === codigo);
    if (!e || !(await puedeEn(e.empresaId, 'equipos.ver', e.localId))) return null;
    return { id: e.id, empresaId: e.empresaId };
  },

  async formularios(empresaId): Promise<FormularioResumen[]> {
    if (!(await puedeEn(empresaId, 'formularios.ver'))) return [];
    return [...estado().formularios.values()]
      .filter((f) => f.empresaId === empresaId)
      .map((f) => {
        const { borrador: _b, ...resumen } = aFormulario(f);
        return resumen;
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async formulario(empresaId, id) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.ver'))) return null;
    return aFormulario(f);
  },

  async crearFormulario(empresaId, datos, definicion) {
    if (!(await puedeEn(empresaId, 'formularios.editar'))) return SIN_PERMISO;
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa del formulario.' };
    }
    const id = `frm-${crypto.randomUUID()}`;
    estado().formularios.set(id, {
      ...datos, id, empresaId, estado: 'borrador', versionPublicada: null, cambiosSinPublicar: true,
      actualizadoEn: new Date().toISOString(), version: 1, borrador: structuredClone(definicion), versiones: [],
    });
    return { ok: true, datos: { id } };
  },

  async guardarFormulario(empresaId, id, datos, definicion, version) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.editar'))) return SIN_PERMISO;
    if (f.version !== version) return CONFLICTO;
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa del formulario.' };
    }
    const cambio = JSON.stringify(f.borrador) !== JSON.stringify(definicion);
    Object.assign(f, datos, {
      borrador: structuredClone(definicion),
      cambiosSinPublicar: f.cambiosSinPublicar || cambio,
      actualizadoEn: new Date().toISOString(),
      version: f.version + 1,
    });
    return { ok: true, datos: { version: f.version } };
  },

  async publicarFormulario(empresaId, id, version) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.publicar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para publicar este formulario.' };
    }
    if (f.version !== version) return CONFLICTO;
    if (todosLosCampos(f.borrador).length === 0) {
      return { ok: false, codigo: 'validacion', mensaje: 'No se puede publicar un formulario sin preguntas.' };
    }
    if (f.versionPublicada !== null && !f.cambiosSinPublicar && f.estado === 'publicado') {
      return { ok: false, codigo: 'validacion', mensaje: 'No hay cambios para publicar.' };
    }
    const numero = (f.versionPublicada ?? 0) + 1;
    f.versiones.push({ numero, publicadaEn: new Date().toISOString(), definicion: structuredClone(f.borrador) });
    Object.assign(f, { estado: 'publicado', versionPublicada: numero, cambiosSinPublicar: false, version: f.version + 1 });
    return { ok: true, datos: { numero } };
  },

  async archivarFormulario(empresaId, id, version, archivar) {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.publicar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para archivar este formulario.' };
    }
    if (f.version !== version) return CONFLICTO;
    f.estado = archivar ? 'archivado' : f.versionPublicada === null ? 'borrador' : 'publicado';
    f.version += 1;
    return { ok: true };
  },

  async versionesFormulario(empresaId, id): Promise<VersionFormulario[]> {
    const f = estado().formularios.get(id);
    if (!f || f.empresaId !== empresaId || !(await puedeEn(empresaId, 'formularios.ver'))) return [];
    return f.versiones
      .map((v) => ({ numero: v.numero, publicadaEn: v.publicadaEn, cantidadCampos: todosLosCampos(v.definicion).length }))
      .reverse();
  },

  async ordenes(empresaId, filtro = {}): Promise<OrdenResumen[]> {
    const visibles: OrdenResumen[] = [];
    for (const o of estado().ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      if (filtro.localId && o.localId !== filtro.localId) continue;
      if (filtro.equipoId && !o.equipos.includes(filtro.equipoId)) continue;
      if (!(await puedeEnOrden(o, 'ordenes.ver'))) continue;
      const { equipos: _e, formularios: _f, asignados: _a, iniciadaEn: _i, finalizadaEn: _fi, validadaEn: _v, ...r } = aOrden(o);
      visibles.push(r);
    }
    return visibles.sort((a, b) => b.numero - a.numero);
  },

  async orden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return null;
    return aOrden(o);
  },

  async crearOrden(empresaId, localId, datos, equipos, formularios) {
    if (!(await puedeEn(empresaId, 'ordenes.crear', localId))) return SIN_PERMISO;
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa de la OT.' };
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa de la OT.' };
    }
    if (equipos.some((e) => estado().equipos.get(e)?.localId !== localId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El equipo no está en el local de la OT.' };
    }
    const forms: Array<{ id: string; version: number }> = [];
    for (const f of formularios) {
      const x = estado().formularios.get(f);
      if (!x || x.empresaId !== empresaId || x.estado !== 'publicado' || !x.versionPublicada) {
        return { ok: false, codigo: 'validacion', mensaje: 'Solo se pueden usar formularios publicados de la empresa.' };
      }
      forms.push({ id: f, version: x.versionPublicada });
    }
    const numero = Math.max(0, ...[...estado().ordenes.values()].filter((o) => o.empresaId === empresaId).map((o) => o.numero)) + 1;
    const id = `ot-${crypto.randomUUID()}`;
    const ahora = new Date().toISOString();
    const u = await usuarioActual();
    estado().ordenes.set(id, {
      ...datos, id, empresaId, localId, numero, tipo: 'correctiva', estado: 'nueva', creadoEn: ahora, version: 1,
      equipos: [...new Set(equipos)], formularios: forms, asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
      historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: u?.nombre ?? null }],
      comentarios: [],
    });
    return { ok: true, datos: { id } };
  },

  async guardarOrden(empresaId, id, datos, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.crear', o.localId))) return SIN_PERMISO;
    if (o.version !== version) return CONFLICTO;
    if (o.estado === 'validada' || o.estado === 'cancelada') {
      return { ok: false, codigo: 'validacion', mensaje: 'Una OT validada o cancelada ya no se puede modificar.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa de la OT.' };
    }
    Object.assign(o, datos, { version: o.version + 1 });
    return { ok: true, datos: { version: o.version } };
  },

  async asignarTecnicos(empresaId, id, tecnicos, principal, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'ordenes.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para asignar técnicos a esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    const lista = [...new Set(tecnicos)];
    if (!['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se pueden cambiar los técnicos.' };
    }
    if ((o.estado === 'pausada' || o.estado === 'devuelta') && lista.length === 0) {
      return { ok: false, codigo: 'validacion', mensaje: 'Una OT empezada tiene que tener al menos un técnico.' };
    }
    if (lista.some((t) => !esTecnico(t, empresaId))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Una de las personas elegidas no puede ejecutar órdenes en esta empresa.' };
    }
    if (principal && !lista.includes(principal)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El técnico principal tiene que estar entre los asignados.' };
    }
    const p = principal ?? lista[0];
    o.asignados = lista.map((t) => ({ id: t, principal: t === p }));
    const nuevo: EstadoOrden =
      o.estado === 'nueva' && lista.length > 0 ? 'asignada' : o.estado === 'asignada' && lista.length === 0 ? 'nueva' : o.estado;
    if (nuevo !== o.estado) {
      const u = await usuarioActual();
      o.historial.push({ id: crypto.randomUUID(), fecha: new Date().toISOString(), de: o.estado, a: nuevo, motivo: null, por: u?.nombre ?? null });
      o.estado = nuevo;
    }
    o.version += 1;
    return { ok: true, datos: { version: o.version } };
  },

  async cambiarEstadoOrden(empresaId, id, nuevo, motivo, version) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return SIN_PERMISO;
    if (o.version !== version) return CONFLICTO;
    const permiso = permisoTransicion(o.estado, nuevo);
    if (!permiso) return { ok: false, codigo: 'validacion', mensaje: 'Este cambio de estado no está permitido.' };
    const u = await usuarioActual();
    if (permiso === 'ordenes.ejecutar') {
      if (!u || !o.asignados.some((a) => a.id === u.usuarioId) || !(await puedeEnOrden(o, permiso))) {
        return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo un técnico asignado puede ejecutar esta OT.' };
      }
    } else if (!(await puedeEn(empresaId, permiso, o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer este cambio en la OT.' };
    }
    const m = motivo?.trim() || null;
    if (['pausada', 'devuelta', 'cancelada'].includes(nuevo) && (!m || m.length < 3)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Contá el motivo (al menos 3 letras).' };
    }
    const ahora = new Date().toISOString();
    if (nuevo === 'en_curso') o.iniciadaEn ??= ahora;
    if (nuevo === 'finalizada') o.finalizadaEn = ahora;
    if (nuevo === 'devuelta') o.finalizadaEn = null;
    if (nuevo === 'validada') o.validadaEn = ahora;
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: nuevo, motivo: m, por: u?.nombre ?? null });
    o.estado = nuevo;
    o.version += 1;
    return { ok: true, datos: { version: o.version } };
  },

  async historialOrden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return [...o.historial].reverse();
  },

  async comentariosOrden(empresaId, id) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    const veInternos = await puedeEn(empresaId, 'ordenes.ver', o.localId);
    return o.comentarios.filter((c) => veInternos || !c.interno);
  },

  async comentarOrden(empresaId, id, texto, interno) {
    const o = estado().ordenes.get(id);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return SIN_PERMISO;
    if (interno && !(await puedeEn(empresaId, 'ordenes.ver', o.localId))) return SIN_PERMISO;
    const u = await usuarioActual();
    o.comentarios.push({ id: crypto.randomUUID(), fecha: new Date().toISOString(), texto, interno, por: u?.nombre ?? null });
    return { ok: true };
  },

  async tecnicos(empresaId) {
    if (!(await permisosDe(empresaId))['ordenes.ver']) return [];
    return estado()
      .usuarios.filter((u) => esTecnico(u.usuarioId, empresaId))
      .map((u) => ({ id: u.usuarioId, nombre: u.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async preferencia(clave, empresaId) {
    const u = await usuarioActual();
    return u ? estado().preferencias.get(`${u.usuarioId}|${empresaId ?? ''}|${clave}`) ?? null : null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const u = await usuarioActual();
    if (u) estado().preferencias.set(`${u.usuarioId}|${empresaId ?? ''}|${clave}`, valor);
  },
};

export type { PermisoAsignado };
