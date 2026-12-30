import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { armarRecorrido, cantidadMaterial, dondeTarea, duracionCorta, puede, nombresJuntos } from '@gior/shared';
import { Boton, Campo, EntradaFecha, Insignia, cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { Miga } from '@/componentes/Miga';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ChapaCuadrilla } from '@/componentes/cuadrillas/ChapaCuadrilla';
import { ESTADO_ORDEN, ESTADO_SOLICITUD, codigoOrden, codigoSolicitud } from '@/componentes/estados';
import { diaConAnio, diaCorto, diaDe, diaLargo, esDia, fechaHora, horaDe, sumarDias } from '@/lib/fechas';
import { MarcarRevisado } from './MarcarRevisado';
import type { EstadoOrden, EstadoSolicitud } from '@/lib/datos/tipos';

export const metadata: Metadata = { title: 'Informe diario' };

const SECCION = 'hoja flex flex-col gap-3 p-5';
const FILA = 'flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2';
const HORA = 'numeros w-14 shrink-0 font-semibold';
/** Días hacia atrás en la lista de días con actividad. */
const DIAS_LISTA = 60;

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Hora en que el técnico la empezó o terminó ese día; si no, la programada. */
function horaOt(o: { iniciadaEn: string | null; finalizadaEn: string | null; programadaPara: string | null }, dia: string) {
  const iso = [o.iniciadaEn, o.finalizadaEn, o.programadaPara].find((x) => x && diaDe(x) === dia);
  return iso ? horaDe(iso) : '';
}

