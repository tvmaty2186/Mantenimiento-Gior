import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaUsuarios } from '../usuarios/TablaUsuarios';

export const metadata: Metadata = { title: 'Personal' };

const CLAVE_PREFERENCIAS = 'tabla:personal';

/**
 * Todo el personal por rol (ADR 088): técnicos, coordinadores, suministros, administrativos, encargados de
 * sucursal y supervisores regionales, con los locales que tiene cada uno. Los roles salen de Roles y permisos.
 */
export default async function PaginaPersonal({ searchParams }: { searchParams: Promise<{ rol?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.ver')) notFound();
  const { rol } = await searchParams;
  const repo = await repositorio();
  const [usuarios, locales, preferencias] = await Promise.all([
    repo.usuariosEmpresa(empresa.id),
    repo.locales(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const nombreLocal = new Map(locales.map((l) => [l.id, l.nombre]));
  const porRol = new Map<string, { nombre: string; cantidad: number }>();
  for (const u of usuarios.filter((x) => x.activo)) {
    const r = porRol.get(u.rolId) ?? { nombre: u.rolNombre, cantidad: 0 };
    r.cantidad += 1;
    porRol.set(u.rolId, r);
  }
  const roles = [...porRol.entries()].sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, 'es'));
  const filas = usuarios
    .filter((u) => !rol || u.rolId === rol)
    .map((u) => ({ ...u, localesTexto: u.locales.map((l) => nombreLocal.get(l) ?? '').filter(Boolean).join(', ') }));
  const chip = (activo: boolean) =>
    `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold whitespace-nowrap ${
      activo ? 'border-marca bg-marca text-sobre-marca' : 'border-borde bg-superficie text-texto hover:bg-marca-suave'
    }`;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.personal}
        ayuda={textos.ayudas.personal}
        acciones={
          puede(permisos, 'usuarios.invitar') ? (
            <BotonEnlace href="/admin/usuarios/invitar" icono={<UserPlus className="size-5" />}>
              {textos.botones.invitar}
            </BotonEnlace>
          ) : null
        }
      />
      <nav aria-label={textos.etiquetas.rol} className="flex flex-wrap gap-2">
        <Link href="/admin/personal" className={chip(!rol)} aria-current={!rol ? 'page' : undefined}>
          {textos.etiquetas.todos} <span className="numeros">{usuarios.filter((u) => u.activo).length}</span>
        </Link>
        {roles.map(([id, r]) => (
          <Link key={id} href={`/admin/personal?rol=${encodeURIComponent(id)}`} className={chip(rol === id)} aria-current={rol === id ? 'page' : undefined}>
            {r.nombre} <span className="numeros">{r.cantidad}</span>
          </Link>
        ))}
      </nav>
      {filas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinUsuarios}</p>
      ) : (
        <TablaUsuarios usuarios={filas} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
