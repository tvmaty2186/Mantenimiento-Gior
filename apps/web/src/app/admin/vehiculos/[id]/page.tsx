import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FileText, FileWarning, Plus, Search, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { cuandoFue, estadoDocumento, faltaEvento, fechaLatina, miles, puede, quienLoTiene, type EntregaVehiculo, type EventoVehiculo, type MultaVehiculo } from '@gior/shared';
import { Boton, Campo, Entrada, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { diaDe, esDia } from '@/lib/fechas';
import { Encabezado } from '@/componentes/Encabezado';
import Link from '@/componentes/Enlace';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { CATEGORIA_DOCUMENTO, ESTADO_DOCUMENTO } from '@/componentes/estados';
import type { Documento } from '@/lib/datos/tipos';
import { DibujoVehiculo } from '@/componentes/cuadrillas/dibujos';
import { ChipsControl, clasesPastilla, colorVehiculo, conKm, textoAnterior } from '@/componentes/vehiculos/Piezas';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';
import { BotonMulta, BotonVehiculo, BotonesEvento, FormularioEvento } from '../Ventanas';
import { tecnicosDe } from '../datos';

export const metadata: Metadata = { title: 'Vehículo' };

const t = textos.vehiculos;
const SOLAPAS = ['uso', 'documentos', 'pendientes', 'multas'] as const;
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Un vehículo (ADR 156): quién lo usó y cómo lo recibió, qué hay que hacerle y sus multas. */
export default async function PaginaVehiculo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ver?: string; dia?: string; hora?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'vehiculos.administrar')) notFound();
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const ver = SOLAPAS.find((s) => s === q.ver) ?? 'uso';
  const buscado = q.dia && esDia(q.dia) ? { dia: q.dia, hora: q.hora && /^\d{2}:\d{2}$/.test(q.hora) ? q.hora : null } : null;
  const repo = await repositorio();
  const vehiculos = await repo.estadoVehiculos(empresa.id);
  const v = vehiculos?.find((x) => x.id === id);
  if (!vehiculos || !v) notFound();
  const veDocumentos = puede(permisos, 'documentos.ver') || puede(permisos, 'documentos.administrar');
  const [historial, tenian, dia, documentos] = await Promise.all([
    repo.historialVehiculo(empresa.id, id),
    buscado ? repo.quienTeniaVehiculo(empresa.id, id, buscado.dia, buscado.hora) : Promise.resolve([]),
    ver === 'multas' ? repo.cuadrillasDelDia(empresa.id, diaDe(new Date())) : Promise.resolve(null),
    veDocumentos ? repo.documentos(empresa.id, { vehiculoId: id }) : Promise.resolve([]),
  ]);
  if (!historial) notFound();
  const tiene = quienLoTiene(v);
  const textoSolapa = {
    uso: t.solapaUso,
    documentos: t.solapaDocumentos.replace('{n}', String(documentos.length)),
    pendientes: t.solapaPendientes.replace('{n}', String(v.eventos.filter((e) => e.toca).length)),
    multas: t.solapaMultas.replace('{n}', String(historial.multas.length)),
  };
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={v.nombre} acciones={<BotonVehiculo key={v.version} vehiculo={v} />} />
      <section aria-label={v.nombre} className="hoja flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
        <DibujoVehiculo color={colorVehiculo(v, tiene !== null)} className="h-20 w-auto shrink-0" />
        <div className="numeros flex min-w-48 flex-1 flex-col gap-1 [overflow-wrap:anywhere]">
          <p className="text-lg">
            <span className="font-semibold">{!v.activo ? textos.estados.inactivo : tiene ? textos.etiquetas.loTiene.replace('{quien}', tiene.quien) : t.libre}</span>
            {tiene ? <span className="text-texto-2"> {t.desde.replace('{cuando}', cuandoFue(tiene.desde!))}</span> : null}
          </p>
          {v.pendiente ? <p className="font-semibold text-alerta">{t.faltaQueReciba.replace('{quien}', v.pendiente.quien)}</p> : null}
          <p className="text-texto-2">{[v.patente, v.modelo].filter(Boolean).join(' · ') || '—'}</p>
          <p className="font-semibold">{v.kilometros === null ? t.sinKm : conKm(miles(v.kilometros))}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <ChipsControl control={v.ultima?.control ?? null} />
          {v.ultima?.nota ? <p className="text-sm text-texto-2 [overflow-wrap:anywhere]">“{v.ultima.nota}”</p> : null}
        </div>
      </section>
      <nav aria-label={v.nombre} className="flex flex-wrap gap-2">
        {SOLAPAS.filter((s) => s !== 'documentos' || veDocumentos).map((s) => (
          <Link key={s} href={`/admin/vehiculos/${encodeURIComponent(id)}?ver=${s}`} scroll={false} className={clasesPastilla(ver === s)} aria-current={ver === s ? 'page' : undefined}>
            {textoSolapa[s]}
          </Link>
        ))}
      </nav>
      {ver === 'uso' ? (
        <>
          <form method="get" className="flex flex-wrap items-end gap-4 rounded-md bg-marca-suave p-4">
            <h2 className="w-full text-lg font-semibold">{t.quienLoTenia}</h2>
            <input type="hidden" name="ver" value="uso" />
            <Campo etiqueta={t.dia} className="w-48"><Entrada type="date" name="dia" defaultValue={buscado?.dia ?? ''} /></Campo>
            <Campo etiqueta={t.hora} opcional className="w-40"><Entrada type="time" name="hora" defaultValue={buscado?.hora ?? ''} /></Campo>
            <Boton type="submit" variante="secundario" icono={<Search className="size-5" />}>{t.buscar}</Boton>
            {buscado ? (
              <p role="status" className={`numeros text-lg font-semibold [overflow-wrap:anywhere] ${tenian.length ? 'text-exito' : 'text-texto-2'}`}>
                {tenian.length ? tenian.map((p) => p.nombre).join(', ') : t.loTeniaNadie}
              </p>
            ) : null}
          </form>
          <HistorialPlegable titulo={t.historialUso} cantidad={historial.entregas.length} abiertoAlInicio>
            <Usos entregas={historial.entregas} />
          </HistorialPlegable>
        </>
      ) : null}
      {ver === 'documentos' && veDocumentos ? (
        <Documentacion
          documentos={documentos}
          vehiculoId={v.id}
          puedeCargar={v.activo && (puede(permisos, 'documentos.subir') || puede(permisos, 'documentos.administrar'))}
        />
      ) : null}
      {ver === 'pendientes' ? (
        <>
          <Pendientes eventos={v.eventos} km={v.kilometros} />
          {v.activo ? (
            <section aria-labelledby="crear-evento" className="hoja flex flex-col gap-4 p-5">
              <h2 id="crear-evento" className="text-xl font-semibold">{t.crearEvento}</h2>
              <FormularioEvento vehiculoId={v.id} loTiene={tiene?.quien ?? null} />
            </section>
          ) : null}
          {historial.eventos.length > 0 ? (
            <HistorialPlegable titulo={t.yaHechos} cantidad={historial.eventos.length}>
              <ul className="flex flex-col divide-y divide-borde">
                {historial.eventos.map((e) => (
                  <li key={e.id} className="numeros flex flex-col py-3 [overflow-wrap:anywhere]">
                    <span className="font-semibold">{e.titulo}</span>
                    <span className="text-sm text-texto-2">
                      {[
                        (e.estado === 'hecho' ? t.hizo : t.cancelo).replace('{quien}', e.cerradoPor ?? '—'),
                        e.cerradoEn ? cuandoFue(e.cerradoEn) : null,
                        e.estado === 'hecho' && e.cerradoKm !== null ? conKm(miles(e.cerradoKm)) : null,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </HistorialPlegable>
          ) : null}
        </>
      ) : null}
      {ver === 'multas' ? (
        <>
          <div className="flex"><BotonMulta vehiculoId={v.id} vehiculos={vehiculos} tecnicos={tecnicosDe(dia)} /></div>
          {historial.multas.length === 0 ? <p className="hoja p-5 text-texto-2">{t.sinMultas}</p> : (
            <ul className="grid gap-4 lg:grid-cols-2">
              {historial.multas.map((m) => (
                <Multa key={m.id} multa={m} editar={<BotonMulta key={m.version} multa={m} vehiculos={vehiculos} tecnicos={tecnicosDe(dia)} />} />
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}

/** Cédula, seguro, VTV… (ADR 174): lo mismo que ve en la app quien lo tiene. Lo vencido, primero. */
function Documentacion({ documentos, vehiculoId, puedeCargar }: { documentos: Documento[]; vehiculoId: string; puedeCargar: boolean }) {
  const hoy = diaDe(new Date());
  return (
    <section aria-label={t.documentacion} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {puedeCargar ? (
          <BotonEnlace href={`/admin/documentos/nuevo?vehiculo=${encodeURIComponent(vehiculoId)}`} icono={<Plus className="size-5" />}>
            {textos.botones.nuevoDocumento}
          </BotonEnlace>
        ) : null}
        <p className="text-texto-2">{t.documentosAyuda}</p>
      </div>
      {documentos.length === 0 ? <p className="hoja p-5 text-texto-2">{t.sinDocumentos}</p> : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {documentos.map((d) => {
            const estado = estadoDocumento(d.venceEn, d.avisoDias, hoy);
            const e = d.activo ? ESTADO_DOCUMENTO[estado] : { tono: 'neutro' as const, texto: textos.estados.noEnUso };
            const color = !d.activo || estado === 'sin_vencimiento' ? 'border-l-borde' : estado === 'vencido' ? 'border-l-peligro' : estado === 'por_vencer' ? 'border-l-alerta' : 'border-l-exito';
            return (
              <li key={d.id} aria-label={d.nombre} className={`hoja flex flex-wrap items-center gap-3 border-l-8 p-4 ${color}`}>
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca">
                  <FileText className="size-6" />
                </span>
                <span className="numeros flex min-w-40 flex-1 flex-col [overflow-wrap:anywhere]">
                  <Link href={`/admin/documentos/${encodeURIComponent(d.id)}`} className="inline-flex min-h-11 items-center self-start font-semibold text-marca underline underline-offset-4 sm:min-h-0">{d.nombre}</Link>
                  <span className="text-sm text-texto-2">
                    {[CATEGORIA_DOCUMENTO[d.categoria], d.numero, d.venceEn ? t.venceEl.replace('{dia}', fechaLatina(d.venceEn)) : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Insignia tono={e.tono}>{e.texto}</Insignia>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Usos({ entregas }: { entregas: EntregaVehiculo[] }) {
  if (entregas.length === 0) return <p className="text-texto-2">{t.sinUsos}</p>;
  const celda = 'px-4 py-3 align-top';
  return (
    <>
      {/* En el celular, una tarjeta por uso; en pantallas grandes, la tabla. */}
      <ul aria-label={t.solapaUso} className="flex flex-col divide-y divide-borde lg:hidden">
        {entregas.map((e) => (
          <li key={e.id} className="numeros flex flex-col gap-2 py-4 first:pt-0 last:pb-0 [overflow-wrap:anywhere]">
            <span className="font-semibold">{e.quien}</span>
            <span className="text-texto-2">{mayuscula(cuandoFue(e.desde!))} → {e.hasta ? cuandoFue(e.hasta) : t.loTieneAhora.toLowerCase()}</span>
            <span>{e.kilometros === null ? t.sinKm : conKm(miles(e.kilometros))}</span>
            <ChipsControl control={e.control} soloMal />
            {e.nota ? <span className="text-sm text-texto-2">“{e.nota}”</span> : null}
            {e.anterior ? <span className="text-sm text-texto-2">{textoAnterior(e)}</span> : null}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto lg:block" tabIndex={0} role="region" aria-label={t.solapaUso}>
        <table className="numeros w-full text-left">
          <thead>
            <tr className="border-b-2 border-borde text-sm text-texto-2">
              {[t.quien, t.loRecibio, t.loEntrego, t.kilometros, t.comoLoRecibio, t.elAnterior].map((x) => <th key={x} scope="col" className="px-4 py-3 font-semibold">{x}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-borde">
            {entregas.map((e) => (
              <tr key={e.id}>
                <td className={`${celda} font-semibold`}>{e.quien}</td>
                <td className={celda}>{mayuscula(cuandoFue(e.desde!))}</td>
                <td className={celda}>{e.hasta ? mayuscula(cuandoFue(e.hasta)) : t.loTieneAhora}</td>
                <td className={celda}>{e.kilometros === null ? '—' : miles(e.kilometros)}</td>
                <td className={celda}>
                  <ChipsControl control={e.control} soloMal />
                  {e.nota ? <span className="mt-1 block text-sm text-texto-2 [overflow-wrap:anywhere]">“{e.nota}”</span> : null}
                </td>
                <td className={celda}>{textoAnterior(e)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Pendientes({ eventos, km }: { eventos: EventoVehiculo[]; km: number | null }) {
  if (eventos.length === 0) return <p className="hoja p-5 text-texto-2">{t.sinPendientesTexto}</p>;
  const hoy = diaDe(new Date());
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {[...eventos].sort((a, b) => Number(b.toca) - Number(a.toca)).map((e) => {
        const falta = faltaEvento(e, km, hoy);
        const color = !e.toca ? 'border-l-borde' : falta.pasado ? 'border-l-peligro' : 'border-l-alerta';
        return (
          <li key={e.id} aria-label={e.titulo} className={`hoja flex flex-col gap-3 border-l-8 p-4 ${color}`}>
            <div className="flex flex-wrap items-start gap-3">
              <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-full ${!e.toca ? 'bg-neutro-suave text-neutro' : falta.pasado ? 'bg-peligro-suave text-peligro' : 'bg-alerta-suave text-alerta'}`}>
                <Wrench className="size-6" />
              </span>
              <span className="numeros flex min-w-32 flex-1 flex-col [overflow-wrap:anywhere]">
                <span className="font-semibold">{e.titulo}</span>
                <span className={falta.pasado ? 'font-semibold text-peligro' : 'text-texto-2'}>{[falta.texto, e.pidio ? t.loPidio.replace('{quien}', e.pidio) : null].filter(Boolean).join(' · ')}</span>
                {e.detalle ? <span className="text-sm">{e.detalle}</span> : null}
              </span>
              {!e.toca ? <Insignia tono="neutro">{t.masAdelante}</Insignia> : null}
            </div>
            <BotonesEvento id={e.id} titulo={e.titulo} />
          </li>
        );
      })}
    </ul>
  );
}

function Multa({ multa: m, editar }: { multa: MultaVehiculo; editar: ReactNode }) {
  const debe = !m.anulada && !m.pagadaEn;
  return (
    <li aria-label={m.motivo} className={`hoja flex flex-col gap-3 border-l-8 p-4 ${debe ? 'border-l-peligro' : 'border-l-borde'}`}>
      <div className="flex flex-wrap items-start gap-3">
        <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-full ${debe ? 'bg-peligro-suave text-peligro' : 'bg-neutro-suave text-neutro'}`}>
          <FileWarning className="size-6" />
        </span>
        <span className="numeros flex min-w-48 flex-1 flex-col [overflow-wrap:anywhere]">
          <span className="font-semibold">{m.motivo}</span>
          <span>{[`${fechaLatina(m.fecha)}${m.hora ? ` ${m.hora.slice(0, 5)}` : ''}`, m.lugar].filter(Boolean).join(' · ')}</span>
          <span className="text-texto-2">
            {[m.importe !== null ? `$ ${miles(m.importe)}` : null, m.pagadaEn ? t.pagadaEl.replace('{dia}', fechaLatina(m.pagadaEn)) : m.venceEl ? t.venceEl.replace('{dia}', fechaLatina(m.venceEl)) : null, m.acta]
              .filter(Boolean).join(' · ')}
          </span>
          <span className="mt-1">
            <span className="font-semibold">{m.quien ?? t.sinDefinir}</span>
            {m.usuarioId ? <span className="text-texto-2"> · {m.eraYo === null ? t.sinRespuesta : m.eraYo ? t.enterado : t.noEraYo}</span> : null}
          </span>
        </span>
        <Insignia tono={m.anulada ? 'neutro' : m.pagadaEn ? 'exito' : 'peligro'}>{m.anulada ? t.anulada : m.pagadaEn ? t.pagada : t.sinPagar}</Insignia>
      </div>
      <div className="flex">{editar}</div>
    </li>
  );
}
