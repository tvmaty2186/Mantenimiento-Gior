import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, Insignia, clasesBoton, cx, textos } from '@gior/ui';
import { Pencil } from 'lucide-react';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { fechaHora } from '@/lib/fechas';
import { FormularioPrograma } from '../Formularios';

export const metadata: Metadata = { title: 'Auditorías programadas' };

const hora = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** Controles que el sistema manda solo, en días y horas al azar (ADR 041). */
export default async function PaginaProgramadas({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'herramientas.auditar') || puede(permisos, 'herramientas.administrar'))) notFound();
  const q = await searchParams;
  const repo = await repositorio();
  const [programas, tecnicos] = await Promise.all([repo.programasAuditoria(empresa.id), repo.tecnicosAuditoria(empresa.id)]);
  const nombre = new Map(tecnicos.map((t) => [t.id, t.nombre]));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.auditoriasProgramadas} ayuda={textos.ayudas.programadas} />
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.programaGuardado}</Alerta> : null}
      {programas.length === 0 ? <p className="hoja p-5 text-texto-2">{textos.mensajes.sinProgramas}</p> : null}
      {programas.map((p) => (
        <section key={p.id} aria-label={p.nombre} className="hoja flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold [overflow-wrap:anywhere]">{p.nombre}</h2>
            <Insignia tono={p.activo ? 'exito' : 'neutro'}>{p.activo ? textos.estados.programaActivo : textos.estados.programaPausado}</Insignia>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.porMes}</dt>
              <dd className="numeros">{p.porMes}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.horarioAuditoria}</dt>
              <dd className="numeros">{`${hora(p.horaDesde)} a ${hora(p.horaHasta)}`}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.proximaAuditoria}</dt>
              <dd className="numeros">{p.proximaEn ? fechaHora(p.proximaEn) : '—'}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.tecnicos}</dt>
              <dd className="[overflow-wrap:anywhere]">
                {p.tecnicos.length === 0 ? textos.etiquetas.todosLosTecnicos : p.tecnicos.map((t) => nombre.get(t) ?? '—').join(', ')}
              </dd>
            </div>
          </dl>
          <details className="border-t border-borde pt-4">
            {/* Con la forma de los demás botones Editar (ADR 184), no un triángulo de texto. */}
            <summary className={cx(clasesBoton({ variante: 'secundario' }), 'w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden')}>
              <span aria-hidden="true" className="inline-flex size-5 items-center justify-center">
                <Pencil className="size-5" />
              </span>
              <span>{textos.botones.editar}</span>
            </summary>
            <div className="pt-4">
              <FormularioPrograma programa={p} tecnicos={tecnicos} />
            </div>
          </details>
        </section>
      ))}
      <section aria-labelledby="nueva" className="hoja flex flex-col gap-4 p-5">
        <h2 id="nueva" className="text-xl font-semibold">{textos.titulos.nuevaProgramada}</h2>
        <FormularioPrograma programa={null} tecnicos={tecnicos} />
      </section>
    </div>
  );
}
