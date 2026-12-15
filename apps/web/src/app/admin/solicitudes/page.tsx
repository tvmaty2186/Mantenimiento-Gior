import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PackagePlus, Settings2 } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaSolicitudes } from './TablaSolicitudes';

export const metadata: Metadata = { title: 'Solicitudes' };

const CLAVE_PREFERENCIAS = 'tabla:solicitudes';

/** Pedidos de ropa, EPP, herramientas, repuestos, insumos y compras (ADR 035). */
export default async function PaginaSolicitudes() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'solicitudes.ver') || puede(permisos, 'solicitudes.crear'))) notFound();
  const repo = await repositorio();
  const [solicitudes, preferencias] = await Promise.all([repo.solicitudes(empresa.id), repo.preferencia(CLAVE_PREFERENCIAS, empresa.id)]);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.solicitudes}
        ayuda={textos.ayudas.solicitudes}
        acciones={
          <div className="flex flex-wrap gap-3">
            {puede(permisos, 'configuracion.administrar') ? (
              <BotonEnlace href="/admin/solicitudes/configuracion" variante="secundario" icono={<Settings2 className="size-5" />}>
                {textos.botones.tiposYAreas}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'solicitudes.crear') ? (
              <BotonEnlace href="/admin/solicitudes/nueva" icono={<PackagePlus className="size-5" />}>
                {textos.botones.nuevaSolicitud}
              </BotonEnlace>
            ) : null}
          </div>
        }
      />
      {solicitudes.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinSolicitudes}</p>
      ) : (
        <TablaSolicitudes solicitudes={solicitudes} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
