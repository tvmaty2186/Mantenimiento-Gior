'use client';

import { CheckCircle2 } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { terminarRecorrida, type EstadoAccion } from '../acciones';

/** Recorrida con el formulario enviado que quedó en curso: un botón para terminarla (ADR 158). */
export function TerminarRecorrida({ ordenId, version }: { ordenId: string; version: number }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(terminarRecorrida, {});
  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
      {estado.mensaje ? <Alerta tono="peligro" className="w-full">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="id" value={ordenId} />
      <input type="hidden" name="version" value={version} />
      <p className="min-w-0 flex-1 basis-60">{textos.mensajes.recorridaSinTerminar}</p>
      <Boton type="submit" icono={<CheckCircle2 className="size-5" />} cargando={enviando}>
        {textos.botones.terminarRecorrida}
      </Boton>
    </form>
  );
}
