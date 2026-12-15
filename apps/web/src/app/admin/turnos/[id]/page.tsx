import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { TIPO_TURNO } from '@/componentes/estados';
import { diaDe, lunesDe } from '@/lib/fechas';
import { horarioTurno } from '@/lib/turnos';
import { BorrarTurno, FormularioTurno } from '../FormularioTurno';

export const metadata: Metadata = { title: 'Turno' };

export default async function PaginaTurno({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'turnos.ver')) notFound();
  const repo = await repositorio();
  const turno = await repo.turno(empresa.id, id);
  if (!turno) notFound();
  const editable = puede(permisos, 'turnos.editar');
  const semana = lunesDe(diaDe(turno.inicio));
  const [personal, areas] = editable ? await Promise.all([repo.personal(empresa.id), repo.areas(empresa.id)]) : [[], []];
  return (
    <div className="flex w-full flex-col gap-6">
      <p>
        <Link href={`/admin/turnos/semana?semana=${semana}`} className="text-marca underline underline-offset-4">
          {textos.titulos.turnos}
        </Link>
      </p>
      <Encabezado titulo={editable ? textos.titulos.editarTurno : turno.usuarioNombre} />
      {editable ? (
        <>
          <section className="hoja p-5">
            <FormularioTurno
              key={turno.version}
              turno={turno}
              personas={personal}
              areas={areas.filter((a) => a.activo || a.id === turno.areaId)}
              puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
            />
          </section>
          <BorrarTurno id={turno.id} semana={semana} />
        </>
      ) : (
        <section className="flex flex-wrap items-center gap-3 hoja p-5">
          <Insignia tono={TIPO_TURNO[turno.tipo].tono}>{TIPO_TURNO[turno.tipo].texto}</Insignia>
          <span className="numeros">{horarioTurno(turno)}</span>
          {turno.nota ? <p className="basis-full text-texto-2">{turno.nota}</p> : null}
        </section>
      )}
    </div>
  );
}
