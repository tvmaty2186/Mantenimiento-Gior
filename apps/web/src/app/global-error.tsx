'use client';

import { useEffect } from 'react';
import { textos } from '@gior/ui';
import { reportarErrorNavegador } from '@/lib/reportar-cliente';

/** Último recurso: falló el diseño general. Sin estilos del sistema, para que se vea igual (ADR 064). */
export default function ErrorGeneral({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportarErrorNavegador(error);
  }, [error]);
  return (
    <html lang="es-AR">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
        <p style={{ fontSize: 18 }}>{textos.mensajes.errorInesperado}</p>
        <button type="button" onClick={() => reset()} style={{ minHeight: 44, padding: '8px 16px', fontSize: 16 }}>
          {textos.botones.reintentar}
        </button>
      </body>
    </html>
  );
}
