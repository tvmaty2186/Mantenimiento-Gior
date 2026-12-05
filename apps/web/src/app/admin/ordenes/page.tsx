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
import { TablaOrdenes } from './TablaOrdenes';

export const metadata: Metadata = { title: 'Órdenes de trabajo' };

const CLAVE_PREFERENCIAS = 'tabla:ordenes';

export default async function PaginaOrdenes() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const repo = await repositorio();
  const [ordenes, preferencias] = await Promise.all([
    repo.ordenes(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.ordenes}
        ayuda={textos.ayudas.ordenes}
        acciones={
          <>
            {puede(permisos, 'ordenes.crear', 'locales_asignados') ? (
              <BotonEnlace href="/admin/ordenes/nueva" icono={<Plus className="size-5" />}>
                {textos.botones.nuevaOrden}
              </BotonEnlace>
            ) : null}
            <BotonExportar que="ordenes" permisos={permisos} />
          </>
        }
      />
      {ordenes.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinOrdenes}</Alerta>
      ) : (
        <TablaOrdenes
          ordenes={ordenes}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
