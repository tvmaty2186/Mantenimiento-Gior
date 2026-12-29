import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioDocumento } from '../FormularioDocumento';
import { opcionesDocumento } from '../datos';

export const metadata: Metadata = { title: 'Nuevo documento' };

export default async function PaginaNuevoDocumento({ searchParams }: { searchParams: Promise<{ local?: string; vehiculo?: string; equipoNuevo?: string; borrador?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'documentos.subir') || puede(permisos, 'documentos.administrar'))) notFound();
  const { local, vehiculo, equipoNuevo, borrador } = await searchParams;
  const repo = await repositorio();
  const opciones = await opcionesDocumento(repo, empresa.id);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevoDocumento} ayuda={textos.ayudas.documentos} />
      {equipoNuevo ? <Alerta tono="exito">{textos.mensajes.equipoElegido}</Alerta> : null}
      <FormularioDocumento
        {...opciones}
        localInicial={opciones.locales.some((l) => l.id === local) ? local : undefined}
        vehiculoInicial={opciones.vehiculos.some((v) => v.id === vehiculo) ? vehiculo : undefined}
        equipoInicial={equipoNuevo ?? ''}
        restaurar={borrador === '1'}
        puedeCrearEquipo={puede(permisos, 'equipos.crear')}
      />
    </div>
  );
}
