import Link from '@/componentes/Enlace';
import { Alerta, textos } from '@gior/ui';

/** "Primero creá un depósito" con el enlace para crearlo (antes no decía dónde – informe de prueba del 15/12). */
export function AvisoSinDepositos() {
  return (
    <Alerta tono="info">
      {textos.mensajes.sinDepositos}{' '}
      <Link href="/admin/stock/depositos" className="font-semibold text-marca underline underline-offset-4">
        {textos.botones.crearDeposito}
      </Link>
    </Alerta>
  );
}
