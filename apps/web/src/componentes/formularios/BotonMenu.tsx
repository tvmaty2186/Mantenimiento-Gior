'use client';

import { useState } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { MenuFlotante, type ItemMenuFlotante, type PuntoMenu } from '@/componentes/cuadrillas/MenuFlotante';
import { BotonIcono } from '@/componentes/BotonIcono';

/** Tres puntos con lo que se usa menos. */
export function BotonMenu({ etiqueta, titulo, items }: { etiqueta: string; titulo: string; items: ItemMenuFlotante[] }) {
  const [punto, setPunto] = useState<PuntoMenu | null>(null);
  if (items.length === 0) return null;
  return (
    <>
      <BotonIcono
        etiqueta={etiqueta}
        icono={<EllipsisVertical />}
        aria-haspopup="menu"
        aria-expanded={punto !== null}
        className="border-transparent bg-transparent"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPunto({ x: r.right - 352, y: r.bottom + 4 });
        }}
      />
      {punto ? <MenuFlotante titulo={titulo} punto={punto} items={items} alCerrar={() => setPunto(null)} /> : null}
    </>
  );
}
