import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { Pencil, Plus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TIPO_TURNO } from '@/componentes/estados';
import { letraSobre, textoHorarioFicha } from '@/lib/turnos';
import { FormularioFicha } from './FormularioFicha';

export const metadata: Metadata = { title: 'Fichas de turno' };

/** Fichas de color de la planilla de turnos (ADR 092): lista, alta y cambio. */
export default async function PaginaFichas({
  searchParams,
}: {
  searchParams: Promise<{ nueva?: string; editar?: string; guardado?: string }>;
}) {
  const q = await searchParams;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'turnos.editar')) notFound();
  const fichas = await (await repositorio()).fichasTurno(empresa.id);
  const editando = q.editar ? fichas.find((f) => f.id === q.editar) : undefined;
  const mostrarFormulario = Boolean(q.nueva) || Boolean(editando);
  return (
    <div className="flex w-full flex-col gap-6">
      <p>
        <Link href="/admin/turnos" className="text-marca underline underline-offset-4">
          {textos.titulos.turnos}
        </Link>
      </p>
      <Encabezado
        titulo={textos.titulos.fichasTurno}
        ayuda={textos.ayudas.fichasTurno}
        acciones={
          <BotonEnlace href="/admin/turnos/fichas?nueva=1" icono={<Plus className="size-5" />}>
            {textos.botones.nuevaFicha}
          </BotonEnlace>
        }
      />
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.fichaGuardada}</Alerta> : null}
      {mostrarFormulario ? (
        <section aria-labelledby="ficha" className="hoja flex flex-col gap-4 p-5">
          <h2 id="ficha" className="text-xl font-semibold">
            {editando ? editando.nombre : textos.titulos.nuevaFicha}
          </h2>
          <FormularioFicha key={editando?.id ?? 'nueva'} ficha={editando} />
        </section>
      ) : null}
      {fichas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinFichas}</Alerta>
      ) : (
        <div className="relative w-full overflow-x-auto rounded-md border border-borde bg-fondo">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{textos.titulos.fichasTurno}</caption>
            <thead>
              <tr className="border-b border-borde bg-superficie">
                <th scope="col" className="px-3 py-2">{textos.etiquetas.sigla}</th>
                <th scope="col" className="px-3 py-2">{textos.etiquetas.nombre}</th>
                <th scope="col" className="px-3 py-2">{textos.etiquetas.horario}</th>
                <th scope="col" className="px-3 py-2">{textos.etiquetas.tipoTurno}</th>
                <th scope="col" className="px-3 py-2">{textos.etiquetas.estado}</th>
                <th scope="col" className="px-3 py-2"><span className="sr-only">{textos.botones.editar}</span></th>
              </tr>
            </thead>
            <tbody>
              {fichas.map((f) => (
                <tr key={f.id} className="border-b border-borde">
                  <td className="px-3 py-2">
                    <span
                      className="inline-flex min-w-10 items-center justify-center rounded px-2 py-1 font-semibold"
                      style={{ backgroundColor: f.color, color: letraSobre(f.color) }}
                    >
                      {f.sigla}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-semibold">{f.nombre}</td>
                  <td className="numeros px-3 py-2">{textoHorarioFicha(f)}</td>
                  <td className="px-3 py-2">{TIPO_TURNO[f.tipo].texto}</td>
                  <td className="px-3 py-2">{f.activo ? textos.estados.activa : textos.estados.inactiva}</td>
                  <td className="px-3 py-2">
                    <BotonEnlace
                      href={`/admin/turnos/fichas?editar=${f.id}`}
                      variante="terciario"
                      icono={<Pencil className="size-5" />}
                      etiquetaAccesible={`${textos.botones.editar} ${f.nombre}`}
                    >
                      {textos.botones.editar}
                    </BotonEnlace>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
