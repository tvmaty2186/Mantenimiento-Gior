import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import Link from '@/componentes/Enlace';
import { MatrizPermisos } from './MatrizPermisos';
import { NuevoRol } from './NuevoRol';

export const metadata: Metadata = { title: 'Roles y permisos' };

const CLAVE_PREFERENCIAS = 'tabla:roles_matriz';

export default async function PaginaRoles() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'roles.ver')) notFound();
  const repo = await repositorio();
  const [roles, preferencias] = await Promise.all([
    repo.roles(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const editable = puede(permisos, 'roles.administrar', 'empresa');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.roles}</h1>
          <p className="mt-1 max-w-3xl text-texto-2">{textos.ayudas.alcances}</p>
        </div>
      </div>
      {editable ? (
        <NuevoRol roles={roles.map((r) => ({ id: r.id, nombre: r.nombre }))} />
      ) : (
        <Alerta tono="info">{textos.mensajes.sinPermisoEditar}</Alerta>
      )}
      <section aria-labelledby="lista-roles" className="hoja flex flex-col gap-3 p-5">
        <h2 id="lista-roles" className="text-xl font-semibold">{textos.titulos.roles}</h2>
        <p className="text-texto-2">{textos.ayudas.elegiRol}</p>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {roles.map((r) => (
            <li key={r.id}>
              <Link
                href={`/admin/roles/${encodeURIComponent(r.id)}`}
                className="flex min-h-11 flex-col justify-center rounded border border-borde px-4 py-2 hover:bg-superficie-2"
              >
                <span className="font-semibold text-marca underline underline-offset-4">{r.nombre}</span>
                <span className="text-sm text-texto-2">
                  {Object.keys(r.permisos).length} {textos.etiquetas.permisosMarcados}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <h2 className="text-xl font-semibold">{textos.titulos.todosLosRoles}</h2>
      <MatrizPermisos
        roles={roles}
        editable={editable}
        preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
        clavePreferencias={CLAVE_PREFERENCIAS}
      />
    </div>
  );
}
