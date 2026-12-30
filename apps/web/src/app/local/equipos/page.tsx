import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/componentes/Enlace';
import { ChevronRight, Search } from 'lucide-react';
import { puede } from '@gior/shared';
import { Boton, Campo, Entrada, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { EstadoEquipoPortal } from './EstadoEquipoPortal';
import { coincideBusqueda } from '@/lib/portal';
import { datosPortal } from '../portal';
import { TICKETS_VIVOS } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Mis equipos' };

const CON_PROBLEMAS = ['con_falla', 'fuera_de_servicio'];

/**
 * Equipos del local (ADR 128): los que tienen problemas primero, con buscador y el filtro Con problemas.
 * Cada uno abre su ficha con sus pedidos y el botón para reportar un problema de ese equipo.
 */
export default async function PaginaEquipos({ searchParams }: { searchParams: Promise<{ q?: string; ver?: string }> }) {
  const { empresa, permisos, repo, local, variosLocales } = await datosPortal();
  if (!puede(permisos, 'equipos.ver')) notFound();
  const q = await searchParams;
  const busqueda = (q.q ?? '').slice(0, 80);
  const soloProblemas = q.ver === 'problemas';
  const equipos = local ? (await repo.equipos(empresa.id, local.id)).filter((e) => e.activo && e.estado !== 'de_baja') : [];
  // Un pedido abierto del equipo manda sobre el estado de su ficha (ADR 181): no puede decir "Operativo".
  const conPedido = new Set(
    local ? (await repo.tickets(empresa.id, { localId: local.id, estados: TICKETS_VIVOS })).filter((t) => t.equipoId).map((t) => t.equipoId!) : [],
  );
  const tieneProblema = (e: (typeof equipos)[number]) => CON_PROBLEMAS.includes(e.estado) || conPedido.has(e.id);
  const problemas = equipos.filter(tieneProblema).length;
  const lista = equipos
    .filter((e) => !soloProblemas || tieneProblema(e))
    .filter((e) => coincideBusqueda([e.nombre, e.codigo, e.tipo, e.marca, e.modelo, e.ubicacionInterna, e.areaNombre], busqueda))
    .sort((a, b) => Number(tieneProblema(b)) - Number(tieneProblema(a)) || a.nombre.localeCompare(b.nombre, 'es'));
  const enlace = (ver: string | null) => `/local/equipos?${new URLSearchParams({ ...(busqueda ? { q: busqueda } : {}), ...(ver ? { ver } : {}) })}`;

  return (
    <>
      <h1 className="text-2xl font-bold">{`${textos.portal.equipos} (${equipos.length})`}</h1>
      {variosLocales && local ? <p className="-mt-4 text-texto-2">{local.nombre}</p> : null}
      {equipos.length === 0 ? (
        <p className="text-texto-2">{textos.portal.sinEquipos}</p>
      ) : (
        <>
          <form method="get" action="/local/equipos" role="search" className="flex flex-wrap items-end gap-3">
            {soloProblemas ? <input type="hidden" name="ver" value="problemas" /> : null}
            <div className="min-w-0 flex-1">
              <Campo etiqueta={textos.portal.buscarEquipo}>
                <Entrada name="q" type="search" defaultValue={busqueda} maxLength={80} autoComplete="off" />
              </Campo>
            </div>
            <Boton type="submit" variante="secundario" icono={<Search className="size-5" />}>
              {textos.etiquetas.buscar}
            </Boton>
          </form>
          <nav aria-label={textos.portal.equipos} className="flex flex-wrap gap-2">
            <BotonEnlace href={enlace(null)} variante={soloProblemas ? 'secundario' : 'principal'} actual={!soloProblemas}>
              {`${textos.portal.todos} (${equipos.length})`}
            </BotonEnlace>
            <BotonEnlace href={enlace('problemas')} variante={soloProblemas ? 'principal' : 'secundario'} actual={soloProblemas}>
              {`${textos.portal.conProblemas} (${problemas})`}
            </BotonEnlace>
          </nav>
          {lista.length === 0 ? <p className="text-texto-2">{textos.portal.sinEquiposBusqueda}</p> : null}
          <ul className="flex flex-col gap-3">
            {lista.map((e) => (
              <li key={e.id}>
                <Link href={`/local/equipos/${e.id}`} className="hoja flex items-center gap-3 p-4 hover:bg-superficie-2">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-semibold [overflow-wrap:anywhere]">{e.nombre}</span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-texto-2">
                      <EstadoEquipoPortal estado={e.estado} conPedido={conPedido.has(e.id)} />
                      {e.ubicacionInterna ? <span className="[overflow-wrap:anywhere]">{e.ubicacionInterna}</span> : null}
                      <span className="numeros text-xs">{e.codigo}</span>
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
