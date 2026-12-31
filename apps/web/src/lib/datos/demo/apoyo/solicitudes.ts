import 'server-only';
import type { EstadoSolicitud } from '@/lib/datos/tipos';
import { estado } from '../estado';
import type { SolicitudDemo } from '../tipos';
import { disponibleDemo, saldoDemo, usaStockDemo } from './entregas';
import { redondo } from './nombres';

/** Como privado.cantidades_solicitud() (ADR 129): entregado, en camino, lo que ya salió del depósito y lo que falta. */
export function cantidadesSolicitudDemo(x: SolicitudDemo) {
  return x.items.map((i, item) => {
    let entregada = 0, enCamino = 0, descontada = 0;
    for (const l of estado().entregasSolicitud) {
      if (l.solicitudId !== x.id || l.item !== item) continue;
      const e = estado().entregas.get(l.entregaId);
      if (!e) continue;
      if (e.estado === 'entregada') entregada += l.cantidad;
      if (e.estado === 'pendiente') enCamino += l.cantidad;
      if ((e.modo === 'en_mano' && e.estado !== 'cancelada') || (e.modo === 'retiro' && e.estado === 'entregada')) descontada += l.cantidad;
    }
    return { entregada: redondo(entregada), enCamino: redondo(enCamino), descontada: redondo(descontada),
      falta: Math.max(0, redondo(i.cantidad - entregada - enCamino)) };
  });
}

export const reservadaDemo = (x: SolicitudDemo, item: number) =>
  estado().reservas.filter((r) => r.solicitudId === x.id && r.item === item && !r.liberada).reduce((t, r) => t + r.cantidad, 0);

/** Como privado.reservar_solicitud(): aparta lo que haya libre de lo que todavía no salió del depósito. */
export function reservarSolicitudDemo(x: SolicitudDemo) {
  if (!usaStockDemo(x.empresaId)) return;
  const c = cantidadesSolicitudDemo(x);
  x.items.forEach((i, item) => {
    if (!i.articuloId) return;
    const actual = reservadaDemo(x, item);
    const hay = Math.max(0, Math.min(i.cantidad - c[item]!.descontada, Math.max(0, disponibleDemo(i.articuloId)) + actual));
    if (hay === actual) return;
    for (const r of estado().reservas) if (r.solicitudId === x.id && r.item === item) r.liberada = true;
    if (hay > 0) estado().reservas.push({ solicitudId: x.id, item, articuloId: i.articuloId, cantidad: hay, liberada: false });
  });
}

/** Como privado.recalcular_solicitud(): el estado por lo entregado y lo que está en camino. Devuelve si cambió. */
export function recalcularSolicitudDemo(x: SolicitudDemo) {
  if (!['en_panol', 'en_compras', 'para_retirar'].includes(x.estado)) return false;
  const c = cantidadesSolicitudDemo(x);
  const falta = c.reduce((t, i) => t + i.falta, 0);
  const camino = c.reduce((t, i) => t + i.enCamino, 0);
  const nuevo: EstadoSolicitud = falta === 0 && camino === 0 ? 'entregada' : falta === 0 ? 'para_retirar' : x.estado === 'en_compras' ? 'en_compras' : 'en_panol';
  const ligadas = estado().entregasSolicitud.filter((l) => l.solicitudId === x.id);
  const ultima = [...new Set(ligadas.map((l) => l.entregaId))]
    .map((id) => estado().entregas.get(id)!)
    .filter((e) => e && e.estado !== 'cancelada')
    .sort((a, b) => Number(b.estado === 'pendiente') - Number(a.estado === 'pendiente') || b.numero - a.numero)[0];
  if (nuevo === 'entregada') liberarReservasDemo(x);
  else if (nuevo !== 'en_compras') reservarSolicitudDemo(x);
  const cambio = nuevo !== x.estado;
  Object.assign(x, { estado: nuevo, entregaId: ultima?.id ?? null,
    depositoId: ligadas.find((l) => l.entregaId === ultima?.id)?.depositoId ?? null, version: x.version + 1 });
  return cambio;
}

export function liberarReservasDemo(x: SolicitudDemo) {
  for (const r of estado().reservas) if (r.solicitudId === x.id) r.liberada = true;
}

/** Como privado.deposito_para(): el que alcanza para más renglones; si empatan, el que tiene más y después el central. */
export function depositoParaDemo(empresaId: string, items: Array<{ articuloId: string | null; cantidad: number }>) {
  const porArticulo = new Map<string, number>();
  for (const i of items) if (i.articuloId) porArticulo.set(i.articuloId, (porArticulo.get(i.articuloId) ?? 0) + i.cantidad);
  const cuenta = (depositoId: string) => {
    let alcanza = 0, hay = 0;
    for (const [articuloId, cantidad] of porArticulo) {
      const saldo = saldoDemo(articuloId, depositoId);
      if (saldo >= cantidad) alcanza += 1;
      hay += Math.min(Math.max(saldo, 0), cantidad);
    }
    return { alcanza, hay };
  };
  return [...estado().depositos.values()]
    .filter((d) => d.empresaId === empresaId && d.activo && d.tipo !== 'movil_tecnico')
    .map((d) => ({ d, ...cuenta(d.id) }))
    .sort((a, b) => b.alcanza - a.alcanza || b.hay - a.hay || Number(b.d.tipo === 'central') - Number(a.d.tipo === 'central') || a.d.nombre.localeCompare(b.d.nombre, 'es'))[0]?.d ?? null;
}
