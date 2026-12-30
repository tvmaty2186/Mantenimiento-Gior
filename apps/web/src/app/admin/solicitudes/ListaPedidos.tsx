'use client';

import { useMemo, useState } from 'react';
import { ClipboardList, HandHelping, PenLine, ShoppingCart, Siren, Undo2 } from 'lucide-react';
import { Alerta, Boton, Entrada, Insignia, cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Miniatura } from '@/componentes/foto/Miniatura';
import { useEnvio } from '@/componentes/useEnvio';
import { codigoEntrega, codigoSolicitud, cantidadConUnidad } from '@/componentes/estados';
import { faltaItem, type EntregaPendiente, type Pedido } from '@/lib/datos/tipos';
import { cuandoCorto, diaDe, lunesDe, sumarDias } from '@/lib/fechas';
import { BotonesPedido } from './BotonesPedido';
import { deshacerEntrega, type EstadoPedidoForm } from './acciones';
import { accionesDePedido, type PermisosPedido } from './acciones-pedido';

type Opcion = { id: string; nombre: string };

const DIBUJO = {
  urgente: { clases: 'bg-peligro text-fondo', icono: <Siren className="size-6" /> },
  resolver: { clases: 'bg-info text-fondo', icono: <ClipboardList className="size-6" /> },
  compras: { clases: 'bg-info text-fondo', icono: <ShoppingCart className="size-6" /> },
  firmar: { clases: 'bg-alerta text-fondo', icono: <PenLine className="size-6" /> },
};

const enlaceDe = (p: Pedido) => (p.clase === 'pedido' ? `/admin/solicitudes/${encodeURIComponent(p.id)}` : `/admin/entregas/${encodeURIComponent(p.id)}`);
const textoDe = (p: Pedido) =>
  `${p.paraNombre} ${p.localNombre ?? ''} ${p.motivo ?? ''} ${p.clase === 'pedido' ? codigoSolicitud(p.numero) : codigoEntrega(p.numero)} ${p.items.map((i) => `${i.descripcion} ${i.observaciones ?? ''}`).join(' ')}`
    .normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Lo que espera algo, en tarjetas (ADR 169): quién, qué, si hay, y el botón de lo que sigue. Lo urgente arriba. */
