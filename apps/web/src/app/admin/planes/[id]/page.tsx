import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede, textoFrecuencia } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_ORDEN, codigoOrden, fechaCorta } from '@/componentes/estados';
import { diaDe, fechaHora } from '@/lib/fechas';
import { FormularioPlan } from '../FormularioPlan';
import { opcionesPlan } from '../datos';

export const metadata: Metadata = { title: 'Plan preventivo' };

export default async function PaginaPlan({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; guardado?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  const administra = puede(permisos, 'planes.administrar');
  if (!empresa || !(administra || puede(permisos, 'planes.ver'))) notFound();
  const { id } = await params;
  const q = await searchParams;
  const repo = await repositorio();
  const plan = await repo.plan(empresa.id, id);
  if (!plan) notFound();
  const [ordenes, opciones] = await Promise.all([
    puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { planId: id }) : Promise.resolve([]),
    administra ? opcionesPlan(repo, empresa.id) : Promise.resolve(null),
  ]);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/planes" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={plan.titulo}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Insignia tono={plan.activo ? 'exito' : 'neutro'}>{plan.activo ? textos.estados.activo : textos.estados.inactivo}</Insignia>
            <span>{textoFrecuencia(plan.frecuencia, plan.cada)}</span>
            <span>
              {textos.etiquetas.proximaFecha}: {fechaCorta(plan.proximaFecha)}
            </span>
            <span>{plan.localNombre}</span>
          </span>
        }
      />
      {q.creado ? <Alerta tono="exito">{textos.mensajes.planCreado}</Alerta> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.planGuardado}</Alerta> : null}

      {opciones ? <FormularioPlan key={plan.version} plan={plan} {...opciones} hoy={diaDe(new Date())} /> : null}

      <section aria-labelledby="ot-plan" className="hoja flex flex-col gap-4 p-5">
        <h2 id="ot-plan" className="text-xl font-semibold">{textos.titulos.otDelPlan}</h2>
        {ordenes.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinOtPlan}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {ordenes.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <Link href={`/admin/ordenes/${o.id}`} className="font-semibold text-marca underline underline-offset-4">
                  {codigoOrden(o.numero)}
                </Link>
                <Insignia tono={ESTADO_ORDEN[o.estado].tono}>{ESTADO_ORDEN[o.estado].texto}</Insignia>
                <span className="numeros text-texto-2">{o.programadaPara ? fechaHora(o.programadaPara) : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
