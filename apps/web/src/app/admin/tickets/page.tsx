import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Plus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonExportar } from '@/componentes/BotonExportar';
import { TablaTickets } from './TablaTickets';

export const metadata: Metadata = { title: 'Tickets' };

const CLAVE_PREFERENCIAS = 'tabla:tickets';

export default async function PaginaTickets() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const [tickets, preferencias] = await Promise.all([repo.tickets(empresa.id), repo.preferencia(CLAVE_PREFERENCIAS, empresa.id)]);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.tickets}
        ayuda={textos.ayudas.tickets}
        acciones={
          <>
            {puede(permisos, 'tickets.crear', 'locales_asignados') ? (
              <BotonEnlace href="/admin/tickets/nuevo" icono={<Plus className="size-5" />}>
                {textos.botones.nuevoTicket}
              </BotonEnlace>
            ) : null}
            <BotonExportar que="tickets" permisos={permisos} />
          </>
        }
      />
      {tickets.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinTickets}</Alerta>
      ) : (
        <TablaTickets
          tickets={tickets}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
