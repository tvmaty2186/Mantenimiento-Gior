import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Plus, QrCode } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonExportar } from '@/componentes/BotonExportar';
import { TablaEquipos } from './TablaEquipos';
import { Suspense } from 'react';
import { AvisoEliminado } from '@/componentes/eliminar/AvisoEliminado';

export const metadata: Metadata = { title: 'Equipos' };

const CLAVE_PREFERENCIAS = 'tabla:equipos';

export default async function PaginaEquipos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'equipos.ver')) notFound();
  const repo = await repositorio();
  const [equipos, preferencias] = await Promise.all([
    repo.equipos(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.equipos}
        acciones={
          puede(permisos, 'equipos.crear') ? (
            <BotonEnlace href="/admin/equipos/nuevo" icono={<Plus className="size-5" />}>
              {textos.botones.nuevoEquipo}
            </BotonEnlace>
          ) : null
        }
        // En el celular, lo demás va en "Más ▾" (ADR 187).
        mas={
          equipos.length > 0 || puede(permisos, 'reportes.exportar') ? (
            <>
              {equipos.length > 0 ? (
                <BotonEnlace href="/admin/equipos/etiquetas" variante="secundario" icono={<QrCode className="size-5" />}>
                  {textos.botones.imprimirEtiquetas}
                </BotonEnlace>
              ) : null}
              <BotonExportar que="equipos" permisos={permisos} />
            </>
          ) : null
        }
      />
      <Suspense fallback={null}>
        <AvisoEliminado />
      </Suspense>
      {equipos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinEquipos}</Alerta>
      ) : (
        <TablaEquipos
          equipos={equipos}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
