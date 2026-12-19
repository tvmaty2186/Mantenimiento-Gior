import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { UserPlus, X } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { fechaHora } from '@/lib/fechas';
import { cancelarInvitacion } from '../usuarios/acciones';
import { TablaUsuarios } from '../usuarios/TablaUsuarios';

export const metadata: Metadata = { title: 'Personal' };

const CLAVE_PREFERENCIAS = 'tabla:personal';

export type FiltrosPersonal = { rol?: string; baja?: string; invitado?: string; agregado?: string; guardado?: string; cancelada?: string; eliminado?: string };

/**
 * Todo el personal por rol (ADR 088): técnicos, coordinadores, suministros, administrativos, encargados de
 * sucursal y supervisores regionales, con los locales que tiene cada uno. Los roles salen de Roles y permisos.
 * Es la única lista de personas (ADR 103): Usuarios lleva acá. Los dados de baja van aparte, en su chip.
 */
export default async function PaginaPersonal({ searchParams }: { searchParams: Promise<FiltrosPersonal> }) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.ver')) notFound();
  const q = await searchParams;
  const { rol } = q;
  const verBajas = q.baja === '1';
  const repo = await repositorio();
  const puedeInvitar = puede(permisos, 'usuarios.invitar');
  const [usuarios, pendientes, locales, preferencias] = await Promise.all([
    repo.usuariosEmpresa(empresa.id),
    puedeInvitar ? repo.invitacionesPendientes(empresa.id) : Promise.resolve([]),
    repo.locales(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const bajas = usuarios.filter((u) => !u.activo).length;
  const aviso = q.invitado
    ? textos.mensajes.usuarioInvitado
    : q.agregado
      ? textos.mensajes.usuarioAgregado
      : q.guardado
        ? textos.mensajes.usuarioGuardado
        : q.cancelada
          ? textos.mensajes.invitacionCancelada
          : q.eliminado
            ? textos.mensajes.usuarioEliminado
            : null;
  const nombreLocal = new Map(locales.map((l) => [l.id, l.nombre]));
  const nombrePersona = new Map(usuarios.map((u) => [u.usuarioId, `${u.nombre} ${u.apellido}`.trim() || u.nombreUsuario || u.email]));
  const porRol = new Map<string, { nombre: string; cantidad: number }>();
  for (const u of usuarios.filter((x) => x.activo)) {
    const r = porRol.get(u.rolId) ?? { nombre: u.rolNombre, cantidad: 0 };
    r.cantidad += 1;
    porRol.set(u.rolId, r);
  }
  const roles = [...porRol.entries()].sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, 'es'));
  const filas = usuarios
    .filter((u) => (verBajas ? !u.activo : u.activo && (!rol || u.rolId === rol)))
    .map((u) => ({
      ...u,
      localesTexto: u.locales.map((l) => nombreLocal.get(l) ?? '').filter(Boolean).join(', '),
      tecnicosTexto: (u.tecnicos ?? []).map((t) => nombrePersona.get(t) ?? '').filter(Boolean).join(', '),
    }));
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
          puedeInvitar ? (
            <BotonEnlace href="/admin/usuarios/invitar" icono={<UserPlus className="size-5" />}>
              {textos.botones.invitar}
            </BotonEnlace>
          ) : null
        }
      />
      <nav aria-label={textos.etiquetas.rol} className="flex flex-wrap gap-2">
        <Link href="/admin/personal" className={chip(!rol && !verBajas)} aria-current={!rol && !verBajas ? 'page' : undefined}>
          {textos.etiquetas.todos} <span className="numeros">{usuarios.filter((u) => u.activo).length}</span>
        </Link>
        {roles.map(([id, r]) => (
          <Link key={id} href={`/admin/personal?rol=${encodeURIComponent(id)}`} className={chip(rol === id)} aria-current={rol === id ? 'page' : undefined}>
            {r.nombre} <span className="numeros">{r.cantidad}</span>
          </Link>
        ))}
        {bajas > 0 ? (
          <Link href="/admin/personal?baja=1" className={chip(verBajas)} aria-current={verBajas ? 'page' : undefined}>
            {textos.etiquetas.dadosDeBaja} <span className="numeros">{bajas}</span>
          </Link>
        ) : null}
      </nav>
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
        <TablaUsuarios usuarios={filas} yoId={sesion.usuarioId} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
