import 'server-only';
import type { DatosPlan, EstadoOrden, PasoHistorialOrden } from '@/lib/datos/tipos';
import { diaDe, inicioDia, lunesDe, sumarDias } from '@/lib/fechas';
import type { OrdenDemo, PlanDemo } from '../tipos';

/** Órdenes de trabajo de ejemplo en distintos estados. */
export function crearOrdenes() {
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
      const delTecnico = a === 'en_curso' || a === 'pausada' || a === 'finalizada';
      historial.push({
        id: `${id}-h${i + 1}`, fecha: creadoEn, de: anterior, a, motivo, por: a === 'validada' || a === 'asignada' ? 'Carlos Coordinador' : 'Tomás Técnico',
        // Sello de ubicación de la app (ADR 060): en el local, salvo una pausa lejos para ver el aviso.
        ubicacion: delTecnico
          ? { lat: -34.5889, lng: -58.4305, precisionM: 12, distanciaLocalM: a === 'pausada' ? 640 : 15 + i }
          : null,
        // Sin señal (ADR 062): la finalización se hizo media hora antes de llegar.
        horaCelular: a === 'finalizada' ? new Date(Date.parse(creadoEn) - 30 * 60_000).toISOString() : null,
      });
      anterior = a;
    });
    ordenes.set(id, {
      id, empresaId, localId, titulo, numero: empresaId === 'emp-demo-1' ? n : 1, tipo: 'correctiva', descripcion: null,
      prioridad: 'media', atencion: 'programada', areaId: null, programadaPara: null, venceEn: null, estado: anterior, creadoEn, version: 1,
      equipos: [], formularios: [], asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
      historial, comentarios: [], ...resto,
    });
  };
  const tec = [{ id: 'usr-tec', principal: true }];
  // Fechas de la semana actual, para que la agenda siempre tenga trabajo.
  const lunes = lunesDe(diaDe(new Date()));
  const el = (dia: number, hora: string) => inicioDia(sumarDias(lunes, dia), hora);
  orden('ot-1', 'emp-demo-1', 'loc-palermo', 'Freidora no calienta', {
    prioridad: 'alta', areaId: 'area-1', equipos: ['eq-emp-demo-1-3'], asignados: tec,
    descripcion: 'El encargado avisa que la cuba derecha no llega a temperatura.',
    programadaPara: el(1, '10:00'), venceEn: el(2, '18:00'), pasos: [['asignada', null]],
  });
  orden('ot-2', 'emp-demo-1', 'loc-belgrano', 'Termotanque sin agua caliente', {
    prioridad: 'urgente', areaId: 'area-4', equipos: ['eq-emp-demo-1-7'], formularios: [{ id: 'frm-termo', version: 1 }], asignados: tec,
    programadaPara: el(0, '09:00'), iniciadaEn: '2026-12-04T14:00:00.000Z', pasos: [['asignada', null], ['en_curso', null]],
  });
  orden('ot-3', 'emp-demo-1', 'loc-palermo', 'Cámara con temperatura alta', {
    areaId: 'area-0', equipos: ['eq-emp-demo-1-1'], formularios: [{ id: 'frm-camara', version: 1 }], asignados: tec,
    iniciadaEn: '2026-12-03T14:00:00.000Z', finalizadaEn: '2026-12-03T16:30:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['pausada', 'Falta el burlete'], ['en_curso', null], ['finalizada', null]],
    comentarios: [{ id: 'c-1', fecha: '2026-12-03T16:30:00.000Z', texto: 'Cambié el burlete de la puerta.', interno: false, por: 'Tomás Técnico' }],
  });
  orden('ot-4', 'emp-demo-1', 'loc-recoleta', 'Revisar pérdida del lavavajillas', {
    prioridad: 'baja', equipos: ['eq-emp-demo-1-10'], programadaPara: el(3, '15:00'),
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
  // Preventivas pasadas, para que el tablero muestre cumplimiento y una OT vencida.
  const hoy = diaDe(new Date());
  orden('ot-7', 'emp-demo-1', 'loc-recoleta', 'Control de matafuegos', {
    tipo: 'preventiva', areaId: 'area-2', asignados: [{ id: 'usr-tec2', principal: true }],
    programadaPara: inicioDia(sumarDias(hoy, -30), '09:00'), venceEn: inicioDia(sumarDias(hoy, -27), '18:00'),
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null], ['validada', null]],
  });
  orden('ot-8', 'emp-demo-1', 'loc-caballito', 'Limpieza de desagües', {
    tipo: 'preventiva', areaId: 'area-4', asignados: [{ id: 'usr-tec2', principal: true }],
    programadaPara: inicioDia(sumarDias(hoy, -10), '09:00'), venceEn: inicioDia(sumarDias(hoy, -7), '18:00'),
    pasos: [['asignada', null]],
    proveedores: [
      { id: 'op-2', proveedorId: 'prov-destapes', nombre: 'Destapes del Sur', motivo: 'Hace falta la máquina', desde: `${sumarDias(hoy, -2)}T13:00:00.000Z`, hasta: null },
      { id: 'op-1', proveedorId: 'prov-gas', nombre: 'Rubén Paz Gasista', motivo: null, desde: `${sumarDias(hoy, -4)}T13:00:00.000Z`, hasta: `${sumarDias(hoy, -2)}T13:00:00.000Z` },
    ],
  });
  // Correctiva que salió de un ticket del local y espera la conformidad del encargado.
  orden('ot-9', 'emp-demo-1', 'loc-palermo', 'Puerta de la cámara no cierra', {
    areaId: 'area-0', equipos: ['eq-emp-demo-1-1'], asignados: tec,
    iniciadaEn: '2026-12-04T13:00:00.000Z', finalizadaEn: '2026-12-04T14:20:00.000Z',
    pasos: [['asignada', null], ['en_curso', null], ['finalizada', null]],
    comentarios: [{ id: 'c-9', fecha: '2026-12-04T14:20:00.000Z', texto: 'Ajusté las bisagras y cambié el pestillo.', interno: false, por: 'Tomás Técnico' }],
  });
  // Recorrida del supervisor en curso (ADR 114): tareas y equipos fuera de servicio que se vuelven tickets al enviar.
  orden('ot-recorrida', 'emp-demo-1', 'loc-palermo', 'Recorrida: Palermo', {
    tipo: 'preventiva', descripcion: 'Recorrida general del local.', formularios: [{ id: 'frm-recorrida', version: 1 }],
    asignados: [{ id: 'usr-sup', principal: true }], iniciadaEn: '2026-12-05T13:00:00.000Z', pasos: [['en_curso', 'Recorrida iniciada por quien la hace.']],
    origen: 'recorrida', creadoPor: 'usr-sup',
  });
  // Preventivo de Palermo programado en los próximos días: el portal del local lo muestra en Próximas visitas (ADR 128).
  orden('ot-10', 'emp-demo-1', 'loc-palermo', 'Limpieza de campana y filtros', {
    tipo: 'preventiva', areaId: 'area-3', asignados: tec, origen: 'plan',
    // Dentro de esta semana (la agenda de la semana siguiente queda vacía para su prueba).
    programadaPara: inicioDia([sumarDias(hoy, 3), sumarDias(lunes, 6)].sort()[0]!, '09:00'), venceEn: inicioDia(sumarDias(hoy, 6), '18:00'),
    pasos: [['asignada', null]],
  });
  orden('ot-cafe', 'emp-demo-2', 'loc-cafe-centro', 'Descalcificar cafetera', { equipos: ['eq-emp-demo-2-1'] });
  // Las fechas de arriba se escribieron el 07/12/2026: se corren hasta hoy, para que los reportes de 30 días no queden vacíos.
  const corrimiento = Math.max(0, Date.parse(hoy) - Date.parse('2026-12-07'));
  const correr = <T extends string | null | undefined>(f: T) => (f ? new Date(Date.parse(f) + corrimiento).toISOString() : f) as T;
  for (const o of ordenes.values()) {
    for (const campo of ['creadoEn', 'iniciadaEn', 'finalizadaEn', 'validadaEn'] as const) o[campo] = correr(o[campo]) as string;
    for (const h of o.historial) Object.assign(h, { fecha: correr(h.fecha), horaCelular: correr(h.horaCelular) });
    for (const c of o.comentarios) c.fecha = correr(c.fecha);
  }
  return ordenes;
}

