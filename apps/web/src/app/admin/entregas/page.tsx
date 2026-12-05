import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PackagePlus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaEntregas } from './TablaEntregas';

export const metadata: Metadata = { title: 'Entregas' };

const CLAVE_PREFERENCIAS = 'tabla:entregas';

export default async function PaginaEntregas() {
  const { empresa, permisos } = await contexto();
  const registra = puede(permisos, 'entregas.registrar');
  if (!empresa || !(registra || puede(permisos, 'entregas.ver'))) notFound();
  const repo = await repositorio();
  const [entregas, preferencias] = await Promise.all([repo.entregas(empresa.id), repo.preferencia(CLAVE_PREFERENCIAS, empresa.id)]);
  const pendientes = entregas.filter((x) => x.estado === 'pendiente').length;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.entregas}
        ayuda={textos.ayudas.entregas}
        acciones={
          registra ? (
            <BotonEnlace href="/admin/entregas/nueva" icono={<PackagePlus className="size-5" />}>
              {textos.botones.nuevaEntrega}
            </BotonEnlace>
          ) : null
        }
      />
      {pendientes > 0 ? (
        <Alerta tono="info">{pendientes === 1 ? 'Hay 1 entrega pendiente.' : `Hay ${pendientes} entregas pendientes.`}</Alerta>
      ) : null}
      {entregas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinEntregas}</Alerta>
      ) : (
        <TablaEntregas
          filas={entregas}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
