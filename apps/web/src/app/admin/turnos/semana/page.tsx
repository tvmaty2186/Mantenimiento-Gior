import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { diaCorto, diaDe, esDia, inicioDia, lunesDe, sumarDias } from '@/lib/fechas';
import { esGuardia } from '@/lib/turnos';
import { DeGuardia, Semana } from '../Semana';
import { PublicarTurnos } from '../PublicarTurnos';
import { VistaTurnos } from '../VistaTurnos';

export const metadata: Metadata = { title: 'Turnos y guardias' };

export default async function PaginaTurnos({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string; guardado?: string; borrado?: string }>;
}) {
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'turnos.ver')) notFound();
  const deEmpresa = puede(permisos, 'turnos.ver', 'empresa');
  const editable = puede(permisos, 'turnos.editar');
  const hoy = diaDe(new Date());
  const lunes = lunesDe(q.semana && esDia(q.semana) ? q.semana : hoy);
  const ahora = new Date();
  const repo = await repositorio();
  const [turnos, ahoraTurnos, personal, publicacion] = await Promise.all([
    repo.turnos(empresa.id, inicioDia(lunes), inicioDia(sumarDias(lunes, 7))),
    deEmpresa ? repo.turnos(empresa.id, ahora.toISOString(), new Date(ahora.getTime() + 1).toISOString()) : [],
    deEmpresa ? repo.personal(empresa.id) : [],
    editable && deEmpresa ? repo.turnosPorPublicar(empresa.id) : null,
  ]);
  // Filas: técnicos y cualquier otra persona con turnos en la semana.
  const conTurno = new Set(turnos.map((t) => t.usuarioId));
  const personas = personal.filter((p) => p.esTecnico || conTurno.has(p.id));
  const enlace = (t: { id: string }) => (editable ? `/admin/turnos/${t.id}` : null);
  const semanaTexto = `${diaCorto(lunes)} – ${diaCorto(sumarDias(lunes, 6))}`;

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={deEmpresa ? textos.titulos.turnos : textos.titulos.misTurnos}
        ayuda={deEmpresa ? textos.ayudas.turnos : textos.ayudas.misTurnos}
        acciones={
          editable ? (
            <BotonEnlace href={`/admin/turnos/nuevo?semana=${lunes}`} icono={<CalendarPlus className="size-5" />}>
              {textos.botones.cargarTurno}
            </BotonEnlace>
          ) : null
        }
      />
      <VistaTurnos actual="semana" />
      {publicacion ? <PublicarTurnos estado={publicacion} /> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.turnosGuardados}</Alerta> : null}
      {q.borrado ? <Alerta tono="exito">{textos.mensajes.turnoBorrado}</Alerta> : null}
      {deEmpresa ? <DeGuardia turnos={ahoraTurnos.filter(esGuardia)} /> : null}

      <section aria-labelledby="semana" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="semana" className="numeros text-xl font-semibold">{semanaTexto}</h2>
          <nav aria-label="Semanas" className="flex flex-wrap gap-2">
            <BotonEnlace href={`/admin/turnos/semana?semana=${sumarDias(lunes, -7)}`} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.semanaAnterior}
            </BotonEnlace>
            <BotonEnlace href="/admin/turnos/semana" variante="secundario">
              {textos.botones.hoy}
            </BotonEnlace>
            <BotonEnlace href={`/admin/turnos/semana?semana=${sumarDias(lunes, 7)}`} variante="secundario" icono={<ChevronRight className="size-5" />}>
              {textos.botones.semanaSiguiente}
            </BotonEnlace>
          </nav>
        </div>
        {turnos.length === 0 ? <Alerta tono="info">{textos.mensajes.sinTurnosSemana}</Alerta> : null}
        {deEmpresa ? (
          personas.length > 0 ? <Semana lunes={lunes} personas={personas} turnos={turnos} enlace={enlace} /> : null
        ) : turnos.length > 0 ? (
          <Semana lunes={lunes} personas={[{ id: sesion.usuarioId, nombre: sesion.nombre }]} turnos={turnos} enlace={() => null} mostrarPersona={false} />
        ) : null}
      </section>
    </div>
  );
}
