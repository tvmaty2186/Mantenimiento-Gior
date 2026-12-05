import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioMarca } from './FormularioMarca';

export const metadata: Metadata = { title: 'Marca' };

/** Nombre y logo del sistema. Solo el superadministrador (ADR 039). El dominio no se cambia desde acá. */
export default async function PaginaMarca({ searchParams }: { searchParams: Promise<{ guardada?: string }> }) {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const q = await searchParams;
  const marca = await (await repositorio()).marca();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.marca} ayuda={textos.ayudas.marca} />
      {q.guardada ? <Alerta tono="exito">{textos.mensajes.marcaGuardada}</Alerta> : null}
      <section aria-labelledby="actual" className="hoja flex flex-col gap-3 p-5">
        <h2 id="actual" className="text-xl font-semibold">{textos.etiquetas.logo}</h2>
        {marca.logoUrl ? (
          <div className="flex w-fit items-center gap-3 rounded-lg bg-marca px-4 py-3 text-lg font-bold text-sobre-marca">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo subido por el superadministrador */}
            <img src={marca.logoUrl} alt={`${textos.etiquetas.logo}: ${marca.nombre}`} className="h-10 w-auto max-w-48 object-contain" />
            <span>{marca.nombre}</span>
          </div>
        ) : (
          <p className="text-texto-2">{textos.estados.sinLogo}</p>
        )}
      </section>
      <section aria-label={textos.titulos.marca} className="hoja flex flex-col gap-4 p-5">
        <FormularioMarca key={marca.version} nombre={marca.nombre} version={marca.version} conLogo={!!marca.logoUrl} />
      </section>
    </div>
  );
}
