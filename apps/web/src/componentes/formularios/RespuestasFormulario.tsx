import { describirValor, evaluarCondiciones, type DefinicionFormulario, type Valores } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';

/**
 * Respuestas de un formulario para leer (panel; mismo texto que reportes y app con `describirValor`).
 * Muestra solo los campos visibles según las condiciones; marca los no conformes.
 */
export function RespuestasFormulario({
  definicion,
  valores,
  camposNoConformes,
  soloRespondidas = false,
}: {
  definicion: DefinicionFormulario;
  valores: Valores;
  camposNoConformes: string[];
  /** En el informe (ADR 158): no lista lo que quedó sin responder; al final dice cuántas preguntas fueron. */
  soloRespondidas?: boolean;
}) {
  const estado = evaluarCondiciones(definicion, valores);
  const aLaVista = definicion.secciones.flatMap((s) => s.campos.filter((c) => estado.get(c.id)?.visible));
  const vacias = new Set(soloRespondidas ? aLaVista.filter((c) => describirValor(c, valores[c.id]).length === 0).map((c) => c.id) : []);
  return (
    <div className="flex flex-col gap-8">
      {definicion.secciones.map((s) => {
        const visibles = s.campos.filter((c) => estado.get(c.id)?.visible && !vacias.has(c.id));
        if (visibles.length === 0) return null;
        return (
          <section key={s.id} aria-labelledby={`resp-${s.id}`} className="flex flex-col gap-4">
            <h3 id={`resp-${s.id}`} className="border-b border-borde pb-2 text-lg font-bold [overflow-wrap:anywhere]">
              {s.titulo}
            </h3>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
              {visibles.map((c) => {
                const lineas = describirValor(c, valores[c.id]);
                const falla = camposNoConformes.includes(c.id);
                return (
                  <div key={c.id} className="contents">
                    <dt className="font-semibold [overflow-wrap:anywhere]">{c.etiqueta}</dt>
                    <dd className="flex flex-col items-start gap-1 [overflow-wrap:anywhere]">
                      {lineas.length === 0 ? (
                        <span className="text-texto-2">—</span>
                      ) : lineas.length === 1 ? (
                        <span>{lineas[0]}</span>
                      ) : (
                        <ul className="flex flex-col gap-1">
                          {lineas.map((l, i) => (
                            <li key={i}>{l}</li>
                          ))}
                        </ul>
                      )}
                      <Adjuntos tipo={c.tipo} valor={valores[c.id]} etiqueta={c.etiqueta} />
                      {falla ? <Insignia tono="peligro">{textos.estados.conFallas}</Insignia> : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
      {vacias.size > 0 ? (
        <p className="text-sm text-texto-2">
          {vacias.size === aLaVista.length ? textos.mensajes.formularioTodoVacio : textos.mensajes.sinResponder.replace('{n}', String(vacias.size))}
        </p>
      ) : null}
    </div>
  );
}

/** Fotos, firma y archivos guardados en Storage (ADR 098): se ven y se abren desde la respuesta. */
function Adjuntos({ tipo, valor, etiqueta }: { tipo: string; valor: unknown; etiqueta: string }) {
  if (tipo !== 'imagen' && tipo !== 'firma' && tipo !== 'archivo') return null;
  const lista = (Array.isArray(valor) ? valor : valor ? [valor] : []).filter(
    (a): a is { adjunto_id: string; nombre?: string } =>
      !!a && typeof a === 'object' && typeof (a as { adjunto_id?: unknown }).adjunto_id === 'string' && (a as { adjunto_id: string }).adjunto_id !== 'prueba',
  );
  if (lista.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-3">
      {lista.map((a, i) => {
        const href = `/admin/archivos/${encodeURIComponent(a.adjunto_id)}`;
        return (
          <li key={a.adjunto_id}>
            {tipo === 'archivo' ? (
              <a href={href} target="_blank" rel="noopener" className="font-semibold text-marca underline underline-offset-4 [overflow-wrap:anywhere]">
                {a.nombre ?? textos.botones.abrirArchivo}
              </a>
            ) : (
              <a href={href} target="_blank" rel="noopener" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada que vence: no pasa por next/image */}
                <img
                  src={href}
                  alt={`${etiqueta} ${lista.length > 1 ? i + 1 : ''}`.trim()}
                  loading="lazy"
                  className={tipo === 'firma' ? 'h-20 w-60 rounded border border-borde object-contain' : 'size-32 rounded border border-borde object-cover'}
                />
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
