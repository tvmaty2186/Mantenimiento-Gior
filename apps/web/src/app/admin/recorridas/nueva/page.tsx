import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioRecorrida } from './FormularioRecorrida';

export const metadata: Metadata = { title: 'Nueva recorrida' };

/** El supervisor (o quien tenga recorridas.iniciar) empieza una recorrida de un local a su cargo (ADR 114). */
export default async function PaginaNuevaRecorrida() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'recorridas.iniciar', 'locales_asignados')) notFound();
  const repo = await repositorio();
  const [locales, formularios] = await Promise.all([repo.locales(empresa.id), repo.formulariosRecorrida(empresa.id)]);
  const activos = locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevaRecorrida} ayuda={textos.ayudas.nuevaRecorrida} />
      {formularios.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinFormulariosRecorrida}</Alerta>
      ) : activos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinLocalesRecorrida}</Alerta>
      ) : (
        <section className="hoja p-5">
          <FormularioRecorrida locales={activos} formularios={formularios} />
        </section>
      )}
    </div>
  );
}
