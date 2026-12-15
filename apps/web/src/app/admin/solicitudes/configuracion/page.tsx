import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { AreaSolicitudEditable, TipoSolicitudEditable } from './Editores';

export const metadata: Metadata = { title: 'Tipos de pedido y áreas' };

/** Tipos de pedido y áreas que los atienden (ADR 096). */
export default async function PaginaConfigSolicitudes() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar', 'empresa')) notFound();
  const repo = await repositorio();
  const [tipos, areas, usuarios] = await Promise.all([
    repo.tiposSolicitud(empresa.id),
    repo.areasSolicitud(empresa.id),
    repo.usuariosEmpresa(empresa.id),
  ]);
  const personas = usuarios
    .filter((u) => u.activo)
    .map((u) => ({ id: u.usuarioId, nombre: `${u.nombre} ${u.apellido}`.trim() || u.email }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const opcionesArea = areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.tiposYAreas} ayuda={textos.ayudas.tiposYAreas} />

      <section aria-labelledby="tipos" className="hoja flex flex-col gap-4 p-5">
        <h2 id="tipos" className="text-xl font-semibold">{textos.titulos.tiposPedido}</h2>
        <ul className="flex flex-col divide-y divide-borde rounded-md border border-borde bg-fondo">
          {tipos.map((t) => (
            <TipoSolicitudEditable
              key={`${t.id}-${t.version}`}
              tipo={t}
              areas={opcionesArea}
              areaNombre={areas.find((a) => a.id === t.areaId)?.nombre ?? ''}
            />
          ))}
        </ul>
        <TipoSolicitudEditable tipo={null} areas={opcionesArea} areaNombre="" />
      </section>

      <section aria-labelledby="areas-solicitud" className="hoja flex flex-col gap-4 p-5">
        <h2 id="areas-solicitud" className="text-xl font-semibold">{textos.titulos.areasPedido}</h2>
        <p className="text-texto-2">{textos.ayudas.integrantesArea}</p>
        <ul className="flex flex-col divide-y divide-borde rounded-md border border-borde bg-fondo">
          {areas.map((a) => (
            <AreaSolicitudEditable key={`${a.id}-${a.version}`} area={a} personas={personas} />
          ))}
        </ul>
        <AreaSolicitudEditable area={null} personas={personas} />
      </section>
    </div>
  );
}
