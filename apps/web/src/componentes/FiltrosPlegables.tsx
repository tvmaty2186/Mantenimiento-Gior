'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, Filter } from 'lucide-react';
import { Boton, textos } from '@gior/ui';

/** En el celular los filtros arrancan cerrados, para que lo importante quede en la primera pantalla (ADR 158). */
export function FiltrosPlegables({ activos = 0, children }: { activos?: number; children: ReactNode }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Boton
        type="button"
        variante="secundario"
        className="w-full sm:hidden"
        icono={abierto ? <ChevronDown className="size-5 rotate-180" /> : <Filter className="size-5" />}
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((v) => !v)}
      >
        {`${abierto ? textos.botones.ocultarFiltros : textos.botones.verFiltros}${activos > 0 ? ` (${activos})` : ''}`}
      </Boton>
      <div id={id} className={abierto ? undefined : 'max-sm:hidden'}>
        {children}
      </div>
    </div>
  );
}
