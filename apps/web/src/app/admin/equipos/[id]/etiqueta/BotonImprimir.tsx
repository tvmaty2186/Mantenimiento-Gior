'use client';

import { Printer } from 'lucide-react';
import { Boton, textos } from '@gior/ui';

export function BotonImprimir() {
  return (
    <Boton icono={<Printer className="size-5" />} onClick={() => window.print()}>
      {textos.botones.imprimir}
    </Boton>
  );
}
