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
import { FiltroPeriodo } from '@/componentes/indicadores/FiltroPeriodo';
import { leerPeriodo } from '@/lib/periodo';
import { juntar } from '@/lib/pedir';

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
/** Lo que ya terminó se pide por fechas (ADR 186): sin elegir, los últimos 90 días. */
const DIAS_TERMINADOS = 90;
const VIVOS: readonly EstadoTicket[] = [...VISTAS.pendientes.estados, ...VISTAS.con_ot.estados];
const URGENCIA = { urgente: 0, alta: 1, media: 2, baja: 3 } as Record<string, number>;
const vistaDe = (v: string | undefined): Vista => (v === 'abierto' ? 'pendientes' : v && v in VISTAS ? (v as Vista) : 'pendientes');

/** De quién son (ADR 202): los que piden los locales y los problemas que encuentran los técnicos, en la misma lista. */
const TIPOS = { todos: textos.problemas.tipoTodos, local: textos.problemas.tipoLocales, tecnico: textos.problemas.tipoTecnicos } as const;
type Tipo = keyof typeof TIPOS;

export default async function PaginaTickets({ searchParams }: { searchParams: Promise<{ estado?: string; tipo?: string; desde?: string; hasta?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const q = await searchParams;
  const vista = vistaDe(q.estado);
  const tipo: Tipo = q.tipo === 'local' || q.tipo === 'tecnico' ? q.tipo : 'todos';
  const ruta = (v: Vista, t: Tipo) => `/admin/tickets?estado=${v}${t === 'todos' ? '' : `&tipo=${t}`}`;
  const conHistoria = vista !== 'pendientes' && vista !== 'con_ot';
  const periodo = leerPeriodo(q, DIAS_TERMINADOS);
  const [vivos, historia, preferencias] = await Promise.all([
    repo.tickets(empresa.id, { estados: VIVOS }),
    conHistoria ? repo.tickets(empresa.id, { creadosDesde: periodo.desdeIso, creadosHasta: periodo.hastaIso }) : Promise.resolve([]),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const todos = juntar(vivos, historia);
  const de = (v: Vista) => {
    const estados = VISTAS[v].estados as EstadoTicket[] | null;
    return todos.filter((x) => (!estados || estados.includes(x.estado)) && (tipo === 'todos' || x.tipo === tipo));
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
      <Submenu
          etiqueta={textos.titulos.tickets}
          items={(Object.keys(VISTAS) as Vista[]).map((v) => {
            const n = v === 'pendientes' || v === 'con_ot' ? de(v).length : 0;
            return { href: ruta(v, tipo), texto: n > 0 ? `${VISTAS[v].texto} (${n})` : VISTAS[v].texto, activo: v === vista };
          })}
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <span className="text-sm font-semibold text-texto-2">{textos.problemas.origen}</span>
        <Submenu
          etiqueta={textos.problemas.origen}
          items={(Object.keys(TIPOS) as Tipo[]).map((t) => ({ href: ruta(vista, t), texto: TIPOS[t], activo: t === tipo }))}
        />
      </div>
      {conHistoria ? <FiltroPeriodo ruta="/admin/tickets" periodo={periodo} boton={textos.botones.verEsasFechas} ayuda={textos.mensajes.cerradosPorFecha} fijos={{ estado: vista, ...(tipo === 'todos' ? {} : { tipo }) }} /> : null}
      {tickets.length === 0 ? (
        <Alerta tono="info">{vista === 'pendientes' ? textos.mensajes.sinPendientesTicket : textos.mensajes.sinResultados}</Alerta>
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
