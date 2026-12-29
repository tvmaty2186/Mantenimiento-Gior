import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import { textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { Encabezado } from '@/componentes/Encabezado';
import { BuscadorAyuda } from '@/componentes/ayuda/BuscadorAyuda';
import { Pregunta } from '@/componentes/ayuda/Respuesta';
import { contexto } from '@/lib/contexto';
import { FRECUENTES, GRUPOS_AYUDA, fichasDeRuta, veFicha } from '@/lib/manual/indice';
import { MANUAL, conRespuesta } from '@/lib/manual/leer';
import type { Ficha } from '@/lib/manual/tipos';

export const metadata: Metadata = { title: textos.ayuda.titulo };

function Temas({ fichas }: { fichas: Ficha[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {fichas.map((f) => (
        <li key={f.id} className="min-w-0">
          <Link href={`/admin/ayuda/${f.id}`} className="hoja flex h-full min-h-14 items-center gap-3 px-4 py-3 hover:bg-superficie-2">
            <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{f.titulo}</span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Ayuda (ADR 173): buscador de preguntas, lo de la pantalla donde estaba, preguntas frecuentes y todo el manual. */
export default async function PaginaAyuda({ searchParams }: { searchParams: Promise<{ q?: string; de?: string }> }) {
  const { empresa, permisos, sesion } = await contexto();
  const { q, de } = await searchParams;
  const quien = { permisos, esSuperadmin: sesion.esSuperadmin, usaStock: empresa?.usaStock ?? true };
  const visibles = MANUAL.filter((f) => veFicha(f, quien));
  const ids = visibles.map((f) => f.id);
  const porId = (lista: string[]) => lista.flatMap((id) => visibles.find((f) => f.id === id) ?? []);
  const deAca = typeof de === 'string' && de !== '/admin' ? porId(fichasDeRuta(de, ids)) : [];
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.ayuda.titulo} ayuda={textos.ayuda.bajada} />
      <BuscadorAyuda fichas={ids} inicial={typeof q === 'string' ? q.slice(0, 120) : ''} base="/admin/ayuda">
        {deAca.length > 0 ? (
          <section aria-labelledby="de-aca" className="flex flex-col gap-3">
            <h2 id="de-aca" className="text-lg font-semibold">{textos.ayuda.deEstaPantalla}</h2>
            <Temas fichas={deAca} />
          </section>
        ) : null}
        <section aria-labelledby="frecuentes" className="flex flex-col gap-3">
          <h2 id="frecuentes" className="text-lg font-semibold">{textos.ayuda.preguntasFrecuentes}</h2>
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {conRespuesta(FRECUENTES, visibles).map((p) => <Pregunta key={p.pregunta} titulo={p.pregunta} bloques={p.bloques} />)}
          </div>
        </section>
        <section aria-labelledby="manual" className="flex flex-col gap-5">
          <h2 id="manual" className="text-lg font-semibold">{textos.ayuda.todoElManual}</h2>
          {GRUPOS_AYUDA.map((g) => ({ ...g, visibles: porId(g.fichas.map(([id]) => id)) }))
            .filter((g) => g.visibles.length > 0)
            .map((g) => (
              <div key={g.titulo} className="flex flex-col gap-2">
                <h3 className="font-semibold text-texto-2">{g.titulo}</h3>
                <Temas fichas={g.visibles} />
              </div>
            ))}
        </section>
      </BuscadorAyuda>
    </div>
  );
}