/** Planes preventivos de ejemplo, con fechas relativas a hoy (así "Generar" siempre crea una OT). */
export function crearPlanes() {
  const hoy = diaDe(new Date());
  const planes = new Map<string, PlanDemo>();
  const plan = (id: string, datos: Partial<DatosPlan> & Pick<DatosPlan, 'titulo' | 'localId' | 'frecuencia' | 'fechaInicio'>) =>
    planes.set(id, {
      id, empresaId: 'emp-demo-1', descripcion: null, equipoId: null, areaId: null, formularioId: null, prioridad: 'media',
      cada: 1, hora: '09:00', anticipacionDias: 7, toleranciaDias: 3, desdeRealizada: false, activo: true, generadas: 0, version: 1, ...datos,
    });
  plan('plan-campana', {
    titulo: 'Limpieza de campana y filtros', localId: 'loc-palermo', areaId: 'area-3', frecuencia: 'mensual',
    fechaInicio: sumarDias(hoy, 3), descripcion: 'Desengrasar campana y cambiar filtros.',
  });
  plan('plan-camara', {
    titulo: 'Control mensual de cámara', localId: 'loc-palermo', equipoId: 'eq-emp-demo-1-1', areaId: 'area-0',
    formularioId: 'frm-camara', frecuencia: 'mensual', fechaInicio: sumarDias(hoy, 20), prioridad: 'alta',
  });
  plan('plan-termo', {
    titulo: 'Revisión de termotanque', localId: 'loc-belgrano', equipoId: 'eq-emp-demo-1-7', areaId: 'area-4',
    formularioId: 'frm-termo', frecuencia: 'trimestral', fechaInicio: sumarDias(hoy, 45), hora: '08:00',
  });
  plan('plan-hielo', {
    titulo: 'Limpieza de máquina de hielo', localId: 'loc-recoleta', equipoId: 'eq-emp-demo-1-9', areaId: 'area-0',
    frecuencia: 'semanal', cada: 2, fechaInicio: sumarDias(hoy, 1), activo: false,
  });
  return planes;
}
