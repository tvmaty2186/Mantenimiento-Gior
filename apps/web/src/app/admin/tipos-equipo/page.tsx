import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { NuevoTipoEquipo } from '@/componentes/NuevoTipoEquipo';
import { FilaTipoEquipo } from './FilaTipoEquipo';

export const metadata: Metadata = { title: 'Tipos de equipo' };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Tipos de equipo (ADR 111): la lista del campo Tipo de los equipos y de los formularios. */
export default async function PaginaTiposEquipo() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar', 'empresa')) notFound();
  const repo = await repositorio();
  const [tipos, equipos, formularios] = await Promise.all([
    repo.tiposEquipo(empresa.id),
    repo.equipos(empresa.id),
    repo.formularios(empresa.id),
  ]);
  const igual = (a: string | null | undefined, b: string) => (a ?? '').toLowerCase() === b.toLowerCase();
  const detalle = (nombre: string) =>
    `${plural(equipos.filter((e) => igual(e.tipo, nombre)).length, 'equipo', 'equipos')} · ${plural(
      formularios.filter((f) => (f.tiposEquipo ?? []).some((t) => igual(t, nombre))).length,
      'formulario',
      'formularios',
    )}`;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.tiposEquipo} ayuda={textos.ayudas.tiposEquipo} />
      <section aria-labelledby="nuevo-tipo" className="hoja p-5">
        <h2 id="nuevo-tipo" className="mb-4 text-xl font-semibold">{textos.botones.nuevoTipoEquipo}</h2>
        <NuevoTipoEquipo />
      </section>
      <ul aria-label={textos.titulos.tiposEquipo} className="flex flex-col divide-y divide-borde rounded-md border border-borde bg-fondo">
        {tipos.map((t) => (
          <FilaTipoEquipo key={`${t.id}-${t.version}`} tipo={t} detalle={detalle(t.nombre)} />
        ))}
      </ul>
    </div>
  );
}
