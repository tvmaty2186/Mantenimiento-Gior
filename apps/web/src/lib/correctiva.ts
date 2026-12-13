import { TEXTO_ITEM_CHECKLIST, describirValor, evaluarCondiciones, todosLosCampos } from '@gior/shared';
import type { FormularioOrden, Orden } from './datos/tipos';
import { codigoOrden } from '@/componentes/estados';

/**
 * Título y descripción de la OT correctiva que sale de las fallas de un formulario (ADR 073).
 * Solo lista los campos visibles marcados con falla, con lo que se respondió.
 */
export function borradorCorrectiva(
  orden: Pick<Orden, 'numero' | 'titulo' | 'localNombre'>,
  formulario: Pick<FormularioOrden, 'nombre' | 'definicion' | 'respuesta'>,
): { titulo: string; descripcion: string } | null {
  const r = formulario.respuesta;
  if (!r || r.estado !== 'enviada' || !r.noConforme) return null;
  const visibles = evaluarCondiciones(formulario.definicion, r.valores);
  const fallas = todosLosCampos(formulario.definicion).filter((c) => r.camposNoConformes.includes(c.id) && visibles.get(c.id)?.visible);
  if (fallas.length === 0) return null;
  const primera = fallas[0]!.etiqueta.trim();
  const titulo = (fallas.length === 1 ? `Corregir: ${primera}` : `Corregir: ${primera} y ${fallas.length - 1} más`).slice(0, 120);
  const lineas = fallas.map((c) => {
    let valor = describirValor(c, r.valores[c.id]);
    // En un checklist solo interesan los ítems marcados "Mal".
    if (c.tipo === 'checklist') valor = valor.filter((l) => l.endsWith(`: ${TEXTO_ITEM_CHECKLIST.no_ok}`));
    return `- ${c.etiqueta.trim()}: ${valor.join('; ') || '—'}`;
  });
  const descripcion = [
    `Fallas del formulario "${formulario.nombre}" de la ${codigoOrden(orden.numero)} (${orden.titulo}, ${orden.localNombre}):`,
    ...lineas,
  ]
    .join('\n')
    .slice(0, 4000);
  return { titulo, descripcion };
}
