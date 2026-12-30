'use client';

import { useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { Alerta, AreaTexto, Boton, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { enviarMensaje, type EstadoTicketForm } from '@/app/admin/tickets/acciones';

/** Escribir en el pedido (ADR 181): un renglón que crece mientras se escribe y Enviar al lado, como en un chat. */
export function MensajePortal({ id }: { id: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoTicketForm>(enviarMensaje, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado.ok) form.current?.reset();
  }, [estado]);
  const error = estado.errores?.texto ?? estado.mensaje;
  return (
    <form ref={form} onSubmit={enviar} noValidate className="flex flex-col gap-2">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <input type="hidden" name="id" value={id} />
      <label htmlFor="mensaje-portal" className="sr-only">
        {textos.portal.escribirMensaje}
      </label>
      <div className="flex items-end gap-2">
        <AreaTexto
          id="mensaje-portal"
          name="texto"
          rows={1}
          maxLength={2000}
          placeholder={textos.portal.escribirMensaje}
          className="!min-h-14 flex-1 py-3"
          aria-invalid={estado.errores?.texto ? true : undefined}
        />
        <Boton type="submit" tamano="grande" icono={<Send className="size-5" />} cargando={enviando} className="min-w-0 px-4">
          {textos.portal.enviar}
        </Boton>
      </div>
    </form>
  );
}
