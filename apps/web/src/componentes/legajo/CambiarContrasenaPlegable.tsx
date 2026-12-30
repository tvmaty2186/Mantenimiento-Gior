'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, KeyRound } from 'lucide-react';
import { cx, textos } from '@gior/ui';

/**
 * "Cambiar contraseña" como un botón que abre su propio paso (portal, ADR 181). El formulario recién se arma al abrir,
 * así nunca hay campos de contraseña escondidos.
 */
export function CambiarContrasenaPlegable({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <section aria-labelledby="cambiar-contrasena" className="hoja">
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={abierto}
          onClick={() => setAbierto(!abierto)}
          className="flex min-h-14 w-full items-center justify-between gap-3 p-4 text-left text-base font-semibold"
        >
          <span className="flex items-center gap-2 whitespace-nowrap">
            <KeyRound aria-hidden="true" className="size-5 shrink-0 text-marca max-[360px]:hidden" />
            <span id="cambiar-contrasena">{textos.titulos.cambiarContrasena}</span>
          </span>
          <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 transition-transform', abierto && 'rotate-180')} />
        </button>
      </h2>
      {abierto ? <div className="px-4 pb-4">{children}</div> : null}
    </section>
  );
}
