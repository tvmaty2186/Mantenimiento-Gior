import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarDays, CopyPlus, Plus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonExportar } from '@/componentes/BotonExportar';
import { GenerarAhora } from './GenerarAhora';
import { TablaPlanes } from './TablaPlanes';
import { Suspense } from 'react';
import { AvisoEliminado } from '@/componentes/eliminar/AvisoEliminado';

export const metadata: Metadata = { title: 'Planes preventivos' };

const CLAVE_PREFERENCIAS = 'tabla:planes';

const textoGeneradas = (n: number) =>
  n === 0 ? textos.mensajes.sinOtNuevas : n === 1 ? 'Se creó 1 OT preventiva.' : `Se crearon ${n} OT preventivas.`;

export default async function PaginaPlanes({ searchParams }: { searchParams: Promise<{ generadas?: string; creados?: string }> }) {
  const { empresa, permisos } = await contexto();
  const administra = puede(permisos, 'planes.administrar');
  if (!empresa || !(administra || puede(permisos, 'planes.ver'))) notFound();
  const { generadas, creados } = await searchParams;
  const repo = await repositorio();
  const [planes, preferencias] = await Promise.all([repo.planes(empresa.id), repo.preferencia(CLAVE_PREFERENCIAS, empresa.id)]);
  const n = generadas === undefined ? null : Number(generadas);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.planes}
        ayuda={textos.ayudas.planes}
        acciones={
          administra ? (
            <BotonEnlace href="/admin/planes/nuevo" icono={<Plus className="size-5" />}>
              {textos.botones.nuevoPlan}
            </BotonEnlace>
          ) : null
        }
        // En el celular, lo demás va en "Más ▾" (ADR 187).
        mas={
          <>
            {administra ? (
              <>
                <BotonEnlace href="/admin/planes/varios" variante="secundario" icono={<CopyPlus className="size-5" />}>
                  {textos.botones.nuevoPlanVarios}
                </BotonEnlace>
                <GenerarAhora />
              </>
            ) : null}
            <BotonEnlace href="/admin/planes/calendario" variante="secundario" icono={<CalendarDays className="size-5" />}>
              {textos.botones.calendarioAnual}
            </BotonEnlace>
            <BotonExportar que="planes" permisos={permisos} />
          </>
        }
      />
      <Suspense fallback={null}>
        <AvisoEliminado />
      </Suspense>
      {creados && /^\d+$/.test(creados) ? (
        <Alerta tono="exito">
          {textos.mensajes.planesCreados} {Number(creados)}
        </Alerta>
      ) : null}
      {n !== null && Number.isInteger(n) ? <Alerta tono={n > 0 ? 'exito' : 'info'}>{textoGeneradas(n)}</Alerta> : null}
      {planes.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinPlanes}</Alerta>
      ) : (
        <TablaPlanes
          planes={planes}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
