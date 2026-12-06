import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { fechaCorta } from '@/componentes/estados';
import { Constructor } from './Constructor';

export const metadata: Metadata = { title: 'Formulario' };

export default async function PaginaFormulario({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'formularios.ver')) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const formulario = await repo.formulario(empresa.id, id);
  if (!formulario) notFound();
  const puedeEditar = puede(permisos, 'formularios.editar');
  const [areas, versiones, equipos] = await Promise.all([
    repo.areas(empresa.id),
    repo.versionesFormulario(empresa.id, id),
    repo.equipos(empresa.id),
  ]);
  const tiposEquipo = [...new Set(equipos.map((e) => e.tipo?.trim()).filter((t): t is string => !!t))];

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/formularios" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={formulario.nombre} {...(formulario.descripcion ? { ayuda: formulario.descripcion } : {})} />
      {!puedeEditar ? <Alerta tono="info">{textos.mensajes.sinPermisoEditarDatos}</Alerta> : null}
      <Constructor
        key={formulario.id}
        formulario={formulario}
        tiposEquipo={tiposEquipo}
        areas={areas.filter((a) => a.activo || a.id === formulario.areaId).map((a) => ({ id: a.id, nombre: a.nombre }))}
        puedeEditar={puedeEditar}
        puedePublicar={puede(permisos, 'formularios.publicar')}
      />
      <section aria-labelledby="versiones" className="hoja p-5">
        <h2 id="versiones" className="text-xl font-semibold">{textos.titulos.versiones}</h2>
        {versiones.length === 0 ? (
          <p className="mt-3 text-texto-2">{textos.mensajes.sinVersiones}</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {versiones.map((v) => (
              <li key={v.numero} className="flex flex-wrap gap-x-4 gap-y-1 border-l-4 border-marca pl-3">
                <span className="font-semibold">
                  {textos.etiquetas.version} {v.numero}
                </span>
                <span className="text-texto-2">
                  {textos.etiquetas.publicada}: {fechaCorta(v.publicadaEn)}
                </span>
                <span className="text-texto-2">
                  {textos.etiquetas.preguntas}: {v.cantidadCampos}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
