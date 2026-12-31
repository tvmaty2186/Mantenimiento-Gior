import 'server-only';
import { CONFIG_SEGUIMIENTO_INICIAL } from '@gior/shared';
import type { DatosSitio, Sitio } from '@/lib/datos/tipos';
import { diaDe, inicioDia } from '@/lib/fechas';
import type { CuadrillaDemo, EntregaDemo, EstadoDemo } from '../tipos';
import { crearAuditorias, crearHerramientas } from './herramientas';
import { crearHistorial } from './historial';
import { configSolicitudesInicial, crearSolicitudes } from './solicitudes';
import { crearVehiculos } from './vehiculos';

/**
 * Sitios de la gestión, seguimiento y entregas de ejemplo (ADR 027): el taller y el pañol comparten lugar en
 * Barracas; la oficina está en Palermo. Tomás tiene una entrega pendiente en el taller; Tamara ya recibió una.
 */
export function crearSeguimiento() {
  const sitios = new Map<string, Sitio & { empresaId: string }>();
  const sitio = (id: string, datos: DatosSitio) => sitios.set(id, { ...datos, id, empresaId: 'emp-demo-1', version: 1 });
  sitio('sit-taller', { nombre: 'Taller y pañol Barracas', tipos: ['taller', 'panol'], direccion: 'Av. Montes de Oca 1500, CABA', lat: -34.6455, lng: -58.377, radioM: 120, activo: true });
  sitio('sit-oficina', { nombre: 'Oficina Palermo', tipos: ['oficina'], direccion: 'Gorriti 4800, CABA', lat: -34.5905, lng: -58.4285, radioM: 80, activo: true });
  sitio('sit-deposito', { nombre: 'Depósito Avellaneda', tipos: ['deposito'], direccion: 'Av. Mitre 900, Avellaneda', lat: -34.6635, lng: -58.3655, radioM: 150, activo: true });

  // Recorrido de hoy: cada 10 minutos durante las últimas 2 horas (Tomás: Palermo → Belgrano; Tamara: Barracas → Recoleta).
  const posiciones: EstadoDemo['posiciones'] = [];
  const ahora = Date.now();
  // Cerca de la medianoche el recorrido se aprieta para que siga siendo "de hoy" (hora de Argentina).
  const paso = Math.min(600_000, Math.max(5_000, (ahora - new Date(inicioDia(diaDe(new Date(ahora)))).getTime() - 120_000) / 12));
  const recorrido = (usuarioId: string, desde: [number, number], hasta: [number, number]) => {
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      posiciones.push({
        id: `pos-${usuarioId}-${i}`, empresaId: 'emp-demo-1', usuarioId,
        lat: Math.round((desde[0] + (hasta[0] - desde[0]) * t) * 1e6) / 1e6,
        lng: Math.round((desde[1] + (hasta[1] - desde[1]) * t) * 1e6) / 1e6,
        precisionM: 12, origen: 'seguimiento', simulada: false, sinConexion: false,
        registradaEn: new Date(ahora - (12 - i) * paso - 60_000).toISOString(),
      });
    }
  };
  recorrido('usr-tec', [-34.5885, -58.4305], [-34.5627, -58.4565]);
  recorrido('usr-tec2', [-34.6455, -58.377], [-34.5875, -58.3935]);

  // Llegadas y salidas de ayer y de hoy (ADR 094): Tomás marcó la llegada a Palermo desde lejos; Tamara sigue en Recoleta.
  // A la madrugada "hace 50 minutos" sería ayer: lo de hoy se aprieta para que siga siendo de hoy y lo de ayer arranca,
  // como mínimo, a las 6 (las pruebas fallaban de 00:00 a 01:00).
  const inicioHoy = new Date(inicioDia(diaDe(new Date(ahora)))).getTime();
  const haceHoy = (minutos: number) => ahora - minutos * 60_000 * Math.min(1, Math.max(0, ahora - inicioHoy - 1_000) / 3600_000);
  const ayer = Math.max(ahora - 86400_000, inicioHoy - 18 * 3600_000);
  const marca = (id: string, usuarioId: string, localId: string, tipo: 'llegada' | 'salida', momento: number, distanciaLocalM: number | null) => ({
    id, empresaId: 'emp-demo-1', usuarioId, localId, tipo, fecha: new Date(momento).toISOString(), distanciaLocalM, sinConexion: false,
  });
  const marcasVisita: EstadoDemo['marcasVisita'] = [
    marca('vis-1', 'usr-tec', 'loc-palermo', 'llegada', ayer - 5 * 3600_000, 520),
    marca('vis-2', 'usr-tec', 'loc-palermo', 'salida', ayer - 3 * 3600_000, 18),
    marca('vis-3', 'usr-tec', 'loc-belgrano', 'llegada', ayer - 2 * 3600_000, 35),
    marca('vis-4', 'usr-tec', 'loc-belgrano', 'salida', ayer - 30 * 60_000, 40),
    marca('vis-5', 'usr-tec2', 'loc-recoleta', 'llegada', haceHoy(50), 25),
    // Tomás llegó hoy a Palermo: el portal del local lo muestra "En tu local" (ADR 128).
    marca('vis-6', 'usr-tec', 'loc-palermo', 'llegada', haceHoy(40), 12),
  ];

  // Informe diario (ADR 144): Tomás cargó tareas fuera de las OT, ayer y hoy.
  const tareasDiarias: EstadoDemo['tareasDiarias'] = [
    { id: 'tar-1', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', fecha: diaDe(new Date(ayer)), localId: 'loc-palermo', lugar: null,
      descripcion: 'Cambié dos tubos del depósito que estaban quemados.', creadoEn: new Date(ayer - 4 * 3600_000).toISOString(), version: 1, participantes: ['usr-tec2'] },
    { id: 'tar-2', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', fecha: diaDe(new Date(ayer)), localId: null, lugar: 'Taller central',
      descripcion: 'Ordené y limpié las herramientas de la camioneta.', creadoEn: new Date(ayer - 60 * 60_000).toISOString(), version: 1 },
    { id: 'tar-3', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', fecha: diaDe(new Date(ahora)), localId: 'loc-palermo', lugar: null,
      descripcion: 'Ajusté la puerta de la cámara de frío que no cerraba.', creadoEn: new Date(haceHoy(20)).toISOString(), version: 1,
      // ADR 150: materiales que usó en una tarea propia.
      materiales: [{ descripcion: 'Burlete de goma', unidad: 'm', cantidad: 2.5 }, { descripcion: 'Tornillos autoperforantes', unidad: 'u', cantidad: 8 }] },
  ];

  // Cuadrillas (ADR 154): ayer Tomás y Tamara anduvieron juntos; hoy el coordinador los sumó y falta que Tamara confirme.
  const cuadrillas: CuadrillaDemo[] = [
    { id: 'cua-1', empresaId: 'emp-demo-1', fecha: diaDe(new Date(ayer)), numero: 1, creadoEn: new Date(ayer - 5 * 3600_000).toISOString(), creadoPor: 'usr-tec', desdePanel: false,
      terminadaEn: new Date(ayer - 2 * 3600_000).toISOString(),
      integrantes: ['usr-tec', 'usr-tec2'].map((u) => ({ id: `cin-1-${u}`, usuarioId: u, estado: 'confirmado' as const, desde: new Date(ayer - 5 * 3600_000).toISOString(), hasta: new Date(ayer - 2 * 3600_000).toISOString() })) },
    { id: 'cua-2', empresaId: 'emp-demo-1', fecha: diaDe(new Date(ahora)), numero: 1, creadoEn: new Date(haceHoy(45)).toISOString(), creadoPor: 'usr-coord', desdePanel: true, terminadaEn: null,
      integrantes: [
        { id: 'cin-2-usr-tec', usuarioId: 'usr-tec', estado: 'confirmado', desde: new Date(haceHoy(45)).toISOString(), hasta: null },
        { id: 'cin-2-usr-tec2', usuarioId: 'usr-tec2', estado: 'invitado', desde: null, hasta: null },
      ] },
  ];

  const creadoEn = new Date(ahora - 3 * 3600_000).toISOString();
  const entregas = new Map<string, EntregaDemo>();
  entregas.set('ent-1', {
    id: 'ent-1', empresaId: 'emp-demo-1', numero: 1, tecnicoId: 'usr-tec', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: 'Para el cambio de burletes de Palermo',
    estado: 'pendiente',
    items: [
      { articuloId: 'art-guantes', descripcion: null, observaciones: null, categoria: 'epp', cantidad: 2 },
      { articuloId: null, descripcion: 'Pinza amperométrica', observaciones: null, categoria: 'herramienta', cantidad: 1 },
    ],
    avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn, creadoPor: 'usr-admin', version: 1,
  });
  entregas.set('ent-2', {
    id: 'ent-2', empresaId: 'emp-demo-1', numero: 2, tecnicoId: 'usr-tec2', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: null, estado: 'entregada',
    items: [{ articuloId: null, descripcion: 'Ropa de trabajo talle M', observaciones: null, categoria: 'ropa', cantidad: 2 }],
    avisadoCercaEn: creadoEn, entregadaEn: creadoEn, motivoCancelacion: null,
    recepcion: { nombreRecibe: 'Tamara Técnica', firma: null, firmaEscrita: true, horaServidor: creadoEn, entregadoPor: 'usr-admin', hash: 'a'.repeat(64) },
    creadoEn, creadoPor: 'usr-admin', version: 2,
  });
  // EPP entregado hace 35 días: los guantes (cada 30 días) ya hay que reponerlos (RF-STK-09).
  const hace35 = new Date(ahora - 35 * 86400_000).toISOString();
  entregas.set('ent-3', {
    id: 'ent-3', empresaId: 'emp-demo-1', numero: 3, tecnicoId: 'usr-tec2', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: null, estado: 'entregada',
    items: [
      { articuloId: 'art-guantes', descripcion: null, observaciones: null, categoria: 'epp', cantidad: 1 },
      { articuloId: 'art-botines', descripcion: null, observaciones: null, categoria: 'epp', cantidad: 1 },
    ],
    avisadoCercaEn: hace35, entregadaEn: hace35, motivoCancelacion: null,
    recepcion: { nombreRecibe: 'Tamara Técnica', firma: null, firmaEscrita: true, horaServidor: hace35, entregadoPor: 'usr-admin', hash: 'b'.repeat(64) },
    creadoEn: hace35, creadoPor: 'usr-admin', version: 2,
  });
  // Entrega en mano esperando que el técnico confirme y firme (ADR 083).
  entregas.set('ent-4', {
    id: 'ent-4', empresaId: 'emp-demo-1', numero: 4, tecnicoId: 'usr-tec', modo: 'en_mano', sitioId: null, depositoId: null, nota: null,
    estado: 'pendiente', items: [{ articuloId: null, descripcion: 'Linterna recargable', observaciones: null, categoria: 'herramienta', cantidad: 1 }],
    avisadoCercaEn: null, entregadaEn: null, motivoCancelacion: null, recepcion: null, creadoEn, creadoPor: 'usr-admin', version: 1,
  });
  // Primera parte de la solicitud 8, ya firmada (ADR 129).
  entregas.set('ent-5', {
    id: 'ent-5', empresaId: 'emp-demo-1', numero: 5, tecnicoId: 'usr-tec', modo: 'retiro', sitioId: 'sit-taller', depositoId: null, nota: 'SOL-000008', estado: 'entregada',
    items: [
      { articuloId: null, descripcion: 'Cinta aisladora', observaciones: null, categoria: 'insumo', cantidad: 4 },
      { articuloId: null, descripcion: 'Precintos x100', observaciones: null, categoria: 'insumo', cantidad: 4 },
    ],
    avisadoCercaEn: creadoEn, entregadaEn: creadoEn, motivoCancelacion: null,
    recepcion: { nombreRecibe: 'Tomás Técnico', firma: null, firmaEscrita: true, horaServidor: creadoEn, entregadoPor: 'usr-admin', hash: 'c'.repeat(64) },
    creadoEn, creadoPor: 'usr-admin', version: 2,
  });
  return {
    sitios,
    solicitudes: crearSolicitudes(ahora),
    ...configSolicitudesInicial(['emp-demo-1', 'emp-demo-2', 'emp-demo-3']),
    reservas: [{ solicitudId: 'sol-2', item: 0, articuloId: 'art-desengrasante', cantidad: 2, liberada: false }],
    entregasSolicitud: [
      { solicitudId: 'sol-4', item: 0, entregaId: 'ent-1', cantidad: 2, depositoId: null },
      { solicitudId: 'sol-4', item: 1, entregaId: 'ent-1', cantidad: 1, depositoId: null },
      { solicitudId: 'sol-5', item: 0, entregaId: 'ent-2', cantidad: 2, depositoId: null },
      // Entrega parcial: salieron 4 de 10 cintas y los 4 paquetes de precintos; faltan 6 cintas.
      { solicitudId: 'sol-8', item: 0, entregaId: 'ent-5', cantidad: 4, depositoId: null },
      { solicitudId: 'sol-8', item: 1, entregaId: 'ent-5', cantidad: 4, depositoId: null },
    ],
    ...crearHerramientas(ahora),
    ...crearAuditorias(ahora),
    historial: crearHistorial(ahora),
    seguimiento: new Map([['emp-demo-1', { ...CONFIG_SEGUIMIENTO_INICIAL, activo: true, version: 1 }]]),
    despacho: new Map(),
    avisos: new Map(),
    posiciones,
    marcasVisita,
    tareasDiarias,
    cuadrillas,
    ...crearVehiculos(ahora),
    pedidosUbicacion: [],
    entregas,
    // Avisos de muestra en todos los colores y días (ADR 182, doc 13 §4): urgente, para hacer, para enterarte, leídos.
    notificaciones: [
      {
        id: 'not-1', empresaId: 'emp-demo-1', usuarioId: 'usr-tec', tipo: 'entrega.asignada', titulo: 'Tu pedido está listo para retirar',
        cuerpo: 'En Taller y pañol Barracas: 2 caja Guantes de nitrilo, 1 u Pinza amperométrica. Cuando lo tengas, firmalo.',
        enlace: '/admin/entregas/ent-1', entidadId: 'ent-1', leida: false, creadoEn,
      },
      {
        id: 'not-2', empresaId: 'emp-demo-1', usuarioId: 'usr-tec2', tipo: 'herramienta.vencida', titulo: 'Préstamo vencido: Pinza amperométrica',
        cuerpo: 'Venció ayer. Devolvela al pañol.', enlace: '/admin/herramientas/her-pinza', entidadId: 'her-pinza', leida: false, creadoEn,
      },
      {
        id: 'not-3', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'herramienta.vencida_panol', titulo: 'Préstamo vencido: Pinza amperométrica',
        cuerpo: 'Tamara Técnica la tenía que devolver ayer.', enlace: '/admin/herramientas/her-pinza', entidadId: 'her-pinza', leida: false, creadoEn,
      },
      {
        id: 'not-6', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'ticket.nuevo', titulo: 'Ticket nuevo: Pierde agua la bacha de la cocina',
        cuerpo: 'Palermo Soho · TK-000001', enlace: '/admin/tickets/tk-1', entidadId: 'tk-1', leida: false, creadoEn: new Date(ahora - 25 * 60_000).toISOString(),
      },
      {
        id: 'not-7', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'ot.finalizada', titulo: 'Para validar: Cámara con temperatura alta',
        cuerpo: 'Palermo Soho · OT-000003', enlace: '/admin/ordenes/ot-3', entidadId: 'ot-3', leida: false, creadoEn: new Date(ahora - 27 * 3600_000).toISOString(),
      },
      {
        id: 'not-8', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'stock.bajo_minimo', titulo: 'Quedó bajo el mínimo: Guantes de nitrilo',
        cuerpo: 'Quedan 2 caja en el Depósito central.', enlace: '/admin/stock', entidadId: null, leida: true, creadoEn: new Date(ahora - 4 * 86_400_000).toISOString(),
      },
      {
        id: 'not-9', empresaId: 'emp-demo-1', usuarioId: 'usr-admin', tipo: 'tecnico.llego', titulo: 'Tomás Técnico llegó a Belgrano',
        cuerpo: 'Termotanque sin agua caliente · OT-000002', enlace: '/admin/seguimiento', entidadId: null, leida: false, creadoEn: new Date(ahora - 50 * 60_000).toISOString(),
      },
      // Encargada (ADR 125): abren el pedido dentro del portal. "Trabajo nuevo" y "Asignamos a Tomás" del mismo
      // trabajo se ven como un solo aviso (ADR 182).
      {
        id: 'not-10', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'local.ot_nueva', titulo: 'Trabajo nuevo: La freidora derecha no llega a temperatura',
        cuerpo: 'Palermo Soho · OT-000001', enlace: '/admin/ordenes/ot-1', entidadId: 'ot-1', leida: false, creadoEn: new Date(ahora - 3 * 3600_000 - 60_000).toISOString(),
      },
      {
        id: 'not-4', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'local.tecnico', titulo: 'Asignamos a Tomás Técnico: Freidora no calienta',
        cuerpo: 'Palermo Soho · OT-000001', enlace: '/admin/ordenes/ot-1', entidadId: 'ot-1', leida: false, creadoEn,
      },
      {
        id: 'not-11', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'local.ot_estado', titulo: 'Terminaron: Cámara con temperatura alta',
        cuerpo: 'Palermo Soho · OT-000003', enlace: '/admin/ordenes/ot-3', entidadId: 'ot-3', leida: false, creadoEn: new Date(ahora - 26 * 3600_000).toISOString(),
      },
      {
        id: 'not-5', empresaId: 'emp-demo-1', usuarioId: 'usr-enc', tipo: 'ticket.estado', titulo: 'Armamos el trabajo: La puerta de la cámara no cierra',
        cuerpo: 'Palermo Soho · TK-000005', enlace: '/admin/tickets/tk-5', entidadId: 'tk-5', leida: true, creadoEn: new Date(ahora - 3 * 86_400_000).toISOString(),
      },
    ] as EstadoDemo['notificaciones'],
  };
}
