'use client';

import { useTransition } from 'react';
import { Selector } from '@gior/ui';
import { cambiarEmpresa } from '@/app/admin/acciones';

export function SelectorEmpresa({ empresas, actual }: { empresas: { id: string; nombre: string }[]; actual: string }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className="sr-only">Empresa</span>
      <Selector
        value={actual}
        disabled={pendiente}
        onChange={(e) => iniciar(() => cambiarEmpresa(e.target.value))}
        className="max-w-[260px] truncate"
      >
        {empresas.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nombre}
          </option>
        ))}
      </Selector>
    </label>
  );
}
