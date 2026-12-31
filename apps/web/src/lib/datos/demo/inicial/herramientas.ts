import 'server-only';
import { createHash } from 'node:crypto';
import type {
  EstadoHerramienta, EstadoRespuestaAuditoria, ProgramaAuditoria, TipoAuditoria, TipoEntregaHerramienta,
} from '@/lib/datos/tipos';
import { proximaAuditoriaDemo } from '../apoyo/auditorias';
import type {
  AsignacionHerrDemo, AuditoriaDemo, DeclaradaDemo, HerramientaDemo, ItemAudDemo, MovimientoHerrDemo,
  RespuestaAudDemo,
} from '../tipos';

/** Herramientas de ejemplo en todos los estados (ADR 036). */
export function crearHerramientas(ahora: number) {
  const hace = (h: number) => new Date(ahora - h * 3600_000).toISOString();
  const herramientas = new Map<string, HerramientaDemo>();
  const asignacionesHerr: AsignacionHerrDemo[] = [];
  const movimientosHerr: MovimientoHerrDemo[] = [];
  const her = (id: string, codigo: string, nombre: string, marca: string | null, nroSerie: string | null,
    depositoId: string, estado: EstadoHerramienta, notas: string | null = null) => {
    // Las auditadas arrancan con la foto de la auditoría (ADR 163).
    const fotoId = ({ 'her-mano': 'foto-ctl-mano', 'her-pinza': 'foto-ctl-pinza' } as Record<string, string>)[id] ?? null;
    herramientas.set(id, { id, empresaId: 'emp-demo-1', codigo, nombre, marca, nroSerie, modalidad: 'ambas', plazoDias: 7, notas, estado, depositoId, version: 1, fotoId });
  };
  const mov = (herramientaId: string, tipo: MovimientoHerrDemo['tipo'], estado: EstadoHerramienta, horas: number,
    extra: Partial<MovimientoHerrDemo> = {}) => {
    movimientosHerr.push({
      empresaId: 'emp-demo-1', herramientaId, tipo, estado, depositoId: herramientas.get(herramientaId)?.depositoId ?? null, tecnicoId: null, nombreFirma: null, firma: null, firmaEscrita: false,
      comentario: null, venceEn: null, usuarioId: 'usr-admin', horaServidor: hace(horas),
      hash: createHash('sha256').update(`${herramientaId}|${tipo}|${horas}`).digest('hex'), esperaFirma: false, ...extra,
    });
  };
  const dar = (herramientaId: string, tecnicoId: string, modalidad: TipoEntregaHerramienta, horas: number, venceHoras: number | null, motivo: string | null) => {
    const vence = venceHoras === null ? null : new Date(ahora + venceHoras * 3600_000).toISOString();
    asignacionesHerr.push({
      id: `asg-${herramientaId}`, empresaId: 'emp-demo-1', herramientaId, tecnicoId, modalidad, motivo, desde: hace(horas), vence,
      devueltaEn: null, estadoDevolucion: null, nota: null, confirmadaEn: hace(horas), version: 1,
    });
    const nombre = tecnicoId === 'usr-tec' ? 'Tomás Técnico' : 'Tamara Técnica';
    mov(herramientaId, 'entrega', modalidad === 'prestamo' ? 'prestada' : 'asignada', horas,
      { tecnicoId, nombreFirma: nombre, firmaEscrita: true, comentario: motivo, venceEn: vence });
  };
  her('her-taladro', 'TAL-01', 'Taladro percutor', 'Bosch', 'BSH-55821', 'dep-central', 'prestada');
  dar('her-taladro', 'usr-tec', 'prestamo', 20, 52, 'Fijar estantes en Palermo');
  // Pidió más días desde la app: el pañol le tiene que contestar (ADR 195).
  asignacionesHerr[0]!.pide = { hasta: new Date(ahora + (52 + 7 * 24) * 3600_000).toISOString(), motivo: 'Falta la mitad de los estantes' };
  her('her-pinza', 'PIN-01', 'Pinza amperométrica', 'Fluke', 'FLK-3021', 'dep-central', 'prestada');
  dar('her-pinza', 'usr-tec2', 'prestamo', 200, -30, 'Medir consumo de cámaras');
  her('her-mano', 'MAN-01', 'Juego de manómetros', 'Refco', 'RF-7781', 'dep-taller', 'asignada');
  dar('her-mano', 'usr-tec', 'asignacion', 900, null, null);
  her('her-detector', 'DET-01', 'Detector de fugas de gas', 'Testo', 'TS-316', 'dep-central', 'disponible', 'Calibrado en marzo.');
  mov('her-detector', 'entrega', 'prestada', 300, { tecnicoId: 'usr-tec2', nombreFirma: 'Tamara Técnica', firmaEscrita: true, venceEn: hace(150) });
  mov('her-detector', 'devolucion', 'disponible', 160, { tecnicoId: 'usr-tec2', nombreFirma: 'Tamara Técnica', firmaEscrita: true });
  asignacionesHerr.push({
    id: 'asg-detector-1', empresaId: 'emp-demo-1', herramientaId: 'her-detector', tecnicoId: 'usr-tec2', modalidad: 'prestamo', motivo: null,
    desde: hace(300), vence: hace(150), devueltaEn: hace(160), estadoDevolucion: 'ok', nota: null, confirmadaEn: hace(300), version: 2,
  });
  // Entregada y sin firmar: quien la recibió la tiene que confirmar en su app (ADR 159).
  her('her-remachadora', 'REM-01', 'Remachadora', 'Stanley', null, 'dep-central', 'asignada');
  asignacionesHerr.push({
    id: 'asg-remachadora', empresaId: 'emp-demo-1', herramientaId: 'her-remachadora', tecnicoId: 'usr-coord', modalidad: 'asignacion', motivo: null,
    desde: hace(3), vence: null, devueltaEn: null, estadoDevolucion: null, nota: null, confirmadaEn: null, version: 1,
  });
  mov('her-remachadora', 'entrega', 'asignada', 3, { tecnicoId: 'usr-coord' });
  her('her-soldadora', 'SOL-01', 'Soldadora inverter', 'Lusqtoff', 'LQ-120', 'dep-taller', 'en_reparacion');
  // Devuelta dañada: falta que la técnica firme la devolución en su app (ADR 160).
  asignacionesHerr.push({
    id: 'asg-soldadora', empresaId: 'emp-demo-1', herramientaId: 'her-soldadora', tecnicoId: 'usr-tec2', modalidad: 'asignacion', motivo: null,
    desde: hace(400), vence: null, devueltaEn: hace(73), estadoDevolucion: 'danada', nota: 'No enciende', confirmadaEn: hace(400), version: 2,
  });
  mov('her-soldadora', 'devolucion', 'en_reparacion', 73, { tecnicoId: 'usr-tec2', comentario: 'No enciende', esperaFirma: true, asignacionId: 'asg-soldadora' });
  mov('her-soldadora', 'estado', 'en_reparacion', 72, { comentario: 'No enciende: al service' });
  her('her-escalera', 'ESC-01', 'Escalera telescópica', null, null, 'dep-taller', 'extraviada');
  mov('her-escalera', 'estado', 'extraviada', 400, { comentario: 'No apareció en el recuento' });
  her('her-amoladora', 'AMO-01', 'Amoladora 115 mm', 'Black+Decker', null, 'dep-central', 'baja');
  mov('her-amoladora', 'estado', 'baja', 600, { comentario: 'Motor quemado, no conviene repararla' });
  return { herramientas, asignacionesHerr, movimientosHerr };
}

