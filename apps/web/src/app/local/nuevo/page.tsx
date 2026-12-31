import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { TERMINADOS, datosPortal } from '../portal';
import { NuevoProblema } from './NuevoProblema';

export const metadata: Metadata = { title: 'Reportar un problema' };

/** Reportar un problema en una sola pantalla, con el local elegido (ADR 131 y 135). Si vino del QR del equipo, el equipo ya está elegido. */
export default async function PaginaNuevoProblema({ searchParams }: { searchParams: Promise<{ equipo?: string }> }) {
  const q = await searchParams;
  const { empresa, permisos, sesion, repo, locales: activos, local } = await datosPortal();
  const { modo } = await contexto();
  if (!puede(permisos, 'tickets.crear', 'locales_asignados')) notFound();
  const [equipos, areas, legajo, tickets] = await Promise.all([
    repo.equipos(empresa.id),
    repo.areas(empresa.id),
    repo.legajo(empresa.id, sesion.usuarioId).catch(() => null),
    local ? repo.tickets(empresa.id, { localId: local.id }).catch(() => []) : Promise.resolve([]),
  ]);
  // Si el equipo ya tiene un pedido abierto, el formulario lo avisa para no repetirlo (ADR 199).
  const abiertos = tickets
    .filter((t) => t.equipoId && !TERMINADOS.includes(t.estado))
    .map((t) => ({ id: t.id, titulo: t.titulo, equipoId: t.equipoId! }));
  const ids = new Set(activos.map((l) => l.id));
  const lista = equipos.filter((e) => e.activo && ids.has(e.localId)).map((e) => ({ id: e.id, nombre: e.nombre, localId: e.localId, areaId: e.areaId }));
  return (
    <>
      <h1 className="text-2xl font-bold">{textos.botones.reportarProblema}</h1>
      {activos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocalesTicket}</Alerta>
      ) : (
        <NuevoProblema
          locales={activos.map((l) => ({ id: l.id, nombre: l.nombre }))}
          equipos={lista}
          areas={areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }))}
          contactoInicial={{ nombre: sesion.nombre, telefono: legajo?.telefono ?? '' }}
          equipoInicial={lista.find((e) => e.id === q.equipo)?.id ?? ''}
          localInicial={local?.id ?? ''}
          abiertos={abiertos}
          demo={modo === 'demo'}
        />
      )}
    </>
  );
}
