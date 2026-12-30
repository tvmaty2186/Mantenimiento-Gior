import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FiltroPeriodo } from '@/componentes/indicadores/FiltroPeriodo';
import { SubmenuTecnicos } from '@/componentes/indicadores/Submenu';
import { TablaIndicadoresTecnicos } from '@/componentes/indicadores/TablasIndicadores';
import { indicadoresTecnicos } from '@/lib/indicadores';
import { leerPeriodo } from '@/lib/periodo';
import { ordenesDeHoyYPeriodo } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Indicadores de técnicos' };

const CLAVE = 'tabla:indicadores_tecnicos';

/** Indicadores de cada técnico (ADR 117): lo que tiene hoy y lo que hizo en el período. */
export default async function PaginaIndicadoresTecnicos({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const { empresa, permisos } = await contexto();
  const veTecnicos = puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar');
  if (!empresa || !veTecnicos || !puede(permisos, 'reportes.ver')) notFound();
  const periodo = leerPeriodo(await searchParams);
  const repo = await repositorio();
  const [tecnicos, ordenes, preferencias, trabajo, ultimas] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    puede(permisos, 'ordenes.ver') ? ordenesDeHoyYPeriodo(repo, empresa.id, periodo) : Promise.resolve([]),
    repo.preferencia(CLAVE, empresa.id),
    puede(permisos, 'ordenes.ver') && !periodo.invertidas ? repo.trabajoDeOrdenes(empresa.id, periodo.desdeIso, periodo.hastaIso) : Promise.resolve({}),
    puede(permisos, 'ordenes.ver') ? repo.ultimasTerminadas(empresa.id) : Promise.resolve({}),
  ]);
  const filas = indicadoresTecnicos(
    tecnicos.map((t) => ({ id: t.id, nombre: t.nombre })),
    ordenes,
    periodo.desdeIso,
    periodo.hastaIso,
    Date.now(),
    trabajo,
    ultimas,
  ).sort((a, b) => b.ahora.abiertas - a.ahora.abiertas || a.tecnico.localeCompare(b.tecnico, 'es'));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.indicadoresTecnicos} ayuda={textos.ayudas.indicadoresTecnicos} />
      <SubmenuTecnicos activo="indicadores" permisos={permisos} />
      <FiltroPeriodo ruta="/admin/tecnicos/indicadores" periodo={periodo} />
      {filas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinTecnicosEmpresa}</Alerta>
      ) : (
        <TablaIndicadoresTecnicos
          filas={filas}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clave={CLAVE}
          consulta={`desde=${periodo.desde}&hasta=${periodo.hasta}`}
        />
      )}
    </div>
  );
}