/** Auditorías de herramientas de ejemplo (ADR 041): una inicial revisada y un control en curso. */
export function crearAuditorias(ahora: number) {
  const hace = (h: number) => new Date(ahora - h * 3600_000).toISOString();
  const E = 'emp-demo-1';
  const auditorias = new Map<string, AuditoriaDemo>();
  const respuestasAud = new Map<string, RespuestaAudDemo>();
  const itemsAud = new Map<string, ItemAudDemo>();
  const declaradas = new Map<string, DeclaradaDemo>();
  const programasAud = new Map<string, ProgramaAuditoria & { empresaId: string }>();
  const aud = (id: string, tipo: TipoAuditoria, mensaje: string | null, creado: number, vence: number) =>
    auditorias.set(id, { id, empresaId: E, tipo, mensaje, origen: 'manual', programaId: null, venceEn: hace(vence), creadoEn: hace(creado), creadoPor: 'usr-admin' });
  const resp = (id: string, auditoriaId: string, tecnicoId: string, estado: EstadoRespuestaAuditoria, enviada: number | null, revisada: number | null) =>
    respuestasAud.set(id, {
      id, empresaId: E, auditoriaId, tecnicoId, tipo: auditorias.get(auditoriaId)!.tipo as TipoAuditoria, estado, enviadaEn: enviada === null ? null : hace(enviada),
      lat: enviada === null ? null : -34.5889, lng: enviada === null ? null : -58.4305, precisionM: enviada === null ? null : 18,
      revisadaEn: revisada === null ? null : hace(revisada), version: 1,
    });
  const item = (id: string, respuestaId: string, descripcion: string, d: Partial<ItemAudDemo>) =>
    itemsAud.set(id, {
      id, empresaId: E, respuestaId, descripcion, esNueva: false, herramientaId: null, declaradaId: null, modalidad: null, estado: null,
      situacion: null, prestadaA: null, confirmacionPrestamo: null, fotoId: null, respondidoEn: null, lat: null, lng: null,
      revision: null, notaRevision: null, version: 1, ...d,
    });
  const lugar = { lat: -34.5889, lng: -58.4305 };

  // Inventario inicial: Tamara cargó dos herramientas (aceptadas); Tomás una que quedó observada.
  aud('aud-ini', 'inicial', 'Cargá todas las herramientas que tenés', 240, 192);
  resp('resp-ini-tec2', 'aud-ini', 'usr-tec2', 'revisada', 230, 220);
  item('it-ini-dest', 'resp-ini-tec2', 'Juego de destornilladores aislados', {
    declaradaId: 'dec-destornilladores', modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ini-dest',
    respondidoEn: hace(231), ...lugar, revision: 'aceptada', version: 3,
  });
  item('it-ini-mult', 'resp-ini-tec2', 'Multímetro digital', {
    declaradaId: 'dec-multimetro', modalidad: 'prestamo', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ini-mult',
    respondidoEn: hace(231), ...lugar, revision: 'aceptada', version: 3,
  });
  resp('resp-ini-tec', 'aud-ini', 'usr-tec', 'revisada', 226, 221);
  item('it-ini-esc', 'resp-ini-tec', 'Escalera chica de aluminio', {
    esNueva: true, modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ini-esc',
    respondidoEn: hace(227), ...lugar, revision: 'observada', notaRevision: 'Es del local Palermo, no tuya. No la cargues.', version: 3,
  });
  declaradas.set('dec-destornilladores', {
    id: 'dec-destornilladores', empresaId: E, tecnicoId: 'usr-tec2', descripcion: 'Juego de destornilladores aislados',
    modalidad: 'asignacion', estado: 'bien', situacion: 'activa', fotoId: 'foto-ini-dest', version: 1,
  });
  declaradas.set('dec-multimetro', {
    id: 'dec-multimetro', empresaId: E, tecnicoId: 'usr-tec2', descripcion: 'Multímetro digital',
    modalidad: 'prestamo', estado: 'bien', situacion: 'activa', fotoId: 'foto-ini-mult', version: 1,
  });

  // Control en curso: Tomás la está respondiendo; Tamara ya la envió y espera la revisión del pañol.
  aud('aud-ctl', 'control', 'Control de diciembre', 6, -42);
  resp('resp-ctl-tec', 'aud-ctl', 'usr-tec', 'pendiente', null, null);
  item('it-ctl-taladro', 'resp-ctl-tec', 'TAL-01 · Taladro percutor', { herramientaId: 'her-taladro', modalidad: 'prestamo' });
  item('it-ctl-mano', 'resp-ctl-tec', 'MAN-01 · Juego de manómetros', {
    herramientaId: 'her-mano', modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ctl-mano',
    respondidoEn: hace(3), ...lugar, version: 2,
  });
  resp('resp-ctl-tec2', 'aud-ctl', 'usr-tec2', 'enviada', 2, null);
  item('it-ctl-pinza', 'resp-ctl-tec2', 'PIN-01 · Pinza amperométrica', {
    herramientaId: 'her-pinza', modalidad: 'prestamo', estado: 'danada', situacion: 'la_tengo', fotoId: 'foto-ctl-pinza',
    respondidoEn: hace(2.2), ...lugar, version: 2,
  });
  item('it-ctl-dest', 'resp-ctl-tec2', 'Juego de destornilladores aislados', {
    declaradaId: 'dec-destornilladores', modalidad: 'asignacion', estado: 'bien', situacion: 'prestada', prestadaA: 'usr-tec',
    confirmacionPrestamo: 'pendiente', fotoId: 'foto-ctl-dest', respondidoEn: hace(2.2), ...lugar, version: 2,
  });
  item('it-ctl-mult', 'resp-ctl-tec2', 'Multímetro digital', {
    declaradaId: 'dec-multimetro', modalidad: 'prestamo', estado: 'bien', situacion: 'perdida', respondidoEn: hace(2.1), ...lugar, version: 2,
  });
  item('it-ctl-lint', 'resp-ctl-tec2', 'Linterna frontal', {
    esNueva: true, modalidad: 'asignacion', estado: 'bien', situacion: 'la_tengo', fotoId: 'foto-ctl-lint',
    respondidoEn: hace(2.1), ...lugar, version: 2,
  });

  programasAud.set('prog-quincenal', {
    id: 'prog-quincenal', empresaId: E, nombre: 'Control quincenal', tecnicos: [], porMes: 2, horaDesde: 9, horaHasta: 12,
    plazoHoras: 48, activo: true, proximaEn: proximaAuditoriaDemo(ahora, 2, 9, 12), version: 1,
  });
  return { auditorias, respuestasAud, itemsAud, declaradas, programasAud };
}
