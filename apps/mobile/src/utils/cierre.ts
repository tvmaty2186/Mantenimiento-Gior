import { firmaValida, type Trazos } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { leerNumero } from './numeros';

/**
 * Cierre de la OT (ADR 149): lo que el técnico completa debajo de los formularios. Se guarda en el celular mientras
 * trabaja y viaja entero al finalizar (con señal o por la cola). Acá está la lógica sin efectos (se prueba sola).
 */
export interface MaterialEntregado {
  solicitudItemId: string;
  descripcion: string;
  unidad: string;
  entregado: number;
}

export interface MaterialManual {
  descripcion: string;
  cantidad: string;
  unidad: string;
}

export interface BorradorCierre {
  comentario: string;
  /** Lo usado de cada renglón entregado (texto tal cual se escribe, con coma). */
  usados: Record<string, string>;
  manuales: MaterialManual[];
  sinFirmaLocal: boolean;
  motivoSinFirma: string;
  nombreLocal: string;
  conforme: boolean;
  /** Comentario de quien firma por el local (ADR 191); hace falta si no quedó conforme. */
  queQuedoMal: string;
  firmaLocal: Trazos;
  firmaTecnico: Trazos;
}

export const borradorVacio = (): BorradorCierre => ({
  comentario: '',
  usados: {},
  manuales: [],
  sinFirmaLocal: false,
  motivoSinFirma: '',
  nombreLocal: '',
  conforme: true,
  queQuedoMal: '',
  firmaLocal: [],
  firmaTecnico: [],
});

/** Lo que viaja a la base (public.finalizar_ot_app). */
export interface DatosCierre {
  comentario: string | null;
  firma_tecnico: Trazos;
  materiales: { solicitud_item_id?: string; descripcion: string; unidad: string; cantidad: number }[];
  firma_local: { nombre: string; conforme: boolean; comentario: string | null; firma: Trazos } | null;
  motivo_sin_firma: string | null;
}

export type ParteCierre = 'materiales' | 'firmaLocal' | 'firmaTecnico';

const cantidadValida = (t: string) => {
  const n = leerNumero(t);
  return typeof n === 'number' && n > 0 && n <= 9_999_999;
};

/** Qué falta para poder finalizar (sin contar los formularios), en el orden de la pantalla. */
export function faltantesCierre(b: BorradorCierre, entregados: MaterialEntregado[]): { parte: ParteCierre; texto: string }[] {
  const falta: { parte: ParteCierre; texto: string }[] = [];
  const usadosMal = entregados.some((m) => (b.usados[m.solicitudItemId] ?? '').trim() !== '' && !cantidadValida(b.usados[m.solicitudItemId] ?? ''));
  const manualesMal = b.manuales.some(
    (m) => (m.descripcion.trim() !== '' || m.cantidad.trim() !== '') && (m.descripcion.trim() === '' || !cantidadValida(m.cantidad)),
  );
  if (usadosMal || manualesMal) falta.push({ parte: 'materiales', texto: textos.mensajes.faltaMateriales });
  const localOk = b.sinFirmaLocal
    ? b.motivoSinFirma.trim().length >= 3
    : b.nombreLocal.trim().length >= 2 && firmaValida(b.firmaLocal) && (b.conforme || b.queQuedoMal.trim().length >= 3);
  if (!localOk) falta.push({ parte: 'firmaLocal', texto: textos.mensajes.faltaFirmaLocal });
  if (!firmaValida(b.firmaTecnico)) falta.push({ parte: 'firmaTecnico', texto: textos.mensajes.faltaFirmaTecnico });
  return falta;
}

/** Arma lo que se manda; solo sirve sin faltantes. */
export function datosCierre(b: BorradorCierre, entregados: MaterialEntregado[]): DatosCierre {
  const materiales: DatosCierre['materiales'] = [];
  for (const m of entregados) {
    const n = leerNumero(b.usados[m.solicitudItemId] ?? '');
    if (typeof n === 'number' && n > 0) materiales.push({ solicitud_item_id: m.solicitudItemId, descripcion: m.descripcion, unidad: m.unidad, cantidad: n });
  }
  for (const m of b.manuales) {
    const n = leerNumero(m.cantidad);
    if (m.descripcion.trim() && typeof n === 'number' && n > 0) {
      materiales.push({ descripcion: m.descripcion.trim().slice(0, 120), unidad: m.unidad.trim().slice(0, 12) || 'u', cantidad: n });
    }
  }
  return {
    comentario: b.comentario.trim() || null,
    firma_tecnico: b.firmaTecnico,
    materiales,
    firma_local: b.sinFirmaLocal
      ? null
      : { nombre: b.nombreLocal.trim(), conforme: b.conforme, comentario: b.queQuedoMal.trim() || null, firma: b.firmaLocal },
    motivo_sin_firma: b.sinFirmaLocal ? b.motivoSinFirma.trim() : null,
  };
}
