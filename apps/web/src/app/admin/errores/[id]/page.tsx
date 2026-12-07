import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { fechaHora } from '@/lib/fechas';
import { ESTADO_ERROR, ORIGEN_ERROR, urlIssue } from '../estados';
import { FormularioEstadoError } from './FormularioEstadoError';

export const metadata: Metadata = { title: 'Detalle del error' };

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Un error: cuántas veces pasó, su estado y los últimos casos con el detalle técnico (ADR 064). */
export default async function PaginaError({ params }: { params: Promise<{ id: string }> }) {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const id = decodeURIComponent((await params).id);
  const d = await (await repositorio()).grupoError(id);
  if (!d) notFound();
  const { grupo: g, casos } = d;
  const est = ESTADO_ERROR[g.estado];
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/errores" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={g.mensaje}
        acciones={
          <>
            <Insignia tono={est.tono}>{est.texto}</Insignia>
            {g.issueNumero ? (
              <BotonEnlace href={urlIssue(g.issueNumero)} variante="secundario" icono={<ExternalLink className="size-5" />} externo>
                {textos.botones.verIssue}
              </BotonEnlace>
            ) : null}
          </>
        }
      />
      <dl className="hoja grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <Dato etiqueta={textos.etiquetas.origenError}>{ORIGEN_ERROR[g.origen]}</Dato>
        <Dato etiqueta={textos.etiquetas.veces}>
          <span className="numeros">{g.cantidad}</span>
        </Dato>
        <Dato etiqueta={textos.etiquetas.primeraVez}>
          <span className="numeros">{fechaHora(g.primeraVez)}</span>
        </Dato>
        <Dato etiqueta={textos.etiquetas.ultimaVez}>
          <span className="numeros">{fechaHora(g.ultimaVez)}</span>
        </Dato>
        <Dato etiqueta={textos.etiquetas.versionSistema}>{g.ultimaVersion ?? '—'}</Dato>
      </dl>
      <FormularioEstadoError grupo={g} />
      <section aria-labelledby="casos" className="hoja flex flex-col gap-4 p-5">
        <h2 id="casos" className="text-xl font-semibold">
          {textos.etiquetas.ultimosCasos}
        </h2>
        <ul className="flex flex-col gap-4">
          {casos.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 border-b border-borde pb-4 last:border-0">
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Dato etiqueta={textos.etiquetas.fecha}>
                  <span className="numeros">{fechaHora(c.ocurridoEn)}</span>
                </Dato>
                <Dato etiqueta={textos.etiquetas.pantalla}>{c.ruta ?? '—'}</Dato>
                <Dato etiqueta={textos.etiquetas.versionSistema}>{c.versionSistema ?? '—'}</Dato>
                <Dato etiqueta={textos.etiquetas.dispositivo}>{c.dispositivo ?? '—'}</Dato>
              </dl>
              {c.pila ? (
                <details>
                  <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-marca">{textos.etiquetas.detalleTecnico}</summary>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded bg-superficie-2 p-3 text-sm [overflow-wrap:anywhere]">{c.pila}</pre>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
