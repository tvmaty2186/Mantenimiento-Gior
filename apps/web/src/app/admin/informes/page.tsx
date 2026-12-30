import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { armarRecorrido, nombresJuntos, puede, type InformeDiario } from '@gior/shared';
import { Boton, Campo, EntradaFecha, Insignia, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { diaConAnio, diaDe, diaLargo, esDia, horaDe, sumarDias } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Informes diarios' };

const RUTA = '/admin/informes';
const ESTADOS_HECHOS = new Set(['finalizada', 'validada']);

interface Fila {
  id: string;
  nombre: string;
  ordenes: number;
  hechas: number;
  tareas: number;
  recorrido: string;
  cuadrilla: string;
  revisado: boolean;
}

/** "Billinghurst 13:37 a 14:05 · Abasto desde 14:10": un renglón con los locales del día. */
function textoRecorrido(informe: InformeDiario, esHoy: boolean): string {
  return armarRecorrido(informe.visitas)
    .map((t) => {
      const local = t.local ?? '—';
      const llego = t.llegada ? horaDe(t.llegada) : textos.etiquetas.llegoAntes;
      if (t.salida === null) return esHoy ? `${local} ${llego} (${textos.etiquetas.sigueAhi.toLowerCase()})` : `${local} ${llego}`;
      return `${local} ${llego} a ${horaDe(t.salida)}`;
    })
    .join(' · ');
}

/**
 * Informes diarios (pedido del dueño, 21/12): todos los técnicos de un día en una tabla, con sus OT, tareas y locales.
 * Tocar un técnico abre su informe del día (ADR 144). Reemplaza en Inicio el botón Nueva recorrida.
 */
export default async function PaginaInformesDiarios({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'informe_diario.ver')) notFound();
  const hoy = diaDe(new Date());
  const pedido = (await searchParams).dia ?? '';
  const dia = esDia(pedido) && pedido <= hoy ? pedido : hoy;
  const repo = await repositorio();
  const tecnicos = await repo.tecnicosDetalle(empresa.id);
  const [informes, revisiones] = await Promise.all([
    Promise.all(tecnicos.map((t) => repo.informeDiario(empresa.id, t.id, dia).catch(() => null))),
    repo.revisionesInforme(empresa.id, dia),
  ]);
  const revisados = new Set(revisiones.map((r) => r.tecnicoId));
  const filas: Fila[] = tecnicos
    .map((t, i) => ({ t, inf: informes[i] }))
    .filter((x): x is { t: (typeof tecnicos)[number]; inf: InformeDiario } => x.inf !== null)
    .map(({ t, inf }) => ({
      id: t.id,
      nombre: t.nombre,
      ordenes: inf.ordenes.length,
      hechas: inf.ordenes.filter((o) => ESTADOS_HECHOS.has(o.estado)).length,
      tareas: inf.tareas.length,
      recorrido: textoRecorrido(inf, dia === hoy),
      // En cuadrilla sin compañeros decía "En cuadrilla con —" (auditoría de diseño, hallazgo 14).
      cuadrilla: inf.cuadrillas.length ? nombresJuntos([...new Set(inf.cuadrillas.flatMap((c) => c.con))]) || textos.etiquetas.sinCompaneros : '',
      revisado: revisados.has(t.id),
    }))
    .sort((a, b) => {
      const conA = a.ordenes + a.tareas + (a.recorrido ? 1 : 0) > 0 ? 0 : 1;
      const conB = b.ordenes + b.tareas + (b.recorrido ? 1 : 0) > 0 ? 0 : 1;
      return conA - conB || a.nombre.localeCompare(b.nombre, 'es');
    });
  const enlaceDia = (d: string) => (d === hoy ? RUTA : `${RUTA}?dia=${d}`);
  const enlaceInforme = (id: string) => `/admin/tecnicos/${id}/informe${dia === hoy ? '' : `?dia=${dia}`}`;
  const siguiente = sumarDias(dia, 1);
  const otTexto = (f: Fila) => (f.ordenes === 0 ? '0' : `${f.ordenes} (${textos.etiquetas.otHechas.replace('{n}', String(f.hechas))})`);

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.informesDiarios} ayuda={textos.ayudas.informesDiarios} />

      <div className="hoja flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3">
          <h2 className="numeros text-xl font-semibold first-letter:uppercase">{`${diaLargo(dia).split(' ')[0]} ${diaConAnio(dia)}`}</h2>
          <div className="flex flex-wrap gap-2">
            <BotonEnlace href={enlaceDia(sumarDias(dia, -1))} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.diaAnterior}
            </BotonEnlace>
            {siguiente <= hoy ? (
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
            <EntradaFecha tipoNativo="date" name="dia" defaultValue={dia} max={hoy} required />
          </Campo>
          <Boton type="submit" variante="secundario">
            {textos.botones.verDia}
          </Boton>
        </form>
      </div>

      <section aria-label={textos.titulos.informesDiarios} className="hoja flex flex-col gap-3 p-5">
        {filas.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinTecnicosInforme}</p>
        ) : (
          <>
            <table className="hidden w-full border-collapse text-left md:table">
              <thead className="text-sm text-texto-2">
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-3 font-semibold">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{textos.etiquetas.enCuadrillaCon}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{textos.titulos.otDelDia}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{textos.titulos.otrasTareas}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{textos.titulos.recorrido}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{textos.etiquetas.revisado}</th>
                  <th scope="col" className="py-2 font-semibold">
                    <span className="sr-only">{textos.botones.verInforme}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {filas.map((f) => (
                  <tr key={f.id} className="align-middle">
                    <td className="py-2 pr-3 font-semibold [overflow-wrap:anywhere]">
                      <Link href={enlaceInforme(f.id)} className="text-marca underline underline-offset-4">
                        {f.nombre}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 [overflow-wrap:anywhere]">{f.cuadrilla || '—'}</td>
                    <td className="numeros py-2 pr-3 whitespace-nowrap">{otTexto(f)}</td>
                    <td className="numeros py-2 pr-3">{f.tareas}</td>
                    <td className="numeros py-2 pr-3 [overflow-wrap:anywhere]">
                      {f.recorrido || <span className="text-texto-2">{textos.mensajes.sinActividadDia}</span>}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {f.revisado ? <Insignia tono="exito">{textos.etiquetas.revisado}</Insignia> : <span className="text-texto-2">—</span>}
                    </td>
                    <td className="py-2 text-right">
                      <BotonEnlace href={enlaceInforme(f.id)} variante="secundario">
                        {textos.botones.verInforme}
                      </BotonEnlace>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-borde md:hidden">
              {filas.map((f) => (
                <li key={f.id} className="flex flex-col gap-1 py-3">
                  <Link href={enlaceInforme(f.id)} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                    {f.nombre}
                  </Link>
                  {f.revisado ? (
                    <span>
                      <Insignia tono="exito">{textos.etiquetas.revisado}</Insignia>
                    </span>
                  ) : null}
                  {f.cuadrilla ? <span className="text-sm [overflow-wrap:anywhere]">{textos.etiquetas.enCuadrillaCon}: {f.cuadrilla}</span> : null}
                  <span className="numeros text-sm">
                    {textos.titulos.otDelDia}: {otTexto(f)} · {textos.titulos.otrasTareas}: {f.tareas}
                  </span>
                  <span className="numeros text-sm text-texto-2 [overflow-wrap:anywhere]">
                    {f.recorrido || textos.mensajes.sinActividadDia}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
