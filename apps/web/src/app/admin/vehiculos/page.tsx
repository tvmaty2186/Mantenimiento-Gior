import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarClock } from 'lucide-react';
import { cuandoFue, miles, puede, quienLoTiene, type EstadoVehiculo } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { diaDe } from '@/lib/fechas';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import Link from '@/componentes/Enlace';
import { DibujoVehiculo } from '@/componentes/cuadrillas/dibujos';
import { ChipsControl, colorVehiculo, conKm } from '@/componentes/vehiculos/Piezas';
import { BotonMulta, BotonVehiculo } from './Ventanas';
import { tecnicosDe } from './datos';

export const metadata: Metadata = { title: 'Vehículos' };

const t = textos.vehiculos;

/** Vehículos de la empresa (ADR 156): cómo está cada uno, quién lo tiene y qué le falta. */
export default async function PaginaVehiculos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'vehiculos.administrar')) notFound();
  const repo = await repositorio();
  const [vehiculos, dia] = await Promise.all([repo.estadoVehiculos(empresa.id), repo.cuadrillasDelDia(empresa.id, diaDe(new Date()))]);
  if (!vehiculos) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.vehiculos}
        ayuda={t.ayuda}
        acciones={
          <>
            <BotonEnlace href="/admin/vehiculos/eventos" variante="secundario" icono={<CalendarClock className="size-5" />}>{t.eventosAutomaticos}</BotonEnlace>
            {vehiculos.length > 0 ? <BotonMulta vehiculos={vehiculos} tecnicos={tecnicosDe(dia)} /> : null}
            <BotonVehiculo />
          </>
        }
      />
      {vehiculos.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinVehiculos}</p>
      ) : (
        <ul aria-label={textos.titulos.vehiculos} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vehiculos.map((v) => <Tarjeta key={v.id} vehiculo={v} />)}
        </ul>
      )}
    </div>
  );
}

function Tarjeta({ vehiculo: v }: { vehiculo: EstadoVehiculo }) {
  const tiene = quienLoTiene(v);
  const tocan = v.eventos.filter((e) => e.toca).length;
  return (
    <li aria-label={v.nombre} className="hoja relative flex flex-col gap-3 p-5 hover:border-marca">
      <div className="flex flex-wrap items-center gap-4">
        <DibujoVehiculo color={colorVehiculo(v, tiene !== null)} className="h-16 w-auto shrink-0" />
        <div className="min-w-24 flex-1 [overflow-wrap:anywhere]">
          <h2 className="text-lg font-semibold">{v.nombre}</h2>
          <p className="numeros text-sm text-texto-2">{[v.patente, v.modelo].filter(Boolean).join(' · ') || '—'}</p>
        </div>
        <span className="numeros font-semibold">{v.kilometros === null ? <span className="text-sm font-normal text-texto-2">{t.sinKm}</span> : conKm(miles(v.kilometros))}</span>
      </div>
      {v.activo ? (
        <p className="numeros [overflow-wrap:anywhere]">
          <span className="font-semibold">{tiene ? textos.etiquetas.loTiene.replace('{quien}', tiene.quien) : t.libre}</span>{' '}
          <span className="text-texto-2">
            {tiene ? t.desde.replace('{cuando}', cuandoFue(tiene.desde!)) : v.ultima?.hasta ? t.loDejo.replace('{quien}', v.ultima.quien).replace('{cuando}', cuandoFue(v.ultima.hasta)) : t.nadieLoUso}
          </span>
          {v.pendiente ? <span className="block text-sm font-semibold text-alerta">{t.faltaQueReciba.replace('{quien}', v.pendiente.quien)}</span> : null}
        </p>
      ) : null}
      <ChipsControl control={v.ultima?.control ?? null} />
      <span className="mt-auto flex flex-wrap gap-2">
        {!v.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
        {tocan > 0 ? <Insignia tono="alerta">{tocan === 1 ? t.pendientes1 : t.pendientesN.replace('{n}', String(tocan))}</Insignia> : v.activo ? <Insignia tono="neutro">{t.sinPendientes}</Insignia> : null}
        {v.multasSinPagar > 0 ? <Insignia tono="peligro">{v.multasSinPagar === 1 ? t.multas1 : t.multasN.replace('{n}', String(v.multasSinPagar))}</Insignia> : null}
      </span>
      <Link href={`/admin/vehiculos/${encodeURIComponent(v.id)}`} aria-label={t.verVehiculo.replace('{nombre}', v.nombre)} className="absolute inset-0 rounded-md" />
    </li>
  );
}
