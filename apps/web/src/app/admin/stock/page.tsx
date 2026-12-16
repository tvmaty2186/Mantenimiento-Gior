import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeftRight, Plus, Warehouse } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { AvisoSinDepositos } from '@/componentes/AvisoSinDepositos';
import { AvisoStockApagado } from '@/componentes/AvisoStockApagado';
import { BotonExportar } from '@/componentes/BotonExportar';
import { TablaStock } from './TablaStock';
import { Suspense } from 'react';
import { AvisoEliminado } from '@/componentes/eliminar/AvisoEliminado';

export const metadata: Metadata = { title: 'Stock' };

const CLAVE_PREFERENCIAS = 'tabla:stock';

export default async function PaginaStock() {
  const { empresa, permisos } = await contexto();
  const administra = puede(permisos, 'articulos.administrar');
  if (!empresa || !(administra || puede(permisos, 'stock.ver'))) notFound();
  const usaStock = empresa.usaStock;
  const mueve = usaStock && (puede(permisos, 'stock.mover') || puede(permisos, 'stock.ajustar'));
  const repo = await repositorio();
  const [articulos, depositos, saldos, preferencias] = await Promise.all([
    repo.articulos(empresa.id),
    repo.depositos(empresa.id),
    repo.saldosStock(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const filas = articulos.map((a) => ({
    ...a,
    porDeposito: Object.fromEntries(saldos.filter((s) => s.articuloId === a.id).map((s) => [s.depositoId, s.cantidad])),
  }));
  const activos = articulos.filter((a) => a.activo && a.stockMinimo > 0);
  // Sin control de stock no hay cantidades que mirar: solo la lista de artículos (ADR 083).
  const sinStock = usaStock ? activos.filter((a) => a.stockTotal <= 0).length : 0;
  const bajoMinimo = usaStock ? activos.filter((a) => a.stockTotal > 0 && a.stockTotal < a.stockMinimo).length : 0;

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={usaStock ? textos.titulos.stock : textos.titulos.articulos}
        ayuda={usaStock ? textos.ayudas.stock : textos.ayudas.articulosSinStock}
        acciones={
          <>
            {mueve && depositos.length > 0 && articulos.length > 0 ? (
              <BotonEnlace href="/admin/stock/movimiento" icono={<ArrowLeftRight className="size-5" />}>
                {textos.botones.registrarMovimiento}
              </BotonEnlace>
            ) : null}
            {administra ? (
              <BotonEnlace href="/admin/stock/articulos/nuevo" variante="secundario" icono={<Plus className="size-5" />}>
                {textos.botones.nuevoArticulo}
              </BotonEnlace>
            ) : null}
            {usaStock ? (
              <BotonEnlace href="/admin/stock/depositos" variante="secundario" icono={<Warehouse className="size-5" />}>
                {textos.botones.depositos}
              </BotonEnlace>
            ) : null}
            <BotonExportar que="stock" permisos={permisos} />
          </>
        }
      />
      <Suspense fallback={null}>
        <AvisoEliminado />
      </Suspense>
      {sinStock > 0 ? (
        <Alerta tono="peligro">{sinStock === 1 ? 'Hay 1 artículo sin stock.' : `Hay ${sinStock} artículos sin stock.`}</Alerta>
      ) : null}
      {bajoMinimo > 0 ? (
        <Alerta tono="alerta">
          {bajoMinimo === 1 ? 'Hay 1 artículo bajo el mínimo.' : `Hay ${bajoMinimo} artículos bajo el mínimo.`}
        </Alerta>
      ) : null}
      {usaStock && depositos.length === 0 ? <AvisoSinDepositos /> : null}
      {!usaStock ? <AvisoStockApagado puedeActivar={puede(permisos, 'configuracion.administrar')} /> : null}
      {articulos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinArticulos}</Alerta>
      ) : (
        <TablaStock
          filas={filas}
          depositos={usaStock ? depositos.filter((d) => d.activo).map((d) => ({ id: d.id, nombre: d.nombre })) : []}
          usaStock={usaStock}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
