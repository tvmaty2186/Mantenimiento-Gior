import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioDespacho } from './FormularioDespacho';

export const metadata: Metadata = { title: 'Despacho de tareas' };

/** Cómo se asignan las OT y los tickets (ADR 029). */
export default async function PaginaDespacho({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar')) notFound();
  const { guardado } = await searchParams;
  const config = await (await repositorio()).configDespacho(empresa.id);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.despacho} ayuda={textos.ayudas.despacho} />
      {guardado ? <Alerta tono="exito">{textos.mensajes.configDespachoGuardada}</Alerta> : null}
      {config.modo === 'manual' ? <Alerta tono="info">{textos.mensajes.despachoManual}</Alerta> : null}
      <section className="hoja p-5">
        <FormularioDespacho config={config} />
      </section>
    </div>
  );
}
