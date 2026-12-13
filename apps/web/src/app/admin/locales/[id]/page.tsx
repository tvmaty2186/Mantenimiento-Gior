import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, Plus, QrCode, UserPlus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioLocal } from '../FormularioLocal';
import { TablaEquipos } from '../../equipos/TablaEquipos';
import { SeccionImagen } from '@/componentes/SeccionImagen';
import { guardarImagenLocal } from '../../marca/accionesImagen';

export const metadata: Metadata = { title: 'Local' };

const CLAVE_PREFERENCIAS = 'tabla:equipos_local';

export default async function PaginaLocal({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; imagen?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.ver')) notFound();
  const { id } = await params;
  const { creado, imagen } = await searchParams;
  const repo = await repositorio();
  const local = await repo.local(empresa.id, id);
  if (!local) notFound();
  const verEquipos = puede(permisos, 'equipos.ver');
  const [equipos, preferencias] = await Promise.all([
    verEquipos ? repo.equipos(empresa.id, id) : Promise.resolve([]),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/locales" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={local.nombre}
        ayuda={local.direccion ?? undefined}
        acciones={
          puede(permisos, 'usuarios.invitar') ? (
            <BotonEnlace href={`/admin/usuarios/invitar?local=${encodeURIComponent(local.id)}`} variante="secundario" icono={<UserPlus className="size-5" />}>
              {textos.botones.sumarEncargado}
            </BotonEnlace>
          ) : null
        }
      />
      {creado ? <Alerta tono="exito">{textos.mensajes.localGuardado}</Alerta> : null}
      {imagen ? <Alerta tono="exito">{textos.mensajes.imagenGuardada}</Alerta> : null}
      <SeccionImagen
        titulo={textos.titulos.imagenLocal}
        ayuda={textos.ayudas.imagenLocal}
        url={local.imagenUrl}
        alt={`${textos.titulos.imagenLocal}: ${local.nombre}`}
        accion={puede(permisos, 'locales.editar') ? guardarImagenLocal.bind(null, local.id) : null}
      />
      <FormularioLocal
        local={local}
        editable={puede(permisos, 'locales.editar')}
        puedeValidar={puede(permisos, 'locales.validar_ubicacion')}
      />
      {verEquipos ? (
        <section aria-labelledby="equipos-local" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="equipos-local" className="text-xl font-semibold">{textos.titulos.equiposDelLocal}</h2>
            <div className="flex flex-wrap gap-3">
              {equipos.length > 0 ? (
                <BotonEnlace href={`/admin/equipos/etiquetas?local=${local.id}`} variante="secundario" icono={<QrCode className="size-5" />}>
                  {textos.botones.imprimirEtiquetas}
                </BotonEnlace>
              ) : null}
              {puede(permisos, 'equipos.crear') ? (
                <BotonEnlace href={`/admin/equipos/nuevo?local=${local.id}`} variante="secundario" icono={<Plus className="size-5" />}>
                  {textos.botones.agregarEquipo}
                </BotonEnlace>
              ) : null}
            </div>
          </div>
          {equipos.length === 0 ? (
            <Alerta tono="info">{textos.mensajes.sinEquipos}</Alerta>
          ) : (
            <TablaEquipos
              equipos={equipos}
              mostrarLocal={false}
              preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
              clavePreferencias={CLAVE_PREFERENCIAS}
            />
          )}
        </section>
      ) : null}
    </div>
  );
}
