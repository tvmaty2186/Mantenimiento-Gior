import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { MapPinPlus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TIPO_SITIO } from '@/componentes/estados';
import { Mapa } from '@/componentes/Mapa';
import { puntosDeInteres } from '@/lib/puntos';

export const metadata: Metadata = { title: 'Sitios' };

export default async function PaginaSitios({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar')) notFound();
  const { guardado } = await searchParams;
  const repo = await repositorio();
  const [sitios, locales, depositos] = await Promise.all([repo.sitios(empresa.id), repo.locales(empresa.id), repo.depositos(empresa.id)]);
  const depositoDe = new Map(depositos.filter((d) => d.sitioId).map((d) => [d.sitioId as string, d]));
  const veStock = puede(permisos, 'articulos.administrar');
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.sitios}
        ayuda={textos.ayudas.sitios}
        acciones={
          <BotonEnlace href="/admin/sitios/nuevo" icono={<MapPinPlus className="size-5" />}>
            {textos.botones.nuevoSitio}
          </BotonEnlace>
        }
      />
      {guardado ? <Alerta tono="exito">{textos.mensajes.sitioGuardado}</Alerta> : null}
      {sitios.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinSitios}</p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section aria-labelledby="lista-sitios" className="hoja flex flex-col gap-4 p-5">
            <h2 id="lista-sitios" className="text-xl font-semibold">{textos.titulos.sitios}</h2>
            <ul className="flex flex-col divide-y divide-borde">
              {sitios.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                  <Link
                    href={`/admin/sitios/${s.id}`}
                    className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                  >
                    {s.nombre}
                  </Link>
                  {s.tipos.map((t) => (
                    <Insignia key={t} tono="neutro">{TIPO_SITIO[t]}</Insignia>
                  ))}
                  <span className="min-w-0 flex-1 basis-40 text-texto-2">{s.direccion ?? ''}</span>
                  {depositoDe.get(s.id) ? (
                    veStock ? (
                      <Link
                        href={`/admin/stock/depositos/${depositoDe.get(s.id)!.id}`}
                        className="inline-flex min-h-11 items-center text-marca underline underline-offset-4 sm:min-h-0"
                      >
                        {textos.etiquetas.depositoDeStock}
                      </Link>
                    ) : (
                      <span className="text-texto-2">{textos.etiquetas.depositoDeStock}</span>
                    )
                  ) : null}
                  {s.activo ? null : <Insignia tono="neutro">{textos.estados.inactivo}</Insignia>}
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="mapa-sitios" className="hoja flex flex-col gap-4 p-5">
            <h2 id="mapa-sitios" className="text-xl font-semibold">{textos.titulos.mapa}</h2>
            <Mapa
              etiqueta={textos.titulos.sitios}
              zonas={puntosDeInteres(sitios, locales)}
            />
          </section>
        </div>
      )}
    </div>
  );
}
