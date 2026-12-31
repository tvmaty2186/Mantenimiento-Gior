import { horaProgramada, type TipoTicket } from '@gior/shared';
import type { TonoEstado } from '@gior/ui';
import { textos } from '@gior/ui/textos';
import type { EstadoOrden, EstadoTicket, VisitaPedido } from './datos/tipos';
import { diaCorto, diaDe, horaDe, sumarDias } from './fechas';

const P = textos.portal;

/**
 * Estado de un pedido como lo entiende el encargado (ADR 181): sin "OT" ni pasos numerados.
 * Recibido → Técnico asignado → Trabajando → Para firmar → Terminado (o No se hará).
 */
export type EstadoPortal =
  | 'recibido'
  | 'asignado'
  | 'trabajando'
  | 'pausa'
  | 'firmar'
  | 'revisar'
  | 'terminado'
  | 'no_se_hara'
  | 'unido';

export const ESTADO_PORTAL: Record<EstadoPortal, { texto: string; tono: TonoEstado }> = {
  recibido: { texto: P.estRecibido, tono: 'neutro' },
  asignado: { texto: P.estAsignado, tono: 'info' },
  trabajando: { texto: P.estTrabajando, tono: 'info' },
  pausa: { texto: P.estPausa, tono: 'alerta' },
  firmar: { texto: P.estFirmar, tono: 'alerta' },
  revisar: { texto: P.estRevisar, tono: 'alerta' },
  terminado: { texto: P.estTerminado, tono: 'exito' },
  no_se_hara: { texto: P.estNoSeHara, tono: 'peligro' },
  unido: { texto: P.estUnido, tono: 'neutro' },
};

/** Lo que hace falta para decir en qué anda un pedido. */
export interface DatosEstadoPedido {
  estado: EstadoTicket;
  /** Un ticket técnico lo cierra el coordinador: al encargado no se le pide firma ni cierre (ADR 202). */
  tipo?: TipoTicket;
  motivo?: string | null;
  visita: VisitaPedido | null;
  /** La OT terminó y el encargado puede firmar la conformidad. */
  puedeFirmar: boolean;
  /** Última conformidad firmada (null: nadie firmó). */
  firma: { conforme: boolean } | null;
}

export interface EstadoPedido {
  estado: EstadoPortal;
  /** La frase grande: quién viene y cuándo, o qué falta ("Tomás va mañana a las 10:00"). */
  proximo: string;
}

const TERMINO: EstadoOrden[] = ['finalizada', 'validada'];

/** "hoy a las 10:00", "mañana", "el mar 29/12 a las 10:00". */
export function cuandoVa(iso: string, ahora: Date = new Date()): string {
  const dia = diaDe(iso);
  const hoy = diaDe(ahora);
  const hora = horaProgramada(iso);
  const conHora = (con: string, sin: string, extra: Record<string, string> = {}) =>
    Object.entries({ ...extra, hora }).reduce((t, [k, v]) => t.replace(`{${k}}`, v), hora ? con : sin);
  if (dia === hoy) return conHora(P.cuandoHoy, P.cuandoHoySinHora);
  if (dia === sumarDias(hoy, 1)) return conHora(P.cuandoManana, P.cuandoMananaSinHora);
  return conHora(P.cuandoDia, P.cuandoDiaSinHora, { dia: diaCorto(dia) });
}

