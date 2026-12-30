import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { AvisoSinDepositos } from '@/componentes/AvisoSinDepositos';
import { codigoOrden } from '@/componentes/estados';
import { FormularioMovimiento } from '../FormularioMovimiento';
import { OT_ABIERTAS } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Registrar movimiento' };

export default async function PaginaMovimiento({ searchParams }: { searchParams: Promise<{ articulo?: string; ot?: string }> }) {
  const { empresa, permisos } = await contexto();
  const mueve = puede(permisos, 'stock.mover');
  const ajusta = puede(permisos, 'stock.ajustar');
  if (!empresa || !(mueve || ajusta)) notFound();
  const { articulo, ot } = await searchParams;
  const repo = await repositorio();
  const [articulos, depositos, saldos, abiertas, pedida] = await Promise.all([
    repo.articulos(empresa.id),
    repo.depositos(empresa.id),
    repo.saldosStock(empresa.id),
    mueve ? repo.ordenes(empresa.id, { estados: OT_ABIERTAS }) : Promise.resolve([]),
    mueve && ot ? repo.orden(empresa.id, ot).catch(() => null) : Promise.resolve(null),
  ]);
  // Egresos a una OT (ADR 076): las que siguen abiertas, más la pedida aunque ya esté finalizada.
  const ordenes = [...(pedida && !abiertas.some((o) => o.id === pedida.id) ? [pedida] : []), ...abiertas]
    .map((o) => ({ id: o.id, nombre: `${codigoOrden(o.numero)} · ${o.titulo}` }));
  const otInicial = ordenes.some((o) => o.id === ot) ? ot : undefined;
  const activos = articulos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: `${a.nombre} (${a.codigo})`, unidad: a.unidad }));
  const deps = depositos.filter((d) => d.activo).map((d) => ({ id: d.id, nombre: d.nombre }));
  const tipos = [
    ...(mueve ? (['ingreso', 'egreso', 'transferencia'] as const) : []),
    ...(ajusta ? (['ajuste'] as const) : []),
  ];
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.registrarMovimiento} ayuda={textos.ayudas.stock} />
      {articulo && articulos.some((a) => a.id === articulo && !a.activo) ? <Alerta tono="alerta">{textos.mensajes.articuloInactivo}</Alerta> : null}
      {deps.length === 0 ? (
        <AvisoSinDepositos />
      ) : (
        <FormularioMovimiento
          articulos={activos}
          depositos={deps}
          saldos={Object.fromEntries(saldos.map((x) => [`${x.articuloId}|${x.depositoId}`, x.cantidad]))}
          articuloInicial={activos.some((a) => a.id === articulo) ? articulo : undefined}
          tipos={[...tipos]}
          ordenes={ordenes}
          otInicial={otInicial}
        />
      )}
    </div>
  );
}
