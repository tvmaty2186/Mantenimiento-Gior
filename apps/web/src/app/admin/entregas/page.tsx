import { redirect } from 'next/navigation';

/** Las entregas están en Pedidos, junto con lo que se pide (ADR 169). Los enlaces viejos siguen llegando. */
export default function PaginaEntregas() {
  redirect('/admin/solicitudes?ver=firmar');
}
