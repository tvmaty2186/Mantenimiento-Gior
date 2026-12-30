import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BarChart3 } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FiltroPeriodo } from '@/componentes/indicadores/FiltroPeriodo';
import { SubmenuTablero } from '@/componentes/indicadores/Submenu';
import { TablaIndicadoresLocales } from '@/componentes/indicadores/TablasIndicadores';
import { indicadoresLocales } from '@/lib/indicadores';
import { leerPeriodo } from '@/lib/periodo';
import { ordenesDeHoyYPeriodo, ticketsDeHoyYPeriodo } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Tablero por local' };

const CLAVE = 'tabla:tablero_locales';

/** Tablero por local (ADR 117): los indicadores de cada local, de hoy y del período. */
export default async function PaginaTableroLocales({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'reportes.ver')) notFound();
  const periodo = leerPeriodo(await searchParams);
  const repo = await repositorio();
  const [locales, ordenes, tickets, equipos, preferencias, recorridas] = await Promise.all([
    repo.locales(empresa.id),
    puede(permisos, 'ordenes.ver') ? ordenesDeHoyYPeriodo(repo, empresa.id, periodo) : Promise.resolve([]),
    puede(permisos, 'tickets.ver') ? ticketsDeHoyYPeriodo(repo, empresa.id, periodo) : Promise.resolve([]),
    puede(permisos, 'equipos.ver') ? repo.equipos(empresa.id) : Promise.resolve([]),
    repo.preferencia(CLAVE, empresa.id),
    puede(permisos, 'ordenes.ver') ? repo.ultimasRecorridas(empresa.id) : Promise.resolve({}),
  ]);
  const filas = indicadoresLocales(
    locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre })),
    ordenes,
    tickets,
    equipos,
    periodo.desdeIso,
    periodo.hastaIso,
    Date.now(),
    recorridas,
  ).sort((a, b) => {
    // Primero los que tienen problemas hoy (ADR 158): vencidas, equipos sin andar y después lo abierto.
    const problemas = b.ahora.vencidas + b.ahora.equiposFuera - (a.ahora.vencidas + a.ahora.equiposFuera);
    return problemas || b.ahora.abiertas - a.ahora.abiertas || a.local.localeCompare(b.local, 'es');
  });
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.tableroPorLocal}
        ayuda={textos.ayudas.tableroPorLocal}
        acciones={
          <BotonEnlace href="/admin/reportes" variante="secundario" icono={<BarChart3 className="size-5" />}>
            {textos.botones.reportes}
          </BotonEnlace>
        }
      />
      <SubmenuTablero activo="locales" />
      <FiltroPeriodo ruta="/admin/tablero/locales" periodo={periodo} />
      {filas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocalesTablero}</Alerta>
      ) : (
        <TablaIndicadoresLocales
          filas={filas}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clave={CLAVE}
          consulta={`desde=${periodo.desde}&hasta=${periodo.hasta}`}
        />
      )}
    </div>
  );
}
