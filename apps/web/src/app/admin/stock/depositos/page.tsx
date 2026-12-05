import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TIPO_DEPOSITO } from '@/componentes/estados';
import { FormularioDeposito } from '../FormularioDeposito';

export const metadata: Metadata = { title: 'Depósitos' };

export default async function PaginaDepositos({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  const administra = puede(permisos, 'articulos.administrar');
  if (!empresa || !(administra || puede(permisos, 'stock.ver'))) notFound();
  const { guardado } = await searchParams;
  const repo = await repositorio();
  const [depositos, tecnicos] = await Promise.all([
    repo.depositos(empresa.id),
    administra ? repo.tecnicos(empresa.id) : Promise.resolve([]),
  ]);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/stock" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.depositos} ayuda={textos.ayudas.stock} />
      {guardado ? <Alerta tono="exito">{textos.mensajes.depositoGuardado}</Alerta> : null}
      <section aria-labelledby="lista-depositos" className="hoja flex flex-col gap-4 p-5">
        <h2 id="lista-depositos" className="text-xl font-semibold">{textos.titulos.depositos}</h2>
        {depositos.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinDepositos}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {depositos.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                {administra ? (
                  <Link
                    href={`/admin/stock/depositos/${d.id}`}
                    className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                  >
                    {d.nombre}
                  </Link>
                ) : (
                  <span className="font-semibold">{d.nombre}</span>
                )}
                <span className="text-texto-2">{TIPO_DEPOSITO[d.tipo]}</span>
                {d.tecnicoNombre ? <span className="text-texto-2">{d.tecnicoNombre}</span> : null}
                {d.activo ? null : <Insignia tono="neutro">{textos.estados.inactivo}</Insignia>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {administra ? (
        <section aria-labelledby="nuevo-deposito" className="hoja flex flex-col gap-4 p-5">
          <h2 id="nuevo-deposito" className="text-xl font-semibold">{textos.titulos.nuevoDeposito}</h2>
          <FormularioDeposito tecnicos={tecnicos} />
        </section>
      ) : null}
    </div>
  );
}
