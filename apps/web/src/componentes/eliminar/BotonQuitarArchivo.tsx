'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import type { EntidadArchivo } from '@/lib/datos/tipos';
import { quitarArchivo } from './acciones';

/** Quitar un archivo subido por error (ADR 105). Solo quien lo subió o quien gestiona, y con el caso abierto: lo decide la base. */
export function BotonQuitarArchivo({ entidad, entidadId, archivoId, nombre, portal = false }: { entidad: EntidadArchivo; entidadId: string; archivoId: string; nombre: string; portal?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const confirmar = () =>
    iniciar(async () => {
      const r = await quitarArchivo(entidad, entidadId, archivoId, portal);
      if (r) setError(r.mensaje);
    });

  if (!abierto) {
    return (
      <Boton type="button" variante="secundario" icono={<Trash2 className="size-5" />} onClick={() => setAbierto(true)} aria-label={`${textos.botones.quitar} ${nombre}`}>
        {textos.botones.quitar}
      </Boton>
    );
  }
  return (
    <div className="flex w-full flex-col gap-2">
      {error ? <Alerta tono="peligro">{error}</Alerta> : <Alerta tono="alerta">{textos.mensajes.quitarArchivoSeguro}</Alerta>}
      <GrupoBotones>
        {error ? null : (
          <Boton type="button" variante="peligro" icono={<Trash2 className="size-5" />} cargando={enviando} onClick={confirmar}>
            {textos.botones.quitar}
          </Boton>
        )}
        <Boton type="button" variante="secundario" onClick={() => { setAbierto(false); setError(null); }}>
          {textos.botones.dejarComoEsta}
        </Boton>
      </GrupoBotones>
    </div>
  );
}
