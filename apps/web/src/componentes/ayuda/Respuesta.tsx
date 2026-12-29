import { Fragment } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Bloque } from '@/lib/manual/tipos';

/** Texto del manual: solo **negrita**. */
export function TextoManual({ texto }: { texto: string }) {
  return texto.split(/\*\*(.+?)\*\*/).map((p, n) => (n % 2 ? <strong key={n}>{p}</strong> : <Fragment key={n}>{p}</Fragment>));
}

const vacia = (t: string | undefined) => !t || /^[—–-]$/.test(t);

/** Una respuesta del manual: pasos numerados, texto y la lista de lo que hay en la pantalla (en vez de una planilla). */
export function BloquesManual({ bloques }: { bloques: Bloque[] }) {
  return (
    <div className="flex max-w-4xl flex-col gap-3 [overflow-wrap:anywhere]">
      {bloques.map((b, n) => {
        if (b.t === 'p') return <p key={n}><TextoManual texto={b.x} /></p>;
        if (b.t === 'ul') {
          return (
            <ul key={n} className="flex list-disc flex-col gap-1 pl-6">
              {b.i.map((x, i) => <li key={i}><TextoManual texto={x} /></li>)}
            </ul>
          );
        }
        if (b.t !== 'tabla') {
          return (
            <ol key={n} className="flex flex-col gap-3">
              {b.i.map((x, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="numeros inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-marca-suave text-sm font-bold text-marca">{i + 1}</span>
                  <span className="min-w-0 flex-1 pt-0.5"><TextoManual texto={x} /></span>
                </li>
              ))}
            </ol>
          );
        }
        return (
          <ul key={n} className="flex flex-col divide-y divide-borde">
            {b.f.map((r, i) => (
              <li key={i} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <p className="font-semibold">{r[0]!.replace(/\*\*/g, '')}</p>
                {r.slice(1).map((x, c) =>
                  vacia(x) || (c > 0 && x === 'Siempre') ? null : c === 0 ? (
                    <p key={c}><TextoManual texto={x} /></p>
                  ) : (
                    <p key={c} className="text-sm text-texto-2">
                      {b.c[c + 1] ? `${b.c[c + 1]!.replace(/ \/ .*$/, '')}: ` : null}
                      <TextoManual texto={x} />
                    </p>
                  ),
                )}
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
}

/** Pregunta que se abre con su respuesta. */
export function Pregunta({ titulo, de, abierta, bloques, children }: { titulo: string; de?: string; abierta?: boolean; bloques: Bloque[]; children?: React.ReactNode }) {
  return (
    <details open={abierta} className="hoja group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span className="block text-base font-semibold">{titulo}</span>
          {de ? <span className="block text-sm text-texto-2">{de}</span> : null}
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-texto-2 transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 border-t border-borde p-5">
        <BloquesManual bloques={bloques} />
        {children}
      </div>
    </details>
  );
}
