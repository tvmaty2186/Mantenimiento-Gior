import type { Metadata } from 'next';
import { House } from 'lucide-react';
import { textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';

export const metadata: Metadata = { title: textos.titulos.paginaNoExiste };

/** Dirección que no existe, o que la persona no puede ver (ADR 158): en español y con el botón para seguir. */
export default function PaginaNoExiste() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-4 p-6">
      <h1 className="text-2xl font-bold">{textos.titulos.paginaNoExiste}</h1>
      <p>{textos.mensajes.paginaNoExiste}</p>
      <BotonEnlace href="/" icono={<House className="size-5" />}>
        {textos.botones.irAlInicio}
      </BotonEnlace>
    </div>
  );
}
