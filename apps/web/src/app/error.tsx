'use client';

import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { reportarErrorNavegador } from '@/lib/reportar-cliente';
import { esVersionVieja } from '@/lib/versionVieja';

/** Pantalla amable cuando algo falla (ADR 064): avisa, reporta el error y deja probar de nuevo. */
export default function PaginaError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Se publicó una versión nueva con esta pantalla abierta: no es una falla, alcanza con recargar (ADR 168).
  const vieja = esVersionVieja(error);
  useEffect(() => {
    if (!vieja) reportarErrorNavegador(error);
  }, [error, vieja]);
  return (
    <div className="flex w-full flex-col items-start gap-4 p-6">
      <Alerta tono={vieja ? 'info' : 'peligro'}>{vieja ? textos.mensajes.versionViejaRecargar : textos.mensajes.errorInesperado}</Alerta>
      <Boton type="button" icono={<RefreshCw className="size-5" />} onClick={() => (vieja ? window.location.reload() : reset())}>
        {vieja ? textos.botones.actualizarAhora : textos.botones.reintentar}
      </Boton>
    </div>
  );
}
