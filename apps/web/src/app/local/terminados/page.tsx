import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { puede } from '@gior/shared';
import { Boton, Campo, Entrada, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { codigoTicket } from '@/componentes/estados';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { TERMINADOS_POR_PAGINA, coincideBusqueda } from '@/lib/portal';
import { TarjetaPedido } from '../TarjetaPedido';

export const metadata: Metadata = { title: 'Terminados' };

const TERMINADOS = ['cerrado', 'rechazado', 'unido'];

/** Todos los pedidos terminados del encargado, con buscador y de a 20 (ADR 125). */
export default async function PaginaTerminados({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const q = await searchParams;
  const busqueda = (q.q ?? '').slice(0, 80);
  const repo = await repositorio();
  const [tickets, locales] = await Promise.all([repo.tickets(empresa.id), repo.locales(empresa.id)]);
  const variosLocales = locales.filter((l) => l.activo).length > 1;
  const terminados = tickets
    .filter((t) => TERMINADOS.includes(t.estado))
    .filter((t) => coincideBusqueda([t.titulo, codigoTicket(t.numero), t.localNombre, t.equipoNombre, t.descripcion], busqueda))
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  const paginas = Math.max(1, Math.ceil(terminados.length / TERMINADOS_POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(q.pagina ?? '1', 10) || 1));
  const visibles = terminados.slice((pagina - 1) * TERMINADOS_POR_PAGINA, pagina * TERMINADOS_POR_PAGINA);
  const enlace = (p: number) => `/local/terminados?${new URLSearchParams({ ...(busqueda ? { q: busqueda } : {}), pagina: String(p) })}`;

  return (
    <>
      <h1 className="text-2xl font-bold">{`${textos.titulos.terminados} (${terminados.length})`}</h1>
      <form method="get" action="/local/terminados" role="search" className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Campo etiqueta={textos.etiquetas.buscar}>
            <Entrada name="q" type="search" defaultValue={busqueda} maxLength={80} autoComplete="off" />
          </Campo>
        </div>
        <Boton type="submit" variante="secundario" icono={<Search className="size-5" />}>
          {textos.etiquetas.buscar}
        </Boton>
      </form>
      {visibles.length === 0 ? (
        <p className="text-texto-2">{busqueda ? textos.mensajes.sinTerminadosBusqueda : textos.mensajes.sinTerminados}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibles.map((t) => (
            <TarjetaPedido key={t.id} ticket={t} variosLocales={variosLocales} />
          ))}
        </ul>
      )}
      {paginas > 1 ? (
        <nav aria-label={textos.titulos.terminados} className="flex flex-wrap items-center justify-between gap-3">
          {pagina > 1 ? (
            <BotonEnlace href={enlace(pagina - 1)} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.anterior}
            </BotonEnlace>
          ) : (
            <span />
          )}
          <span className="numeros text-texto-2">{`${pagina} / ${paginas}`}</span>
          {pagina < paginas ? (
            <BotonEnlace href={enlace(pagina + 1)} variante="secundario" icono={<ChevronRight className="size-5" />}>
              {textos.botones.siguiente}
            </BotonEnlace>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
