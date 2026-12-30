import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/componentes/Enlace';
import { Send, Wrench } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, clasesBoton, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioUsuario } from '../FormularioUsuario';
import { EnlaceWhatsapp } from '../EnlaceWhatsapp';
import { PonerContrasena } from '../PonerContrasena';
import { EliminarUsuario } from '../EliminarUsuario';
import { FormularioLegajo } from '@/componentes/legajo/FormularioLegajo';
import { SIN_MAIL } from '@/lib/datos/tipos';
import { reenviar } from '../acciones';

export const metadata: Metadata = { title: 'Usuario' };

export default async function PaginaUsuario({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reenviado?: string; error?: string; guardado?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.ver')) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const repo = await repositorio();
  const [usuarios, rolesAsignables, locales, tecnicosEmpresa] = await Promise.all([
    repo.usuariosEmpresa(empresa.id),
    repo.rolesAsignables(empresa.id),
    repo.locales(empresa.id),
    repo.tecnicos(empresa.id),
  ]);
  // También por el id de la persona: así llega "Ver su ficha" después de invitarla (ADR 184).
  const u = usuarios.find((x) => x.membresiaId === id) ?? usuarios.find((x) => x.usuarioId === id);
  if (!u) notFound();
  // Herramientas a cargo (ADR 078): avisar antes (o después) de desactivar a alguien que todavía tiene cosas.
  const veHerramientas = puede(permisos, 'herramientas.ver') || puede(permisos, 'herramientas.administrar');
  const herramientas = veHerramientas
    ? ((await repo.aCargo(empresa.id)).find((t) => t.tecnicoId === u.usuarioId)?.herramientas.length ?? 0)
    : 0;
  const esVos = u.usuarioId === sesion.usuarioId;
  // ADR 116: a alguien de tu mismo nivel o de uno mayor solo lo ves.
  const soloVer = !esVos && !u.gestionable;
  const [legajo, sectores] = await Promise.all([repo.legajo(empresa.id, u.usuarioId), repo.sectoresLegajo(empresa.id)]);
  const editaLegajo = esVos || (!soloVer && (puede(permisos, 'usuarios.editar') || puede(permisos, 'usuarios.invitar')));
  const sinMail = u.email.endsWith(SIN_MAIL);
  // Enlace para elegir clave (ADR 109): para cualquiera activo, haya entrado o no. La base decide si se puede.
  const puedeEnlace = u.activo && !esVos && !soloVer && puede(permisos, 'usuarios.invitar');
  const pendiente = puedeEnlace && !u.ultimoIngreso;
  // ADR 139: eliminar, con los mismos límites (nunca a uno mismo ni a alguien de tu nivel o mayor).
  // El mail se cambia en el legajo.
  const puedeEliminar = !esVos && !soloVer && puede(permisos, 'usuarios.desactivar');
  // El rol actual siempre aparece en la lista, aunque quien edita no lo pueda dar.
  const roles = rolesAsignables.some((r) => r.id === u.rolId)
    ? rolesAsignables
    : [{ id: u.rolId, nombre: u.rolNombre, usaLocales: false }, ...rolesAsignables];
  const nombre = `${u.nombre} ${u.apellido}`.trim() || u.nombreUsuario || u.email;
  const esTecnico = (puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar')) && tecnicosEmpresa.some((t) => t.id === u.usuarioId);
  // Técnicos a cargo (ADR 132): los técnicos de la empresa menos la misma persona; los ya elegidos siempre aparecen.
  const nombrePersona = new Map(usuarios.map((x) => [x.usuarioId, `${x.nombre} ${x.apellido}`.trim() || x.nombreUsuario || x.email]));
  const tecnicos = [
    ...tecnicosEmpresa.filter((t) => t.id !== u.usuarioId),
    ...(u.tecnicos ?? []).filter((id) => !tecnicosEmpresa.some((t) => t.id === id)).map((id) => ({ id, nombre: nombrePersona.get(id) ?? id })),
  ];
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={nombre}
        ayuda={[sinMail ? '' : u.email, u.nombreUsuario ? `${textos.etiquetas.nombreUsuario}: ${u.nombreUsuario}` : ''].filter(Boolean).join(' · ')}
        acciones={
          <>
            {/* Especialidades y locales donde trabaja se editan en la ficha del técnico (ADR 184). */}
            {esTecnico ? (
              <Link href={`/admin/tecnicos/${u.usuarioId}`} className={clasesBoton({ variante: 'secundario' })}>
                <span aria-hidden="true" className="inline-flex size-5 items-center justify-center">
                  <Wrench className="size-5" />
                </span>
                <span>{textos.botones.fichaTecnico}</span>
              </Link>
            ) : null}
            {puedeEnlace && !sinMail ? (
              <form action={reenviar}>
                <input type="hidden" name="membresiaId" value={u.membresiaId} />
                <input type="hidden" name="usuarioId" value={u.usuarioId} />
                <Boton type="submit" variante="secundario" icono={<Send className="size-5" />}>
                  {pendiente ? textos.botones.reenviarMail : textos.botones.mailClaveNueva}
                </Boton>
              </form>
            ) : null}
          </>
        }
      />
      {q.reenviado ? <Alerta tono="exito">{textos.mensajes.invitacionReenviada}</Alerta> : null}
      {q.error ? <Alerta tono="peligro">{q.error.slice(0, 200)}</Alerta> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.legajoGuardado}</Alerta> : null}
      {esVos ? <Alerta tono="info">{textos.mensajes.esVos}</Alerta> : null}
      {soloVer && (puede(permisos, 'usuarios.editar') || puede(permisos, 'usuarios.desactivar')) ? (
        <Alerta tono="info">{textos.mensajes.usuarioDeTuNivel}</Alerta>
      ) : null}
      {puedeEnlace ? <EnlaceWhatsapp usuarioId={u.usuarioId} claveNueva={!pendiente} /> : null}
      {puedeEnlace ? <PonerContrasena usuarioId={u.usuarioId} usuario={u.nombreUsuario ?? u.email} /> : null}
      {herramientas > 0 ? (
        <Alerta tono="alerta">
          {(herramientas === 1
            ? u.activo ? textos.mensajes.tieneUnaHerramienta : textos.mensajes.desactivadoConUnaHerramienta
            : (u.activo ? textos.mensajes.tieneHerramientas : textos.mensajes.desactivadoConHerramientas).replace('{n}', String(herramientas)))}{' '}
          <Link href="/admin/herramientas/a-cargo" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            {textos.botones.verACargo}
          </Link>
        </Alerta>
      ) : null}
      <section className="hoja p-5">
        <FormularioUsuario
          modo="editar"
          roles={roles}
          locales={locales.filter((l) => l.activo || u.locales.includes(l.id)).map((l) => ({ id: l.id, nombre: l.nombre }))}
          tecnicos={tecnicos}
          valores={{ membresiaId: u.membresiaId, version: u.version, rolId: u.rolId, locales: u.locales, activo: u.activo, tecnicos: u.tecnicos ?? [] }}
          esVos={esVos}
          puedeEditar={!soloVer && puede(permisos, 'usuarios.editar')}
          puedeDesactivar={!soloVer && puede(permisos, 'usuarios.desactivar')}
        />
      </section>
      {legajo ? (
        <section aria-labelledby="legajo" className="hoja flex flex-col gap-4 p-5">
          <h2 id="legajo" className="text-xl font-semibold">{textos.titulos.legajo}</h2>
          <FormularioLegajo
            legajo={legajo}
            modo={esVos ? 'propio' : 'editar'}
            volver={`/admin/usuarios/${encodeURIComponent(u.membresiaId)}`}
            sectores={sectores}
            editable={editaLegajo}
          />
        </section>
      ) : null}
      {puedeEliminar ? <EliminarUsuario usuarioId={u.usuarioId} nombre={nombre} /> : null}
    </div>
  );
}
