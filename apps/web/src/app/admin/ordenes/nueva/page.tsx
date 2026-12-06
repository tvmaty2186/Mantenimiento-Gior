import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioOrden } from '../FormularioOrden';

export const metadata: Metadata = { title: 'Nueva orden de trabajo' };

export default async function PaginaNuevaOrden({
  searchParams,
}: {
  searchParams: Promise<{ local?: string; equipo?: string; equipoNuevo?: string; borrador?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.crear', 'locales_asignados')) notFound();
  const { local = '', equipo = '', equipoNuevo = '', borrador } = await searchParams;
  const repo = await repositorio();
  const [locales, areas, equipos, formularios] = await Promise.all([
    repo.locales(empresa.id),
    repo.areas(empresa.id),
    repo.equipos(empresa.id),
    puede(permisos, 'formularios.ver') ? repo.formularios(empresa.id) : Promise.resolve([]),
  ]);
  const activos = locales.filter((l) => l.activo);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/ordenes" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevaOrden} />
      <section className="hoja p-5">
        <FormularioOrden
          locales={activos.map((l) => ({ id: l.id, nombre: l.nombre }))}
          areas={areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }))}
          equipos={equipos
            .filter((e) => e.activo)
            .map((e) => ({ id: e.id, nombre: e.nombre, codigo: e.codigo, localId: e.localId, tipo: e.tipo }))}
          formularios={formularios.filter((f) => f.estado === 'publicado').map((f) => ({ id: f.id, nombre: f.nombre, uso: f.uso, tiposEquipo: f.tiposEquipo }))}
          localInicial={activos.some((l) => l.id === local) ? local : ''}
          equipoInicial={equipoNuevo || equipo}
          restaurar={borrador === '1'}
          puedeCrearLocal={puede(permisos, 'locales.crear', 'empresa')}
          puedeCrearEquipo={puede(permisos, 'equipos.crear')}
          puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
        />
      </section>
    </div>
  );
}
