'use client';

import { useEffect } from 'react';
import Link from '@/componentes/Enlace';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { clasesBoton, textos } from '@gior/ui';
import { destinoVolver } from '@/lib/volver';

const CLAVE = 'gior:paginas';

/**
 * Botón **Volver** arriba de cada pantalla (menos el inicio): vuelve a la pantalla anterior, como la flecha del
 * navegador; si se entró directo, va a la lista de la sección (ADR 084).
 */
export function BotonVolver() {
  const ruta = usePathname();
  const router = useRouter();
  // Cuenta las pantallas vistas en esta pestaña para saber si hay una anterior del panel.
  useEffect(() => {
    const n = Number(sessionStorage.getItem(CLAVE) ?? '0');
    sessionStorage.setItem(CLAVE, String(n + 1));
  }, [ruta]);
  const destino = destinoVolver(ruta);
  if (!destino) return null;
  return (
    <div className="mb-4 print:hidden">
      <Link
        href={destino}
        className={clasesBoton({ variante: 'terciario' })}
        onClick={(e) => {
          if (Number(sessionStorage.getItem(CLAVE) ?? '0') > 1 && window.history.length > 1) {
            e.preventDefault();
            router.back();
          }
        }}
      >
        <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">
          <ArrowLeft className="size-5" />
        </span>
        <span>{textos.botones.volver}</span>
      </Link>
    </div>
  );
}
