'use client';

import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { reportarErrorNavegador } from '@/lib/reportar-cliente';

/** Pantalla amable cuando algo falla (ADR 064): avisa, reporta el error y deja probar de nuevo. */
export default function PaginaError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportarErrorNavegador(error);
  }, [error]);
  return (
    <div className="flex w-full flex-col items-start gap-4 p-6">
      <Alerta tono="peligro">{textos.mensajes.errorInesperado}</Alerta>
      <Boton type="button" icono={<RefreshCw className="size-5" />} onClick={() => reset()}>
        {textos.botones.reintentar}
      </Boton>
    </div>
  );
}
