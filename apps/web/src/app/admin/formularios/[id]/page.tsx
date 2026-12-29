import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede, todosLosCampos } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { ESTADO_ORDEN, codigoOrden, fechaCorta } from '@/componentes/estados';
import Link from '@/componentes/Enlace';
import { Undo2 } from 'lucide-react';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { conParametros, volverSeguro } from '@/lib/volver';
import { Constructor, type ParteFormulario } from './Constructor';
import { ZonaEliminar } from '@/componentes/eliminar/ZonaEliminar';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';

export const metadata: Metadata = { title: 'Formulario' };

export default async function PaginaFormulario({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ volver?: string; ver?: string }>;
}) {
  const { volver: aDonde, ver } = await searchParams;
  const volver = volverSeguro(aDonde);
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'formularios.ver')) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const formulario = await repo.formulario(empresa.id, id);
  if (!formulario) notFound();
  const puedeEditar = puede(permisos, 'formularios.editar');
  const [areas, versiones, tipos, usos] = await Promise.all([
    repo.areas(empresa.id),
    repo.versionesFormulario(empresa.id, id),
    repo.tiposEquipo(empresa.id),
    repo.usosFormulario(empresa.id, id),
  ]);
  // La lista de Tipos de equipo (ADR 111); los ya elegidos se agregan solos en el constructor.
  const tiposEquipo = tipos.filter((t) => t.activo).map((t) => t.nombre);

  // Un formulario recién creado empieza por la primera pestaña; uno ya armado, por las preguntas (ADR 175).
  const parteInicial: ParteFormulario =
    ver === 'configuracion' || ver === 'preguntas' || ver === 'uso'
      ? ver
      : puedeEditar && todosLosCampos(formulario.borrador).length === 0
        ? 'configuracion'
        : 'preguntas';

  return (
    <Constructor
      key={formulario.id}
      formulario={formulario}
      tiposEquipo={tiposEquipo}
      areas={areas.filter((a) => a.activo || a.id === formulario.areaId).map((a) => ({ id: a.id, nombre: a.nombre }))}
      puedeEditar={puedeEditar}
      puedePublicar={puede(permisos, 'formularios.publicar')}
      parteInicial={parteInicial}
      avisos={
        <>
          {!puedeEditar ? <Alerta tono="info">{textos.mensajes.sinPermisoEditarDatos}</Alerta> : null}
          {volver ? (
            formulario.estado === 'publicado' ? (
              <div>
                <BotonEnlace href={conParametros(volver, { formularioNuevo: formulario.id })} icono={<Undo2 className="size-5" />}>
                  {textos.botones.volverALaPlanilla}
                </BotonEnlace>
              </div>
            ) : (
              <Alerta tono="info">{textos.mensajes.publicaParaVolver}</Alerta>
            )
          ) : null}
        </>
      }
      dondeSeUsa={
        <section aria-labelledby="donde-se-usa" className="hoja flex flex-col gap-4 p-5">
          <h2 id="donde-se-usa" className="text-xl font-semibold">
            {textos.titulos.dondeSeUsa}
          </h2>
          {usos.planes.length === 0 && usos.ordenes.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.formularioSinUso}</p>
          ) : (
            <>
              <p className="text-sm text-texto-2">{textos.ayudas.dondeSeUsa}</p>
              {usos.planes.length > 0 ? (
                <div>
                  <h3 className="font-semibold">
                    {textos.etiquetas.planesConFormulario} ({usos.planes.length})
                  </h3>
                  <ul className="mt-2 flex flex-col gap-1">
                    {usos.planes.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Link href={`/admin/planes/${p.id}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                          {p.titulo}
                        </Link>
                        <span className="text-texto-2">
                          {p.localNombre}
                          {p.equipoNombre ? ` · ${p.equipoNombre}` : ''}
                        </span>
                        {!p.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {usos.ordenes.length > 0 ? (
                <div>
                  <h3 className="font-semibold">
                    {textos.etiquetas.otsSinTerminar} ({usos.ordenes.length})
                  </h3>
                  <ul className="mt-2 flex flex-col gap-1">
                    {usos.ordenes.map((o) => (
                      <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Link href={`/admin/ordenes/${o.id}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                          {codigoOrden(o.numero)} · {o.titulo}
                        </Link>
                        <span className="text-texto-2">{o.localNombre}</span>
                        <Insignia tono={ESTADO_ORDEN[o.estado].tono}>{ESTADO_ORDEN[o.estado].texto}</Insignia>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </section>
      }
      versiones={
        <HistorialPlegable titulo={textos.titulos.versiones} cantidad={versiones.length}>
          {versiones.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinVersiones}</p>
          ) : (
            <ul className="flex flex-col gap-3">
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
        </HistorialPlegable>
      }
      eliminar={puedeEditar && formulario.estado === 'borrador' && versiones.length === 0 ? <ZonaEliminar tipo="formulario" id={formulario.id} /> : null}
    />
  );
}
