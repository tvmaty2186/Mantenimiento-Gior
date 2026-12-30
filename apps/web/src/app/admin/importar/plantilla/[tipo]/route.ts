import writeExcelFile from 'write-excel-file/node';
import { COLUMNAS_IMPORTACION, PERMISO_IMPORTAR, puede, type TipoImportacion } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { contexto } from '@/lib/contexto';

/**
 * Plantilla de Excel (ADR 184): la hoja "Datos" con los títulos y SIN filas (antes traía una de ejemplo con datos que
 * parecían reales y chocaban con los que ya existen), y la hoja "Cómo completar" con cada columna, si es obligatoria,
 * un ejemplo y qué se puede poner. El sistema lee solo la primera hoja.
 */
export async function GET(_pedido: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  if (!(tipo in PERMISO_IMPORTAR)) return new Response('No encontrado', { status: 404 });
  const { permisos } = await contexto();
  if (!puede(permisos, PERMISO_IMPORTAR[tipo as TipoImportacion])) {
    return new Response('Sin permiso', { status: 403 });
  }
  const columnas = COLUMNAS_IMPORTACION[tipo as TipoImportacion];
  const titulo = (t: string) => ({ value: t, fontWeight: 'bold' as const, backgroundColor: '#e2e8f0' });
  const datos = [columnas.map((c) => titulo(c.obligatoria ? `${c.titulo} *` : c.titulo))];
  const o = textos.oficina;
  const ayuda = [
    [titulo(o.colColumna), titulo(o.colObligatoria), titulo(o.colEjemplo), titulo(o.colValores)],
    ...columnas.map((c) => [
      { value: c.titulo, type: String },
      { value: c.obligatoria ? o.si : o.no, type: String },
      { value: String(c.ejemplo ?? ''), type: String },
      { value: c.valores ?? '', type: String },
    ]),
    [],
    [{ value: o.plantillaNota, type: String }],
  ];
  const archivo = await writeExcelFile([
    { data: datos, sheet: o.hojaDatos, columns: columnas.map((c) => ({ width: Math.max(14, c.titulo.length + 6) })), stickyRowsCount: 1 },
    { data: ayuda, sheet: o.hojaComo, columns: [{ width: 26 }, { width: 14 }, { width: 24 }, { width: 70 }], stickyRowsCount: 1 },
  ] as never).toBuffer();
  return new Response(new Uint8Array(archivo), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="plantilla-${tipo}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
