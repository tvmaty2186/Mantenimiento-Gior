import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe } from '@/lib/fechas';
import { FilaVehiculo, NuevoVehiculo } from './Vehiculos';

export const metadata: Metadata = { title: 'Vehículos' };

/** Vehículos de la empresa (ADR 155) y quién lleva hoy cada uno. */
export default async function PaginaVehiculos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'vehiculos.administrar')) notFound();
  const repo = await repositorio();
  const [vehiculos, dia] = await Promise.all([repo.vehiculos(empresa.id), repo.cuadrillasDelDia(empresa.id, diaDe(new Date()))]);
  const quien = new Map((dia?.vehiculos ?? []).map((v) => [v.id, v.loTiene]));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.vehiculos} ayuda={textos.ayudas.vehiculos} />
      <section aria-labelledby="nuevo-vehiculo" className="hoja p-5">
        <h2 id="nuevo-vehiculo" className="mb-4 text-xl font-semibold">{textos.botones.nuevoVehiculo}</h2>
        <NuevoVehiculo />
      </section>
      {vehiculos.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinVehiculos}</p>
      ) : (
        <ul aria-label={textos.titulos.vehiculos} className="flex flex-col divide-y divide-borde rounded-md border border-borde bg-fondo">
          {vehiculos.map((v) => (
            <FilaVehiculo key={`${v.id}-${v.version}`} vehiculo={v} loTiene={quien.get(v.id) ?? null} />
          ))}
        </ul>
      )}
    </div>
  );
}
