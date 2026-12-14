import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioInvitar } from '../FormularioInvitar';

export const metadata: Metadata = { title: 'Invitar a una persona' };

export default async function PaginaInvitar({ searchParams }: { searchParams: Promise<{ local?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.invitar')) notFound();
  const repo = await repositorio();
  const [roles, locales, sectores] = await Promise.all([repo.rolesAsignables(empresa.id), repo.locales(empresa.id), repo.sectoresLegajo(empresa.id)]);
  // Desde la ficha del local ("Sumar encargado"): rol de encargado y ese local ya elegidos.
  const { local } = await searchParams;
  const delLocal = local ? locales.find((l) => l.id === local && l.activo) : undefined;
  const rolEncargado = delLocal ? roles.find((r) => r.usaLocales && /encargad/i.test(r.nombre)) : undefined;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.invitarPersona} ayuda={textos.ayudas.legajo} />
      <section className="hoja p-5">
        <FormularioInvitar
          sectores={sectores}
          roles={roles}
          locales={locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }))}
          inicial={delLocal ? { rolId: rolEncargado?.id ?? '', locales: [delLocal.id] } : undefined}
        />
      </section>
    </div>
  );
}
