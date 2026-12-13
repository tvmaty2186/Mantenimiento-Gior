import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { SeccionImagen } from '@/componentes/SeccionImagen';
import { guardarLogoMiEmpresa } from '../marca/accionesImagen';
import { ControlStock } from './ControlStock';

export const metadata: Metadata = { title: 'Mi empresa' };

/** El administrador de la empresa cambia su logo (ADR 044). Quién puede, lo decide la base (configuracion.administrar). */
export default async function PaginaMiEmpresa({ searchParams }: { searchParams: Promise<{ imagen?: string; stock?: string }> }) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !(sesion.esSuperadmin || puede(permisos, 'configuracion.administrar'))) notFound();
  const q = await searchParams;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={`${textos.titulos.miEmpresa} · ${empresa.nombre}`} ayuda={textos.ayudas.miEmpresa} />
      {q.imagen ? <Alerta tono="exito">{textos.mensajes.imagenGuardada}</Alerta> : null}
      {q.stock ? <Alerta tono="exito">{textos.mensajes.controlStockGuardado}</Alerta> : null}
      <SeccionImagen
        titulo={textos.titulos.logoEmpresa}
        ayuda={textos.ayudas.logoEmpresa}
        url={empresa.logoUrl}
        alt={`${textos.titulos.logoEmpresa}: ${empresa.nombre}`}
        accion={guardarLogoMiEmpresa}
      />
      <ControlStock usaStock={empresa.usaStock} />
    </div>
  );
}
