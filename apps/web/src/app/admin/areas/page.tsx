import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FilaArea } from './FilaArea';
import { NuevaArea } from './NuevaArea';

export const metadata: Metadata = { title: 'Áreas y especialidades' };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default async function PaginaAreas() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar', 'empresa')) notFound();
  const repo = await repositorio();
  const [areas, equipos, tecnicos] = await Promise.all([
    repo.areas(empresa.id),
    repo.equipos(empresa.id),
    repo.tecnicosDetalle(empresa.id),
  ]);
  const detalle = (id: string) =>
    `${plural(equipos.filter((e) => e.areaId === id).length, 'equipo', 'equipos')} · ${plural(
      tecnicos.filter((t) => t.especialidades.includes(id)).length,
      'técnico',
      'técnicos',
    )}`;
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Encabezado titulo={textos.titulos.areas} ayuda={textos.ayudas.areas} />
      <NuevaArea />
      <ul className="flex flex-col divide-y divide-borde rounded-md border border-borde bg-fondo">
        {areas.map((a) => (
          <FilaArea key={`${a.id}-${a.version}`} area={a} detalle={detalle(a.id)} editable />
        ))}
      </ul>
    </div>
  );
}
