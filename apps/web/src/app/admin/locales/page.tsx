import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Plus, Tags } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaLocales } from './TablaLocales';

export const metadata: Metadata = { title: 'Locales' };

const CLAVE_PREFERENCIAS = 'tabla:locales';

export default async function PaginaLocales() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.ver')) notFound();
  const repo = await repositorio();
  const [locales, preferencias] = await Promise.all([
    repo.locales(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.locales}
        acciones={
          <>
            {/* Logos de las marcas (ADR 113). */}
            <BotonEnlace href="/admin/locales/marcas" variante="secundario" icono={<Tags className="size-5" />}>
              {textos.botones.marcas}
            </BotonEnlace>
            {puede(permisos, 'locales.crear', 'empresa') ? (
              <BotonEnlace href="/admin/locales/nuevo" icono={<Plus className="size-5" />}>
                {textos.botones.nuevoLocal}
              </BotonEnlace>
            ) : null}
          </>
        }
      />
      {locales.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocales}</Alerta>
      ) : (
        <TablaLocales
          locales={locales}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
