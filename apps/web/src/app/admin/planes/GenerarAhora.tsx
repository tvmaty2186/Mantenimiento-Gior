'use client';

import { RefreshCw } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { generarPreventivas, type EstadoPlan } from './acciones';

/** Genera ya las OT que caen dentro de la anticipación de cada plan (lo mismo que hace la tarea diaria). */
export function GenerarAhora() {
  const { estado, enviar, enviando } = useEnvio<EstadoPlan>(generarPreventivas, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Boton type="submit" variante="secundario" icono={<RefreshCw className="size-5" />} cargando={enviando}>
        {textos.botones.generarAhora}
      </Boton>
    </form>
  );
}
