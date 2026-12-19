import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede, textoFrecuencia } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_ORDEN, codigoOrden, fechaCorta } from '@/componentes/estados';
import { diaDe, fechaProgramada } from '@/lib/fechas';
import { FormularioPlan } from '../FormularioPlan';
import { opcionesPlan } from '../datos';
import { ZonaEliminar } from '@/componentes/eliminar/ZonaEliminar';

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
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={plan.titulo}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Insignia tono={plan.activo ? 'exito' : 'neutro'}>{plan.activo ? textos.estados.activo : textos.estados.pausado}</Insignia>
            <span>{textoFrecuencia(plan.frecuencia, plan.cada)}</span>
            {/* Un plan pausado no genera OT: no se muestra la próxima fecha (informe de prueba 15/12). */}
            {plan.activo ? (
              <span>
                {textos.etiquetas.proximaFecha}: {fechaCorta(plan.proximaFecha)}
              </span>
            ) : null}
            <span>{plan.localNombre}</span>
            {plan.tecnicoNombre ? (
              <span>
                {textos.etiquetas.tecnico}: {plan.tecnicoNombre}
              </span>
            ) : null}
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
                <span className="numeros text-texto-2">{o.programadaPara ? fechaProgramada(o.programadaPara) : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {administra ? <ZonaEliminar tipo="plan" id={plan.id} /> : null}
    </div>
  );
}
