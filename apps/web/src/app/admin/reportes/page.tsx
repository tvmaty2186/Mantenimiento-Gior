import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FileSpreadsheet, Filter } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import Link from '@/componentes/Enlace';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';
import { Encabezado } from '@/componentes/Encabezado';
import { atajosPeriodo, leerPeriodo } from '@/lib/periodo';
import { calcularReporte } from '@/lib/reportes';
import { TablaReporteLocales, TablaReporteTecnicos } from './TablasReporte';
import { GraficoLocales } from './GraficoLocales';

export const metadata: Metadata = { title: 'Reportes' };

const CLAVE_LOCALES = 'tabla:reporte_locales';
const CLAVE_TECNICOS = 'tabla:reporte_tecnicos';

/**
 * Un número del período, con la diferencia contra el período anterior del mismo largo (auditoría de diseño, hallazgo 19).
 * `mejor` dice para qué lado es bueno: el color solo se usa cuando hay un "bien" claro (doc 11).
 */
function Numero({
  etiqueta,
  valor,
  actual,
  anterior,
  mejor,
}: {
  etiqueta: string;
  valor: string;
  actual?: number | null;
  anterior?: number | null;
  mejor?: 'subir' | 'bajar';
}) {
  let variacion: React.ReactNode = null;
  if (actual != null && anterior != null) {
    const d = Math.round((actual - anterior) * 10) / 10;
    const tono = d === 0 || !mejor ? 'text-texto-2' : (d > 0) === (mejor === 'subir') ? 'text-exito' : 'text-peligro';
    variacion = (
      <span className={`numeros text-sm font-semibold ${tono}`}>
        {d === 0
          ? textos.etiquetas.igualAnterior
          : textos.etiquetas.vsAnterior.replace('{signo}', d > 0 ? '▲' : '▼').replace('{n}', Math.abs(d).toLocaleString('es-AR'))}
      </span>
    );
  }
  return (
    <div className="hoja flex min-h-28 flex-col justify-between gap-2 p-4">
      <span className="break-words text-sm font-semibold text-texto-2">{etiqueta}</span>
      <span className={/^[\d—-]/.test(valor) ? 'numeros text-3xl font-semibold leading-none' : 'text-lg text-texto-2'}>{valor}</span>
      {variacion}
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
  // Período anterior del mismo largo, para comparar cada número.
  const largo = Date.parse(periodo.hastaIso) - Date.parse(periodo.desdeIso);
  const antes = { desde: new Date(Date.parse(periodo.desdeIso) - largo).toISOString(), hasta: periodo.desdeIso };
  const [ordenesAntes, ticketsAntes] = periodo.invertidas || !(largo > 0)
    ? [null, null]
    : await Promise.all([
        puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { creadasDesde: antes.desde, creadasHasta: antes.hasta }) : Promise.resolve([]),
        puede(permisos, 'tickets.ver') ? repo.tickets(empresa.id, { creadosDesde: antes.desde, creadosHasta: antes.hasta }) : Promise.resolve([]),
      ]);
  const ta = ordenesAntes && ticketsAntes ? calcularReporte(ordenesAntes, ticketsAntes, antes.desde, antes.hasta, Date.now()).totales : null;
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
        <Campo etiqueta={textos.etiquetas.desde} className="w-[calc(50%-0.5rem)] sm:w-44">
          <Entrada type="date" name="desde" defaultValue={periodo.desde} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.hasta} className="w-[calc(50%-0.5rem)] sm:w-44">
          <Entrada type="date" name="hasta" defaultValue={periodo.hasta} />
        </Campo>
        <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
          {textos.botones.filtrarReporte}
        </Boton>
        <nav aria-label={textos.etiquetas.atajosPeriodo} className="flex flex-wrap gap-2">
          {atajosPeriodo().map((a, i, todos) => (
            // Los rangos rápidos, todos iguales y el elegido marcado (auditoría de diseño, hallazgo 19). Si dos dan el
            // mismo rango (el día 30 de un mes de 30, "Este mes" y "Últimos 30 días"), se marca solo el primero.
            <Link
              key={a.clave}
              href={`/admin/reportes?desde=${a.desde}&hasta=${a.hasta}`}
              aria-current={todos.findIndex((x) => x.desde === periodo.desde && x.hasta === periodo.hasta) === i ? 'true' : undefined}
              className="inline-flex min-h-11 items-center rounded-full border border-borde px-4 font-semibold hover:bg-superficie aria-[current]:border-marca aria-[current]:bg-marca aria-[current]:text-sobre-marca sm:min-h-9"
            >
              {textos.botones[a.clave]}
            </Link>
          ))}
        </nav>
      </form>
      <p className="hidden print:block">
        {textos.etiquetas.desde} {periodo.desde.split('-').reverse().join('/')} · {textos.etiquetas.hasta} {periodo.hasta.split('-').reverse().join('/')}
      </p>
      {periodo.invalida ? <Alerta tono="alerta">{textos.mensajes.fechaInvalidaReporte}</Alerta> : null}
      {periodo.invertidas ? <Alerta tono="alerta">{textos.mensajes.fechasInvertidas}</Alerta> : null}
      {!periodo.invertidas && vacio ? <Alerta tono="info">{textos.mensajes.sinDatosReporte}</Alerta> : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] sm:gap-4">
        <Numero etiqueta={textos.etiquetas.otsCreadas} valor={n(t.creadas)} actual={t.creadas} anterior={ta?.creadas} />
        <Numero etiqueta={textos.etiquetas.otsTerminadas} valor={n(t.terminadas)} actual={t.terminadas} anterior={ta?.terminadas} mejor="subir" />
        <Numero etiqueta={textos.etiquetas.otsFueraDePlazo} valor={n(t.fueraDePlazo)} actual={t.fueraDePlazo} anterior={ta?.fueraDePlazo} mejor="bajar" />
        <Numero etiqueta={textos.etiquetas.respuestaHoras} valor={n(t.respuestaHoras)} actual={t.respuestaHoras} anterior={ta?.respuestaHoras} mejor="bajar" />
        <Numero etiqueta={textos.etiquetas.preventivasAlDiaPct} valor={t.preventivasAlDia === null ? textos.mensajes.sinPreventivasCargadas : n(t.preventivasAlDia, ' %')} actual={t.preventivasAlDia} anterior={ta?.preventivasAlDia} mejor="subir" />
        <Numero etiqueta={textos.etiquetas.ticketsCreados} valor={n(t.tickets)} actual={t.tickets} anterior={ta?.tickets} />
      </div>

      {vacio ? null : <GraficoLocales filas={r.locales} />}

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
