import { textos, type TonoEstado } from '@gior/ui';
import type { RespuestaAuditoria } from '@/lib/datos/tipos';
import { CONFIRMACION_PRESTAMO, ESTADO_HERR_AUDITADA, SITUACION_AUDITADA } from '@/componentes/estados';

export interface Diferencia {
  respuestaId: string;
  itemId: string | null;
  tecnico: string;
  herramienta: string;
  motivos: Array<{ tono: TonoEstado; texto: string }>;
  detalle: string | null;
}

/**
 * Diferencias de una auditoría (ADR 046): todo lo que no está en orden, por técnico y herramienta.
 * Un técnico que no envió es una fila sola; sus herramientas todavía no cuentan.
 */
export function diferenciasAuditoria(respuestas: RespuestaAuditoria[]): Diferencia[] {
  const filas: Diferencia[] = [];
  for (const r of respuestas) {
    if (r.estado === 'pendiente') {
      filas.push({ respuestaId: r.id, itemId: null, tecnico: r.tecnicoNombre, herramienta: '—', motivos: [{ tono: 'alerta', texto: textos.estados.sinEnviarAud }], detalle: null });
      continue;
    }
    for (const i of r.items) {
      const motivos: Diferencia['motivos'] = [];
      const detalle: string[] = [];
      if (!i.situacion) motivos.push({ tono: 'alerta', texto: textos.estados.sinCompletar });
      if (i.situacion === 'perdida') motivos.push(SITUACION_AUDITADA.perdida);
      if (i.situacion && i.situacion !== 'perdida' && i.estado && i.estado !== 'bien') motivos.push(ESTADO_HERR_AUDITADA[i.estado]);
      if (i.situacion === 'prestada' && i.confirmacionPrestamo !== 'confirmada') {
        motivos.push(CONFIRMACION_PRESTAMO[i.confirmacionPrestamo ?? 'pendiente']);
        detalle.push(`${textos.etiquetas.prestadaAQuien}: ${i.prestadaANombre ?? '—'}`);
      }
      if (i.revision === 'observada') {
        motivos.push({ tono: 'peligro', texto: textos.estados.itemObservado });
        if (i.notaRevision) detalle.push(i.notaRevision);
      }
      if (i.esNueva) motivos.push({ tono: 'info', texto: textos.estados.herrNueva });
      if (motivos.length > 0) {
        filas.push({ respuestaId: r.id, itemId: i.id, tecnico: r.tecnicoNombre, herramienta: i.descripcion, motivos, detalle: detalle.join(' · ') || null });
      }
    }
  }
  return filas.sort((a, b) => a.tecnico.localeCompare(b.tecnico, 'es') || a.herramienta.localeCompare(b.herramienta, 'es'));
}
