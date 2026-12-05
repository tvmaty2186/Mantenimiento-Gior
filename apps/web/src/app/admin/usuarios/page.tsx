import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { UserPlus, X } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { fechaHora } from '@/lib/fechas';
import { cancelarInvitacion } from './acciones';
import { TablaUsuarios } from './TablaUsuarios';

export const metadata: Metadata = { title: 'Usuarios' };

const CLAVE_PREFERENCIAS = 'tabla:usuarios';

/** Personas de la empresa e invitaciones (ADR 032). */
export default async function PaginaUsuarios({
  searchParams,
}: {
  searchParams: Promise<{ invitado?: string; agregado?: string; guardado?: string; cancelada?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.ver')) notFound();
  const q = await searchParams;
  const repo = await repositorio();
  const puedeInvitar = puede(permisos, 'usuarios.invitar');
  const [usuarios, pendientes, locales, preferencias] = await Promise.all([
    repo.usuariosEmpresa(empresa.id),
    puedeInvitar ? repo.invitacionesPendientes(empresa.id) : Promise.resolve([]),
    repo.locales(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const nombreLocal = new Map(locales.map((l) => [l.id, l.nombre]));
  const filas = usuarios.map((u) => ({ ...u, localesTexto: u.locales.map((l) => nombreLocal.get(l) ?? '').filter(Boolean).join(', ') }));
  const aviso = q.invitado
    ? textos.mensajes.usuarioInvitado
    : q.agregado
      ? textos.mensajes.usuarioAgregado
      : q.guardado
        ? textos.mensajes.usuarioGuardado
        : q.cancelada
          ? textos.mensajes.invitacionCancelada
          : null;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.usuarios}
        ayuda={textos.ayudas.usuarios}
        acciones={
          puedeInvitar ? (
            <BotonEnlace href="/admin/usuarios/invitar" icono={<UserPlus className="size-5" />}>
              {textos.botones.invitar}
            </BotonEnlace>
          ) : null
        }
      />
      {aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
      {pendientes.length > 0 ? (
        <section aria-labelledby="pendientes" className="hoja flex flex-col gap-3 p-5">
          <h2 id="pendientes" className="text-xl font-semibold">{textos.titulos.invitacionesPendientes}</h2>
          <ul className="flex flex-col divide-y divide-borde">
            {pendientes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <span className="font-semibold [overflow-wrap:anywhere]">{p.email}</span>
                <span className="text-texto-2">{p.rolNombre}</span>
                <span className="numeros text-sm text-texto-2">{fechaHora(p.creadoEn)}</span>
                <form action={cancelarInvitacion} className="ml-auto">
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="version" value={p.version} />
                  <Boton type="submit" variante="terciario" icono={<X className="size-5" />}>
                    {textos.botones.cancelar}
                  </Boton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {filas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinUsuarios}</p>
      ) : (
        <TablaUsuarios usuarios={filas} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
