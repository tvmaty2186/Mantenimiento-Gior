import type { Metadata } from 'next';
import { Alerta, textos } from '@gior/ui';
import { modoDemo } from '@/lib/datos';
import { marcaActual } from '@/lib/marca';
import { LogoMarca } from '@/componentes/LogoMarca';
import { FormularioIngreso } from './FormularioIngreso';

export const metadata: Metadata = { title: 'Ingresar' };

export default async function PaginaIngreso() {
  const marca = await marcaActual();
  const demo = modoDemo();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-marca">
          <LogoMarca marca={marca} />
        </p>
        <h1 className="text-2xl font-bold">{textos.titulos.ingresar}</h1>
      </div>
      {demo ? (
        <Alerta tono="info" titulo={textos.titulos.modoDemo}>
          <p>{textos.ayudas.modoDemo}</p>
          <p className="mt-2 [overflow-wrap:anywhere]">
            Usuarios: <strong>aadministradora</strong>, <strong>ccoordinador</strong>, <strong>ttecnico</strong> o{' '}
            <strong>eencargada</strong> (o su mail, como <strong>admin@demo.gior</strong>). Contraseña: <strong>demo1234</strong>.
          </p>
        </Alerta>
      ) : null}
      <div className="hoja p-5 sm:p-6">
        <FormularioIngreso />
      </div>
    </main>
  );
}
