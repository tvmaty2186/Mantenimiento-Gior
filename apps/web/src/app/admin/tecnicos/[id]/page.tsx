import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { BarChart3, CalendarClock, NotebookPen, Users } from 'lucide-react';
import { companerosDe, cuadrillaDe, nombresJuntos, puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ChapaCuadrilla } from '@/componentes/cuadrillas/ChapaCuadrilla';
import { TIPO_TURNO } from '@/componentes/estados';
import { diaDe, diaCorto, inicioDia, sumarDias } from '@/lib/fechas';
import { horarioTurno } from '@/lib/turnos';
import { PerfilTecnico } from '../PerfilTecnico';
import { SeguimientoTecnico } from '../SeguimientoTecnico';

export const metadata: Metadata = { title: 'Técnico' };

export default async function PaginaTecnico({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar'))) notFound();
  const repo = await repositorio();
  const hoy = diaDe(new Date());
  const verTurnos = puede(permisos, 'turnos.ver', 'empresa');
  const [tecnicos, areas, locales, turnos, seguimiento, cuadrillas] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.areas(empresa.id),
    repo.locales(empresa.id),
    verTurnos ? repo.turnos(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 14)), id) : [],
    repo.seguimientoTecnicos(empresa.id),
    puede(permisos, 'cuadrillas.gestionar', 'locales_asignados') ? repo.cuadrillasDelDia(empresa.id, hoy) : null,
  ]);
  const tecnico = tecnicos.find((t) => t.id === id);
  if (!tecnico) notFound();
  const enCuadrilla = cuadrillas ? cuadrillaDe(cuadrillas, id) : null;
  const editable = puede(permisos, 'tecnicos.administrar');
  // Las inactivas solo aparecen si el técnico ya las tiene.
  const opcionesAreas = areas.filter((a) => a.activo || tecnico.especialidades.includes(a.id));
  const opcionesLocales = locales.filter((l) => l.activo || tecnico.locales.includes(l.id));
  const nombres = (ids: string[], lista: Array<{ id: string; nombre: string }>) =>
    lista.filter((x) => ids.includes(x.id)).map((x) => x.nombre);

  return (
    <div className="flex w-full flex-col gap-6">
      <p>
        <Link href="/admin/tecnicos" className="text-marca underline underline-offset-4">
          {textos.titulos.tecnicos}
        </Link>
      </p>
      <Encabezado
        titulo={tecnico.nombre}
        acciones={
          <div className="flex flex-wrap gap-2">
            {puede(permisos, 'informe_diario.ver') ? (
              <BotonEnlace href={`/admin/tecnicos/${id}/informe`} icono={<NotebookPen className="size-5" />}>
                {textos.botones.informeDiario}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'reportes.ver') ? (
              <BotonEnlace href={`/admin/tecnicos/${id}/indicadores`} variante="secundario" icono={<BarChart3 className="size-5" />}>
                {textos.botones.indicadores}
              </BotonEnlace>
            ) : null}
            {verTurnos ? (
              <BotonEnlace href="/admin/turnos" variante="secundario" icono={<CalendarClock className="size-5" />}>
                {textos.botones.verTurnos}
              </BotonEnlace>
            ) : null}
          </div>
        }
      />
      {cuadrillas ? (
        <section aria-labelledby="cuadrilla-hoy" className="hoja flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 id="cuadrilla-hoy" className="text-xl font-semibold">{textos.etiquetas.cuadrillaHoy}</h2>
            {enCuadrilla ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <ChapaCuadrilla numero={enCuadrilla.cuadrilla.numero} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{textos.etiquetas.conQuien.replace('{quienes}', nombresJuntos(companerosDe(enCuadrilla.cuadrilla, id)))}</span>
                {enCuadrilla.integrante.estado === 'confirmado' ? null : <Insignia tono="alerta">{textos.estados.cuadrillaFalta}</Insignia>}
              </div>
            ) : (
              <p className="text-texto-2">{textos.titulos.sinCuadrilla}</p>
            )}
          </div>
          <BotonEnlace href="/admin/tecnicos/cuadrillas" variante="secundario" icono={<Users className="size-5" />}>
            {textos.botones.verCuadrillas}
          </BotonEnlace>
        </section>
      ) : null}
      <section aria-labelledby="perfil" className="hoja p-5">
        <h2 id="perfil" className="mb-4 text-xl font-semibold">{textos.titulos.fichaTecnico}</h2>
        {editable ? (
          <PerfilTecnico
            tecnico={tecnico}
            areas={opcionesAreas}
            locales={opcionesLocales}
            puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
          />
        ) : (
          <dl className="grid gap-4 md:grid-cols-2">
            <div>
              <dt className="font-semibold">{textos.etiquetas.especialidades}</dt>
              <dd className="text-texto-2">{nombres(tecnico.especialidades, areas).join(', ') || textos.mensajes.sinEspecialidades}</dd>
            </div>
            <div>
              <dt className="font-semibold">{textos.etiquetas.localesTrabajo}</dt>
              <dd className="text-texto-2">{nombres(tecnico.locales, locales).join(', ')}</dd>
            </div>
          </dl>
        )}
      </section>
      <section aria-labelledby="seguimiento-gps" className="hoja p-5">
        <h2 id="seguimiento-gps" className="mb-4 text-xl font-semibold">{textos.titulos.seguimientoGps}</h2>
        <SeguimientoTecnico
          tecnicoId={id}
          seguir24h={seguimiento[id]?.seguir24h ?? false}
          conTurnos={seguimiento[id]?.conTurnos ?? false}
          editable={puede(permisos, 'configuracion.administrar')}
        />
      </section>
      {verTurnos ? (
        <section aria-labelledby="proximos" className="hoja p-5">
          <h2 id="proximos" className="mb-4 text-xl font-semibold">{textos.titulos.proximosTurnos}</h2>
          {turnos.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinProximosTurnos}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {turnos.map((t) => (
                <li key={t.id} className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <span className="numeros w-28 shrink-0 font-semibold">{diaCorto(diaDe(t.inicio))}</span>
                  <Insignia tono={TIPO_TURNO[t.tipo].tono}>{TIPO_TURNO[t.tipo].texto}</Insignia>
                  <span className="numeros">{horarioTurno(t)}</span>
                  {t.nota ? <span className="min-w-0 text-texto-2 [overflow-wrap:anywhere]">{t.nota}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
