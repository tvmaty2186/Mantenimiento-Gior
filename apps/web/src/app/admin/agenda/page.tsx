import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import type { Turno } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe, inicioDia } from '@/lib/fechas';
import { resumenTurnoDia, tocaDia } from '@/lib/turnos';
import { esVista, fechaValida, leerFiltros, rangoVista } from '@/lib/agenda';
import { Almanaque } from './Almanaque';
import type { TurnosPorDia } from './Vistas';

export const metadata: Metadata = { title: 'Agenda' };

const CLAVE = 'agenda:preferencias';

/**
 * Almanaque de OT (ADR 127): vista de mes, semana o día (`?vista=mes|semana|dia&fecha=AAAA-MM-DD`).
 * Trae solo las OT de esas fechas, las abiertas atrasadas y las abiertas sin fecha (no toda la historia).
 */
export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<{ vista?: string; fecha?: string; semana?: string }> }) {
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'agenda.ver')) notFound();
  const general = puede(permisos, 'agenda.ver', 'locales_asignados');
  const verTurnos = puede(permisos, 'turnos.ver');
  // Pasar una OT de día: `agenda.editar` (para eso existe) o editar OT, como antes (ADR 079).
  const mueve = general && (puede(permisos, 'agenda.editar', 'locales_asignados') || puede(permisos, 'ordenes.crear', 'locales_asignados'));
  const repo = await repositorio();
  const guardadas = ((await repo.preferencia(CLAVE, empresa.id)) ?? {}) as { vista?: unknown; filtros?: unknown; porTecnico?: unknown };
  const hoy = diaDe(new Date());
  // `?semana=` era la dirección de la agenda anterior: se respeta para los enlaces viejos.
  const vista = esVista(q.vista) ? q.vista : q.semana ? 'semana' : esVista(guardadas.vista) ? guardadas.vista : 'mes';
  const fecha = fechaValida(q.fecha ?? q.semana, hoy);
  const { desde, hasta, dias } = rangoVista(vista, fecha);

  const [ordenes, tecnicos, locales, areas, tiposEquipo, turnos, fichas] = await Promise.all([
    repo.ordenesAgenda(empresa.id, inicioDia(desde), inicioDia(hasta)),
    general ? repo.tecnicos(empresa.id) : Promise.resolve([]),
    general ? repo.locales(empresa.id) : Promise.resolve([]),
    general ? repo.areas(empresa.id) : Promise.resolve([]),
    general ? repo.tiposEquipo(empresa.id) : Promise.resolve([]),
    verTurnos
      ? repo.turnos(empresa.id, inicioDia(desde), inicioDia(hasta), general ? undefined : sesion.usuarioId)
      : Promise.resolve([] as Turno[]),
    verTurnos ? repo.fichasTurno(empresa.id) : Promise.resolve([]),
  ]);

  const nombreFicha = new Map(fichas.map((f) => [f.id, f.nombre]));
  const porDia: TurnosPorDia = {};
  for (const d of dias) {
    const del = turnos
      .filter((t) => tocaDia(t, d))
      .map((t) => ({ usuarioId: t.usuarioId, nombre: t.usuarioNombre, texto: resumenTurnoDia(t, t.fichaId ? nombreFicha.get(t.fichaId) : null) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (del.length) porDia[d] = del;
  }

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={general ? textos.titulos.agenda : textos.titulos.miAgenda}
        ayuda={general ? textos.ayudas.agenda : textos.ayudas.miAgenda}
      />
      <Almanaque
        vista={vista}
        fecha={fecha}
        hoy={hoy}
        ahora={Date.now()}
        dias={dias}
        ordenes={ordenes}
        general={general}
        mueve={mueve}
        turnos={porDia}
        base={{
          locales: locales.filter((l) => l.activo !== false).map((l) => ({ id: l.id, nombre: l.nombre })),
          tecnicos: tecnicos.map((t) => ({ id: t.id, nombre: t.nombre })),
          areas: areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre })),
          tiposEquipo: tiposEquipo.filter((t) => t.activo).map((t) => t.nombre),
        }}
        filtrosIniciales={leerFiltros(guardadas.filtros)}
        porTecnicoInicial={guardadas.porTecnico === true}
      />
    </div>
  );
}
