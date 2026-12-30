import type { Metadata } from 'next';
import { Check, Search } from 'lucide-react';
import { Boton, Campo, Entrada, textos } from '@gior/ui';
import { LogoMarcaLocal } from '@/componentes/LogoMarcaLocal';
import { coincideBusqueda } from '@/lib/portal';
import { datosPortal } from '../portal';

export const metadata: Metadata = { title: 'Elegir local' };

/** Cambiar el local que muestra el portal (ADR 128), para quien tiene varios (supervisores regionales). */
export default async function PaginaElegirLocal({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { locales, local } = await datosPortal();
  const q = await searchParams;
  const busqueda = (q.q ?? '').slice(0, 80);
  const lista = locales
    .filter((l) => coincideBusqueda([l.nombre, l.marca, l.localidad, l.direccion, l.codigo], busqueda))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  return (
    <>
      <h1 className="text-2xl font-bold">{textos.portal.elegirLocal}</h1>
      <form method="get" action="/local/elegir" role="search" className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Campo etiqueta={textos.portal.buscarLocal}>
            <Entrada name="q" type="search" defaultValue={busqueda} maxLength={80} autoComplete="off" />
          </Campo>
        </div>
        <Boton type="submit" variante="secundario" icono={<Search className="size-5" />}>
          {textos.etiquetas.buscar}
        </Boton>
      </form>
      {lista.length === 0 ? <p className="text-texto-2">{textos.portal.sinLocalesBusqueda}</p> : null}
      <ul className="flex flex-col gap-3">
        {lista.map((l) => (
          <li key={l.id}>
            {/* Enlace común: lo atiende una ruta que guarda la elección y vuelve al inicio. */}
            <a
              href={`/local/elegir/${l.id}`}
              aria-current={l.id === local?.id ? 'true' : undefined}
              className="hoja flex w-full items-center gap-3 p-4 hover:bg-superficie-2"
            >
              {/* Sin logo, sin iniciales: se leían como un error (ADR 181). La marca va escrita. */}
              {l.logoMarcaUrl ? <LogoMarcaLocal nombre={l.marca ?? l.nombre} url={l.logoMarcaUrl} /> : null}
              <span className="flex min-w-0 flex-1 flex-col">
                {l.marca ? <span className="text-sm text-texto-2 [overflow-wrap:anywhere]">{l.marca}</span> : null}
                <span className="font-semibold [overflow-wrap:anywhere]">{l.nombre}</span>
                {l.direccion ? <span className="text-sm text-texto-2 [overflow-wrap:anywhere]">{l.direccion}</span> : null}
              </span>
              {l.id === local?.id ? <Check aria-hidden="true" className="size-5 shrink-0 text-marca" /> : null}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
