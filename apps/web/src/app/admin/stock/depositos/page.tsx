import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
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
  const [depositos, tecnicos, saldos, sitios] = await Promise.all([
    repo.depositos(empresa.id),
    administra ? repo.tecnicos(empresa.id) : Promise.resolve([]),
    repo.saldosStock(empresa.id),
    administra ? repo.sitios(empresa.id) : Promise.resolve([]),
  ]);
  const conStock = new Map<string, number>();
  for (const s of saldos) if (s.cantidad > 0) conStock.set(s.depositoId, (conStock.get(s.depositoId) ?? 0) + 1);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.depositos} ayuda={textos.ayudas.depositosYSitios} />
      {guardado ? <Alerta tono="exito">{textos.mensajes.depositoGuardado}</Alerta> : null}
      <section aria-labelledby="lista-depositos" className="hoja flex flex-col gap-4 p-5">
        <h2 id="lista-depositos" className="text-xl font-semibold">{textos.titulos.depositos}</h2>
        {depositos.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinDepositos}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {depositos.map((d) => (
              <li key={d.id} className="grid gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                {/* Nombre, tipo, de quién o dónde y cuántos artículos, cada uno en su columna (ADR 184). */}
                <span className="flex flex-wrap items-center gap-2">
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
                  {d.activo ? null : <Insignia tono="neutro">{textos.estados.inactivo}</Insignia>}
                </span>
                <span className="text-texto-2">{TIPO_DEPOSITO[d.tipo]}</span>
                <span className="text-texto-2">{[d.tecnicoNombre, d.sitioNombre].filter(Boolean).join(' · ') || '—'}</span>
                <span className="numeros text-texto-2 sm:text-right">
                  {(conStock.get(d.id) ?? 0) === 1
                    ? textos.oficina.unArticuloConStock
                    : textos.oficina.nArticulosConStock.replace('{n}', String(conStock.get(d.id) ?? 0))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {administra ? (
        <section aria-labelledby="nuevo-deposito" className="hoja flex flex-col gap-4 p-5">
          <h2 id="nuevo-deposito" className="text-xl font-semibold">{textos.titulos.nuevoDeposito}</h2>
          <FormularioDeposito tecnicos={tecnicos} sitios={sitios.filter((s) => s.activo)} />
        </section>
      ) : null}
    </div>
  );
}
