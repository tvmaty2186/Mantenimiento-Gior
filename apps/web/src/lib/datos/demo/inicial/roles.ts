import 'server-only';
import { CODIGOS_PERMISO, PERMISOS } from '@gior/shared';
import type { Alcance, CodigoPermiso } from '@gior/shared';
import type { RolConPermisos } from '@/lib/datos/tipos';

// Cada permiso con el alcance pedido o, si no lo admite (informe_diario.cargar: solo propio), el más amplio que tenga.
const todos = (alcance: Alcance) =>
  Object.fromEntries(CODIGOS_PERMISO.map((c) => [c, (PERMISOS[c].alcances as readonly Alcance[]).includes(alcance) ? alcance : PERMISOS[c].alcances[0]])) as Record<CodigoPermiso, Alcance>;

const PLANTILLAS: Array<{ nombre: string; descripcion: string; permisos: Partial<Record<CodigoPermiso, Alcance>> }> = [
  { nombre: 'Gerente', descripcion: 'Acceso completo a la empresa', permisos: todos('empresa') },
  {
    nombre: 'Jefe de área',
    descripcion: 'Recibe tickets, crea y asigna órdenes, agenda y seguimiento',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'usuarios.ver': 'empresa', 'formularios.ver': 'empresa',
      'ordenes.ver': 'empresa', 'ordenes.crear': 'empresa', 'ordenes.asignar': 'empresa', 'ordenes.validar': 'empresa',
      'planes.ver': 'empresa', 'planes.administrar': 'empresa', 'tickets.ver': 'empresa', 'tickets.gestionar': 'empresa',
      'agenda.ver': 'empresa', 'agenda.editar': 'empresa', 'tecnicos.ver': 'empresa', 'tecnicos.administrar': 'empresa',
      'entregas.ver': 'empresa', 'entregas.registrar': 'empresa',
      'turnos.ver': 'empresa', 'turnos.editar': 'empresa',
      'tecnicos.consultar_ubicacion': 'empresa', 'visitas.auditar': 'empresa', 'solicitudes.ver': 'empresa',
      'informe_diario.ver': 'empresa', 'informe_diario.cargar': 'propio', 'cuadrillas.gestionar': 'empresa',
      'cuadrillas.ver_en_vivo': 'empresa', 'vehiculos.administrar': 'empresa',
      'proveedores.administrar': 'empresa', 'proveedores.asignar': 'empresa',
      'solicitudes.aprobar': 'empresa', 'documentos.ver': 'empresa', 'reportes.ver': 'empresa', 'reportes.exportar': 'empresa',
    },
  },
  {
    nombre: 'Técnico',
    descripcion: 'Ejecuta sus órdenes de trabajo y hace solicitudes',
    permisos: {
      'locales.ver': 'empresa', 'equipos.ver': 'empresa', 'formularios.ver': 'empresa', 'ordenes.ver': 'propio',
      'ordenes.ejecutar': 'propio', 'agenda.ver': 'propio', 'solicitudes.ver': 'propio', 'solicitudes.crear': 'propio',
      'herramientas.ver': 'propio', 'entregas.ver': 'propio', 'turnos.ver': 'propio',
      'informe_diario.cargar': 'propio', 'informe_diario.ver': 'propio', 'cuadrillas.gestionar': 'propio',
    },
  },
  {
    nombre: 'Encargado de local',
    descripcion: 'Encargado de sucursal: crea pedidos y firma conformidades de su local',
    permisos: {
      'locales.ver': 'locales_asignados', 'equipos.ver': 'locales_asignados', 'tickets.ver': 'locales_asignados',
      'tickets.crear': 'locales_asignados', 'tickets.firmar_conformidad': 'locales_asignados',
      'documentos.ver': 'locales_asignados', 'ordenes.ver': 'locales_asignados',
    },
  },
  {
    nombre: 'Pañol / Suministro',
    descripcion: 'Encargado de suministros: stock, herramientas, préstamos y entregas',
    permisos: {
      'usuarios.ver': 'empresa', 'tecnicos.ver': 'empresa', 'solicitudes.ver': 'empresa',
      'solicitudes.gestionar_area': 'empresa', 'stock.ver': 'empresa', 'stock.mover': 'empresa',
      'stock.ajustar': 'empresa', 'articulos.administrar': 'empresa', 'herramientas.ver': 'empresa',
      'herramientas.administrar': 'empresa', 'herramientas.auditar': 'empresa', 'entregas.ver': 'empresa', 'entregas.registrar': 'empresa',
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
  // ADR 088: supervisor de varios locales y personal administrativo.
  {
    nombre: 'Coordinador regional',
    descripcion: 'Sigue los pedidos, órdenes y reportes de varios locales a su cargo',
    permisos: {
      'locales.ver': 'locales_asignados', 'equipos.ver': 'locales_asignados', 'tickets.ver': 'locales_asignados',
      'tickets.crear': 'locales_asignados', 'tickets.firmar_conformidad': 'locales_asignados',
      'documentos.ver': 'locales_asignados', 'ordenes.ver': 'locales_asignados', 'planes.ver': 'locales_asignados',
      'reportes.ver': 'locales_asignados', 'agenda.ver': 'locales_asignados',
      // ADR 114: hace recorridas, carga equipos y completa sus OT.
      'recorridas.iniciar': 'locales_asignados', 'ordenes.ejecutar': 'locales_asignados', 'equipos.crear': 'locales_asignados',
      'informe_diario.ver': 'locales_asignados', 'cuadrillas.gestionar': 'locales_asignados', 'cuadrillas.ver_en_vivo': 'locales_asignados',
      // ADR 164 y 165: asigna a sus técnicos a cargo o a un proveedor habilitado.
      'ordenes.asignar': 'locales_asignados', 'proveedores.asignar': 'locales_asignados',
      // ADR 202: gestiona los tickets de sus locales y los pasa a OT (con su formulario).
      'tickets.gestionar': 'locales_asignados', 'ordenes.crear': 'locales_asignados', 'formularios.ver': 'empresa',
    },
  },
  {
    nombre: 'Administrativo',
    descripcion: 'Consulta toda la información, carga pedidos y exporta reportes',
    permisos: {
      ...Object.fromEntries(
        CODIGOS_PERMISO.filter((c) => c.endsWith('.ver') && PERMISOS[c].alcances.some((a) => a === 'empresa')).map((c) => [c, 'empresa']),
      ),
      'tickets.crear': 'empresa', 'solicitudes.crear': 'propio', 'reportes.exportar': 'empresa',
    },
  },
];

export function copiarPlantillas(roles: Map<string, RolConPermisos & { empresaId: string }>, empresaId: string) {
  PLANTILLAS.forEach((p, i) => {
    const id = `${empresaId}-rol-${i}`;
    roles.set(id, { id, empresaId, nombre: p.nombre, descripcion: p.descripcion, activo: true, version: 1, permisos: { ...p.permisos } });
  });
}
