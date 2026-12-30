import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { ArrowLeftRight } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { AvisoSinDepositos } from '@/componentes/AvisoSinDepositos';
import { CATEGORIA_ARTICULO, TIPO_MOVIMIENTO, cantidadConUnidad, codigoOrden, estadoStock } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { FormularioArticulo } from '../../FormularioArticulo';
import { ZonaEliminar } from '@/componentes/eliminar/ZonaEliminar';
import { AvisoFoto, FotoFicha } from '@/componentes/foto/FotoFicha';
import { HistorialPlegable } from '@/componentes/HistorialPlegable';

export const metadata: Metadata = { title: 'Artículo' };

export default async function PaginaArticulo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; guardado?: string; movimiento?: string; sinCambios?: string; foto?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  const administra = puede(permisos, 'articulos.administrar');
  if (!empresa || !(administra || puede(permisos, 'stock.ver'))) notFound();
  const { id } = await params;
  const q = await searchParams;
  const repo = await repositorio();
  const articulo = await repo.articulo(empresa.id, id);
  if (!articulo) notFound();
  const [depositos, saldos, movimientos] = await Promise.all([
    repo.depositos(empresa.id),
    repo.saldosStock(empresa.id),
    repo.movimientosStock(empresa.id, { articuloId: id }),
  ]);
  const mueve = empresa.usaStock && (puede(permisos, 'stock.mover') || puede(permisos, 'stock.ajustar')) && articulo.activo;
  // Inactivo dice "Inactivo" y no "Sin stock"; sin control de stock no hay estado de stock (informe del 15/12).
  const estado = !articulo.activo
    ? { tono: 'neutro' as const, texto: textos.estados.inactivo }
    : empresa.usaStock
      ? estadoStock(articulo.stockTotal, articulo.stockMinimo)
      : null;
  const porDeposito = depositos
    .map((d) => ({ d, cantidad: saldos.find((s) => s.articuloId === id && s.depositoId === d.id)?.cantidad ?? 0 }))
    .filter((x) => x.d.activo || x.cantidad !== 0);

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={articulo.nombre}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            {estado ? <Insignia tono={estado.tono}>{estado.texto}</Insignia> : null}
            {empresa.usaStock ? (
              <span className="numeros">
                {textos.etiquetas.stockTotal}: {cantidadConUnidad(articulo.stockTotal, articulo.unidad)}
              </span>
            ) : null}
            <span>{articulo.codigo}</span>
            <span>{CATEGORIA_ARTICULO[articulo.categoria]}</span>
          </span>
        }
        acciones={
          mueve ? (
            <BotonEnlace href={`/admin/stock/movimiento?articulo=${articulo.id}`} icono={<ArrowLeftRight className="size-5" />}>
              {textos.botones.registrarMovimiento}
            </BotonEnlace>
          ) : null
        }
      />
      {q.creado ? <Alerta tono="exito">{textos.mensajes.articuloCreado}</Alerta> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.articuloGuardado}</Alerta> : null}
      {q.movimiento ? <Alerta tono="exito">{textos.mensajes.movimientoRegistrado}</Alerta> : null}
      {q.sinCambios ? <Alerta tono="info">{textos.mensajes.ajusteSinCambios}</Alerta> : null}
      <AvisoFoto valor={q.foto} />

      <FotoFicha entidad="articulo" id={articulo.id} nombre={articulo.nombre} fotoId={articulo.fotoId} ayuda={textos.ayudas.fotoArticulo} administra={administra} />

      <section aria-labelledby="por-deposito" className="hoja flex flex-col gap-4 p-5">
        <h2 id="por-deposito" className="text-xl font-semibold">{textos.titulos.stockPorDeposito}</h2>
        {porDeposito.length === 0 ? (
          <AvisoSinDepositos />
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {porDeposito.map(({ d, cantidad }) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <span className="font-semibold">{d.nombre}</span>
                <span className="numeros font-semibold">{cantidadConUnidad(cantidad, articulo.unidad)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {administra ? <FormularioArticulo key={articulo.version} articulo={articulo} /> : null}

      <HistorialPlegable titulo={textos.titulos.ultimosMovimientos} cantidad={movimientos.length} abiertoAlInicio>
        {movimientos.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinMovimientos}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {movimientos.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <span className="numeros w-24 shrink-0 font-semibold">
                  {m.cantidad > 0 ? '+' : '−'}
                  {cantidadConUnidad(Math.abs(m.cantidad), m.unidad)}
                </span>
                <span className="font-semibold">{TIPO_MOVIMIENTO[m.tipo]}</span>
                <span className="text-texto-2">{m.depositoNombre}</span>
                {m.otId && m.otNumero !== null ? (
                  <Link href={`/admin/ordenes/${m.otId}`} className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                    {codigoOrden(m.otNumero)}
                  </Link>
                ) : null}
                {m.motivo ? <span className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">{m.motivo}</span> : null}
                <span className="numeros text-sm text-texto-2">
                  {fechaHora(m.creadoEn)} · {m.registradoPorNombre}
                </span>
              </li>
            ))}
          </ul>
        )}
      </HistorialPlegable>
      {administra ? <ZonaEliminar tipo="articulo" id={articulo.id} /> : null}
    </div>
  );
}
