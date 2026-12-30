'use client';

import { useState } from 'react';
import { Check, Hammer, HandHelping, PackageCheck, Send, ShoppingCart, SlidersHorizontal, X } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, Ventana, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { useEnvio } from '@/componentes/useEnvio';
import type { EstadoSolicitud } from '@/lib/datos/tipos';
import { resolverPedido, type EstadoPedidoForm } from './acciones';
import type { AccionesPedido } from './acciones-pedido';

type Opcion = { id: string; nombre: string };

export interface PedidoParaResolver {
  id: string;
  version: number;
  estado: EstadoSolicitud;
  para: string;
  /** Lo que todavía no salió. */
  faltan: Array<{ id: string; descripcion: string; unidad: string; falta: number }>;
}

const numero = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });

/**
 * Los botones de un pedido, iguales en la tarjeta y en la ficha (ADR 169): uno grande con lo que sigue ("Entregar", en un
 * toque) y al lado lo demás. `alListo` recibe qué se hizo (y la entrega, para poder deshacerla).
 */
export function BotonesPedido({
  pedido,
  acciones,
  sitios,
  depositos,
  alListo,
}: {
  pedido: PedidoParaResolver;
  acciones: AccionesPedido;
  sitios: Opcion[];
  /** Vacío: la empresa no lleva control de stock. */
  depositos: Opcion[];
  alListo?: (r: EstadoPedidoForm) => void;
}) {
  const [ventana, setVentana] = useState<'entregar' | 'cerrar' | null>(null);
  const [cierre, setCierre] = useState<'rechazar' | 'cancelar'>(acciones.rechazar ? 'rechazar' : 'cancelar');
  // Con un solo renglón, el botón dice cuánto entrega ("Entregar 5 m"): antes no se sabía (auditoría, hallazgo 15).
  const unico = pedido.faltan.length === 1 ? pedido.faltan[0]! : null;
  const { estado, enviar, enviando } = useEnvio<EstadoPedidoForm>(async (previo, datos) => {
    const r = await resolverPedido(pedido.id, previo, datos);
    if (r.listo) {
      setVentana(null);
      alListo?.(r);
    }
    return r;
  }, {});
  const a = acciones;
  if (!Object.entries(a).some(([k, v]) => k !== 'deshacer' && v)) return null;
  const version = <input type="hidden" name="version" value={pedido.version} />;
  const cierra = a.rechazar || a.cancelar;
  return (
    <>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
        {version}
        {estado.mensaje && !ventana ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {a.aprobar ? (
            <Boton type="submit" name="accion" value="aprobar" icono={<Check className="size-5" />} cargando={enviando}>
              {textos.botones.aprobar}
            </Boton>
          ) : null}
          {a.elegirHerramienta ? (
            <BotonEnlace href={`/admin/solicitudes/${encodeURIComponent(pedido.id)}#entregar-herramienta`} icono={<Hammer className="size-5" />}>
              {textos.pedidos.elegirHerramienta}
            </BotonEnlace>
          ) : a.entregar ? (
            <Boton type="submit" name="accion" value="entregar" icono={<HandHelping className="size-5" />} cargando={enviando}>
              {unico ? textos.pedidos.entregarCantidad.replace('{n}', numero(unico.falta)).replace('{unidad}', unico.unidad).trim() : textos.botones.entregar}
            </Boton>
          ) : a.llego ? (
            <Boton type="submit" name="accion" value="a_panol" icono={<PackageCheck className="size-5" />} cargando={enviando}>
              {textos.pedidos.llego}
            </Boton>
          ) : null}
          <div className="flex flex-wrap gap-2 *:grow *:basis-38 sm:*:grow-0 sm:*:basis-auto">
            {a.entregar ? (
              <Boton variante="secundario" icono={<SlidersHorizontal className="size-5" />} disabled={enviando} onClick={() => setVentana('entregar')}>
                {textos.pedidos.otraForma}
              </Boton>
            ) : null}
            {a.llego && a.entregar ? (
              <Boton type="submit" name="accion" value="a_panol" variante="secundario" icono={<PackageCheck className="size-5" />} disabled={enviando}>
                {textos.pedidos.llego}
              </Boton>
            ) : null}
            {a.aCompras ? (
              <Boton type="submit" name="accion" value="a_compras" variante="secundario" icono={<ShoppingCart className="size-5" />} disabled={enviando}>
                {textos.pedidos.aCompras}
              </Boton>
            ) : null}
            {cierra ? (
              <Boton variante="terciario" className="text-peligro hover:bg-peligro-suave" icono={<X className="size-5" />} disabled={enviando} onClick={() => setVentana('cerrar')}>
                {a.rechazar ? textos.botones.rechazar : textos.pedidos.cancelarPedido}
              </Boton>
            ) : null}
          </div>
        </div>
      </form>

      <Ventana abierta={ventana === 'entregar'} titulo={textos.pedidos.entregarA.replace('{quien}', pedido.para)} alCerrar={() => setVentana(null)}>
        <FormularioEntregar pedido={pedido} sitios={sitios} depositos={depositos} estado={estado} enviar={enviar} enviando={enviando} />
      </Ventana>

      <Ventana
        abierta={ventana === 'cerrar'}
        titulo={a.rechazar ? textos.pedidos.rechazarOCancelar : textos.pedidos.cancelarPedido}
        alCerrar={() => setVentana(null)}
      >
        <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
          {version}
          {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
          {a.rechazar && a.cancelar ? (
            <fieldset className="flex flex-col">
              <legend className="sr-only">{textos.pedidos.rechazarOCancelar}</legend>
              {(['rechazar', 'cancelar'] as const).map((x) => (
                <label key={x} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="radio" name="accion" value={x} checked={cierre === x} onChange={() => setCierre(x)} className="size-5 shrink-0 accent-marca" />
                  <span>{x === 'rechazar' ? textos.pedidos.rechazarQue : textos.pedidos.cancelarQue}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <>
              <input type="hidden" name="accion" value={a.rechazar ? 'rechazar' : 'cancelar'} />
              <p className="text-texto-2">{a.rechazar ? textos.pedidos.rechazarQue : textos.pedidos.cancelarQue}</p>
            </>
          )}
          <Campo etiqueta={textos.etiquetas.motivo} opcional={!a.rechazar} ayuda={textos.pedidos.motivoAyuda} error={estado.errores?.comentario}>
            <AreaTexto name="comentario" maxLength={500} />
          </Campo>
          <div className="flex flex-wrap gap-3">
            <Boton type="submit" variante="peligro" icono={<X className="size-5" />} cargando={enviando}>
              {(a.rechazar && a.cancelar ? cierre : a.rechazar ? 'rechazar' : 'cancelar') === 'rechazar' ? textos.pedidos.rechazarPedido : textos.pedidos.cancelarPedido}
            </Boton>
            <Boton variante="secundario" onClick={() => setVentana(null)} disabled={enviando}>
              {textos.botones.dejarComoEsta}
            </Boton>
          </div>
        </form>
      </Ventana>
    </>
  );
}

/** "Otra forma": una parte, para retirar, o eligiendo de dónde sale. Todo viene puesto; se cambia solo lo que haga falta. */
function FormularioEntregar({
  pedido,
  sitios,
  depositos,
  estado,
  enviar,
  enviando,
}: {
  pedido: PedidoParaResolver;
  sitios: Opcion[];
  depositos: Opcion[];
  estado: EstadoPedidoForm;
  enviar: (ev: React.FormEvent<HTMLFormElement>) => void;
  enviando: boolean;
}) {
  const [modo, setModo] = useState<'en_mano' | 'retiro'>('en_mano');
  const [cantidades, setCantidades] = useState<Record<string, string>>(() => Object.fromEntries(pedido.faltan.map((i) => [i.id, String(i.falta).replace('.', ',')])));
  const queda = pedido.faltan.some((i) => Number((cantidades[i.id] ?? '').replace(',', '.') || 0) < i.falta);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="version" value={pedido.version} />
      <input type="hidden" name="accion" value="entregar" />
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <fieldset className="flex flex-col">
        <legend className="mb-1 font-semibold">{textos.etiquetas.comoSeEntrega}</legend>
        {(['en_mano', 'retiro'] as const).map((m) => (
          <label key={m} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="radio" name="modo" value={m} checked={modo === m} onChange={() => setModo(m)} className="size-5 shrink-0 accent-marca" />
            <span>{m === 'en_mano' ? textos.pedidos.seLoDoyAhora : textos.pedidos.avisarParaRetirar}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-2">
        <p className="font-semibold">{textos.pedidos.cuantoSale}</p>
        <ul className="flex flex-col divide-y divide-borde">
          {pedido.faltan.map((i) => (
            <li key={i.id} className="flex items-center gap-4 py-2">
              <input type="hidden" name="itemId" value={i.id} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {i.descripcion}
                <span className="numeros block text-sm text-texto-2">{`${textos.etiquetas.falta}: ${numero(i.falta)} ${i.unidad}`}</span>
                {estado.errores?.[`cantidad-${i.id}`] ? <span className="block text-sm font-semibold text-peligro">{estado.errores[`cantidad-${i.id}`]}</span> : null}
              </span>
              <div className="w-24 shrink-0">
              <Entrada
                aria-label={`${textos.etiquetas.cantidadAEntregar}: ${i.descripcion}`}
                name={`cantidad-${i.id}`}
                inputMode="decimal"
                value={cantidades[i.id] ?? ''}
                onChange={(ev) => setCantidades((c) => ({ ...c, [i.id]: ev.target.value }))}
                className="numeros text-right"
              />
              </div>
            </li>
          ))}
        </ul>
        {queda && pedido.estado !== 'en_compras' ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" name="restoACompras" value="si" className="size-5 shrink-0 accent-marca" />
            <span>{textos.pedidos.restoACompras}</span>
          </label>
        ) : null}
      </div>
      {modo === 'retiro' && sitios.length > 1 ? (
        <Campo etiqueta={textos.etiquetas.retiraEn}>
          <Selector name="sitioId" defaultValue="">
            <option value="">{textos.pedidos.dondeEsta}</option>
            {sitios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      ) : null}
      {depositos.length > 1 ? (
        <Campo etiqueta={textos.etiquetas.saleDelDeposito}>
          <Selector name="depositoId" defaultValue="">
            <option value="">{textos.pedidos.dondeHay}</option>
            {depositos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      ) : null}
      <Campo etiqueta={textos.etiquetas.nota} opcional>
        <Entrada name="nota" maxLength={500} />
      </Campo>
      <div>
        <Boton type="submit" icono={modo === 'en_mano' ? <HandHelping className="size-5" /> : <Send className="size-5" />} cargando={enviando}>
          {modo === 'en_mano' ? textos.botones.entregar : textos.pedidos.avisar}
        </Boton>
      </div>
    </form>
  );
}
