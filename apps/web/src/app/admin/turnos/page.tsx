import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarPlus, ChevronLeft, ChevronRight, Palette } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import type { Turno } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TIPO_TURNO } from '@/componentes/estados';
import { diaDe, inicioDia } from '@/lib/fechas';
import { diasDelMes, esGuardia, esMes, horarioTurno, nombreMes, sumarMes, tocaDia } from '@/lib/turnos';
import { DeGuardia } from './Semana';
import { PlanillaMes } from './PlanillaMes';
import { PublicarTurnos } from './PublicarTurnos';
import { VistaTurnos } from './VistaTurnos';

export const metadata: Metadata = { title: 'Turnos y guardias' };

/**
 * Planilla del mes (ADR 092, vista por defecto): una fila por técnico, una columna por día,
 * y en cada celda la ficha de color del turno o de la ausencia. La vista semanal se elige arriba.
 */
export default async function PaginaTurnosMes({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'turnos.ver')) notFound();
  const deEmpresa = puede(permisos, 'turnos.ver', 'empresa');
  const editable = deEmpresa && puede(permisos, 'turnos.editar');
  const hoy = diaDe(new Date());
  const mes = q.mes && esMes(q.mes) ? q.mes : hoy.slice(0, 7);
  const dias = diasDelMes(mes);
  const ahora = new Date();
  const repo = await repositorio();
  const [fichas, turnos, ahoraTurnos, personal, publicacion] = await Promise.all([
    repo.fichasTurno(empresa.id),
    repo.turnos(empresa.id, inicioDia(`${mes}-01`), inicioDia(`${sumarMes(mes, 1)}-01`)),
    deEmpresa ? repo.turnos(empresa.id, ahora.toISOString(), new Date(ahora.getTime() + 1).toISOString()) : [],
    deEmpresa ? repo.personal(empresa.id) : [],
    editable ? repo.turnosPorPublicar(empresa.id) : null,
  ]);

  // Celdas con ficha ("persona|día" → ficha) y, en gris, los turnos cargados a mano (sin ficha).
  const celdas: Record<string, string> = {};
  const otros: Record<string, string> = {};
  const describir = (t: Turno) => `${TIPO_TURNO[t.tipo].texto} ${horarioTurno(t)}`;
  for (const t of turnos) {
    if (t.fichaId && t.fecha) {
      if (t.fecha.startsWith(mes)) celdas[`${t.usuarioId}|${t.fecha}`] = t.fichaId;
      continue;
    }
    for (const d of dias) {
      if (!tocaDia(t, d)) continue;
      const k = `${t.usuarioId}|${d}`;
      otros[k] = otros[k] ? `${otros[k]}; ${describir(t)}` : describir(t);
    }
  }
  const conTurno = new Set(turnos.map((t) => t.usuarioId));
  const personas = deEmpresa
    ? personal.filter((p) => p.esTecnico || conTurno.has(p.id)).map((p) => ({ id: p.id, nombre: p.nombre }))
    : [{ id: sesion.usuarioId, nombre: sesion.nombre }];

  const encabezadoMes = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="mes" className="text-xl font-semibold">
        {nombreMes(mes)}
      </h2>
      <nav aria-label="Meses" className="flex flex-wrap gap-2">
        <BotonEnlace
          href={`/admin/turnos?mes=${sumarMes(mes, -1)}`}
          variante="secundario"
          icono={<ChevronLeft className="size-5" />}
        >
          {textos.botones.mesAnterior}
        </BotonEnlace>
        <BotonEnlace href="/admin/turnos" variante="secundario">
          {textos.botones.esteMes}
        </BotonEnlace>
        <BotonEnlace
          href={`/admin/turnos?mes=${sumarMes(mes, 1)}`}
          variante="secundario"
          icono={<ChevronRight className="size-5" />}
        >
          {textos.botones.mesSiguiente}
        </BotonEnlace>
      </nav>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={deEmpresa ? textos.titulos.turnos : textos.titulos.misTurnos}
        ayuda={editable ? textos.ayudas.planillaTurnos : deEmpresa ? textos.ayudas.turnos : textos.ayudas.misTurnos}
        acciones={
          editable ? (
            <>
              <BotonEnlace href="/admin/turnos/fichas" variante="secundario" icono={<Palette className="size-5" />}>
                {textos.botones.fichasTurno}
              </BotonEnlace>
              <BotonEnlace href="/admin/turnos/nuevo" variante="secundario" icono={<CalendarPlus className="size-5" />}>
                {textos.botones.cargarTurno}
              </BotonEnlace>
            </>
          ) : null
        }
      />
      <VistaTurnos actual="mes" />
      {publicacion ? <PublicarTurnos estado={publicacion} /> : null}
      {deEmpresa ? <DeGuardia turnos={ahoraTurnos.filter(esGuardia)} /> : null}

      <section aria-labelledby="mes" className="flex flex-col gap-4">
        {personas.length === 0 ? (
          <>
            {encabezadoMes}
            <Alerta tono="info">{textos.mensajes.sinTecnicosTurnos}</Alerta>
          </>
        ) : (
          <PlanillaMes
            key={mes}
            dias={dias}
            hoy={hoy}
            personas={personas}
            fichas={fichas}
            celdas={celdas}
            otros={otros}
            editable={editable}
            encabezado={encabezadoMes}
          />
        )}
      </section>
    </div>
  );
}
