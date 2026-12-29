import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { textos } from '@gior/ui';
import { Encabezado } from '@/componentes/Encabezado';
import { BuscadorAyuda } from '@/componentes/ayuda/BuscadorAyuda';
import { Pregunta } from '@/componentes/ayuda/Respuesta';
import { FRECUENTES_LOCAL } from '@/lib/manual/indice';
import { MANUAL, conRespuesta } from '@/lib/manual/leer';

export const metadata: Metadata = { title: textos.ayuda.titulo };

/** Ayuda del portal del local (ADR 173): solo lo que usa el encargado. */
export default async function PaginaAyudaLocal({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const ficha = MANUAL.find((f) => f.id === 'portal');
  if (!ficha) notFound();
  const temas = ficha.temas.filter((t) => !t.titulo.startsWith('Mensaje: '));
  return (
    <>
      <Encabezado titulo={textos.ayuda.titulo} ayuda={textos.ayuda.bajada} />
      <BuscadorAyuda fichas={['portal']} inicial={typeof q === 'string' ? q.slice(0, 120) : ''}>
        <section aria-labelledby="frecuentes" className="flex flex-col gap-3">
          <h2 id="frecuentes" className="text-lg font-semibold">{textos.ayuda.preguntasFrecuentes}</h2>
          {conRespuesta(FRECUENTES_LOCAL, [ficha]).map((p) => <Pregunta key={p.pregunta} titulo={p.pregunta} bloques={p.bloques} />)}
        </section>
        <section aria-labelledby="manual" className="flex flex-col gap-3">
          <h2 id="manual" className="text-lg font-semibold">{textos.ayuda.todoElManual}</h2>
          {temas.map((t) => <Pregunta key={t.id} titulo={t.titulo} bloques={t.bloques} />)}
        </section>
      </BuscadorAyuda>
    </>
  );
}
