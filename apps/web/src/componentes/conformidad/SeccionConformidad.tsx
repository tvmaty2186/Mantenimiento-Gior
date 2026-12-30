import { Insignia, VerFirma, textos } from '@gior/ui';
import type { Conformidad, OtParaConformidad } from '@/lib/datos/tipos';
import { fechaHora } from '@/lib/fechas';
import { FirmarConformidad } from './FirmarConformidad';

/** Conformidades firmadas de la OT (la última vale) y, si corresponde, el formulario para firmar. */
export function SeccionConformidad({
  ordenId,
  ot,
  conformidades,
  volverA,
  nombreInicial,
  enDispositivoTecnico,
  firmada,
}: {
  ordenId: string;
  ot: OtParaConformidad;
  conformidades: Conformidad[];
  volverA: string;
  nombreInicial?: string;
  enDispositivoTecnico: boolean;
  firmada: boolean;
}) {
  const [ultima, ...anteriores] = conformidades;
  const formulario = (
    <FirmarConformidad ordenId={ordenId} volverA={volverA} nombreInicial={nombreInicial} enDispositivoTecnico={enDispositivoTecnico} />
  );
  return (
    <section aria-labelledby="conformidad" className="hoja flex flex-col gap-4 p-5">
      <h2 id="conformidad" className="text-xl font-semibold">{textos.titulos.conformidad}</h2>
      {firmada ? (
        <p role="status" className="font-semibold text-exito">
          {textos.mensajes.conformidadFirmada}
        </p>
      ) : null}
      {ultima ? <FichaConformidad c={ultima} /> : <p className="text-texto-2">{textos.mensajes.sinConformidad}</p>}
      {anteriores.length > 0 ? (
        <details>
          <summary className="cursor-pointer font-semibold text-marca">Firmas anteriores ({anteriores.length})</summary>
          <div className="mt-3 flex flex-col gap-4">
            {anteriores.map((c) => (
              <FichaConformidad key={c.id} c={c} />
            ))}
          </div>
        </details>
      ) : null}
      {ot.puedeFirmar ? (
        ultima ? (
          <details className="border-t border-borde pt-4">
            <summary className="cursor-pointer font-semibold text-marca">{textos.etiquetas.firmarDeNuevo}</summary>
            <div className="mt-4">{formulario}</div>
          </details>
        ) : (
          <div className="border-t border-borde pt-4">{formulario}</div>
        )
      ) : !ultima && (ot.estado === 'nueva' || ot.estado === 'asignada' || ot.estado === 'pausada') ? (
        <p className="text-texto-2">{textos.mensajes.conformidadEspera}</p>
      ) : null}
    </section>
  );
}

/** `portal`: sin la huella ni quién la registró, que no le dicen nada al encargado (ADR 181). */
export function FichaConformidad({ c, portal = false }: { c: Conformidad; portal?: boolean }) {
  return (
    <article className="flex flex-col gap-3 rounded border border-borde p-4">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Insignia tono={c.conforme ? 'exito' : 'peligro'}>{c.conforme ? textos.estados.conforme : textos.estados.disconforme}</Insignia>
        <strong>{c.nombre}</strong>
        {c.cargo ? <span className="text-texto-2">{c.cargo}</span> : null}
        {c.calificacion ? <span className="numeros text-texto-2">{c.calificacion} de 5</span> : null}
      </p>
      {c.comentario ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{c.comentario}</p> : null}
      {c.firma ? (
        <VerFirma trazos={c.firma} etiqueta={`${textos.etiquetas.firma}: ${c.nombre}`} />
      ) : (
        <p className="italic text-texto-2">{textos.etiquetas.firmaEscrita}</p>
      )}
      {portal ? (
        <p className="numeros text-sm text-texto-2">{fechaHora(c.horaServidor)}</p>
      ) : (
        <p className="numeros text-sm text-texto-2">
          {fechaHora(c.horaServidor)} · {textos.etiquetas.registradaPor}: {c.registradoPorNombre || '—'} ·{' '}
          {textos.etiquetas.huella}: <span title={c.hash}>{c.hash.slice(0, 12)}…</span>
        </p>
      )}
    </article>
  );
}
