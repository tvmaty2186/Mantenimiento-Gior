import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FileSpreadsheet, Filter } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';
import { Encabezado } from '@/componentes/Encabezado';
import { atajosPeriodo, leerPeriodo } from '@/lib/periodo';
import { calcularReporte } from '@/lib/reportes';
import { TablaReporteLocales, TablaReporteTecnicos } from './TablasReporte';

export const metadata: Metadata = { title: 'Reportes' };

const CLAVE_LOCALES = 'tabla:reporte_locales';
const CLAVE_TECNICOS = 'tabla:reporte_tecnicos';

function Numero({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="hoja flex min-h-28 flex-col justify-between gap-2 p-4">
      <span className="break-words text-sm font-semibold text-texto-2">{etiqueta}</span>
      <span className={/^[\d—-]/.test(valor) ? 'numeros text-3xl font-semibold leading-none' : 'text-lg text-texto-2'}>{valor}</span>
    </div>
  );
}

const n = (v: number | null, sufijo = '') => (v === null ? '—' : `${v.toLocaleString('es-AR')}${sufijo}`);

/** Reportes para la gerencia (ADR 049): por local y por técnico, con Excel e impresión (PDF). */
export default async function PaginaReportes({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'reportes.ver')) notFound();
  const periodo = leerPeriodo(await searchParams);
  const repo = await repositorio();
  const veStock = puede(permisos, 'stock.ver');
  const [ordenes, tickets, prefLocales, prefTecnicos, repuestos, trabajo] = await Promise.all([
    puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { creadasDesde: periodo.desdeIso, creadasHasta: periodo.hastaIso }) : Promise.resolve([]),
    puede(permisos, 'tickets.ver') ? repo.tickets(empresa.id, { creadosDesde: periodo.desdeIso, creadosHasta: periodo.hastaIso }) : Promise.resolve([]),
    repo.preferencia(CLAVE_LOCALES, empresa.id),
    repo.preferencia(CLAVE_TECNICOS, empresa.id),
    veStock && !periodo.invertidas ? repo.repuestosUsados(empresa.id, periodo.desdeIso, periodo.hastaIso) : Promise.resolve([]),
    puede(permisos, 'ordenes.ver') && !periodo.invertidas ? repo.trabajoDeOrdenes(empresa.id, periodo.desdeIso, periodo.hastaIso) : Promise.resolve({}),
  ]);
  const r = calcularReporte(ordenes, tickets, periodo.desdeIso, periodo.hastaIso, Date.now(), trabajo);
  const t = r.totales;
  const vacio = t.creadas === 0 && t.tickets === 0;
  const consulta = `desde=${periodo.desde}&hasta=${periodo.hasta}`;

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.reportes}
        ayuda={textos.ayudas.reportes}
        acciones={
          <div className="flex flex-wrap gap-2 print:hidden">
            {puede(permisos, 'reportes.exportar') ? (
              <BotonEnlace href={`/admin/reportes/excel?${consulta}`} variante="secundario" icono={<FileSpreadsheet className="size-5" />} descarga>
                {textos.botones.exportarExcel}
              </BotonEnlace>
            ) : null}
            <BotonImprimir />
          </div>
        }
      />
      <form method="get" className="hoja flex flex-wrap items-end gap-4 p-5 print:hidden">
        <Campo etiqueta={textos.etiquetas.desde} className="w-44">
          <Entrada type="date" name="desde" defaultValue={periodo.desde} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.hasta} className="w-44">
          <Entrada type="date" name="hasta" defaultValue={periodo.hasta} />
        </Campo>
        <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
          {textos.botones.filtrarReporte}
        </Boton>
        <nav aria-label={textos.etiquetas.atajosPeriodo} className="flex flex-wrap gap-2">
          {atajosPeriodo().map((a) => (
            <BotonEnlace
              key={a.clave}
              href={`/admin/reportes?desde=${a.desde}&hasta=${a.hasta}`}
              variante={a.desde === periodo.desde && a.hasta === periodo.hasta ? 'secundario' : 'terciario'}
            >
              {textos.botones[a.clave]}
            </BotonEnlace>
          ))}
        </nav>
      </form>
      <p className="hidden print:block">
        {textos.etiquetas.desde} {periodo.desde.split('-').reverse().join('/')} · {textos.etiquetas.hasta} {periodo.hasta.split('-').reverse().join('/')}
      </p>
      {periodo.invalida ? <Alerta tono="alerta">{textos.mensajes.fechaInvalidaReporte}</Alerta> : null}
      {periodo.invertidas ? <Alerta tono="alerta">{textos.mensajes.fechasInvertidas}</Alerta> : null}
      {!periodo.invertidas && vacio ? <Alerta tono="info">{textos.mensajes.sinDatosReporte}</Alerta> : null}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-4">
        <Numero etiqueta={textos.etiquetas.otsCreadas} valor={n(t.creadas)} />
        <Numero etiqueta={textos.etiquetas.otsTerminadas} valor={n(t.terminadas)} />
        <Numero etiqueta={textos.etiquetas.otsFueraDePlazo} valor={n(t.fueraDePlazo)} />
        <Numero etiqueta={textos.etiquetas.respuestaHoras} valor={n(t.respuestaHoras)} />
        <Numero etiqueta={textos.etiquetas.preventivasAlDiaPct} valor={t.preventivasAlDia === null ? textos.mensajes.sinPreventivasCargadas : n(t.preventivasAlDia, ' %')} />
        <Numero etiqueta={textos.etiquetas.ticketsCreados} valor={n(t.tickets)} />
      </div>

      <section aria-labelledby="por-local" className="flex flex-col gap-3 break-inside-avoid-page">
        <h2 id="por-local" className="text-xl font-semibold">{textos.titulos.reportePorLocal}</h2>
        <TablaReporteLocales filas={r.locales} preferencias={(prefLocales as PreferenciasTabla | null) ?? undefined} clave={CLAVE_LOCALES} />
      </section>
      <section aria-labelledby="por-tecnico" className="flex flex-col gap-3 break-inside-avoid-page">
        <h2 id="por-tecnico" className="text-xl font-semibold">{textos.titulos.reportePorTecnico}</h2>
        <TablaReporteTecnicos filas={r.tecnicos} preferencias={(prefTecnicos as PreferenciasTabla | null) ?? undefined} clave={CLAVE_TECNICOS} />
      </section>
      {veStock ? (
        <section aria-labelledby="repuestos" className="flex flex-col gap-3 break-inside-avoid-page">
          <h2 id="repuestos" className="text-xl font-semibold">{textos.titulos.repuestosPorLocal}</h2>
          {repuestos.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinRepuestosPeriodo}</p>
          ) : (
            <div className="hoja overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-borde text-sm text-texto-2">
                  <tr>
                    <th scope="col" className="p-3 font-semibold">{textos.etiquetas.local}</th>
                    <th scope="col" className="p-3 font-semibold">{textos.etiquetas.articulo}</th>
                    <th scope="col" className="p-3 text-right font-semibold">{textos.etiquetas.cantidad}</th>
                    <th scope="col" className="p-3 text-right font-semibold">{textos.etiquetas.usadoEnOrdenes}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {repuestos.map((x) => (
                    <tr key={`${x.localId}|${x.articuloId}`}>
                      <td className="p-3 [overflow-wrap:anywhere]">{x.localNombre}</td>
                      <td className="p-3 [overflow-wrap:anywhere]">{x.articuloNombre}</td>
                      <td className="numeros p-3 text-right">
                        {x.cantidad.toLocaleString('es-AR', { maximumFractionDigits: 2 })} {x.unidad}
                      </td>
                      <td className="numeros p-3 text-right">{x.ordenes.toLocaleString('es-AR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
