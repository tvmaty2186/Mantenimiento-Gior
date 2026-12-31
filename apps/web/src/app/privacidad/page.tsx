import type { Metadata } from 'next';
import { FECHA_PRIVACIDAD, PRIVACIDAD } from '@gior/shared';
import { textos } from '@gior/ui';
import { LogoMarca } from '@/componentes/LogoMarca';
import { diaConAnio } from '@/lib/fechas';
import { marcaActual } from '@/lib/marca';

export const metadata: Metadata = { title: textos.titulos.privacidad };

/** Política de privacidad, abierta sin ingresar: es la dirección que se carga en Google Play (ADR 201). */
export default async function PaginaPrivacidad() {
  const marca = await marcaActual();
  return (
    <main id="contenido" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-marca">
          <LogoMarca marca={marca} />
        </p>
        <h1 className="text-2xl font-bold">{textos.titulos.privacidad}</h1>
        <p className="text-texto-2">
          Gior Técnicos · {textos.etiquetas.version}: <span className="numeros">{diaConAnio(FECHA_PRIVACIDAD)}</span>
        </p>
      </div>
      <div className="hoja flex flex-col gap-6 p-5 sm:p-6">
        {PRIVACIDAD.map((s) => (
          <section key={s.titulo} className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{s.titulo}</h2>
            {s.parrafos.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
