import type { Metadata } from 'next';
import { History, Megaphone } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { TarjetaPedido } from '../TarjetaPedido';
import { datosPortal, pedidosDelLocal } from '../portal';

export const metadata: Metadata = { title: 'Pedidos' };

/** Terminados que se muestran abajo de los abiertos; el resto, en Terminados (con buscador). */
const TERMINADOS_EN_PEDIDOS = 3;

/**
 * Pedidos del local (ADR 128): pestañas Abiertos y Para firmar, el botón para reportar uno nuevo y los últimos
 * terminados con Ver todos. Cada tarjeta dice quién va y cuándo (ADR 181).
 */
export default async function PaginaPedidos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { empresa, permisos, repo, local, variosLocales } = await datosPortal();
  const q = await searchParams;
  const pedidos = await pedidosDelLocal(repo, empresa.id, local?.id ?? null);
  const verFirmar = q.ver === 'firmar' && pedidos.paraFirmar.length > 0;
  const lista = verFirmar ? pedidos.paraFirmar : pedidos.abiertos;
  const puedeReportar = puede(permisos, 'tickets.crear', 'locales_asignados');

  return (
    <>
      <h1 className="text-2xl font-bold">{textos.portal.pedidos}</h1>
      {variosLocales && local ? <p className="-mt-4 text-texto-2">{local.nombre}</p> : null}
      {puedeReportar ? (
        <BotonEnlace href="/local/nuevo" tamano="grande" className="w-full" icono={<Megaphone className="size-5" />}>
          {textos.botones.reportarProblema}
        </BotonEnlace>
      ) : null}

      <nav aria-label={textos.portal.pedidos} className="flex flex-wrap gap-2">
        <BotonEnlace href="/local/pedidos" variante={verFirmar ? 'secundario' : 'principal'} actual={!verFirmar}>
          {`${textos.portal.abiertos} (${pedidos.abiertos.length})`}
        </BotonEnlace>
        {pedidos.paraFirmar.length > 0 ? (
          <BotonEnlace href="/local/pedidos?ver=firmar" variante={verFirmar ? 'principal' : 'secundario'} actual={verFirmar}>
            {`${textos.titulos.paraFirmar} (${pedidos.paraFirmar.length})`}
          </BotonEnlace>
        ) : null}
      </nav>

      <section aria-label={verFirmar ? textos.titulos.paraFirmar : textos.portal.abiertos} className="flex flex-col gap-3">
        {verFirmar ? <Alerta tono="alerta">{textos.portal.firmarUnoAviso}</Alerta> : null}
        {lista.length === 0 ? <p className="text-texto-2">{textos.portal.sinAbiertos}</p> : null}
        <ul className="flex flex-col gap-3">
          {lista.map((p) => (
            <TarjetaPedido key={p.ticket.id} pedido={p} ancla={verFirmar ? '#conformidad' : ''} />
          ))}
        </ul>
      </section>

      {pedidos.terminados.length > 0 ? (
        <section aria-labelledby="terminados" className="flex flex-col gap-3">
          <h2 id="terminados" className="text-xl font-semibold">{`${textos.titulos.terminados} (${pedidos.terminados.length})`}</h2>
          <ul className="flex flex-col gap-3">
            {pedidos.terminados.slice(0, TERMINADOS_EN_PEDIDOS).map((p) => (
              <TarjetaPedido key={p.ticket.id} pedido={p} />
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