/** "Tomás" o "Tomás y Tamara" (solo el nombre de pila: así lo llama el encargado). */
export function quienesVan(tecnicos: string[]): string {
  const nombres = tecnicos.map((t) => t.split(' ')[0] || t);
  if (nombres.length === 0) return P.elTecnico;
  if (nombres.length === 1) return nombres[0]!;
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

const fechaCortaDia = (iso: string) => {
  const d = diaDe(iso);
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`;
};

/** El estado del pedido en palabras simples y la frase de qué está pasando (ADR 181). */
export function estadoDelPedido(d: DatosEstadoPedido, ahora: Date = new Date()): EstadoPedido {
  const v = d.visita;
  const fin = v?.finalizadaEn ? P.terminadoEl.replace('{fecha}', fechaCortaDia(v.finalizadaEn)) : P.terminadoSinFecha;
  switch (d.estado) {
    case 'abierto':
      return { estado: 'recibido', proximo: P.buscandoTecnico };
    case 'en_revision':
      return { estado: 'recibido', proximo: P.enRevision };
    case 'rechazado':
      return { estado: 'no_se_hara', proximo: d.motivo ? P.noSeHara.replace('{motivo}', d.motivo) : P.noSeHaraSinMotivo };
    case 'unido':
      return { estado: 'unido', proximo: P.unidoOtro };
    case 'cerrado':
      return { estado: 'terminado', proximo: d.firma?.conforme ? P.terminadoFirmado : fin };
    default:
      break;
  }
  // Con técnicos (convertido en OT) o resuelto.
  if (d.firma) {
    return d.firma.conforme ? { estado: 'terminado', proximo: P.terminadoFirmado } : { estado: 'revisar', proximo: P.revisarProblema };
  }
  if (v && TERMINO.includes(v.estado) && d.puedeFirmar && d.tipo !== 'tecnico') return { estado: 'firmar', proximo: P.firmarYa };
  // Resuelto sin firma: el local lo cierra o lo reabre en "¿Quedó bien?" (ADR 199); se dice qué tiene que hacer.
  if (d.estado === 'resuelto') return { estado: 'terminado', proximo: d.tipo === 'tecnico' ? fin : P.cerraloSiQuedoBien };
  if (v && TERMINO.includes(v.estado)) return { estado: 'terminado', proximo: fin };
  if (!v) return { estado: 'recibido', proximo: P.enRevision };
  const quien = quienesVan(v.tecnicos);
  if (v.estado === 'en_curso') {
    return {
      estado: 'trabajando',
      proximo: v.iniciadaEn ? P.trabajandoDesde.replace('{tecnico}', quien).replace('{hora}', horaDe(v.iniciadaEn)) : P.trabajandoSinHora.replace('{tecnico}', quien),
    };
  }
  if (v.estado === 'pausada') return { estado: 'pausa', proximo: P.enPausa };
  if (v.tecnicos.length === 0) return { estado: 'recibido', proximo: P.buscandoTecnico };
  // Si el día ya pasó y no fue, no se dice "va el 29/12" como si fuera a venir (ADR 181).
  if (v.programadaPara && diaDe(v.programadaPara) < diaDe(ahora)) {
    return { estado: 'asignado', proximo: P.vaAtrasado.replace('{tecnico}', quien).replace('{cuando}', cuandoVa(v.programadaPara, ahora)) };
  }
  return {
    estado: 'asignado',
    proximo: v.programadaPara ? P.vaCuando.replace('{tecnico}', quien).replace('{cuando}', cuandoVa(v.programadaPara, ahora)) : P.vaSinDia.replace('{tecnico}', quien),
  };
}

/**
 * Los mensajes automáticos del pedido ("Se creó la OT-000012", "Con OT", "Rechazado: motivo") en palabras del
 * encargado, para la línea de tiempo del portal (ADR 181). Lo que no reconoce queda igual, sin códigos de OT.
 */
export function textoEventoPortal(texto: string): string {
  const [cabeza, ...resto] = texto.split(':');
  const motivo = resto.join(':').trim();
  const con = (t: string) => (motivo ? `${t}: ${motivo}` : t);
  const c = (cabeza ?? '').trim();
  if (/^Se (creó|sumó a) la OT/i.test(c) || c === 'Con OT') return P.evTecnicos;
  if (/^La OT se canceló/i.test(c)) return P.evVuelveRevision;
  if (c === 'Resuelto') return P.evTerminado;
  if (c === 'Abierto') return P.evRecibido;
  if (c === 'En revisión') return con(P.evRevision);
  if (c === 'Cerrado') return P.evCerrado;
  if (c === 'Reabierto') return con(P.evReabierto);
  if (c === 'Rechazado') return con(P.evNoSeHara);
  if (/^Unido/i.test(c)) return P.evUnido;
  return texto.replace(/\s*\(?\bOT-\d+\)?/g, '').replace(/\bticket\b/gi, 'pedido').trim() || texto;
}
