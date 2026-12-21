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
import { TablaPedidosEntregar } from './TablaPedidosEntregar';

export const metadata: Metadata = { title: 'Entregas' };

// v2: columnas reordenadas el 21/12 (lo guardado antes no aplica).
const CLAVE_PREFERENCIAS = 'tabla:entregas-v2';
const CLAVE_PEDIDOS = 'tabla:pedidos-para-entregar-v2';

export default async function PaginaEntregas() {
  const { empresa, permisos } = await contexto();
  const registra = puede(permisos, 'entregas.registrar');
  if (!empresa || !(registra || puede(permisos, 'entregas.ver'))) notFound();
  const repo = await repositorio();
  const [entregas, preferencias, pedidos, prefPedidos] = await Promise.all([
    repo.entregas(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
    // Solicitudes con cosas por entregar (ADR 129): desde acá se arman entregas totales o parciales.
    registra ? repo.solicitudesParaEntregar(empresa.id) : Promise.resolve([]),
    registra ? repo.preferencia(CLAVE_PEDIDOS, empresa.id) : Promise.resolve(null),
  ]);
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
      {pedidos.length > 0 ? (
        <section aria-labelledby="pedidos" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="pedidos" className="text-xl font-semibold">{textos.titulos.pedidosParaEntregar}</h2>
            <p className="text-texto-2">{textos.ayudas.pedidosParaEntregar}</p>
          </div>
          <TablaPedidosEntregar
            filas={pedidos}
            preferencias={(prefPedidos as PreferenciasTabla | null) ?? undefined}
            clavePreferencias={CLAVE_PEDIDOS}
          />
        </section>
      ) : null}
      <section aria-labelledby="cargadas" className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="cargadas" className="text-xl font-semibold">{textos.titulos.entregasCargadas}</h2>
          <p className="text-texto-2">{textos.ayudas.entregasCargadas}</p>
        </div>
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
      </section>
    </div>
  );
}