/** Informe diario de un técnico (ADR 144): sus OT del día, las tareas que cargó en la app y su recorrido (ADR 145). */
export default async function PaginaInformeDiario({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dia?: string }>;
}) {
  const { id } = await params;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'informe_diario.ver')) notFound();
  const hoy = diaDe(new Date());
  const pedido = (await searchParams).dia ?? '';
  const dia = esDia(pedido) && pedido <= hoy ? pedido : hoy;
  const repo = await repositorio();
  const [informe, dias, revisiones] = await Promise.all([
    repo.informeDiario(empresa.id, id, dia),
    repo.informeDiarioDias(empresa.id, id, sumarDias(hoy, -DIAS_LISTA), hoy),
    repo.revisionesInforme(empresa.id, dia),
  ]);
  const revision = revisiones.find((r) => r.tecnicoId === id) ?? null;
  const puedeRevisar = id !== sesion.usuarioId;
  if (!informe) notFound();
  const ruta = `/admin/tecnicos/${id}/informe`;
  const enlaceDia = (d: string) => (d === hoy ? ruta : `${ruta}?dia=${d}`);
  const siguiente = sumarDias(dia, 1);
  const recorrido = armarRecorrido(informe.visitas);
  // Cómo se muestra la salida de un tramo: la hora, "Sigue ahí" (hoy, sin salida) o "Sin ubicación desde las…".
  const salidaDe = (t: (typeof recorrido)[number]) =>
    t.salida === null ? (
      dia === hoy ? <Insignia tono="exito">{textos.etiquetas.sigueAhi}</Insignia> : '—'
    ) : t.sinUbicacion ? (
      <Insignia tono="alerta">{textos.etiquetas.sinUbicacionDesde.replace('{hora}', horaDe(t.salida))}</Insignia>
    ) : (
      horaDe(t.salida)
    );

  return (
    <div className="flex w-full flex-col gap-6">
      <Miga href={`/admin/tecnicos/${id}`}>
        {informe.tecnico}
      </Miga>
      <Encabezado titulo={`${textos.titulos.informeDiario}: ${informe.tecnico}`} ayuda={textos.ayudas.informeDiarioPanel} />

      <div className="hoja flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3">
          <h2 className="numeros text-xl font-semibold first-letter:uppercase">{`${diaLargo(dia).split(' ')[0]} ${diaConAnio(dia)}`}</h2>
          <div className="flex flex-wrap gap-2">
            <BotonEnlace href={enlaceDia(sumarDias(dia, -1))} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.diaAnterior}
            </BotonEnlace>
            {siguiente <= hoy ? (
              <BotonEnlace href={enlaceDia(siguiente)} variante="secundario" icono={<ChevronRight className="size-5" />}>
                {textos.botones.diaSiguiente}
              </BotonEnlace>
            ) : null}
            {dia !== hoy ? (
              <BotonEnlace href={ruta} variante="secundario">
                {textos.botones.hoy}
              </BotonEnlace>
            ) : null}
          </div>
        </div>
        <form method="get" action={ruta} className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <Campo etiqueta={textos.etiquetas.otroDia} className="min-w-0 flex-1 sm:w-52 sm:flex-none">
            <EntradaFecha tipoNativo="date" name="dia" defaultValue={dia} max={hoy} required />
          </Campo>
          <Boton type="submit" variante="secundario">
            {textos.botones.verDia}
          </Boton>
        </form>
      </div>

      <section aria-labelledby="revision" className="hoja flex flex-col gap-3 p-5">
        <h2 id="revision" className="text-xl font-semibold">{textos.titulos.revision}</h2>
        {revision ? (
          <div className="flex flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2">
              <Insignia tono="exito">{textos.etiquetas.revisado}</Insignia>
              <span className="numeros text-texto-2">
                {textos.etiquetas.revisadoPor.replace('{quien}', revision.porNombre || '—').replace('{cuando}', fechaHora(revision.creadoEn))}
              </span>
            </p>
            {revision.comentario ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{revision.comentario}</p> : null}
          </div>
        ) : puedeRevisar ? (
          <MarcarRevisado tecnico={id} fecha={dia} />
        ) : (
          <p className="text-texto-2">{textos.mensajes.sinRevisar}</p>
        )}
      </section>

      {informe.cuadrillas.length ? (
        <section aria-label={textos.titulos.cuadrillas} className="hoja flex flex-col gap-2 p-5">
          {informe.cuadrillas.map((c) => (
            <p key={`${c.numero}-${c.desde}`} className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <ChapaCuadrilla numero={c.numero} />
              <span className="numeros min-w-0 [overflow-wrap:anywhere]">
                {/* Sin compañeros quedaba "Con , desde las 22:27" (auditoría de diseño, hallazgo 14). */}
                {mayuscula(
                  `${c.con.length ? `${textos.etiquetas.conQuien.replace('{quienes}', nombresJuntos(c.con))}, ` : ''}${
                    c.hasta
                      ? textos.etiquetas.desdeHasta.replace('{desde}', horaDe(c.desde)).replace('{hasta}', horaDe(c.hasta))
                      : textos.etiquetas.desdeHora.replace('{hora}', horaDe(c.desde))
                  }`,
                )}
              </span>
            </p>
          ))}
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="ot-dia" className={SECCION}>
            <h2 id="ot-dia" className="text-xl font-semibold">
              {textos.titulos.otDelDia} <span className="numeros text-texto-2">({informe.ordenes.length})</span>
            </h2>
            {informe.ordenes.length === 0 ? (
              <p className="text-texto-2">{textos.mensajes.sinOtDelDia}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-borde">
                {informe.ordenes.map((o) => {
                  const estado = ESTADO_ORDEN[o.estado as EstadoOrden] ?? { tono: 'neutro' as const, texto: o.estado };
                  return (
                  <li key={o.id} className="flex gap-4 py-2">
                    <span className={cx(HORA, 'pt-2.5 sm:pt-0.5')}>{horaOt(o, dia)}</span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Link
                          href={`/admin/ordenes/${o.id}`}
                          className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                        >
                          {codigoOrden(o.numero)}
                        </Link>
                        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                        {o.deTicket ? <Insignia tono="alerta">{textos.etiquetas.otDeTicket}</Insignia> : null}
                      </div>
                      <p className="[overflow-wrap:anywhere]">
                        {o.titulo}
                        {o.local ? <span className="text-texto-2"> · {o.local}</span> : null}
                      </p>
                    </div>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="otras-tareas" className={SECCION}>
            <h2 id="otras-tareas" className="text-xl font-semibold">
              {textos.titulos.otrasTareas} <span className="numeros text-texto-2">({informe.tareas.length})</span>
            </h2>
            {informe.tareas.length === 0 ? (
              <p className="text-texto-2">{textos.mensajes.sinTareasDelDia}</p>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead className="text-sm text-texto-2">
                  <tr className="border-b border-borde">
                    <th scope="col" className="w-16 py-2 pr-3 font-semibold">{textos.etiquetas.hora}</th>
                    <th scope="col" className="w-1/4 py-2 pr-3 font-semibold">{textos.etiquetas.lugar}</th>
                    <th scope="col" className="py-2 font-semibold">{textos.etiquetas.queHiciste}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {informe.tareas.map((t) => (
                    <tr key={t.id} className="align-top">
                      <td className="numeros py-2 pr-3 font-semibold">{horaDe(t.creadoEn)}</td>
                      <td className="py-2 pr-3 [overflow-wrap:anywhere]">{dondeTarea(t)}</td>
                      <td className="py-2 [overflow-wrap:anywhere]">
                        <p className="whitespace-pre-line">{t.descripcion}</p>
                        {t.con.length ? (
                          <p className="text-sm text-texto-2">
                            {[textos.etiquetas.conQuien.replace('{quienes}', nombresJuntos(t.con)), t.cargadaPor ? textos.etiquetas.cargadaPor.replace('{quien}', t.cargadaPor) : null].filter(Boolean).join(' · ')}
                          </p>
                        ) : null}
                        {t.materiales.length ? (
                          <p className="text-sm text-texto-2">
                            {textos.etiquetas.materialesUsadosCorto}: {t.materiales.map((m) => `${cantidadMaterial(m)} ${m.descripcion}`).join(', ')}
                          </p>
                        ) : null}
                        {informe.solicitudes.some((x) => x.tareaId === t.id) ? (
                          <p className="text-sm text-texto-2">
                            {textos.etiquetas.pedidos}:{' '}
                            {informe.solicitudes
                              .filter((x) => x.tareaId === t.id)
                              .map((x, i) => (
                                <span key={x.id}>
                                  {i > 0 ? ', ' : null}
                                  <Link href={`/admin/solicitudes/${x.id}`} className="numeros text-marca underline underline-offset-4">
                                    {codigoSolicitud(x.numero)}
                                  </Link>
                                </span>
                              ))}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="recorrido" className={SECCION}>
            <div>
              <h2 id="recorrido" className="text-xl font-semibold">
                {textos.titulos.recorrido} <span className="numeros text-texto-2">({recorrido.length})</span>
              </h2>
              <p className="text-sm text-texto-2">{textos.ayudas.recorrido}</p>
            </div>
            {recorrido.length === 0 ? (
              <p className="text-texto-2">{textos.mensajes.sinRecorrido}</p>
            ) : (
              <>
              <table className="hidden w-full border-collapse text-left sm:table">
                  <thead className="text-sm text-texto-2">
                    <tr className="border-b border-borde">
                      <th scope="col" className="py-2 pr-3 font-semibold">{textos.etiquetas.local}</th>
                      <th scope="col" className="w-20 py-2 pr-3 font-semibold">{textos.etiquetas.llego}</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">{textos.etiquetas.seFue}</th>
                      <th scope="col" className="py-2 font-semibold">{textos.etiquetas.tiempoEnLocal}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borde">
                    {recorrido.map((t, i) => (
                      <tr key={`${t.llegada ?? t.salida}-${i}`} className="align-top">
                        <td className="py-2 pr-3 font-semibold [overflow-wrap:anywhere]">{t.local ?? '—'}</td>
                        <td className="numeros py-2 pr-3">{t.llegada ? horaDe(t.llegada) : textos.etiquetas.llegoAntes}</td>
                        <td className="numeros py-2 pr-3">
                          {salidaDe(t)}
                        </td>
                        <td className="numeros py-2">{t.minutos === null ? '—' : duracionCorta(t.minutos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="divide-y divide-borde sm:hidden">
                  {recorrido.map((t, i) => (
                    <li key={`${t.llegada ?? t.salida}-${i}`} className="flex flex-col gap-1 py-2">
                      <span className="font-semibold [overflow-wrap:anywhere]">{t.local ?? '—'}</span>
                      <span className="numeros flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <span>
                          {textos.etiquetas.llego}: {t.llegada ? horaDe(t.llegada) : textos.etiquetas.llegoAntes}
                        </span>
                        <span className="flex flex-wrap items-center gap-1">
                          {t.salida === null || t.sinUbicacion ? null : `${textos.etiquetas.seFue}: `}
                          {salidaDe(t)}
                        </span>
                        {t.minutos === null ? null : <span>{duracionCorta(t.minutos)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* ADR 150: lo que se usó y lo que se pidió en el día */}
          <section aria-labelledby="materiales-dia" className={SECCION}>
            <h2 id="materiales-dia" className="text-xl font-semibold">
              {textos.titulos.materialesUsados} <span className="numeros text-texto-2">({informe.materiales.length})</span>
            </h2>
            {informe.materiales.length === 0 ? (
              <p className="text-texto-2">{textos.mensajes.sinMaterialesDelDia}</p>
            ) : (
              <>
                <table className="hidden w-full border-collapse text-left sm:table">
                  <thead className="text-sm text-texto-2">
                    <tr className="border-b border-borde">
                      <th scope="col" className="w-16 py-2 pr-3 font-semibold">{textos.etiquetas.hora}</th>
                      <th scope="col" className="w-28 py-2 pr-3 text-right font-semibold">{textos.etiquetas.cantidad}</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">{textos.etiquetas.material}</th>
                      <th scope="col" className="py-2 font-semibold">{textos.etiquetas.dondeSeUso}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borde">
                    {informe.materiales.map((m, i) => (
                      <tr key={`${m.hora}-${i}`} className="align-top">
                        <td className="numeros py-2 pr-3 font-semibold">{horaDe(m.hora)}</td>
                        <td className="numeros py-2 pr-3 text-right">{cantidadMaterial(m)}</td>
                        <td className="py-2 pr-3 [overflow-wrap:anywhere]">{m.descripcion}</td>
                        <td className="py-2 [overflow-wrap:anywhere]">
                          <DondeSeUso m={m} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="divide-y divide-borde sm:hidden">
                  {informe.materiales.map((m, i) => (
                    <li key={`${m.hora}-${i}`} className="flex flex-col gap-1 py-2">
                      <span className="font-semibold [overflow-wrap:anywhere]">
                        <span className="numeros">{cantidadMaterial(m)}</span> · {m.descripcion}
                      </span>
                      <span className="text-sm [overflow-wrap:anywhere]">
                        <span className="numeros">{horaDe(m.hora)}</span> · <DondeSeUso m={m} />
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section aria-labelledby="solicitudes-dia" className={SECCION}>
            <h2 id="solicitudes-dia" className="text-xl font-semibold">
              {textos.titulos.solicitudesDelDia} <span className="numeros text-texto-2">({informe.solicitudes.length})</span>
            </h2>
            {informe.solicitudes.length === 0 ? (
              <p className="text-texto-2">{textos.mensajes.sinSolicitudesDelDia}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-borde">
                {informe.solicitudes.map((x) => {
                  const estado = ESTADO_SOLICITUD[x.estado as EstadoSolicitud] ?? { tono: 'neutro' as const, texto: x.estado };
                  return (
                    <li key={x.id} className="flex gap-4 py-2">
                      <span className={cx(HORA, 'pt-2.5 sm:pt-0.5')}>{horaDe(x.creadoEn)}</span>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Link
                            href={`/admin/solicitudes/${x.id}`}
                            className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                          >
                            {codigoSolicitud(x.numero)}
                          </Link>
                          <Insignia tono={estado.tono}>{estado.texto}</Insignia>
                          {x.urgente ? <Insignia tono="peligro">{textos.estados.urgente}</Insignia> : null}
                          {x.otNumero ? <span className="numeros text-sm text-texto-2">{codigoOrden(x.otNumero)}</span> : null}
                        </div>
                        <p className="[overflow-wrap:anywhere]">
                          <span className="sr-only">{textos.etiquetas.queSePidio}: </span>
                          {x.detalle}
                        </p>
                        {x.tarea ? (
                          <p className="text-sm [overflow-wrap:anywhere]">
                            <span className="font-semibold">{textos.etiquetas.deLaTarea}:</span> {x.tarea}
                          </p>
                        ) : null}
                        {x.motivo ? <p className="text-sm text-texto-2 [overflow-wrap:anywhere]">{x.motivo}</p> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="dias" className={cx(SECCION, 'self-start')}>
          <h2 id="dias" className="text-xl font-semibold">{textos.titulos.diasConActividad}</h2>
          {dias.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinDiasConActividad}</p>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead className="text-sm text-texto-2">
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-2 font-semibold">{textos.etiquetas.dia}</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">{textos.etiquetas.ots}</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">{textos.etiquetas.tareas}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {dias.map((d) => (
                  <tr key={d.fecha} className={d.fecha === dia ? 'bg-superficie-2' : undefined}>
                    <td className="py-1 pr-2">
                      <Link
                        href={enlaceDia(d.fecha)}
                        aria-current={d.fecha === dia ? 'date' : undefined}
                        className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4"
                      >
                        {diaCorto(d.fecha)}
                      </Link>
                    </td>
                    <td className="numeros py-1 pr-2 text-right">{d.ordenes}</td>
                    <td className="numeros py-1 pr-2 text-right">{d.tareas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

/** De qué OT o tarea propia salió un material usado (ADR 150). */
function DondeSeUso({ m }: { m: { otId: string | null; otNumero: number | null; tarea: string | null; local: string | null } }) {
  return (
    <>
      {m.otId && m.otNumero ? (
        <Link href={`/admin/ordenes/${m.otId}`} className="numeros font-semibold text-marca underline underline-offset-4">
          {codigoOrden(m.otNumero)}
        </Link>
      ) : (
        <span>{m.tarea}</span>
      )}
      {m.local ? <span className="text-texto-2"> · {m.local}</span> : null}
    </>
  );
}
