import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, LogIn } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEmpresa, FormularioInvitarAdmin } from '../FormularioEmpresa';
import { trabajarEn } from './trabajar';
import { SeccionImagen } from '@/componentes/SeccionImagen';
import { guardarLogoEmpresa } from '../../marca/accionesImagen';

export const metadata: Metadata = { title: 'Empresa' };

const AVISO_CREADA: Record<string, string> = {
  invitado: textos.mensajes.empresaCreadaInvitado,
  agregado: textos.mensajes.empresaCreadaAgregado,
  sin_invitar: textos.mensajes.empresaCreada,
};

export default async function PaginaEmpresa({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; invitado?: string; error?: string; imagen?: string }>;
}) {
  const { sesion, empresas } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const id = decodeURIComponent((await params).id);
  const q = await searchParams;
  const e = (await (await repositorio()).empresasGior()).find((x) => x.id === id);
  if (!e) notFound();
  const sinAdmin = e.administradores.length === 0 && e.invitados.length === 0;
  const aviso = q.creada
    ? AVISO_CREADA[q.creada]
    : q.invitado
      ? textos.mensajes.adminInvitado
      : q.imagen
        ? textos.mensajes.imagenGuardada
        : null;
  const logoUrl = empresas.find((x) => x.id === id)?.logoUrl ?? null;
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/empresas" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={e.nombre}
        ayuda={e.cuit ? `${textos.etiquetas.cuit} ${e.cuit}` : undefined}
        acciones={
          e.activo ? (
            <form action={trabajarEn}>
              <input type="hidden" name="id" value={e.id} />
              <Boton type="submit" variante="secundario" icono={<LogIn className="size-5" />}>
                {textos.botones.trabajarAca}
              </Boton>
            </form>
          ) : null
        }
      />
      {aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
      {q.error ? <Alerta tono="peligro">{q.error}</Alerta> : null}
      {sinAdmin && e.activo ? <Alerta tono="alerta">{textos.mensajes.empresaSinAdmin}</Alerta> : null}
      <section className="hoja p-5">
        <FormularioEmpresa modo="editar" valores={{ id: e.id, nombre: e.nombre, cuit: e.cuit, activo: e.activo, version: e.version }} />
      </section>
      {e.activo ? (
        <SeccionImagen
          titulo={textos.titulos.logoEmpresa}
          ayuda={textos.ayudas.logoEmpresa}
          url={logoUrl}
          alt={`${textos.titulos.logoEmpresa}: ${e.nombre}`}
          accion={guardarLogoEmpresa.bind(null, e.id)}
        />
      ) : null}
      <section aria-labelledby="administracion" className="hoja flex flex-col gap-4 p-5">
        <h2 id="administracion" className="text-xl font-semibold">{textos.etiquetas.administracion}</h2>
        {e.administradores.length + e.invitados.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {e.administradores.map((a) => (
              <li key={a} className="[overflow-wrap:anywhere]">{a}</li>
            ))}
            {e.invitados.map((a) => (
              <li key={a} className="[overflow-wrap:anywhere]">
                {a} <span className="text-texto-2">({textos.estados.sinEntrar.toLowerCase()})</span>
              </li>
            ))}
          </ul>
        ) : null}
        {e.activo ? (
          <>
            <h3 className="font-semibold">{textos.titulos.invitarAdministrador}</h3>
            <FormularioInvitarAdmin empresaId={e.id} />
          </>
        ) : null}
      </section>
    </div>
  );
}
