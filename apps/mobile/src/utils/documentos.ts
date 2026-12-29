import { archivosALaVista, diasParaVencer, estadoDocumento, fechaLatina, type CategoriaDocumento } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Tono } from '@/theme';

export interface DocumentoVehiculo {
  id: string;
  nombre: string;
  categoria: CategoriaDocumento;
  numero: string | null;
  venceEn: string | null;
  avisoDias: number;
  enlace: string | null;
  archivos: { id: string; nombre: string; esFoto: boolean }[];
}

/** Lo que piden en un control va primero; de cada uno, solo los archivos que valen hoy. */
const ORDEN: CategoriaDocumento[] = ['cedula_verde', 'cedula_azul', 'seguro', 'vtv', 'patente', 'titulo'];
export function ordenarDocumentos(docs: DocumentoVehiculo[]): DocumentoVehiculo[] {
  const lugar = (c: CategoriaDocumento) => (ORDEN.includes(c) ? ORDEN.indexOf(c) : ORDEN.length);
  return docs
    .map((d) => ({ ...d, archivos: archivosALaVista(d.categoria, d.archivos) }))
    .sort((a, b) => lugar(a.categoria) - lugar(b.categoria) || a.nombre.localeCompare(b.nombre, 'es'));
}

/** Color y texto del vencimiento: "Venció el 01/12/2026", "Vence el 01/03/2027" o nada si no vence. */
export function vencimientoDocumento(d: Pick<DocumentoVehiculo, 'venceEn' | 'avisoDias'>, hoy: string): { tono: Tono; texto: string | null } {
  if (!d.venceEn) return { tono: 'info', texto: null };
  const dia = fechaLatina(d.venceEn);
  const vencido = diasParaVencer(d.venceEn, hoy) < 0;
  const tono = { vencido: 'peligro', por_vencer: 'alerta', vigente: 'exito', sin_vencimiento: 'info' } as const;
  return { tono: tono[estadoDocumento(d.venceEn, d.avisoDias, hoy)], texto: (vencido ? textos.vehiculos.vencioEl : textos.vehiculos.venceEl).replace('{dia}', dia) };
}
