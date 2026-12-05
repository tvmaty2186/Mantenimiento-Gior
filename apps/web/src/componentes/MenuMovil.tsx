'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { Boton, textos } from '@gior/ui';
import { Navegacion } from './Navegacion';
import type { ItemMenu } from './menu';

/** Menú para pantallas chicas: se despliega debajo del encabezado y empuja el contenido (no lo tapa). */
export function MenuMovil({ items }: { items: ItemMenu[] }) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname();
  useEffect(() => setAbierto(false), [ruta]);
  return (
    <>
      <Boton
        variante="barra"
        aria-expanded={abierto}
        aria-controls="menu-movil"
        onClick={() => setAbierto((a) => !a)}
        icono={abierto ? <X className="size-5" /> : <Menu className="size-5" />}
        className="lg:hidden"
      >
        {abierto ? textos.botones.cerrar : textos.botones.abrirMenu}
      </Boton>
      {abierto ? (
        <div id="menu-movil" className="order-last -mx-4 -mb-2 basis-full border-t border-borde bg-fondo px-4 py-3 lg:hidden">
          <Navegacion items={items} />
        </div>
      ) : null}
    </>
  );
}
