import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden, fechaCorta } from '@/componentes/estados';
import { FiltroPeriodo } from '@/componentes/indicadores/FiltroPeriodo';
import { GrillaIndicadores, Indicador } from '@/componentes/indicadores/Indicador';
import { SubmenuTecnicos } from '@/componentes/indicadores/Submenu';
import { esAbierta, esVencida, indicadoresTecnicos, porLocalDelTecnico } from '@/lib/indicadores';
import { leerPeriodo } from '@/lib/periodo';
import { ordenesDeHoyYPeriodo } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Indicadores del técnico' };

const n = (v: number | null, sufijo = '') => (v === null ? '—' : `${v.toLocaleString('es-AR')}${sufijo}`);
const LLENO = 'hoja flex flex-col gap-4 p-5';
const VACIO = 'hoja flex flex-col gap-1 px-5 py-3';
const ENLACE = 'inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0';
const FILA = 'flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0';

/** Indicadores de un técnico (ADR 117). */
export default async function PaginaIndicadoresTecnico({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const { id } = await params;
  const { empresa, permisos } = await contexto();
  const veTecnicos = puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar');
  if (!empresa || !veTecnicos || !puede(permisos, 'reportes.ver')) notFound();
  const periodo = leerPeriodo(await searchParams);
  const repo = await repositorio();
  const [tecnicos, ordenes, trabajo, ultimas] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    puede(permisos, 'ordenes.ver') ? ordenesDeHoyYPeriodo(repo, empresa.id, periodo) : Promise.resolve([]),
    puede(permisos, 'ordenes.ver') && !periodo.invertidas ? repo.trabajoDeOrdenes(empresa.id, periodo.desdeIso, periodo.hastaIso) : Promise.resolve({}),
    puede(permisos, 'ordenes.ver') ? repo.ultimasTerminadas(empresa.id) : Promise.resolve({}),
  ]);
  const tecnico = tecnicos.find((t) => t.id === id);
  if (!tecnico) notFound();
  const ahora = Date.now();
  const [k] = indicadoresTecnicos([{ id, nombre: tecnico.nombre }], ordenes, periodo.desdeIso, periodo.hastaIso, ahora, trabajo, ultimas);
  if (!k) notFound();
  const abiertas = ordenes
    .filter((o) => o.tecnicoIds.includes(id) && esAbierta(o))
    .sort((a, b) => Number(esVencida(b, ahora)) - Number(esVencida(a, ahora)) || b.numero - a.numero);
  const locales = porLocalDelTecnico(id, ordenes, periodo.desdeIso, periodo.hastaIso);
  const consulta = `desde=${periodo.desde}&hasta=${periodo.hasta}`;
  const otsDe = (filtro: string) => `/admin/ordenes?tecnico=${encodeURIComponent(id)}&${filtro}`;

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={tecnico.nombre} ayuda={textos.ayudas.indicadoresTecnico} />
      <SubmenuTecnicos activo="indicadores" permisos={permisos} />

      <h2 className="text-xl font-semibold">{textos.titulos.comoEstaAhora}</h2>
      <GrillaIndicadores etiqueta={textos.titulos.comoEstaAhora}>
        <Indicador etiqueta={textos.etiquetas.otAbiertas} valor={n(k.ahora.abiertas)} href={otsDe('abiertas=1')} />
        <Indicador etiqueta={textos.etiquetas.otsEnCurso} valor={n(k.ahora.enCurso)} href={otsDe('estado=en_curso')} />
        <Indicador etiqueta={textos.etiquetas.otsVencidas} valor={n(k.ahora.vencidas)} href={otsDe('vencidas=1')}>
          <span>
            <Insignia tono={k.ahora.vencidas > 0 ? 'peligro' : 'exito'}>
              {k.ahora.vencidas > 0 ? textos.estados.hayVencidas : textos.estados.alDia}
            </Insignia>
          </span>
        </Indicador>
        <Indicador etiqueta={textos.etiquetas.porValidar} valor={n(k.ahora.porValidar)} href={otsDe('estado=finalizada')} />
        <Indicador etiqueta={textos.etiquetas.ultimaTerminada} valor={k.ultimaTerminada ? fechaCorta(k.ultimaTerminada) : textos.etiquetas.nunca} />
      </GrillaIndicadores>

      <h2 className="text-xl font-semibold">{textos.titulos.enElPeriodo}</h2>
      <FiltroPeriodo ruta={`/admin/tecnicos/${id}/indicadores`} periodo={periodo} />
      <GrillaIndicadores etiqueta={textos.titulos.enElPeriodo}>
        <Indicador etiqueta={textos.etiquetas.otsAsignadas} valor={n(k.periodo.asignadas)} />
        <Indicador etiqueta={textos.etiquetas.otsTerminadas} valor={n(k.periodo.terminadas)} />
        <Indicador etiqueta={textos.etiquetas.aTiempoPct} valor={n(k.periodo.aTiempo, ' %')} />
        <Indicador etiqueta={textos.etiquetas.otsFueraDePlazo} valor={n(k.periodo.fueraDePlazo)} />
        <Indicador etiqueta={textos.etiquetas.respuestaHoras} valor={n(k.periodo.respuestaHoras)} />
        <Indicador etiqueta={textos.etiquetas.trabajoHoras} valor={n(k.periodo.trabajoHoras)} />
        <Indicador etiqueta={textos.etiquetas.otsCorrectivas} valor={n(k.periodo.correctivas)} />
        <Indicador etiqueta={textos.etiquetas.otsPreventivas} valor={n(k.periodo.preventivas)} />
        <Indicador etiqueta={textos.etiquetas.localesAtendidos} valor={n(k.periodo.locales)} />
      </GrillaIndicadores>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="abiertas" className={abiertas.length === 0 ? VACIO : LLENO}>
          <h2 id="abiertas" className="text-xl font-semibold">{textos.titulos.otAbiertasLista}</h2>
          {abiertas.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinAbiertas}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {abiertas.slice(0, 20).map((o) => (
                <li key={o.id} className={FILA}>
                  <Link href={`/admin/ordenes/${o.id}`} className={ENLACE}>
                    {codigoOrden(o.numero)}
                  </Link>
                  <span className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">{o.titulo}</span>
                  <span className="text-texto-2">{o.localNombre}</span>
                  <Insignia tono={ESTADO_ORDEN[o.estado].tono}>{ESTADO_ORDEN[o.estado].texto}</Insignia>
                  {esVencida(o, ahora) ? <Insignia tono="peligro">{textos.etiquetas.otsVencidas}</Insignia> : null}
                  <Insignia tono={PRIORIDAD_ORDEN[o.prioridad].tono}>{PRIORIDAD_ORDEN[o.prioridad].texto}</Insignia>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="locales" className={locales.length === 0 ? VACIO : LLENO}>
          <h2 id="locales" className="text-xl font-semibold">{textos.titulos.localesDelTecnico}</h2>
          {locales.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinOtPeriodo}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {locales.map((l) => (
                <li key={l.id} className={FILA}>
                  <Link href={`/admin/tablero/locales/${l.id}?${consulta}`} className={ENLACE}>
                    {l.local}
                  </Link>
                  <span className="min-w-0 flex-1" />
                  <span className="numeros text-texto-2">
                    {textos.etiquetas.otsAsignadas}: {l.ots} · {textos.etiquetas.otsTerminadas}: {l.terminadas}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
