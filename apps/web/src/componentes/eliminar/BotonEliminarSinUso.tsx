'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import type { TipoEliminable } from '@/lib/datos/tipos';
import { eliminarSinUso } from './acciones';

/**
 * Borrar para siempre algo que nunca se usó (ADR 105). Pide confirmar en el mismo lugar; si ya se usó,
 * la base no deja y aparece el aviso de darlo de baja.
 */
export function BotonEliminarSinUso({ tipo, id }: { tipo: TipoEliminable; id: string }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const confirmar = () =>
    iniciar(async () => {
      const r = await eliminarSinUso(tipo, id);
      if (r) setError(r.mensaje);
    });

  if (!abierto) {
    return (
      <Boton type="button" variante="peligro" icono={<Trash2 className="size-5" />} onClick={() => setAbierto(true)}>
        {textos.botones.eliminar}
      </Boton>
    );
  }
  return (
    <div className="flex w-full flex-col gap-3" role="group" aria-label={textos.botones.eliminar}>
      {error ? <Alerta tono="peligro">{error}</Alerta> : <Alerta tono="alerta">{textos.mensajes.eliminarParaSiempre}</Alerta>}
      <GrupoBotones>
        {error ? null : (
          <Boton type="button" variante="peligro" icono={<Trash2 className="size-5" />} cargando={enviando} onClick={confirmar}>
            {textos.botones.siEliminar}
          </Boton>
        )}
        <Boton type="button" variante="secundario" onClick={() => { setAbierto(false); setError(null); }}>
          {textos.botones.dejarComoEsta}
        </Boton>
      </GrupoBotones>
    </div>
  );
}
