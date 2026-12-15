import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioTicket } from '../FormularioTicket';

export const metadata: Metadata = { title: 'Nuevo ticket' };

export default async function PaginaNuevoTicket({
  searchParams,
}: {
  searchParams: Promise<{ local?: string; equipo?: string; equipoNuevo?: string; borrador?: string }>;
}) {
  const q = await searchParams;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.crear', 'locales_asignados')) notFound();
  const repo = await repositorio();
  const [locales, equipos, areas] = await Promise.all([repo.locales(empresa.id), repo.equipos(empresa.id), repo.areas(empresa.id)]);
  const activos = locales.filter((l) => l.activo);
  const equipo = equipos.find((e) => e.id === (q.equipoNuevo || q.equipo));
  return (
    <div className="flex w-full flex-col gap-6">
      <p>
        <Link href="/admin/tickets" className="text-marca underline underline-offset-4">
          {textos.titulos.tickets}
        </Link>
      </p>
      <Encabezado titulo={textos.titulos.nuevoTicket} ayuda={textos.ayudas.nuevoTicket} />
      {q.equipoNuevo ? <Alerta tono="exito">{textos.mensajes.equipoElegido}</Alerta> : null}
      {activos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocalesTicket}</Alerta>
      ) : (
        <section className="hoja p-5">
          <FormularioTicket
            locales={activos.map((l) => ({ id: l.id, nombre: l.nombre }))}
            equipos={equipos.filter((e) => e.activo).map((e) => ({ id: e.id, nombre: e.nombre, localId: e.localId }))}
            areas={areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }))}
            localInicial={equipo?.localId ?? q.local ?? ''}
            equipoInicial={equipo?.id ?? ''}
            restaurar={q.borrador === '1'}
            puedeCrearEquipo={puede(permisos, 'equipos.crear')}
            puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
          />
        </section>
      )}
    </div>
  );
}
