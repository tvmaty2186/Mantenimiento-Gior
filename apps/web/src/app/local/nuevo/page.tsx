import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { NuevoProblema } from './NuevoProblema';

export const metadata: Metadata = { title: 'Reportar un problema' };

/** Reportar un problema en 2 pasos (ADR 068). Si vino del QR del equipo, el equipo ya está elegido. */
export default async function PaginaNuevoProblema({ searchParams }: { searchParams: Promise<{ equipo?: string }> }) {
  const q = await searchParams;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.crear', 'locales_asignados')) notFound();
  const repo = await repositorio();
  const [locales, equipos] = await Promise.all([repo.locales(empresa.id), repo.equipos(empresa.id)]);
  const activos = locales.filter((l) => l.activo);
  const ids = new Set(activos.map((l) => l.id));
  const lista = equipos.filter((e) => e.activo && ids.has(e.localId)).map((e) => ({ id: e.id, nombre: e.nombre, localId: e.localId }));
  return (
    <>
      <p>
        <Link href="/local" className="text-marca underline underline-offset-4">
          {textos.titulos.miLocal}
        </Link>
      </p>
      <h1 className="text-2xl font-bold">{textos.botones.reportarProblema}</h1>
      {activos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocalesTicket}</Alerta>
      ) : (
        <NuevoProblema
          locales={activos.map((l) => ({ id: l.id, nombre: l.nombre }))}
          equipos={lista}
          equipoInicial={lista.find((e) => e.id === q.equipo)?.id ?? ''}
        />
      )}
    </>
  );
}
