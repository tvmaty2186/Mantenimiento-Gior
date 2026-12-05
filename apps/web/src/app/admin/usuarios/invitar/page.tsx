import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioUsuario } from '../FormularioUsuario';

export const metadata: Metadata = { title: 'Invitar a una persona' };

export default async function PaginaInvitar() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.invitar')) notFound();
  const repo = await repositorio();
  const [roles, locales] = await Promise.all([repo.rolesAsignables(empresa.id), repo.locales(empresa.id)]);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/usuarios" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.invitarPersona} ayuda={textos.ayudas.usuarios} />
      <section className="hoja p-5">
        <FormularioUsuario modo="invitar" roles={roles} locales={locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }))} />
      </section>
    </div>
  );
}
