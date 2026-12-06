'use client';

import { useState, useTransition } from 'react';
import { Check, X } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { confirmarPrestamo } from './acciones';

/** El técnico que recibió una herramienta prestada confirma (o no) que la tiene. */
export function ConfirmarPrestamo({ itemId }: { itemId: string }) {
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const responder = (laTengo: boolean) =>
    iniciar(async () => {
      const r = await confirmarPrestamo(itemId, laTengo);
      setError(r.mensaje ?? null);
    });
  return (
    <div className="flex flex-col gap-2">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <div className="flex flex-wrap gap-2">
        <Boton type="button" icono={<Check className="size-5" />} cargando={enviando} onClick={() => responder(true)}>
          {textos.botones.siLaTengo}
        </Boton>
        <Boton type="button" variante="secundario" icono={<X className="size-5" />} disabled={enviando} onClick={() => responder(false)}>
          {textos.botones.noLaTengo}
        </Boton>
      </div>
    </div>
  );
}
