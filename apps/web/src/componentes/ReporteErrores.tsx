'use client';

import { useEffect } from 'react';
import { reportarErrorNavegador } from '@/lib/reportar-cliente';

/** Escucha los errores sin atrapar del navegador y los reporta (ADR 064). No muestra nada. */
export function ReporteErrores() {
  useEffect(() => {
    const alError = (ev: ErrorEvent) => reportarErrorNavegador(ev.error ?? ev.message);
    const alRechazo = (ev: PromiseRejectionEvent) => reportarErrorNavegador(ev.reason);
    window.addEventListener('error', alError);
    window.addEventListener('unhandledrejection', alRechazo);
    return () => {
      window.removeEventListener('error', alError);
      window.removeEventListener('unhandledrejection', alRechazo);
    };
  }, []);
  return null;
}
