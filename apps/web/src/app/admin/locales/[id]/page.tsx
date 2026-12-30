import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BarChart3, Plus, QrCode, UserPlus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { PestanasFicha, type Pestana } from '@/componentes/PestanasFicha';
import { FormularioLocal } from '../FormularioLocal';
import { PersonalDelLocal } from './PersonalDelLocal';
import { sugerenciasLocal } from '@/lib/locales';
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
  searchParams: Promise<{ creado?: string; imagen?: string; ver?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.ver')) notFound();
  const { id } = await params;
  const { creado, imagen, ver } = await searchParams;
  const repo = await repositorio();
  const local = await repo.local(empresa.id, id);
  if (!local) notFound();
  const verEquipos = puede(permisos, 'equipos.ver');
  const verPersonal = puede(permisos, 'usuarios.ver');
  const [equipos, preferencias, todos, personas] = await Promise.all([
    verEquipos ? repo.equipos(empresa.id, id) : Promise.resolve([]),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
    repo.locales(empresa.id),
    verPersonal ? repo.usuariosEmpresa(empresa.id) : Promise.resolve([]),
  ]);
  // Personal del local (ADR 088): quienes lo tienen entre sus locales a cargo.
  const activas = personas
    .filter((u) => u.activo)
    .map((u) => ({ ...u, nombre: [u.nombre, u.apellido].filter(Boolean).join(' ') || u.email }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const resumen = (u: (typeof activas)[number]) => ({ membresiaId: u.membresiaId, usuarioId: u.usuarioId, nombre: u.nombre, rolNombre: u.rolNombre });
  const aCargo = activas.filter((u) => u.locales.includes(local.id)).map(resumen);
  const o = textos.oficina;
  const pestanas: Pestana[] = [
    ...(verEquipos ? [{ id: 'equipos', titulo: o.pestEquipos, cantidad: equipos.length }] : []),
    { id: 'datos', titulo: o.pestDatos },
    ...(verPersonal ? [{ id: 'personal', titulo: o.pestPersonal, cantidad: aCargo.length }] : []),
    { id: 'imagen', titulo: o.pestImagen },
  ];
  // Al guardar la imagen vuelve con ?imagen=1: a esa pestaña.
  const pedida = imagen ? 'imagen' : ver;
  const pestana = pestanas.some((p) => p.id === pedida) ? pedida! : pestanas[0]!.id;

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={local.nombre}
        ayuda={[local.direccion, local.localidad, local.razonSocial].filter(Boolean).join(' · ') || undefined}
        acciones={
          <div className="flex flex-wrap gap-2">
            {puede(permisos, 'reportes.ver') ? (
              <BotonEnlace href={`/admin/tablero/locales/${encodeURIComponent(local.id)}`} variante="secundario" icono={<BarChart3 className="size-5" />}>
                {textos.botones.tableroDelLocal}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'usuarios.invitar') ? (
              <BotonEnlace href={`/admin/usuarios/invitar?local=${encodeURIComponent(local.id)}`} variante="secundario" icono={<UserPlus className="size-5" />}>
                {textos.botones.sumarEncargado}
              </BotonEnlace>
            ) : null}
          </div>
        }
      />
      {creado ? <Alerta tono="exito">{textos.mensajes.localGuardado}</Alerta> : null}
      {imagen ? <Alerta tono="exito">{textos.mensajes.imagenGuardada}</Alerta> : null}
      {/* Pestañas (ADR 184): primero los equipos, que es lo que más se busca; cada parte con su único botón. */}
      <PestanasFicha etiqueta={o.partesLocal} ruta={`/admin/locales/${encodeURIComponent(local.id)}`} pestanas={pestanas} actual={pestana}>
        {pestana === 'equipos' ? (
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
        {pestana === 'datos' ? (
          <FormularioLocal
            local={local}
            editable={puede(permisos, 'locales.editar')}
            puedeValidar={puede(permisos, 'locales.validar_ubicacion')}
            sugerencias={sugerenciasLocal(todos)}
          />
        ) : null}
        {pestana === 'personal' ? (
          <PersonalDelLocal
            localId={local.id}
            aCargo={aCargo}
            candidatos={activas.filter((u) => !u.locales.includes(local.id)).map(resumen)}
            editable={puede(permisos, 'usuarios.editar')}
          />
        ) : null}
        {pestana === 'imagen' ? (
          <SeccionImagen
            titulo={textos.titulos.imagenLocal}
            ayuda={textos.ayudas.imagenLocal}
            url={local.imagenUrl}
            alt={`${textos.titulos.imagenLocal}: ${local.nombre}`}
            accion={puede(permisos, 'locales.editar') ? guardarImagenLocal.bind(null, local.id) : null}
          />
        ) : null}
      </PestanasFicha>
    </div>
  );
}
