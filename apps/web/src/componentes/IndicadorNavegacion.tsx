'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { textos } from '@gior/ui';

/**
 * Barra de progreso arriba de todo apenas se toca un enlace del panel (ADR 100): sin esto la pantalla quedaba
 * quieta hasta que llegaba la nueva y parecía que el toque no había andado. Se apaga cuando cambia la dirección.
 * No se usa `loading.tsx` porque haría que las pantallas sin permiso respondan 200 en vez de 404.
 */
function Indicador() {
  const ruta = usePathname();
  const parametros = useSearchParams();
  const [activo, setActivo] = useState(false);

  useEffect(() => setActivo(false), [ruta, parametros]);

  useEffect(() => {
    function alTocar(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const destino = new URL(a.href, window.location.href);
      if (destino.origin !== window.location.origin) return;
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;
      setActivo(true);
    }
    // En captura: los enlaces de Next cancelan el clic (preventDefault) y hacen la navegación ellos.
    document.addEventListener('click', alTocar, true);
    return () => document.removeEventListener('click', alTocar, true);
  }, []);

  // Por las dudas (navegación cancelada): se apaga sola a los 20 s.
  useEffect(() => {
    if (!activo) return;
    const t = window.setTimeout(() => setActivo(false), 20000);
    return () => window.clearTimeout(t);
  }, [activo]);

  if (!activo) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-acento/30 print:hidden">
      <span className="sr-only">{textos.estados.cargando}</span>
      <div aria-hidden="true" className="h-full w-1/3 animate-[gior-carga_1s_ease-in-out_infinite] bg-acento motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  );
}

export function IndicadorNavegacion() {
  return (
    <Suspense fallback={null}>
      <Indicador />
    </Suspense>
  );
}
