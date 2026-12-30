import { ArrowLeft } from 'lucide-react';
import Link from '@/componentes/Enlace';

/**
 * Vuelta a la pantalla madre con su nombre ("← OT-000004 · Revisar heladera"), cuando sirve más que el Volver
 * genérico (ADR 183). Reemplaza al Volver de arriba: con una miga en la página, Volver se oculta (`globals.css`),
 * así nunca hay dos formas de volver una arriba de la otra.
 */
export function Miga({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <p data-miga className="-mt-3 print:hidden">
      <Link href={href} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded py-1 pr-2 font-semibold text-marca hover:underline sm:min-h-10">
        <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
        <span className="min-w-0 truncate" title={typeof children === 'string' ? children : undefined}>
          {children}
        </span>
      </Link>
    </p>
  );
}
