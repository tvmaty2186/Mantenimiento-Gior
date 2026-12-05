import writeExcelFile from 'write-excel-file/node';
import { puede } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { EXPORTACIONES, type Celda } from '@/lib/exportar';
import { diaDe } from '@/lib/fechas';

/** Argentina no tiene horario de verano: la hora local es UTC − 3. Excel no guarda zona horaria. */
const DESFASAJE_AR_MS = 3 * 3600_000;

function celda(v: Celda) {
  if (v === null || v === '') return null;
  if (typeof v === 'string') return { value: v, type: String };
  if (typeof v === 'number') return { value: v, type: Number };
  if ('dia' in v) return { value: new Date(`${v.dia}T00:00:00Z`), type: Date, format: 'dd/mm/yyyy' };
  return { value: new Date(Date.parse(v.hora) - DESFASAJE_AR_MS), type: Date, format: 'dd/mm/yyyy hh:mm' };
}

/** Baja un listado a Excel (ADR 024): solo con reportes.exportar y solo lo que el usuario puede ver. */
export async function GET(_pedido: Request, { params }: { params: Promise<{ que: string }> }) {
  const { que } = await params;
  const exportacion = Object.hasOwn(EXPORTACIONES, que) ? EXPORTACIONES[que] : undefined;
  if (!exportacion) return new Response('No encontrado', { status: 404 });
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'reportes.exportar') || !exportacion.permisos.some((p) => puede(permisos, p))) {
    return new Response('Sin permiso', { status: 403 });
  }
  const repo = await repositorio();
  const filas = await exportacion.cargar(repo, empresa.id);
  const datos = [
    exportacion.columnas.map((c) => ({ value: c.titulo, fontWeight: 'bold' as const, backgroundColor: '#e7e9ed' })),
    ...filas.map((f) => exportacion.columnas.map((c) => celda(c.valor(f)))),
  ];
  const archivo = await writeExcelFile(datos as never, {
    columns: exportacion.columnas.map((c) => ({ width: c.ancho ?? Math.max(12, c.titulo.length + 4) })),
    stickyRowsCount: 1,
  } as never).toBuffer();
  return new Response(new Uint8Array(archivo), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${exportacion.nombre}-${diaDe(new Date())}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
