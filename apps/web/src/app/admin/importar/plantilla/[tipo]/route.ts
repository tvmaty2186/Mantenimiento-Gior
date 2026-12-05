import writeExcelFile from 'write-excel-file/node';
import { COLUMNAS_IMPORTACION, puede, type TipoImportacion } from '@gior/shared';
import { contexto } from '@/lib/contexto';

/** Plantilla de Excel con los títulos correctos y una fila de ejemplo. */
export async function GET(_pedido: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  if (tipo !== 'locales' && tipo !== 'equipos') return new Response('No encontrado', { status: 404 });
  const { permisos } = await contexto();
  if (!puede(permisos, tipo === 'locales' ? 'locales.crear' : 'equipos.crear')) {
    return new Response('Sin permiso', { status: 403 });
  }
  const columnas = COLUMNAS_IMPORTACION[tipo as TipoImportacion];
  const datos = [
    columnas.map((c) => ({ value: c.obligatoria ? `${c.titulo} *` : c.titulo, fontWeight: 'bold' as const, backgroundColor: '#e2e8f0' })),
    columnas.map((c) => ({ value: c.ejemplo, type: typeof c.ejemplo === 'number' ? Number : String })),
  ];
  const archivo = await writeExcelFile(datos as never, {
    columns: columnas.map((c) => ({ width: Math.max(14, c.titulo.length + 6) })),
    stickyRowsCount: 1,
  } as never).toBuffer();
  return new Response(new Uint8Array(archivo), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="plantilla-${tipo}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
