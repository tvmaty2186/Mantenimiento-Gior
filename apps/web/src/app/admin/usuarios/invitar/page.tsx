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
  const puedeTecnicos = puede(permisos, 'tecnicos.administrar');
  const [roles, locales, sectores, conPermisos, areas] = await Promise.all([
    repo.rolesAsignables(empresa.id),
    repo.locales(empresa.id),
    repo.sectoresLegajo(empresa.id),
    repo.roles(empresa.id),
    puedeTecnicos ? repo.areas(empresa.id) : Promise.resolve([]),
  ]);
  // Rol de técnico (ADR 184): el que ejecuta órdenes y no administra roles, como en la base (privado.es_tecnico).
  // Si quien invita no ve los permisos de los roles, se reconoce por el nombre.
  const rolesTecnico = roles
    .filter((r) => {
      const p = conPermisos.find((x) => x.id === r.id)?.permisos;
      return p ? !!p['ordenes.ejecutar'] && !p['roles.administrar'] : /t[eé]cnic/i.test(r.nombre);
    })
    .map((r) => r.id);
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
          rolesTecnico={puedeTecnicos ? rolesTecnico : []}
          areas={areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }))}
          locales={locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }))}
          inicial={delLocal ? { rolId: rolEncargado?.id ?? '', locales: [delLocal.id] } : undefined}
        />
      </section>
    </div>
  );
}
