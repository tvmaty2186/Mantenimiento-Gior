import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_RESPUESTA_AUDITORIA, TIPO_AUDITORIA } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { diferenciasAuditoria } from '@/lib/auditorias';

export const metadata: Metadata = { title: 'Auditoría' };

/** Una auditoría: cómo va cada técnico. */
export default async function PaginaAuditoria({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creada?: string }> }) {
  const { empresa } = await contexto();
  if (!empresa) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const repo = await repositorio();
  const datos = await repo.auditoria(empresa.id, id);
  if (!datos) notFound();
  const { auditoria: a, respuestas } = datos;
  const completas = (await Promise.all(respuestas.map((r) => repo.respuestaAuditoria(empresa.id, r.id)))).filter((r) => r !== null);
  const diferencias = diferenciasAuditoria(completas);
  const vencida = Date.now() >= new Date(a.venceEn).getTime();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/auditorias" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={`${textos.titulos.respuestaAuditoria} · ${TIPO_AUDITORIA[a.tipo]}`}
        ayuda={a.mensaje ?? undefined}
        acciones={<Insignia tono="neutro">{a.origen === 'programada' ? textos.estados.audProgramada : textos.estados.audManual}</Insignia>}
      />
      {q.creada ? <Alerta tono="exito">{textos.mensajes.auditoriaCreada}</Alerta> : null}
      <dl className="hoja grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.fecha}</dt>
          <dd className="numeros">{fechaHora(a.creadoEn)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.venceEn}</dt>
          <dd className={vencida && a.enviadas < a.total ? 'numeros font-semibold text-peligro' : 'numeros'}>{fechaHora(a.venceEn)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.respondidas}</dt>
          <dd className="numeros">{`${a.enviadas} de ${a.total}`}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.revisadasAud}</dt>
          <dd className="numeros">{`${a.revisadas} de ${a.total}`}</dd>
        </div>
      </dl>
      <section aria-labelledby="respuestas" className="hoja flex flex-col gap-4 p-5">
        <h2 id="respuestas" className="text-xl font-semibold">{textos.titulos.respuestasTecnicos}</h2>
        <ul className="flex flex-col divide-y divide-borde">
          {respuestas.map((r) => {
            const e = ESTADO_RESPUESTA_AUDITORIA[r.estado];
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-col gap-1">
                  <Link href={`/admin/auditorias/respuesta/${encodeURIComponent(r.id)}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                    {r.tecnicoNombre}
                  </Link>
                  <span className="flex flex-wrap gap-x-3 text-sm text-texto-2">
                    <span>
                      {textos.titulos.herramientas}: <span className="numeros">{r.cantidadItems}</span>
                    </span>
                    {r.enviadaEn ? (
                      <span>
                        {textos.etiquetas.enviadaEl}: <span className="numeros">{fechaHora(r.enviadaEn)}</span>
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {r.estado === 'pendiente' && vencida ? <Insignia tono="peligro">{textos.estados.audVencida}</Insignia> : null}
                  <Insignia tono={e.tono}>{e.texto}</Insignia>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="diferencias" className="hoja flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <h2 id="diferencias" className="text-xl font-semibold">{textos.titulos.diferencias}</h2>
          <p className="text-sm text-texto-2">{textos.ayudas.diferencias}</p>
        </div>
        {diferencias.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinDiferencias}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.herramienta}</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.quePasa}</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.detalleDiferencia}</th>
                </tr>
              </thead>
              <tbody>
                {diferencias.map((d) => (
                  <tr key={`${d.respuestaId}-${d.itemId ?? 'resp'}`} className="border-b border-borde align-top last:border-0">
                    <td className="py-2 pr-4">
                      <Link
                        href={`/admin/auditorias/respuesta/${encodeURIComponent(d.respuestaId)}${d.itemId ? `#item-${encodeURIComponent(d.itemId)}` : ''}`}
                        className="inline-flex min-h-11 items-center text-marca underline underline-offset-4 sm:min-h-0"
                      >
                        {d.tecnico}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 [overflow-wrap:anywhere]">{d.herramienta}</td>
                    <td className="py-2 pr-4">
                      <span className="flex flex-wrap gap-1">
                        {d.motivos.map((m) => (
                          <Insignia key={m.texto} tono={m.tono}>{m.texto}</Insignia>
                        ))}
                      </span>
                    </td>
                    <td className="py-2 pr-4 [overflow-wrap:anywhere]">{d.detalle ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
