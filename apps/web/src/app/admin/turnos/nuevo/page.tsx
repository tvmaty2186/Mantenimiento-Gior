import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe, esDia, lunesDe } from '@/lib/fechas';
import { FormularioTurno } from '../FormularioTurno';

export const metadata: Metadata = { title: 'Cargar turno' };

export default async function PaginaNuevoTurno({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string; persona?: string }>;
}) {
  const q = await searchParams;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'turnos.editar')) notFound();
  const repo = await repositorio();
  const [personal, areas] = await Promise.all([repo.personal(empresa.id), repo.areas(empresa.id)]);
  // Por defecto: hoy (o el lunes de la semana que se estaba mirando) de 8 a 16.
  const hoy = diaDe(new Date());
  const semana = q.semana && esDia(q.semana) ? lunesDe(q.semana) : null;
  const dia = semana && semana > hoy ? semana : hoy;
  const volver = semana ? `/admin/turnos/semana?semana=${semana}` : '/admin/turnos';
  return (
    <div className="flex w-full flex-col gap-6">
      <p>
        <Link href={volver} className="text-marca underline underline-offset-4">
          {textos.titulos.turnos}
        </Link>
      </p>
      <Encabezado titulo={textos.titulos.nuevoTurno} ayuda={textos.ayudas.turnos} />
      <section className="hoja p-5">
        <FormularioTurno
          personas={personal}
          areas={areas.filter((a) => a.activo)}
          inicial={{ usuarioId: q.persona ?? '', inicio: `${dia}T08:00`, fin: `${dia}T16:00` }}
          puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
        />
      </section>
    </div>
  );
}
