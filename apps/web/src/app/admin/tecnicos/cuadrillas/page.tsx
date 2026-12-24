import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { puede } from '@gior/shared';
import { Boton, Campo, EntradaFecha, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { SubmenuTecnicos } from '@/componentes/indicadores/Submenu';
import { diaConAnio, diaDe, diaLargo, esDia, sumarDias } from '@/lib/fechas';
import { TableroCuadrillas } from './TableroCuadrillas';

export const metadata: Metadata = { title: 'Cuadrillas' };

const RUTA = '/admin/tecnicos/cuadrillas';
/** Hasta cuántos días antes se puede dejar armada (lo mismo que revisa la base). */
const DIAS_ADELANTE = 31;

/** Cuadrillas de técnicos de un día (ADR 154): se arman, se mueven y se terminan. Los días que ya pasaron, solo para mirar. */
export default async function PaginaCuadrillas({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'cuadrillas.gestionar', 'locales_asignados')) notFound();
  const hoy = diaDe(new Date());
  const ultimo = sumarDias(hoy, DIAS_ADELANTE);
  const pedido = (await searchParams).dia ?? '';
  const dia = esDia(pedido) && pedido <= ultimo ? pedido : hoy;
  const datos = await (await repositorio()).cuadrillasDelDia(empresa.id, dia);
  if (!datos) notFound();
  const enlaceDia = (d: string) => (d === hoy ? RUTA : `${RUTA}?dia=${d}`);
  const siguiente = sumarDias(dia, 1);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.cuadrillas} ayuda={textos.ayudas.cuadrillas} />
      <SubmenuTecnicos activo="cuadrillas" permisos={permisos} />
      <div className="hoja flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3">
          <h2 className="numeros text-xl font-semibold first-letter:uppercase">{`${dia === hoy ? `${textos.botones.hoy}, ` : ''}${diaLargo(dia).split(' ')[0]} ${diaConAnio(dia)}`}</h2>
          <div className="flex flex-wrap gap-2">
            <BotonEnlace href={enlaceDia(sumarDias(dia, -1))} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.diaAnterior}
            </BotonEnlace>
            {siguiente <= ultimo ? (
              <BotonEnlace href={enlaceDia(siguiente)} variante="secundario" icono={<ChevronRight className="size-5" />}>
                {textos.botones.diaSiguiente}
              </BotonEnlace>
            ) : null}
            {dia !== hoy ? (
              <BotonEnlace href={RUTA} variante="secundario">
                {textos.botones.hoy}
              </BotonEnlace>
            ) : null}
          </div>
        </div>
        <form method="get" action={RUTA} className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <Campo etiqueta={textos.etiquetas.otroDia} className="min-w-0 flex-1 sm:w-52 sm:flex-none">
            <EntradaFecha tipoNativo="date" name="dia" defaultValue={dia} max={ultimo} required />
          </Campo>
          <Boton type="submit" variante="secundario">
            {textos.botones.verDia}
          </Boton>
        </form>
      </div>
      <TableroCuadrillas key={dia} dia={datos} editable={dia >= hoy} />
    </div>
  );
}
