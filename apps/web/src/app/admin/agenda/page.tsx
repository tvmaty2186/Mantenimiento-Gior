import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, cx, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import type { OrdenResumen, Turno } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden } from '@/componentes/estados';
import { diaCorto, diaDe, diaLargo, esDia, horaDe, inicioDia, lunesDe, sumarDias } from '@/lib/fechas';
import { resumenTurnoDia, tocaDia } from '@/lib/turnos';
import { feriado } from '@gior/shared';
import { Arrastrable, DiaDestino, ZonaArrastre } from './Arrastre';

export const metadata: Metadata = { title: 'Agenda' };

const CERRADAS = ['validada', 'cancelada'];
const SIN_ASIGNAR = '__sin_asignar__';

function BloqueOrden({ o }: { o: OrdenResumen }) {
  return (
    <Link
      href={`/admin/ordenes/${o.id}`}
      className={cx(
        'block rounded-md border border-borde border-l-4 bg-fondo px-2 py-1 text-sm hover:underline',
        o.prioridad === 'urgente' || o.prioridad === 'alta' ? 'border-l-peligro' : 'border-l-marca',
      )}
    >
      <span className="numeros block font-semibold">
        {o.programadaPara ? horaDe(o.programadaPara) : ''} · {codigoOrden(o.numero)}
      </span>
      <span className="block [overflow-wrap:anywhere]">{o.titulo}</span>
      <span className="block text-texto-2 [overflow-wrap:anywhere]">{o.localNombre}</span>
    </Link>
  );
}

