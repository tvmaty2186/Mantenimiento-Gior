import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarClock, Wrench } from 'lucide-react';
import { puede, textoRegla } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonRegla } from '../Ventanas';

export const metadata: Metadata = { title: 'Eventos automáticos' };

const t = textos.vehiculos;

/** Eventos automáticos de los vehículos (ADR 156): cambio de aceite cada 10.000 km, matafuego cada 12 meses… */
export default async function PaginaEventos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'vehiculos.administrar')) notFound();
  const repo = await repositorio();
  const [reglas, vehiculos] = await Promise.all([repo.reglasVehiculo(empresa.id), repo.estadoVehiculos(empresa.id)]);
  const lista = (vehiculos ?? []).map(({ id, nombre, activo }) => ({ id, nombre, activo }));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={t.eventosAutomaticos} ayuda={t.automaticosAyuda} acciones={<BotonRegla vehiculos={lista} />} />
      {reglas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{t.sinAutomaticos}</p>
      ) : (
        <ul aria-label={t.eventosAutomaticos} className="hoja flex flex-col divide-y divide-borde px-5">
          {reglas.map((r) => (
            <li key={r.id} aria-label={r.titulo} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
              <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca">
                {r.tipo === 'cada_meses' ? <CalendarClock className="size-6" /> : <Wrench className="size-6" />}
              </span>
              <span className="flex min-w-32 flex-1 flex-col [overflow-wrap:anywhere]">
                <span className="font-semibold">{r.titulo}</span>
                <span className="numeros text-sm text-texto-2">{textoRegla(r)}</span>
              </span>
              <span className="min-w-28 [overflow-wrap:anywhere]">{r.vehiculoId ? (lista.find((v) => v.id === r.vehiculoId)?.nombre ?? '—') : t.todos}</span>
              {!r.activo ? <Insignia tono="neutro">{t.apagado}</Insignia> : null}
              <BotonRegla regla={r} vehiculos={lista} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
