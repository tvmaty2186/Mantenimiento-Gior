import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioImagen } from '@/componentes/FormularioImagen';
import { LogoMarcaLocal } from '@/componentes/LogoMarcaLocal';
import { guardarLogoMarcaLocal } from '../../marca/accionesImagen';

export const metadata: Metadata = { title: 'Marcas' };

/**
 * Marcas de los locales con su logo (ADR 113). La marca sale del dato "Marca" de cada local; acá solo se carga el
 * logo, que después se ve en la lista de locales. Lo cambia quien tiene locales.editar.
 */
export default async function PaginaMarcas({ searchParams }: { searchParams: Promise<{ imagen?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.ver')) notFound();
  const q = await searchParams;
  const marcas = await (await repositorio()).marcasLocales(empresa.id);
  const editable = puede(permisos, 'locales.editar');
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.marcasLocales} ayuda={textos.ayudas.marcasLocales} />
      {q.imagen ? <Alerta tono="exito">{textos.mensajes.imagenGuardada}</Alerta> : null}
      {marcas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinMarcas}</Alerta>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {marcas.map((m) => (
            <li key={m.nombre}>
              <section aria-label={m.nombre} className="hoja flex h-full flex-col gap-4 p-5">
                <div className="flex items-center gap-4">
                  <LogoMarcaLocal nombre={m.nombre} url={m.logoUrl} tamano="grande" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="break-words text-xl font-semibold">{m.nombre}</h2>
                    <p className="text-sm text-texto-2">
                      {(m.locales === 1 ? textos.mensajes.unLocal : textos.mensajes.nLocales).replace('{n}', String(m.locales))}
                      {m.logoUrl ? '' : ` · ${textos.estados.sinLogo}`}
                    </p>
                  </div>
                </div>
                {editable ? <FormularioImagen accion={guardarLogoMarcaLocal.bind(null, m.nombre)} conImagen={!!m.logoUrl} /> : null}
              </section>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
