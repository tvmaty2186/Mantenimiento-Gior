'use client';

import { useTransition } from 'react';
import { Selector } from '@gior/ui';
import { cambiarEmpresa } from '@/app/admin/acciones';

export function SelectorEmpresa({ empresas, actual }: { empresas: { id: string; nombre: string }[]; actual: string }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Selector
        aria-label="Empresa"
        value={actual}
        disabled={pendiente}
        onChange={(e) => iniciar(() => cambiarEmpresa(e.target.value))}
        className="w-[260px] min-w-0 max-w-full text-texto"
      >
        {empresas.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nombre}
          </option>
        ))}
      </Selector>
    </div>
  );
}
