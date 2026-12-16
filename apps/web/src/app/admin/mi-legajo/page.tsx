import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioLegajo } from '@/componentes/legajo/FormularioLegajo';
import { FormularioContrasena } from './FormularioContrasena';

export const metadata: Metadata = { title: 'Mi legajo' };

/** Mi legajo (ADR 093): la persona ve y completa sus datos. Llega acá al aceptar la invitación. */
export default async function PaginaMiLegajo({ searchParams }: { searchParams: Promise<{ guardado?: string; bienvenida?: string }> }) {
  const q = await searchParams;
  const { empresa, sesion } = await contexto();
  if (!empresa) notFound();
  const repo = await repositorio();
  const [legajo, sectores] = await Promise.all([repo.legajo(empresa.id, sesion.usuarioId), repo.sectoresLegajo(empresa.id)]);
  if (!legajo) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.miLegajo} ayuda={textos.ayudas.miLegajo} />
      {q.bienvenida ? <Alerta tono="info">{textos.mensajes.completaLegajo}</Alerta> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.legajoGuardado}</Alerta> : null}
      <section className="hoja p-5">
        <FormularioLegajo legajo={legajo} modo="propio" volver="/admin/mi-legajo" sectores={sectores} />
      </section>
      <section aria-labelledby="cambiar-contrasena" className="hoja flex flex-col gap-4 p-5">
        <h2 id="cambiar-contrasena" className="text-xl font-semibold">{textos.titulos.cambiarContrasena}</h2>
        <FormularioContrasena />
      </section>
    </div>
  );
}
