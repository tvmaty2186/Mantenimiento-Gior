'use client';

import { useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { enviarMensaje, type EstadoTicketForm } from './acciones';

/** Cuadro para escribir en el hilo del ticket. */
export function NuevoMensaje({ id }: { id: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoTicketForm>(enviarMensaje, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado.ok) form.current?.reset();
  }, [estado]);
  return (
    <form ref={form} onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="id" value={id} />
      <Campo etiqueta={textos.etiquetas.mensaje} error={estado.errores?.texto}>
        <AreaTexto name="texto" maxLength={2000} data-respuesta-ticket="" />
      </Campo>
      <div>
        <Boton type="submit" variante="secundario" icono={<Send className="size-5" />} cargando={enviando}>
          {textos.botones.enviarMensaje}
        </Boton>
      </div>
    </form>
  );
}
