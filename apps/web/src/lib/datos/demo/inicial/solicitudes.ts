import 'server-only';
import type { CategoriaSolicitud, EstadoSolicitud, FuncionAreaSolicitud } from '@/lib/datos/tipos';
import type { EstadoDemo, SolicitudDemo } from '../tipos';

/** Áreas y tipos con que arranca cada empresa (como privado.solicitudes_config_inicial, ADR 096). */
const TIPOS_INICIALES: Array<[string, CategoriaSolicitud]> = [
  ['Ropa de trabajo', 'ropa'], ['EPP', 'epp'], ['Herramienta', 'herramienta'], ['Repuesto', 'repuesto'], ['Insumo', 'insumo'],
  ['Compra', 'compra'], ['Servicio externo', 'compra'],
];
const areaInicialId = (empresaId: string, funcion: FuncionAreaSolicitud) => `area-sol-${funcion}-${empresaId}`;
const tipoInicialId = (empresaId: string, categoria: CategoriaSolicitud) => `tipo-sol-${categoria}-${empresaId}`;

export function configSolicitudesInicial(empresas: string[]) {
  const areasSolicitud: EstadoDemo['areasSolicitud'] = new Map();
  const tiposSolicitud: EstadoDemo['tiposSolicitud'] = new Map();
  for (const empresaId of empresas) agregarConfigSolicitudes(empresaId, areasSolicitud, tiposSolicitud);
  return { areasSolicitud, tiposSolicitud };
}

export function agregarConfigSolicitudes(empresaId: string, areas: EstadoDemo['areasSolicitud'], tipos: EstadoDemo['tiposSolicitud']) {
  const panol = areaInicialId(empresaId, 'entrega');
  const compras = areaInicialId(empresaId, 'compras');
  areas.set(panol, { id: panol, empresaId, nombre: 'Pañol', funcion: 'entrega', activo: true, miembros: [], version: 1 });
  areas.set(compras, { id: compras, empresaId, nombre: 'Compras', funcion: 'compras', activo: true, miembros: [], version: 1 });
  TIPOS_INICIALES.forEach(([nombre, categoria], orden) => {
    const id = nombre === 'Servicio externo' ? `tipo-sol-servicio-${empresaId}` : tipoInicialId(empresaId, categoria);
    tipos.set(id, {
      id, empresaId, nombre, categoria, requiereAprobacion: false, requiereLocal: false,
      areaId: categoria === 'compra' ? compras : panol, activo: true, orden, version: 1,
    });
  });
}

/** Solicitudes de ejemplo en todos los estados (ADR 035). */
export function crearSolicitudes(ahora: number) {
  const m = new Map<string, SolicitudDemo>();
  const hace = (h: number) => new Date(ahora - h * 3600_000).toISOString();
  const sol = (
    numero: number, datos: Pick<SolicitudDemo, 'categoria' | 'solicitanteId' | 'items'> & Partial<SolicitudDemo>,
    pasos: Array<[EstadoSolicitud, string | null, string | null]>,
  ) => {
    const id = `sol-${numero}`;
    const creadoEn = hace(48 - numero * 4);
    m.set(id, {
      id, empresaId: 'emp-demo-1', numero, paraId: datos.solicitanteId, localId: null, urgente: false, motivo: null, entregaId: null,
      tipoId: tipoInicialId('emp-demo-1', datos.categoria), depositoId: null,
      areaId: areaInicialId('emp-demo-1', datos.categoria === 'compra' || pasos[pasos.length - 1]![0] === 'en_compras' ? 'compras' : 'entrega'),
      creadoEn, version: pasos.length, ...datos,
      estado: pasos[pasos.length - 1]![0],
      historial: pasos.map(([estado, comentario, usuarioId], i) => ({ estado, comentario, usuarioId, creadoEn: hace(48 - numero * 4 - i) })),
    });
  };
  const it = (descripcion: string, cantidad: number, unidad = 'u', articuloId: string | null = null, talle: string | null = null, observaciones: string | null = null) =>
    ({ articuloId, descripcion, observaciones, unidad, cantidad, talle, reservada: 0 });
  sol(1, { categoria: 'ropa', solicitanteId: 'usr-tec', motivo: 'La camisa se rompió en una guardia', items: [it('Camisa de trabajo', 2, 'u', null, 'L')] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-tec']]);
  sol(2, { categoria: 'insumo', solicitanteId: 'usr-tec2', localId: 'loc-belgrano', items: [it('Desengrasante 5 L', 2, 'u', 'art-desengrasante', null, 'El que no tiene perfume')] },
    [['nueva', null, 'usr-tec2'], ['en_panol', null, 'usr-coord']]);
  sol(3, { categoria: 'herramienta', solicitanteId: 'usr-tec2', urgente: true, motivo: 'Para medir consumo de las cámaras', items: [it('Pinza amperométrica', 1)] },
    [['nueva', null, 'usr-tec2'], ['en_compras', null, 'usr-coord'], ['en_compras', 'Pedida al proveedor, llega el jueves', 'usr-admin']]);
  sol(4, { categoria: 'epp', solicitanteId: 'usr-tec', entregaId: 'ent-1', items: [it('Guantes de nitrilo', 2, 'caja', 'art-guantes'), it('Pinza amperométrica', 1)] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-coord'], ['para_retirar', null, 'usr-admin']]);
  sol(5, { categoria: 'ropa', solicitanteId: 'usr-tec2', entregaId: 'ent-2', items: [it('Ropa de trabajo talle M', 2)] },
    [['nueva', null, 'usr-tec2'], ['en_panol', null, 'usr-coord'], ['para_retirar', null, 'usr-admin'], ['entregada', null, 'usr-admin']]);
  sol(6, { categoria: 'compra', solicitanteId: 'usr-tec', localId: 'loc-palermo', items: [it('Escalera de 7 escalones', 1)] },
    [['nueva', null, 'usr-tec'], ['rechazada', 'Ya hay una en el local', 'usr-coord']]);
  sol(7, { categoria: 'repuesto', solicitanteId: 'usr-tec', items: [it('Filtro de campana', 1, 'u', 'art-filtro')] },
    [['nueva', null, 'usr-tec'], ['cancelada', null, 'usr-tec']]);
  // Pedida hoy desde una tarea propia (ADR 150 y 151): queda unida a la tarea tar-3 y sale en el informe diario de Tomás.
  sol(9, { categoria: 'insumo', solicitanteId: 'usr-tec', creadoEn: hace(0.25), localId: 'loc-palermo', tareaId: 'tar-3',
    items: [it('Burlete de goma', 5, 'm')] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-tec']]);
  // Entregada en parte (ADR 129): queda en el pañol con lo que falta. Se pidió desde la OT-1 (ADR 200).
  sol(8, { categoria: 'insumo', solicitanteId: 'usr-tec', localId: 'loc-palermo', otId: 'ot-1', entregaId: 'ent-5',
    items: [it('Cinta aisladora', 10), it('Precintos x100', 4, 'paq')] },
    [['nueva', null, 'usr-tec'], ['en_panol', null, 'usr-coord'],
     ['en_panol', 'Listo para retirar: Cinta aisladora: 4 u; Precintos x100: 4 paq. Falta: Cinta aisladora: 6 u.', 'usr-admin']]);
  return m;
}
