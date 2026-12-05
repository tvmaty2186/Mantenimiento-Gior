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
}: {
  definicion: DefinicionFormulario;
  valores: Valores;
  camposNoConformes: string[];
}) {
  const estado = evaluarCondiciones(definicion, valores);
  return (
    <div className="flex flex-col gap-8">
      {definicion.secciones.map((s) => {
        const visibles = s.campos.filter((c) => estado.get(c.id)?.visible);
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
                      {falla ? <Insignia tono="peligro">{textos.estados.conFallas}</Insignia> : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
