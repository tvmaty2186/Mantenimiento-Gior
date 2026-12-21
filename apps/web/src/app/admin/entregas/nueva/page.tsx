import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEntrega } from '../FormularioEntrega';
import { TablaPedidosEntregar } from '../TablaPedidosEntregar';

export const metadata: Metadata = { title: 'Nueva entrega' };

const CLAVE_PEDIDOS = 'tabla:pedidos-para-entregar';

export default async function PaginaNuevaEntrega() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'entregas.registrar')) notFound();
  const repo = await repositorio();
  // Las solicitudes activas también se ven acá: "Nueva entrega" solo mostraba el catálogo (pedido del dueño, 21/12).
  const [tecnicos, sitios, articulos, depositos, pedidos, prefPedidos] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.sitios(empresa.id),
    repo.articulos(empresa.id),
    empresa.usaStock ? repo.depositos(empresa.id) : Promise.resolve([]),
    repo.solicitudesParaEntregar(empresa.id),
    repo.preferencia(CLAVE_PEDIDOS, empresa.id),
  ]);
  const activos = sitios.filter((s) => s.activo);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevaEntrega} ayuda={textos.ayudas.entregas} />
      {pedidos.length > 0 ? (
        <section aria-labelledby="pedidos" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="pedidos" className="text-xl font-semibold">{textos.titulos.pedidosParaEntregar}</h2>
            <p className="text-texto-2">{textos.ayudas.entregaDeSolicitud}</p>
          </div>
          <TablaPedidosEntregar
            filas={pedidos}
            preferencias={(prefPedidos as PreferenciasTabla | null) ?? undefined}
            clavePreferencias={CLAVE_PEDIDOS}
          />
        </section>
      ) : null}
      <section aria-labelledby={pedidos.length > 0 ? 'sin-solicitud' : undefined} className="hoja flex flex-col gap-4 p-5">
        {pedidos.length > 0 ? (
          <h2 id="sin-solicitud" className="text-xl font-semibold">{textos.titulos.entregaSinSolicitud}</h2>
        ) : null}
        <FormularioEntrega
          tecnicos={tecnicos.map((t) => ({ id: t.id, nombre: t.nombre }))}
          sitios={activos.map((s) => ({ id: s.id, nombre: s.nombre }))}
          puedeCrearSitio={puede(permisos, 'configuracion.administrar')}
          articulos={articulos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre, codigo: a.codigo, unidad: a.unidad, categoria: a.categoria }))}
          usaStock={empresa.usaStock}
          depositos={depositos.filter((d) => d.activo).map((d) => ({ id: d.id, nombre: d.nombre }))}
        />
      </section>
    </div>
  );
}
