'use client';

import { usePathname } from 'next/navigation';
import { CircleHelp } from 'lucide-react';
import { textos } from '@gior/ui';
import Link from '@/componentes/Enlace';

/** Ayuda en la barra de arriba (ADR 173). Lleva la pantalla donde está la persona, para mostrar primero lo de ahí. */
export function BotonAyuda({ base }: { base: '/admin' | '/local' }) {
  const ruta = usePathname();
  const ayuda = `${base}/ayuda`;
  const actual = ruta === ayuda || ruta.startsWith(`${ayuda}/`);
  return (
    <Link
      href={actual || base === '/local' ? ayuda : `${ayuda}?de=${encodeURIComponent(ruta)}`}
      aria-current={actual ? 'page' : undefined}
      title={textos.ayuda.titulo}
      className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded px-2 hover:bg-marca-hover sm:h-10"
    >
      <CircleHelp aria-hidden="true" className="size-5 shrink-0" />
      <span className="sr-only sm:not-sr-only">{textos.ayuda.titulo}</span>
    </Link>
  );
}
