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
import { Submenu } from '@/componentes/indicadores/Submenu';
import type { EstadoTicket } from '@/lib/datos';

export const metadata: Metadata = { title: 'Tickets' };

const CLAVE_PREFERENCIAS = 'tabla:tickets';

/**
 * Vistas de la lista (ADR 183, auditoría de diseño hallazgos 1 y 8): antes "Tickets abiertos" del Tablero abría la lista
 * entera, con cerrados y rechazados mezclados. Ahora abre en Pendientes; lo urgente y lo más viejo primero.
 */
const VISTAS = {
  pendientes: { texto: textos.etiquetas.filtroPendientes, estados: ['abierto', 'en_revision'] },
  con_ot: { texto: textos.etiquetas.filtroConOt, estados: ['convertido_en_ot'] },
  terminados: { texto: textos.etiquetas.filtroTerminados, estados: ['resuelto', 'cerrado'] },
  descartados: { texto: textos.etiquetas.filtroDescartados, estados: ['rechazado', 'unido'] },
  todos: { texto: textos.etiquetas.filtroTodos, estados: null },
} satisfies Record<string, { texto: string; estados: EstadoTicket[] | null }>;
type Vista = keyof typeof VISTAS;
const URGENCIA = { urgente: 0, alta: 1, media: 2, baja: 3 } as Record<string, number>;
const vistaDe = (v: string | undefined): Vista => (v === 'abierto' ? 'pendientes' : v && v in VISTAS ? (v as Vista) : 'pendientes');

export default async function PaginaTickets({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const [todos, preferencias] = await Promise.all([repo.tickets(empresa.id), repo.preferencia(CLAVE_PREFERENCIAS, empresa.id)]);
  const vista = vistaDe((await searchParams).estado);
  const de = (v: Vista) => {
    const estados = VISTAS[v].estados as EstadoTicket[] | null;
    return estados ? todos.filter((t) => estados.includes(t.estado)) : todos;
  };
  const tickets = [...de(vista)].sort(
    (a, b) => (vista === 'pendientes' ? (URGENCIA[a.urgencia] ?? 9) - (URGENCIA[b.urgencia] ?? 9) || a.creadoEn.localeCompare(b.creadoEn) : b.numero - a.numero),
  );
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
      {todos.length > 0 ? (
        <Submenu
          etiqueta={textos.titulos.tickets}
          items={(Object.keys(VISTAS) as Vista[]).map((v) => {
            const n = v === 'todos' ? 0 : de(v).length;
            return { href: `/admin/tickets?estado=${v}`, texto: n > 0 ? `${VISTAS[v].texto} (${n})` : VISTAS[v].texto, activo: v === vista };
          })}
        />
      ) : null}
      {tickets.length === 0 ? (
        <Alerta tono="info">{todos.length === 0 ? textos.mensajes.sinTickets : textos.mensajes.sinResultados}</Alerta>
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
