import writeExcelFile from 'write-excel-file/node';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { leerPeriodo } from '@/lib/periodo';
import { calcularReporte, type FilaReporteLocal, type FilaReporteTecnico } from '@/lib/reportes';

type Col<F> = [titulo: string, valor: (f: F) => string | number | null, ancho?: number];

function hoja<F>(columnas: Col<F>[], filas: F[]) {
  return [
    columnas.map(([titulo]) => ({ value: titulo, fontWeight: 'bold' as const, backgroundColor: '#e7e9ed' })),
    ...filas.map((f) =>
      columnas.map(([, valor]) => {
        const v = valor(f);
        return v === null ? null : typeof v === 'number' ? { value: v, type: Number } : { value: v, type: String };
      }),
    ),
  ];
}

const e = textos.etiquetas;
const LOCALES: Col<FilaReporteLocal>[] = [
  [e.local, (f) => f.local, 28], [e.otsCreadas, (f) => f.creadas], [e.otsCorrectivas, (f) => f.correctivas],
  [e.otsPreventivas, (f) => f.preventivas], [e.otsTerminadas, (f) => f.terminadas], [e.otsAbiertas, (f) => f.abiertas],
  [e.otsFueraDePlazo, (f) => f.fueraDePlazo], [e.respuestaHoras, (f) => f.respuestaHoras], [e.solucionHoras, (f) => f.solucionHoras],
  [`${e.preventivasAlDiaPct} (%)`, (f) => f.preventivasAlDia], [e.ticketsCreados, (f) => f.tickets],
];
const TECNICOS: Col<FilaReporteTecnico>[] = [
  [e.tecnico, (f) => f.tecnico, 28], [e.otsAsignadas, (f) => f.asignadas], [e.otsTerminadas, (f) => f.terminadas],
  [e.otsAbiertas, (f) => f.abiertas], [e.otsFueraDePlazo, (f) => f.fueraDePlazo], [e.trabajoHoras, (f) => f.trabajoHoras],
  [e.localesAtendidos, (f) => f.locales],
];

/** Reporte de gerencia a Excel (ADR 049): una hoja por local y otra por técnico. Solo lo que el usuario puede ver. */
export async function GET(pedido: Request) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'reportes.ver') || !puede(permisos, 'reportes.exportar')) {
    return new Response('Sin permiso', { status: 403 });
  }
  const url = new URL(pedido.url);
  const periodo = leerPeriodo({ desde: url.searchParams.get('desde') ?? undefined, hasta: url.searchParams.get('hasta') ?? undefined });
  const repo = await repositorio();
  const [ordenes, tickets, trabajo] = await Promise.all([
    puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { creadasDesde: periodo.desdeIso, creadasHasta: periodo.hastaIso }) : Promise.resolve([]),
    puede(permisos, 'tickets.ver') ? repo.tickets(empresa.id, { creadosDesde: periodo.desdeIso, creadosHasta: periodo.hastaIso }) : Promise.resolve([]),
    puede(permisos, 'ordenes.ver') && !periodo.invertidas ? repo.trabajoDeOrdenes(empresa.id, periodo.desdeIso, periodo.hastaIso) : Promise.resolve({}),
  ]);
  const r = calcularReporte(ordenes, tickets, periodo.desdeIso, periodo.hastaIso, Date.now(), trabajo);
  const anchos = <F,>(c: Col<F>[]) => c.map(([titulo, , ancho]) => ({ width: ancho ?? Math.max(12, titulo.length + 4) }));
  const archivo = await writeExcelFile([
    { data: hoja(LOCALES, r.locales), sheet: textos.titulos.reportePorLocal, columns: anchos(LOCALES), stickyRowsCount: 1 },
    { data: hoja(TECNICOS, r.tecnicos), sheet: textos.titulos.reportePorTecnico, columns: anchos(TECNICOS), stickyRowsCount: 1 },
  ] as never).toBuffer();
  return new Response(new Uint8Array(archivo), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="reporte-${periodo.desde}-a-${periodo.hasta}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
