import 'server-only';
import { createHash } from 'node:crypto';
import type { Trazos } from '@gior/shared';
import { estado } from '../estado';
import type { EntregaDemo, HerramientaDemo, MovimientoHerrDemo } from '../tipos';

/** Ya se la dieron y falta la firma del técnico (ADR 159). */
export const esperaFirmaDemo = (x: Pick<EntregaDemo, 'estado' | 'modo' | 'dadaEn'>) => x.estado === 'pendiente' && (x.modo === 'en_mano' || !!x.dadaEn);

export function movimientoHerrDemo(h: HerramientaDemo, tipo: MovimientoHerrDemo['tipo'], tecnicoId: string | null, firma: { nombre: string; firma: Trazos } | null,
  comentario: string | null, venceEn: string | null, usuarioId: string, esperaFirma = false, asignacionId: string | null = null) {
  const horaServidor = new Date().toISOString();
  const datos = {
    tipo, estado: h.estado, depositoId: h.depositoId, tecnicoId, nombreFirma: firma?.nombre.trim() ?? null, firma: firma?.firma ?? null,
    firmaEscrita: false, comentario, venceEn,
  };
  estado().movimientosHerr.push({
    empresaId: h.empresaId, herramientaId: h.id, ...datos, usuarioId, horaServidor, esperaFirma, asignacionId,
    hash: createHash('sha256').update(JSON.stringify([h.id, datos, usuarioId, horaServidor])).digest('hex'),
  });
}
