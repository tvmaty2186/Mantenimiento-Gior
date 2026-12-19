import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { History, Megaphone } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { TarjetaPedido } from './TarjetaPedido';

export const metadata: Metadata = { title: 'Mi local' };

const TERMINADOS = ['cerrado', 'rechazado', 'unido'];
/** En el inicio, los últimos terminados; el resto en Terminados, con buscador (ADR 125). */
const TERMINADOS_EN_INICIO = 3;

/** Inicio del encargado (ADR 068): reportar un problema, lo que espera su firma y sus pedidos. */
export default async function PaginaLocal() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const [tickets, locales] = await Promise.all([repo.tickets(empresa.id), repo.locales(empresa.id)]);
  const variosLocales = locales.filter((l) => l.activo).length > 1;
  // Tickets con OT terminada que esperan la firma del local (una vez firmada, se puede volver a firmar desde el pedido).
  const conOt = tickets.filter((t) => t.otId && t.estado === 'convertido_en_ot');
  const [ots, firmas] = await Promise.all([
    Promise.all(conOt.map((t) => repo.otParaConformidad(empresa.id, t.otId!))),
    Promise.all(conOt.map((t) => repo.conformidades(empresa.id, t.otId!))),
  ]);
  const paraFirmar = conOt.filter((_, i) => ots[i]?.puedeFirmar && firmas[i]!.length === 0);
  const firmar = new Set(paraFirmar.map((t) => t.id));
  const activos = tickets.filter((t) => !firmar.has(t.id) && !TERMINADOS.includes(t.estado));
  const terminados = tickets.filter((t) => TERMINADOS.includes(t.estado)).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  const puedeReportar = puede(permisos, 'tickets.crear', 'locales_asignados');

  return (
    <>
      <h1 className="text-2xl font-bold">{textos.titulos.miLocal}</h1>
      {puedeReportar ? (
        <BotonEnlace href="/local/nuevo" tamano="grande" className="w-full" icono={<Megaphone className="size-5" />}>
          {textos.botones.reportarProblema}
        </BotonEnlace>
      ) : null}

      {paraFirmar.length > 0 ? (
        <section aria-labelledby="para-firmar" className="flex flex-col gap-3">
          <h2 id="para-firmar" className="text-xl font-semibold">{textos.titulos.paraFirmar}</h2>
          <p className="text-texto-2">{textos.mensajes.firmarTrabajo}</p>
          <ul className="flex flex-col gap-3">
            {paraFirmar.map((t) => (
              <TarjetaPedido key={t.id} ticket={t} variosLocales={variosLocales} />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="mis-pedidos" className="flex flex-col gap-3">
        <h2 id="mis-pedidos" className="text-xl font-semibold">{textos.titulos.misPedidos}</h2>
        {activos.length === 0 ? <p className="text-texto-2">{textos.mensajes.sinPedidosLocal}</p> : null}
        <ul className="flex flex-col gap-3">
          {activos.map((t) => (
            <TarjetaPedido key={t.id} ticket={t} variosLocales={variosLocales} />
          ))}
        </ul>
      </section>

      {terminados.length > 0 ? (
        <section aria-labelledby="terminados" className="flex flex-col gap-3">
          <h2 id="terminados" className="text-xl font-semibold">{`${textos.titulos.terminados} (${terminados.length})`}</h2>
          <ul className="flex flex-col gap-3">
            {terminados.slice(0, TERMINADOS_EN_INICIO).map((t) => (
              <TarjetaPedido key={t.id} ticket={t} variosLocales={variosLocales} />
            ))}
          </ul>
          <div>
            <BotonEnlace href="/local/terminados" variante="secundario" icono={<History className="size-5" />}>
              {textos.botones.verTodos}
            </BotonEnlace>
          </div>
        </section>
      ) : null}
    </>
  );
}
