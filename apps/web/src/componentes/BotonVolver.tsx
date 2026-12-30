'use client';

import { useEffect } from 'react';
import Link from '@/componentes/Enlace';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { clasesBoton, cx, textos } from '@gior/ui';
import { destinoVolver } from '@/lib/volver';

const CLAVE = 'gior:paginas';
const EDITOR_FORMULARIO = /^\/admin\/formularios\/(?!nuevo$)[^/]+$/;

/**
 * Botón **Volver** arriba de cada pantalla (menos el inicio): vuelve a la pantalla anterior, como la flecha del
 * navegador; si se entró directo, va a la lista de la sección (ADR 084).
 * `soloFlecha`: la que va adentro de la barra del editor de formularios, que reemplaza a la de arriba (ADR 175).
 * `ocultarEn` (ADR 183): las pantallas que se abren desde el menú de arriba no llevan Volver.
 * Si la página pone su propia `Miga` (vuelve a algo concreto, como la OT), esta se oculta por CSS (`globals.css`).
 */
export function BotonVolver({ soloFlecha = false, ocultarEn = [] }: { soloFlecha?: boolean; ocultarEn?: string[] }) {
  const ruta = usePathname();
  const router = useRouter();
  // Cuenta las pantallas vistas en esta pestaña para saber si hay una anterior del panel.
  useEffect(() => {
    if (soloFlecha) return;
    const n = Number(sessionStorage.getItem(CLAVE) ?? '0');
    sessionStorage.setItem(CLAVE, String(n + 1));
  }, [ruta, soloFlecha]);
  const destino = destinoVolver(ruta);
  if (!destino || (!soloFlecha && (EDITOR_FORMULARIO.test(ruta) || ocultarEn.includes(ruta)))) return null;
  const enlace = (
    <Link
      href={destino}
      title={soloFlecha ? textos.botones.volver : undefined}
      className={
        soloFlecha
          ? 'inline-flex size-11 shrink-0 items-center justify-center rounded text-texto hover:bg-superficie-2 sm:size-10'
          : cx(clasesBoton({ variante: 'terciario' }), 'min-h-10! py-1!')
      }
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
      <span className={soloFlecha ? 'sr-only' : undefined}>{textos.botones.volver}</span>
    </Link>
  );
  return soloFlecha ? enlace : <div data-volver className="-mt-3 mb-2 print:hidden">{enlace}</div>;
}
