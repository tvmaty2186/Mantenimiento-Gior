import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { PermisosPorModulo } from '../PermisosPorModulo';

export const metadata: Metadata = { title: 'Permisos del rol' };

/** Un rol con sus permisos por módulo y casillas (informe de prueba 16/12). */
export default async function PaginaRol({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'roles.ver')) notFound();
  const rol = (await (await repositorio()).roles(empresa.id)).find((r) => r.id === id);
  if (!rol) notFound();
  const editable = puede(permisos, 'roles.administrar', 'empresa');
  return (
    <div className="flex flex-col gap-6">
      <Encabezado titulo={rol.nombre} ayuda={rol.descripcion || textos.ayudas.permisosDelRol} />
      {editable ? null : <Alerta tono="info">{textos.mensajes.sinPermisoEditar}</Alerta>}
      <PermisosPorModulo key={`${rol.id}-${rol.version}`} rol={rol} editable={editable} />
    </div>
  );
}