export function ListaPedidos({ pedidos, permisos, sitios, depositos, vacio }: {
  pedidos: Pedido[];
  permisos: PermisosPedido;
  sitios: Opcion[];
  depositos: Opcion[];
  vacio: string;
}) {
  const [buscado, setBuscado] = useState('');
  const [hecho, setHecho] = useState<(EstadoPedidoForm & { para: string }) | null>(null);
  const grupos = useMemo(() => {
    const q = buscado.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
    const hoy = diaDe(new Date());
    const lunes = lunesDe(hoy);
    const de = (p: Pedido) => {
      if (p.urgente) return textos.pedidos.urgentes;
      const dia = diaDe(p.creadoEn);
      if (dia === hoy) return textos.inicio.hoy;
      if (dia === sumarDias(hoy, -1)) return textos.inicio.ayer;
      return dia >= lunes ? textos.inicio.estaSemana : textos.inicio.antes;
    };
    const g = new Map<string, Pedido[]>();
    for (const p of [...pedidos].sort((x, y) => Number(y.urgente) - Number(x.urgente))) {
      if (q && !textoDe(p).includes(q)) continue;
      g.set(de(p), [...(g.get(de(p)) ?? []), p]);
    }
    return [...g];
  }, [pedidos, buscado]);
  return (
    <div className="flex flex-col gap-5">
      {hecho?.listo ? <Hecho hecho={hecho} alDeshacer={() => setHecho(null)} /> : null}
      {pedidos.length > 4 || buscado ? (
        <Entrada type="search" aria-label={textos.etiquetas.buscar} placeholder={textos.pedidos.buscar} value={buscado} onChange={(ev) => setBuscado(ev.target.value)} className="max-w-md" />
      ) : null}
      {pedidos.length === 0 ? <p className="hoja p-5 text-texto-2">{vacio}</p> : grupos.length === 0 ? <p className="hoja p-5 text-texto-2">{textos.pedidos.sinResultados}</p> : null}
      {grupos.map(([titulo, lista]) => (
        <section key={titulo} aria-label={titulo} className="flex flex-col gap-3">
          <h2 className="font-semibold text-texto-2">{titulo}</h2>
          <ul className="grid gap-4 xl:grid-cols-2">
            {lista.map((p) => (
              <Tarjeta key={p.id} p={p} permisos={permisos} sitios={sitios} depositos={depositos} alListo={(r) => setHecho({ ...r, para: p.paraNombre })} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Qué se hizo, arriba de la lista. Si fue una entrega, se puede deshacer ahí mismo. */
function Hecho({ hecho, alDeshacer }: { hecho: EstadoPedidoForm & { para: string }; alDeshacer: () => void }) {
  const texto = { en_mano: textos.pedidos.entregado, retiro: textos.pedidos.avisado, a_compras: textos.pedidos.pasoACompras,
    a_panol: textos.pedidos.yaLlego, rechazar: textos.pedidos.rechazado, cancelar: textos.pedidos.cancelado, aprobar: textos.mensajes.solicitudActualizada }[hecho.listo!];
  return (
    <Alerta tono="exito">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span>{texto.replace('{quien}', hecho.para)}</span>
        {hecho.entregaId ? <Deshacer entrega={{ id: hecho.entregaId, version: null }} alListo={alDeshacer} /> : null}
      </div>
    </Alerta>
  );
}

/** Los botones en la ficha del pedido, con el mismo cartel de lo que se hizo. */
export function AccionesFicha(props: Omit<Parameters<typeof BotonesPedido>[0], 'alListo'>) {
  const [hecho, setHecho] = useState<EstadoPedidoForm | null>(null);
  return (
    <>
      {hecho ? <Hecho hecho={{ ...hecho, para: props.pedido.para }} alDeshacer={() => setHecho(null)} /> : null}
      <BotonesPedido {...props} alListo={setHecho} />
    </>
  );
}

function Deshacer({ entrega, alListo }: { entrega: { id: string; version: number | null }; alListo?: () => void }) {
  const { estado, enviar, enviando } = useEnvio<EstadoPedidoForm>(async (previo, datos) => {
    const r = await deshacerEntrega(entrega.id, entrega.version, previo, datos);
    if (!r.mensaje) alListo?.();
    return r;
  }, {});
  return (
    <form onSubmit={enviar} className="flex flex-wrap items-center gap-3">
      <Boton type="submit" variante="secundario" tamano="compacto" icono={<Undo2 className="size-4" />} cargando={enviando}>
        {textos.botones.deshacer}
      </Boton>
      {estado.mensaje ? <span className="text-peligro">{estado.mensaje}</span> : null}
    </form>
  );
}

function Tarjeta({ p, permisos, sitios, depositos, alListo }: { p: Pedido; permisos: PermisosPedido; sitios: Opcion[]; depositos: Opcion[]; alListo: (r: EstadoPedidoForm) => void }) {
  const faltan = p.items.filter((i) => faltaItem(i) > 0);
  const acciones = accionesDePedido({ ...p, falta: faltan.length > 0 }, permisos);
  const tipo = p.urgente && p.estado !== 'para_retirar' ? 'urgente' : p.estado === 'para_retirar' ? 'firmar' : p.estado === 'en_compras' ? 'compras' : 'resolver';
  const conFotos = p.items.some((i) => i.fotoId);
  const mostrados = p.estado === 'para_retirar' ? p.items.filter((i) => i.enCamino > 0) : faltan;
  return (
    <li className={cx('flex min-w-0 flex-col gap-4 rounded-lg border p-4 shadow-sm sm:p-5', tipo === 'urgente' ? 'border-peligro bg-peligro-suave' : 'border-borde bg-fondo')} data-prueba={`pedido-${p.id}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className={cx('inline-flex size-12 shrink-0 items-center justify-center rounded-full', DIBUJO[tipo].clases)}>{DIBUJO[tipo].icono}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">
            <Link href={enlaceDe(p)} className="inline-flex min-h-11 items-center hover:underline sm:min-h-6">{p.paraNombre}</Link>
          </h3>
          <p className="[overflow-wrap:anywhere]">{[p.localNombre, p.clase === 'pedido' ? p.tipoNombre : textos.pedidos.sinPedido].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="numeros text-sm">{cuandoCorto(p.creadoEn)}</span>
          {p.urgente ? <Insignia tono="peligro">{textos.estados.urgente}</Insignia> : null}
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {mostrados.map((i) => {
          const cuanto = p.estado === 'para_retirar' ? i.enCamino : faltaItem(i);
          return (
            <li key={i.id} className="flex items-center gap-3">
              {conFotos ? <Miniatura fotoId={i.fotoId} /> : null}
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="font-semibold">
                  <span className="numeros">{cantidadConUnidad(cuanto, i.unidad)}</span> {i.descripcion}
                </span>
                {i.talle || i.observaciones ? <span className="block">{[i.talle ? `${textos.etiquetas.talle} ${i.talle}` : null, i.observaciones].filter(Boolean).join(' · ')}</span> : null}
                {p.estado !== 'para_retirar' && i.entregada > 0 ? <span className="numeros block text-sm">{`${textos.etiquetas.yaEntregado}: ${cantidadConUnidad(i.entregada, i.unidad)}`}</span> : null}
              </span>
              {i.stock !== null && p.estado !== 'para_retirar' ? <Hay stock={i.stock} falta={cuanto} /> : null}
            </li>
          );
        })}
      </ul>
      {p.motivo && p.clase === 'pedido' ? <p className="[overflow-wrap:anywhere]">“{p.motivo}”</p> : null}
      {p.pendientes.map((e) => (
        <Pendiente key={e.id} e={e} mia={p.paraId === permisos.yo} deshace={acciones.deshacer} />
      ))}
      <div className="mt-auto flex flex-col gap-3">
        <BotonesPedido
          pedido={{ id: p.id, version: p.version, estado: p.estado, para: p.paraNombre, faltan: faltan.map((i) => ({ id: i.id, unidad: i.unidad, falta: faltaItem(i),
            descripcion: [i.descripcion, i.talle ? `${textos.etiquetas.talle} ${i.talle}` : null].filter(Boolean).join(' · ') })) }}
          acciones={acciones}
          sitios={sitios}
          depositos={depositos}
          alListo={alListo}
        />
        <Link href={enlaceDe(p)} className="numeros inline-flex min-h-11 items-center self-start text-sm text-marca underline underline-offset-4 sm:min-h-6">
          {`${textos.pedidos.verDetalle} · ${p.clase === 'pedido' ? codigoSolicitud(p.numero) : codigoEntrega(p.numero)}`}
        </Link>
      </div>
    </li>
  );
}

/** Lo que dice el sistema: orienta, no frena (se entrega igual aunque no figure). */
function Hay({ stock, falta }: { stock: number; falta: number }) {
  const n = stock.toLocaleString('es-AR', { maximumFractionDigits: 2 });
  if (stock >= falta) return <Insignia tono="exito">{textos.pedidos.hay.replace('{n}', n)}</Insignia>;
  // Sin nada, en rojo (auditoría hallazgo 15); con algo pero no alcanza, en amarillo.
  return stock > 0 ? <Insignia tono="alerta">{textos.pedidos.figuran.replace('{n}', n)}</Insignia> : <Insignia tono="peligro">{textos.oficina.sinStock}</Insignia>;
}

function Pendiente({ e, mia, deshace }: { e: EntregaPendiente; mia: boolean; deshace: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded border border-alerta bg-alerta-suave px-3 py-2">
      <p className="flex min-w-0 flex-1 basis-52 items-start gap-2 [overflow-wrap:anywhere]">
        <HandHelping aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-alerta" />
        <span>
          {e.dada ? textos.pedidos.entregadoFaltaFirma : textos.pedidos.listoEn.replace('{lugar}', e.sitioNombre ?? '')}
          <span className="numeros"> · {cuandoCorto(e.creadoEn)}</span>
        </span>
      </p>
      {mia ? (
        <BotonEnlace href={`/admin/entregas/${encodeURIComponent(e.id)}`} icono={<PenLine className="size-5" />}>
          {textos.botones.confirmarYFirmar}
        </BotonEnlace>
      ) : null}
      {deshace ? <Deshacer entrega={e} /> : null}
    </div>
  );
}