export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'agenda.ver')) notFound();
  const general = puede(permisos, 'agenda.ver', 'locales_asignados');
  const hoy = diaDe(new Date());
  const lunes = lunesDe(q.semana && esDia(q.semana) ? q.semana : hoy);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const desde = Date.parse(inicioDia(lunes));
  const hasta = Date.parse(inicioDia(sumarDias(lunes, 7)));
  const repo = await repositorio();
  const verTurnos = puede(permisos, 'turnos.ver');
  const [ordenes, tecnicos, turnos, fichas] = await Promise.all([
    repo.ordenes(empresa.id),
    general ? repo.tecnicos(empresa.id) : Promise.resolve([]),
    verTurnos ? repo.turnos(empresa.id, inicioDia(lunes), inicioDia(sumarDias(lunes, 7))) : Promise.resolve([] as Turno[]),
    verTurnos ? repo.fichasTurno(empresa.id) : Promise.resolve([]),
  ]);
  const abiertas = ordenes.filter((o) => !CERRADAS.includes(o.estado));
  const semana = abiertas
    .filter((o) => o.programadaPara && Date.parse(o.programadaPara) >= desde && Date.parse(o.programadaPara) < hasta)
    .sort((a, b) => a.programadaPara!.localeCompare(b.programadaPara!));
  const sinFecha = abiertas.filter((o) => !o.programadaPara);
  const delDia = (lista: OrdenResumen[], dia: string) => lista.filter((o) => diaDe(o.programadaPara!) === dia);
  const filas = general
    ? [...tecnicos, ...(semana.some((o) => o.tecnicoIds.length === 0) ? [{ id: SIN_ASIGNAR, nombre: textos.etiquetas.sinAsignar }] : [])]
    : [{ id: sesion.usuarioId, nombre: sesion.nombre }];
  const deFila = (id: string) =>
    semana.filter((o) => (id === SIN_ASIGNAR ? o.tecnicoIds.length === 0 : general ? o.tecnicoIds.includes(id) : true));
  const turnosDe = (id: string, dia: string) => turnos.filter((t) => t.usuarioId === id && tocaDia(t, dia));
  const nombreFicha = new Map(fichas.map((f) => [f.id, f.nombre]));
  const resumen = (t: Turno) => resumenTurnoDia(t, t.fichaId ? nombreFicha.get(t.fichaId) : null);
  // Arrastrar para cambiar de día (ADR 079): solo en la grilla de coordinación y con permiso de editar OT.
  const mueve = general && puede(permisos, 'ordenes.crear');

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={general ? textos.titulos.agenda : textos.titulos.miAgenda}
        ayuda={general ? textos.ayudas.agenda : textos.ayudas.miAgenda}
      />
      <section aria-labelledby="semana" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="semana" className="numeros text-xl font-semibold">
            {diaCorto(lunes)} – {diaCorto(sumarDias(lunes, 6))}
          </h2>
          <nav aria-label="Semanas" className="flex flex-wrap gap-2">
            <BotonEnlace href={`/admin/agenda?semana=${sumarDias(lunes, -7)}`} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.semanaAnterior}
            </BotonEnlace>
            <BotonEnlace href="/admin/agenda" variante="secundario">
              {textos.botones.hoy}
            </BotonEnlace>
            <BotonEnlace href={`/admin/agenda?semana=${sumarDias(lunes, 7)}`} variante="secundario" icono={<ChevronRight className="size-5" />}>
              {textos.botones.semanaSiguiente}
            </BotonEnlace>
          </nav>
        </div>
        {semana.length === 0 ? <Alerta tono="info">{textos.mensajes.sinOrdenesSemana}</Alerta> : null}

        {general ? (
          <ZonaArrastre activo={mueve}>
          {mueve ? <p className="hidden text-sm text-texto-2 md:block">{textos.ayudas.agendaArrastrar}</p> : null}
          <div className="hidden overflow-x-auto rounded-md border border-borde bg-fondo md:block">
            <table className="w-full min-w-[60rem] table-fixed border-collapse">
              <caption className="sr-only">{textos.titulos.agenda}</caption>
              <thead>
                <tr className="bg-superficie-2">
                  <th scope="col" className="w-44 border-b border-borde px-3 py-2 text-left">{textos.etiquetas.tecnicos}</th>
                  {dias.map((d) => (
                    <th key={d} scope="col" className={cx('numeros border-b border-l border-borde px-2 py-2 text-left', feriado(d) && 'bg-alerta-suave', d === hoy && 'bg-marca-suave')}>
                      {diaCorto(d)}
                      {feriado(d) ? <span className="block text-xs font-normal">{textos.etiquetas.feriado}: {feriado(d)}</span> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((p) => (
                  <tr key={p.id} className="align-top">
                    <th scope="row" className="border-b border-borde px-3 py-2 text-left font-semibold [overflow-wrap:anywhere]">
                      {p.nombre}
                    </th>
                    {dias.map((d) => (
                      <td key={d} className="border-b border-l border-borde p-1.5">
                        <DiaDestino dia={d}>
                          {turnosDe(p.id, d).map((t) => (
                            <span key={t.id} className="text-xs text-texto-2 [overflow-wrap:anywhere]">
                              {resumen(t)}
                            </span>
                          ))}
                          {verTurnos && p.id !== SIN_ASIGNAR && turnosDe(p.id, d).length === 0 && delDia(deFila(p.id), d).length === 0 ? (
                            <span className="text-xs text-texto-2">{textos.etiquetas.sinTurno}</span>
                          ) : null}
                          {delDia(deFila(p.id), d).map((o) => (
                            <Arrastrable key={o.id} id={o.id}>
                              <BloqueOrden o={o} />
                            </Arrastrable>
                          ))}
                        </DiaDestino>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </ZonaArrastre>
        ) : null}

        <ol className={cx('flex flex-col gap-4', general && 'md:hidden')}>
          {dias.map((d) => {
            const lista = delDia(general ? semana : deFila(sesion.usuarioId), d);
            const misTurnos = general ? [] : turnosDe(sesion.usuarioId, d);
            return (
              <li key={d} className="rounded-md border border-borde bg-fondo p-4">
                <h3 className="font-semibold first-letter:uppercase">{diaLargo(d)}</h3>
                {feriado(d) ? <p className="text-sm text-texto-2">{textos.etiquetas.feriado}: {feriado(d)}</p> : null}
                {misTurnos.map((t) => (
                  <p key={t.id} className="text-sm text-texto-2">{resumen(t)}</p>
                ))}
                {lista.length === 0 ? (
                  <p className="mt-1 text-texto-2">—</p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-2">
                    {lista.map((o) => (
                      <li key={o.id}>
                        <BloqueOrden o={o} />
                        {general ? (
                          <p className="mt-1 text-sm text-texto-2 [overflow-wrap:anywhere]">
                            {o.tecnicos.join(', ') || textos.etiquetas.sinAsignar}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {sinFecha.length > 0 ? (
        <section aria-labelledby="sin-fecha" className="hoja p-5">
          <h2 id="sin-fecha" className="text-xl font-semibold">{textos.titulos.sinFecha}</h2>
          <ul className="mt-3 flex flex-col divide-y divide-borde">
            {sinFecha.map((o) => (
              <li key={o.id} className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <Link href={`/admin/ordenes/${o.id}`} className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                  {codigoOrden(o.numero)}
                </Link>
                <span className="min-w-0 [overflow-wrap:anywhere]">{o.titulo}</span>
                <Insignia tono={ESTADO_ORDEN[o.estado].tono}>{ESTADO_ORDEN[o.estado].texto}</Insignia>
                <Insignia tono={PRIORIDAD_ORDEN[o.prioridad].tono}>{PRIORIDAD_ORDEN[o.prioridad].texto}</Insignia>
                <span className="text-texto-2">{o.tecnicos.join(', ') || textos.etiquetas.sinAsignar}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
