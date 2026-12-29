import type { EstadoSolicitud } from '@/lib/datos/tipos';

/** Lo que puede hacer quien mira con un pedido. La base vuelve a controlar todo. */
export interface AccionesPedido {
  aprobar: boolean;
  entregar: boolean;
  /** Con código: se elige cuál en la ficha. */
  elegirHerramienta: boolean;
  aCompras: boolean;
  llego: boolean;
  rechazar: boolean;
  cancelar: boolean;
  deshacer: boolean;
}

export interface PermisosPedido {
  yo: string;
  panol: boolean;
  compras: boolean;
  aprueba: boolean;
  herramientas: boolean;
}

interface PedidoMinimo {
  clase: 'pedido' | 'entrega';
  estado: EstadoSolicitud;
  categoria: string | null;
  paraId: string;
  solicitanteId: string | null;
  puedoAprobar: boolean;
  falta: boolean;
  pendientes: unknown[];
}

export const estaCerrado = (e: EstadoSolicitud) => e === 'entregada' || e === 'rechazada' || e === 'cancelada';

/** Un solo lugar para los botones: los usan la tarjeta y la ficha (ADR 169). */
export function accionesDePedido(p: PedidoMinimo, u: PermisosPedido): AccionesPedido {
  const porResolver = p.estado === 'en_panol' || p.estado === 'en_compras';
  const esPedido = p.clase === 'pedido';
  const propio = p.solicitanteId === u.yo || p.paraId === u.yo;
  const gestiona = u.panol || u.aprueba || (p.estado === 'en_compras' && u.compras);
  return {
    aprobar: esPedido && p.estado === 'nueva' && p.puedoAprobar,
    entregar: esPedido && porResolver && u.panol && p.falta,
    elegirHerramienta: esPedido && porResolver && u.panol && u.herramientas && p.categoria === 'herramienta' && p.falta,
    aCompras: esPedido && p.estado === 'en_panol' && u.panol,
    llego: esPedido && p.estado === 'en_compras' && u.compras,
    rechazar: esPedido && ((p.estado === 'nueva' && u.aprueba) || (porResolver && gestiona)),
    cancelar: esPedido && (porResolver || p.estado === 'nueva') && (propio || u.panol || u.aprueba),
    deshacer: u.panol && p.pendientes.length > 0,
  };
}
