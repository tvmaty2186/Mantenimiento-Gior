'use client';

import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Campo, Entrada, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { armarIndice, buscarAyuda, type Entrada as EntradaAyuda } from '@/lib/manual/buscar';
import type { Ficha } from '@/lib/manual/tipos';
import { Pregunta } from './Respuesta';

/**
 * Buscador de preguntas del manual (ADR 173): contesta mientras se escribe, sin ir al servidor. El manual se baja una
 * vez, al abrir Ayuda. Sin nada escrito se ve `children` (preguntas frecuentes y temas).
 */
export function BuscadorAyuda({
  fichas,
  inicial = '',
  base,
  ejemplo = textos.ayuda.ejemplo,
  children,
}: {
  fichas: string[];
  inicial?: string;
  base?: string;
  /** Ejemplo del buscador; en el portal, una tarea del encargado (ADR 181). */
  ejemplo?: string;
  children: ReactNode;
}) {
  const [pregunta, setPregunta] = useState(inicial);
  const [indice, setIndice] = useState<EntradaAyuda[] | null>(null);
  const ids = fichas.join(',');
  useEffect(() => {
    let vigente = true;
    void import('@/lib/manual/manual.json').then((m) => {
      const ve = new Set(ids.split(','));
      if (vigente) setIndice(armarIndice((m.default as unknown as Ficha[]).filter((f) => ve.has(f.id))));
    });
    return () => {
      vigente = false;
    };
  }, [ids]);
  // La búsqueda queda en la dirección: al volver de un tema, sigue ahí.
  useEffect(() => {
    const q = new URL(window.location.href).searchParams.get('q');
    if (q) setPregunta(q.slice(0, 120));
  }, []);
  const escribir = (valor: string) => {
    setPregunta(valor);
    const url = new URL(window.location.href);
    if (valor.trim()) url.searchParams.set('q', valor.trim());
    else url.searchParams.delete('q');
    try {
      window.history.replaceState(window.history.state, '', url);
    } catch {
      // Safari corta si se cambia la dirección demasiado seguido: no afecta la búsqueda.
    }
  };

  const buscada = useDeferredValue(pregunta.trim());
  const respuestas = useMemo(() => (indice && buscada ? buscarAyuda(indice, buscada) : []), [indice, buscada]);
  const estado = !buscada ? '' : !indice ? textos.ayuda.buscando : respuestas.length === 0 ? textos.ayuda.sinRespuestas
    : respuestas.length === 1 ? textos.ayuda.unaRespuesta : textos.ayuda.nRespuestas.replace('{n}', String(respuestas.length));

  return (
    <div className="flex flex-col gap-6">
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative max-w-3xl">
        <Campo etiqueta={textos.ayuda.buscador}>
          <Entrada type="search" value={pregunta} onChange={(e) => escribir(e.target.value)} placeholder={ejemplo} autoComplete="off" maxLength={120} className="pl-10" />
        </Campo>
        <Search aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 size-5 text-texto-2 sm:bottom-2.5" />
      </form>
      <p role="status" className={buscada ? 'text-texto-2' : 'sr-only'}>{estado}</p>
      {buscada ? (
        respuestas.length > 0 ? (
          <section aria-label={textos.ayuda.resultados} className="-mt-3 flex flex-col gap-3">
            {respuestas.map((r, n) => (
              <Pregunta key={`${buscada}|${r.clave}`} titulo={r.titulo} de={r.fichaTitulo} abierta={n === 0} bloques={r.bloques}>
                {base ? (
                  <Link href={`${base}/${r.ficha}#${r.tema}`} className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-marca underline underline-offset-4">
                    {textos.ayuda.verTodo.replace('{ficha}', r.fichaTitulo)}
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                  </Link>
                ) : null}
              </Pregunta>
            ))}
          </section>
        ) : null
      ) : (
        children
      )}
    </div>
  );
}
