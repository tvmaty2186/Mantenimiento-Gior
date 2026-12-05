import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { NuevaArea } from './NuevaArea';

export const metadata: Metadata = { title: 'Áreas de gestión' };

export default async function PaginaAreas() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar', 'empresa')) notFound();
  const repo = await repositorio();
  const [areas, equipos] = await Promise.all([repo.areas(empresa.id), repo.equipos(empresa.id)]);
  const cantidad = (id: string) => equipos.filter((e) => e.areaId === id).length;
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Encabezado titulo={textos.titulos.areas} ayuda={textos.ayudas.areas} />
      <NuevaArea />
      <ul className="flex flex-col divide-y divide-borde rounded-xl border border-borde bg-fondo">
        {areas.map((a) => (
          <li key={a.id} className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
            <span aria-hidden="true" className="size-5 shrink-0 rounded-full border border-borde" style={{ backgroundColor: a.color }} />
            <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{a.nombre}</span>
            <span className="numeros text-texto-2">
              {cantidad(a.id)} {cantidad(a.id) === 1 ? 'equipo' : 'equipos'}
            </span>
            {!a.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
