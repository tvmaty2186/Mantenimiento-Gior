import type { Metadata } from 'next';
import { Alerta, textos } from '@gior/ui';
import { modoDemo } from '@/lib/datos';
import { marcaActual } from '@/lib/marca';
import { LogoMarca } from '@/componentes/LogoMarca';
import { FormularioBienvenida } from './FormularioBienvenida';

export const metadata: Metadata = { title: 'Bienvenida' };

/** Adonde lleva el mail de invitación (o de "elegir contraseña"): la persona elige su contraseña (ADR 032). */
export default async function PaginaBienvenida() {
  const marca = await marcaActual();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-marca">
          <LogoMarca marca={marca} />
        </p>
        <h1 className="text-2xl font-bold">{textos.titulos.bienvenida}</h1>
        <p className="text-texto-2">{textos.ayudas.bienvenida}</p>
      </div>
      {modoDemo() ? (
        <Alerta tono="info" titulo={textos.titulos.modoDemo}>
          {textos.ayudas.modoDemo}
        </Alerta>
      ) : null}
      <div className="hoja p-5 sm:p-6">
        <FormularioBienvenida />
      </div>
    </main>
  );
}
