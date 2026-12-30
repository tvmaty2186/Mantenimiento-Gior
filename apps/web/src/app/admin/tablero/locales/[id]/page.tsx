import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_EQUIPO, ESTADO_ORDEN, ESTADO_TICKET, PRIORIDAD_ORDEN, codigoOrden, codigoTicket, fechaCorta } from '@/componentes/estados';
import { FiltroPeriodo } from '@/componentes/indicadores/FiltroPeriodo';
import { GrillaIndicadores, Indicador } from '@/componentes/indicadores/Indicador';
import { SubmenuTablero } from '@/componentes/indicadores/Submenu';
import { esAbierta, esVencida, indicadoresLocales, tecnicosDelLocal } from '@/lib/indicadores';
import { leerPeriodo } from '@/lib/periodo';
import { ordenesDeHoyYPeriodo, ticketsDeHoyYPeriodo } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Tablero del local' };

const n = (v: number | null, sufijo = '') => (v === null ? '—' : `${v.toLocaleString('es-AR')}${sufijo}`);
const LLENO = 'hoja flex flex-col gap-4 p-5';
const VACIO = 'hoja flex flex-col gap-1 px-5 py-3';
const ENLACE = 'inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0';
const FILA = 'flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0';

/** Tablero de un local (ADR 117): cómo está hoy, qué pasó en el período y qué hay pendiente. */
export default async function PaginaTableroLocal({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const { id } = await params;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'reportes.ver')) notFound();
  const repo = await repositorio();
  const local = await repo.local(empresa.id, id);
  if (!local) notFound();
  const periodo = leerPeriodo(await searchParams);
  const [ordenes, tickets, equipos, recorridas] = await Promise.all([
    puede(permisos, 'ordenes.ver') ? ordenesDeHoyYPeriodo(repo, empresa.id, periodo, { localId: id }) : Promise.resolve([]),
    puede(permisos, 'tickets.ver') ? ticketsDeHoyYPeriodo(repo, empresa.id, periodo, { localId: id }) : Promise.resolve([]),
    puede(permisos, 'equipos.ver') ? repo.equipos(empresa.id, id) : Promise.resolve([]),
    puede(permisos, 'ordenes.ver') ? repo.ultimasRecorridas(empresa.id) : Promise.resolve({}),
  ]);
  const ahora = Date.now();
  const [k] = indicadoresLocales([{ id, nombre: local.nombre }], ordenes, tickets, equipos, periodo.desdeIso, periodo.hastaIso, ahora, recorridas);
  if (!k) notFound();
  const vigentes = ordenes.filter((o) => o.estado !== 'cancelada');
  const abiertas = vigentes.filter(esAbierta).sort((a, b) => Number(esVencida(b, ahora)) - Number(esVencida(a, ahora)) || b.numero - a.numero);
  const parados = equipos.filter((e) => e.activo && (e.estado === 'fuera_de_servicio' || e.estado === 'con_falla'));
  const sinResolver = tickets.filter((t) => t.estado === 'abierto' || t.estado === 'en_revision');
  const tecnicos = tecnicosDelLocal(id, ordenes, periodo.desdeIso, periodo.hastaIso);
  const veTecnicos = puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar');
  const consulta = `desde=${periodo.desde}&hasta=${periodo.hasta}`;
  const ruta = `/admin/tablero/locales/${id}`;
  const otsDe = (filtro: string) => `/admin/ordenes?local=${encodeURIComponent(id)}&${filtro}`;

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={local.nombre} ayuda={textos.ayudas.tableroDelLocal} />
      <SubmenuTablero activo="locales" />

      <h2 className="text-xl font-semibold">{textos.titulos.comoEstaAhora}</h2>
      <GrillaIndicadores etiqueta={textos.titulos.comoEstaAhora}>
        <Indicador etiqueta={textos.etiquetas.otAbiertas} valor={n(k.ahora.abiertas)} href={otsDe('abiertas=1')} />
        <Indicador etiqueta={textos.etiquetas.otsVencidas} valor={n(k.ahora.vencidas)} href={otsDe('vencidas=1')}>
          <span>
            <Insignia tono={k.ahora.vencidas > 0 ? 'peligro' : 'exito'}>
              {k.ahora.vencidas > 0 ? textos.estados.hayVencidas : textos.estados.alDia}
            </Insignia>
          </span>
        </Indicador>
        <Indicador etiqueta={textos.etiquetas.porValidar} valor={n(k.ahora.porValidar)} href={otsDe('estado=finalizada')} />
        <Indicador etiqueta={textos.etiquetas.ticketsAbiertos} valor={n(k.ahora.ticketsAbiertos)} />
        <Indicador etiqueta={textos.etiquetas.equiposFuera} valor={n(k.ahora.equiposFuera)} />
        <Indicador etiqueta={textos.etiquetas.equiposConFalla} valor={n(k.ahora.equiposConFalla)} />
        <Indicador etiqueta={textos.etiquetas.ultimaRecorrida} valor={k.ahora.ultimaRecorrida ? fechaCorta(k.ahora.ultimaRecorrida) : textos.etiquetas.nunca} />
      </GrillaIndicadores>

      <h2 className="text-xl font-semibold">{textos.titulos.enElPeriodo}</h2>
      <FiltroPeriodo ruta={ruta} periodo={periodo} />
      <GrillaIndicadores etiqueta={textos.titulos.enElPeriodo}>
        <Indicador etiqueta={textos.etiquetas.otsCreadas} valor={n(k.periodo.creadas)} />
        <Indicador etiqueta={textos.etiquetas.otsTerminadas} valor={n(k.periodo.terminadas)} />
        <Indicador etiqueta={textos.etiquetas.otsFueraDePlazo} valor={n(k.periodo.fueraDePlazo)} />
        <Indicador etiqueta={textos.etiquetas.respuestaHoras} valor={n(k.periodo.respuestaHoras)} />
        <Indicador etiqueta={textos.etiquetas.solucionHoras} valor={n(k.periodo.solucionHoras)} />
        <Indicador etiqueta={textos.etiquetas.preventivasAlDiaPct} valor={n(k.periodo.preventivasAlDia, ' %')} />
        <Indicador etiqueta={textos.etiquetas.ticketsCreados} valor={n(k.periodo.tickets)} />
        <Indicador etiqueta={textos.etiquetas.recorridas} valor={n(k.periodo.recorridas)} />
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
                  <Insignia tono={ESTADO_ORDEN[o.estado].tono}>{ESTADO_ORDEN[o.estado].texto}</Insignia>
                  {esVencida(o, ahora) ? <Insignia tono="peligro">{textos.etiquetas.otsVencidas}</Insignia> : null}
                  <Insignia tono={PRIORIDAD_ORDEN[o.prioridad].tono}>{PRIORIDAD_ORDEN[o.prioridad].texto}</Insignia>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="tickets" className={sinResolver.length === 0 ? VACIO : LLENO}>
          <h2 id="tickets" className="text-xl font-semibold">{textos.titulos.ticketsSinResolver}</h2>
          {sinResolver.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinTicketsSinResolver}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {sinResolver.slice(0, 20).map((t) => (
                <li key={t.id} className={FILA}>
                  <Link href={`/admin/tickets/${t.id}`} className={ENLACE}>
                    {codigoTicket(t.numero)}
                  </Link>
                  <span className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">{t.titulo}</span>
                  <Insignia tono={ESTADO_TICKET[t.estado].tono}>{ESTADO_TICKET[t.estado].texto}</Insignia>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="parados" className={parados.length === 0 ? VACIO : LLENO}>
          <h2 id="parados" className="text-xl font-semibold">{textos.titulos.equiposParados}</h2>
          {parados.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinEquiposParados}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {parados.map((e) => (
                <li key={e.id} className={FILA}>
                  <Link href={`/admin/equipos/${e.id}`} className={ENLACE}>
                    {e.nombre}
                  </Link>
                  <span className="min-w-0 flex-1 basis-32 text-texto-2">{e.codigo}</span>
                  <Insignia tono={ESTADO_EQUIPO[e.estado].tono}>{ESTADO_EQUIPO[e.estado].texto}</Insignia>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="tecnicos" className={tecnicos.length === 0 ? VACIO : LLENO}>
          <h2 id="tecnicos" className="text-xl font-semibold">{textos.titulos.tecnicosDelLocal}</h2>
          {tecnicos.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinOtPeriodo}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {tecnicos.map((t) => (
                <li key={t.id} className={FILA}>
                  {veTecnicos ? (
                    <Link href={`/admin/tecnicos/${t.id}/indicadores?${consulta}`} className={ENLACE}>
                      {t.tecnico}
                    </Link>
                  ) : (
                    <span className="font-semibold">{t.tecnico}</span>
                  )}
                  <span className="min-w-0 flex-1" />
                  <span className="numeros text-texto-2">
                    {textos.etiquetas.otsAsignadas}: {t.ots} · {textos.etiquetas.otsTerminadas}: {t.terminadas}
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
