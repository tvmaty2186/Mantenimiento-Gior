import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe } from '@/lib/fechas';
import { FormularioPlan } from '../FormularioPlan';
import { opcionesPlan } from '../datos';

export const metadata: Metadata = { title: 'Nuevo plan preventivo' };

export default async function PaginaNuevoPlan({
  searchParams,
}: {
  searchParams: Promise<{ local?: string; equipoNuevo?: string; borrador?: string }>;
}) {
  const q = await searchParams;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'planes.administrar')) notFound();
  const repo = await repositorio();
  const opciones = await opcionesPlan(repo, empresa.id);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/planes" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoPlan} ayuda={textos.ayudas.planes} />
      {q.equipoNuevo ? <Alerta tono="exito">{textos.mensajes.equipoElegido}</Alerta> : null}
      <FormularioPlan
        {...opciones}
        hoy={diaDe(new Date())}
        localInicial={q.local ?? ''}
        equipoInicial={q.equipoNuevo ?? ''}
        restaurar={q.borrador === '1'}
        puedeCrearLocal={puede(permisos, 'locales.crear', 'empresa')}
        puedeCrearEquipo={puede(permisos, 'equipos.crear')}
        puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
      />
    </div>
  );
}
