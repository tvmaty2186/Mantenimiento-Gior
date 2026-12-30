import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { textos } from '@gior/ui';
import { Encabezado } from '@/componentes/Encabezado';
import { BuscadorAyuda } from '@/componentes/ayuda/BuscadorAyuda';
import { Pregunta } from '@/componentes/ayuda/Respuesta';
import { FRECUENTES_LOCAL } from '@/lib/manual/indice';
import { MANUAL, conRespuesta } from '@/lib/manual/leer';
import { datosPortal } from '../portal';

export const metadata: Metadata = { title: textos.ayuda.titulo };

const P = textos.portal;

/** El manual del portal agrupado en las tareas del encargado (ADR 181). Lo que no está acá va en "Mi local". */
const TAREAS: Array<[string, string[]]> = [
  [P.temaPedir, ['reportar-un-problema']],
  [P.temaSeguir, ['pedidos', 'estados-del-pedido', 'que-esta-pasando', 'escribir-por-whatsapp', 'lo-que-contaste', 'fotos-y-charla-con-el-tecnico', 'terminados', 'proximas-visitas', 'avisos', 'avisos-en-este-celular']],
  [P.temaFirmar, ['firmar-un-trabajo', 'quedo-bien-pedido-resuelto']],
  [P.temaLocal, []],
  [P.temaCuenta, ['mi-legajo', 'buscar-actualizaciones']],
];

/** Ayuda del portal del local (ADR 173 y 181): solo lo que usa el encargado, por tarea. */
export default async function PaginaAyudaLocal({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { variosLocales } = await datosPortal();
  const ficha = MANUAL.find((f) => f.id === 'portal');
  if (!ficha) notFound();
  // Cambiar de local es solo de quien tiene varios (coordinador regional).
  const temas = ficha.temas.filter((t) => !t.titulo.startsWith('Mensaje: ') && (variosLocales || t.id !== 'cambiar-de-local-coordinador-regional'));
  const ubicados = new Set(TAREAS.flatMap(([, ids]) => ids));
  const grupos = TAREAS.map(([titulo, ids]) => ({
    titulo,
    temas: ids.length ? ids.map((id) => temas.find((t) => t.id === id)).filter((t) => !!t) : temas.filter((t) => !ubicados.has(t.id)),
  })).filter((g) => g.temas.length > 0);
  return (
    <>
      <Encabezado titulo={textos.ayuda.titulo} ayuda={textos.ayuda.bajada} />
      <BuscadorAyuda fichas={['portal']} inicial={typeof q === 'string' ? q.slice(0, 120) : ''} ejemplo={P.ejemploAyuda}>
        <section aria-labelledby="frecuentes" className="flex flex-col gap-3">
          <h2 id="frecuentes" className="text-lg font-semibold">{textos.ayuda.preguntasFrecuentes}</h2>
          {conRespuesta(FRECUENTES_LOCAL, [ficha]).map((p) => <Pregunta key={p.pregunta} titulo={p.pregunta} bloques={p.bloques} />)}
        </section>
        <section aria-labelledby="manual" className="flex flex-col gap-5">
          <h2 id="manual" className="text-lg font-semibold">{textos.ayuda.todoElManual}</h2>
          {grupos.map((g, i) => (
            <section key={g.titulo} aria-labelledby={`tarea-${i}`} className="flex flex-col gap-3">
              <h3 id={`tarea-${i}`} className="text-base font-semibold text-texto-2">{g.titulo}</h3>
              {g.temas.map((t) => <Pregunta key={t.id} titulo={t.titulo} bloques={t.bloques} />)}
            </section>
          ))}
        </section>
      </BuscadorAyuda>
    </>
  );
}
