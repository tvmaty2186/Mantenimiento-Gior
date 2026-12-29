import { textos } from '@gior/ui';
import type { Ficha, Tema } from '@/lib/manual/tipos';
import { BloquesManual, TextoManual } from './Respuesta';

/** Una ficha entera del manual: primero cómo se hace cada cosa, después la pantalla y al final los mensajes. */
export function VistaFicha({ ficha }: { ficha: Ficha }) {
  const mensaje = (t: Tema) => t.titulo.startsWith('Mensaje: ');
  const partes = [
    { titulo: textos.ayuda.comoSeHace, temas: ficha.temas.filter((t) => t.accion) },
    { titulo: textos.ayuda.laPantalla, temas: ficha.temas.filter((t) => !t.accion && !mensaje(t)) },
    { titulo: textos.ayuda.mensajes, temas: ficha.temas.filter(mensaje) },
  ].filter((p) => p.temas.length > 0);
  return (
    <div className="flex flex-col gap-6">
      <section className="hoja flex max-w-5xl flex-col gap-4 p-5">
        {ficha.para ? (
          <div>
            <h2 className="font-semibold">{textos.ayuda.paraQue}</h2>
            <p className="[overflow-wrap:anywhere]"><TextoManual texto={ficha.para.charAt(0).toUpperCase() + ficha.para.slice(1)} /></p>
          </div>
        ) : null}
        {ficha.llega ? (
          <div>
            <h2 className="font-semibold">{textos.ayuda.comoLlegar}</h2>
            <p className="[overflow-wrap:anywhere]"><TextoManual texto={ficha.llega.charAt(0).toUpperCase() + ficha.llega.slice(1)} /></p>
          </div>
        ) : null}
        <nav aria-label={textos.ayuda.enEstaPagina}>
          <h2 className="font-semibold">{textos.ayuda.enEstaPagina}</h2>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {partes.filter((p) => p.titulo !== textos.ayuda.mensajes).flatMap((p) => p.temas).map((t) => (
              <li key={t.id} className="min-w-0">
                <a href={`#${t.id}`} className="flex min-h-11 items-center text-marca underline underline-offset-4 [overflow-wrap:anywhere]">{t.titulo}</a>
              </li>
            ))}
          </ul>
        </nav>
      </section>
      {partes.map((p) => (
        <section key={p.titulo} aria-label={p.titulo} className="flex max-w-5xl flex-col gap-3">
          <h2 className="text-lg font-semibold">{p.titulo}</h2>
          {p.temas.map((t) => (
            <article key={t.id} id={t.id} className="hoja flex scroll-mt-32 flex-col gap-3 p-5">
              <h3 className="font-semibold [overflow-wrap:anywhere]">{t.titulo.replace(/^Mensaje: /, '')}</h3>
              <BloquesManual bloques={t.bloques} />
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}
