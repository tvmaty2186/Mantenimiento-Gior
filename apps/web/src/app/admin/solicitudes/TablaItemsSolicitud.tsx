import { textos } from '@gior/ui';
import type { ItemSolicitud } from '@/lib/datos';
import { faltaItem } from '@/lib/datos/tipos';
import { cantidadConUnidad } from '@/componentes/estados';
import { NombreConFoto } from '@/componentes/foto/Miniatura';

const numero = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
/** "u" es como se guarda la unidad suelta: se lee "Unidad". */
const unidad = (u: string) => (u === 'u' ? textos.etiquetas.unidadSuelta : u);

/**
 * Lo pedido en una tabla clara (pedido del dueño, 19/12 – ADR 140): ítem, descripción, talle, cantidad y unidad;
 * con entregas, cuánto se entregó, cuánto está en camino y cuánto falta. Sin stock si la empresa no lo usa.
 */
export function TablaItemsSolicitud({
  items,
  conEntregas,
  conStock,
  stock,
  fotos = {},
}: {
  items: ItemSolicitud[];
  conEntregas: boolean;
  /** La empresa usa control de stock: muestra lo apartado (Reservado). */
  conStock: boolean;
  /** Con permiso para ver el stock: lo que hay en el pañol de cada renglón. */
  stock?: ((i: ItemSolicitud) => number | null) | undefined;
  /** Foto de cada artículo pedido (ADR 163). */
  fotos?: Record<string, string>;
}) {
  const foto = (i: ItemSolicitud) => (i.articuloId ? fotos[i.articuloId] ?? null : null);
  const conFotos = items.some(foto);
  const conTalle = items.some((i) => i.talle);
  const conReserva = conStock && items.some((i) => i.reservada > 0);
  const th = 'px-3 py-2 text-sm font-semibold text-texto-2';
  const td = 'px-3 py-3 align-top';
  const tdNum = `${td} numeros whitespace-nowrap text-right`;
  return (
    <div className="overflow-x-auto rounded-lg border border-borde" role="region" aria-label={textos.titulos.loPedido} tabIndex={0}>
      <table className={`w-full border-collapse text-left ${conEntregas || stock || conReserva ? 'min-w-[34rem] sm:min-w-0' : ''}`} data-prueba="tabla-items-solicitud">
        <thead className="bg-superficie">
          <tr className="border-b border-borde">
            <th scope="col" className={`${th} w-14 text-right`}>{textos.etiquetas.item}</th>
            <th scope="col" className={`${th} w-full`}>{textos.etiquetas.descripcion}</th>
            {conTalle ? <th scope="col" className={`${th} hidden sm:table-cell`}>{textos.etiquetas.talle}</th> : null}
            <th scope="col" className={`${th} text-right`}>{textos.etiquetas.cantidad}</th>
            <th scope="col" className={`${th} hidden sm:table-cell`}>{textos.etiquetas.unidad}</th>
            {conEntregas ? (
              <>
                <th scope="col" className={`${th} whitespace-nowrap text-right`}>{textos.etiquetas.entregado}</th>
                <th scope="col" className={`${th} whitespace-nowrap text-right`}>{textos.etiquetas.enCamino}</th>
                <th scope="col" className={`${th} whitespace-nowrap text-right`}>{textos.etiquetas.falta}</th>
              </>
            ) : null}
            {conReserva ? <th scope="col" className={`${th} text-right`}>{textos.estados.reservado}</th> : null}
            {stock ? <th scope="col" className={`${th} text-right`}>{textos.etiquetas.enPanolStock}</th> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => {
            const falta = faltaItem(i);
            const enPanol = stock ? stock(i) : null;
            return (
              <tr key={i.id || n} className="border-b border-borde last:border-0 even:bg-superficie/40">
                <td className={`${td} numeros text-right text-texto-2`}>{n + 1}</td>
                <td className={`${td} [overflow-wrap:anywhere]`}>
                  <NombreConFoto fotoId={foto(i)} conFotos={conFotos} apilada>
                    <span className="font-semibold">{i.descripcion}</span>
                    {i.observaciones ? <span className="block">{i.observaciones}</span> : null}
                    {/* En el celular el talle va abajo de la descripción (sin columna aparte). */}
                    {i.talle ? <span className="block text-sm text-texto-2 sm:hidden">{`${textos.etiquetas.talle} ${i.talle}`}</span> : null}
                  </NombreConFoto>
                </td>
                {conTalle ? <td className={`${td} hidden whitespace-nowrap sm:table-cell`}>{i.talle ?? '—'}</td> : null}
                <td className={`${td} numeros whitespace-nowrap text-right`}>
                  <span className="text-lg font-semibold">{numero(i.cantidad)}</span>
                  {/* En el celular la unidad va al lado de la cantidad. */}
                  <span className="block text-sm text-texto-2 sm:hidden">{unidad(i.unidad)}</span>
                </td>
                <td className={`${td} hidden whitespace-nowrap sm:table-cell`}>{unidad(i.unidad)}</td>
                {conEntregas ? (
                  <>
                    <td title={`${textos.etiquetas.entregado}: ${cantidadConUnidad(i.entregada, i.unidad)}`} className={`${tdNum} ${i.entregada > 0 ? 'font-semibold text-exito' : 'text-texto-2'}`}>{numero(i.entregada)}</td>
                    <td title={`${textos.etiquetas.enCamino}: ${cantidadConUnidad(i.enCamino, i.unidad)}`} className={`${tdNum} ${i.enCamino > 0 ? 'font-semibold text-info' : 'text-texto-2'}`}>{numero(i.enCamino)}</td>
                    <td title={`${textos.etiquetas.falta}: ${cantidadConUnidad(falta, i.unidad)}`} className={`${tdNum} ${falta > 0 ? 'font-semibold text-alerta' : 'text-texto-2'}`}>{numero(falta)}</td>
                  </>
                ) : null}
                {conReserva ? (
                  <td title={`${textos.estados.reservado}: ${cantidadConUnidad(i.reservada, i.unidad)}`} className={`${td} numeros text-right`}>{numero(i.reservada)}</td>
                ) : null}
                {stock ? <td className={`${td} numeros text-right text-texto-2`}>{enPanol === null ? '—' : numero(enPanol)}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
