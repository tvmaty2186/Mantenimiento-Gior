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

export const metadata: Metadata = { title: 'Auditoría' };

/** Una auditoría: cómo va cada técnico. */
export default async function PaginaAuditoria({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creada?: string }> }) {
  const { empresa } = await contexto();
  if (!empresa) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const datos = await (await repositorio()).auditoria(empresa.id, id);
  if (!datos) notFound();
  const { auditoria: a, respuestas } = datos;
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
    </div>
  );
}
