import Link from '@/componentes/Enlace';
import { Alerta, textos } from '@gior/ui';

/** El control de stock viene apagado y por eso no hay cantidades: se avisa con el enlace para prenderlo (ADR 103). */
export function AvisoStockApagado({ puedeActivar }: { puedeActivar: boolean }) {
  return (
    <Alerta tono="info">
      {textos.mensajes.stockApagado}{' '}
      {puedeActivar ? (
        <Link href="/admin/mi-empresa" className="font-semibold text-marca underline underline-offset-4">
          {textos.botones.activarStock}
        </Link>
      ) : null}
    </Alerta>
  );
}
