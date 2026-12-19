import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { datosPortal } from '../portal';
import { NuevoProblema } from './NuevoProblema';

export const metadata: Metadata = { title: 'Reportar un problema' };

/** Reportar un problema en una sola pantalla (ADR 068, ADR 131). Si vino del QR del equipo, el equipo ya está elegido. */
export default async function PaginaNuevoProblema({ searchParams }: { searchParams: Promise<{ equipo?: string }> }) {
  const q = await searchParams;
  const { empresa, permisos, repo, locales: activos, local } = await datosPortal();
  if (!puede(permisos, 'tickets.crear', 'locales_asignados')) notFound();
  const equipos = await repo.equipos(empresa.id);
  const ids = new Set(activos.map((l) => l.id));
  const lista = equipos.filter((e) => e.activo && ids.has(e.localId)).map((e) => ({ id: e.id, nombre: e.nombre, localId: e.localId }));
  return (
    <>
      <h1 className="text-2xl font-bold">{textos.botones.reportarProblema}</h1>
      {activos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocalesTicket}</Alerta>
      ) : (
        <NuevoProblema
          locales={activos.map((l) => ({ id: l.id, nombre: l.nombre }))}
          equipos={lista}
          equipoInicial={lista.find((e) => e.id === q.equipo)?.id ?? ''}
          localInicial={local?.id ?? ''}
        />
      )}
    </>
  );
}
