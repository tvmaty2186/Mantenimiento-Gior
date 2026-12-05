'use client';

import { useEffect, useRef } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { comentar, type EstadoAccion } from './acciones';

export function NuevoComentario({ id, puedeInterno }: { id: string; puedeInterno: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(comentar, {});
  const form = useRef<HTMLFormElement>(null);
  // Después de agregar el comentario, el cuadro queda vacío para escribir otro.
  useEffect(() => {
    if (estado.ok) form.current?.reset();
  }, [estado]);
  return (
    <form ref={form} onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.comentarioAgregado}</Alerta> : null}
      <input type="hidden" name="id" value={id} />
      <Campo etiqueta={textos.etiquetas.comentario} error={estado.errores?.texto}>
        <AreaTexto name="texto" maxLength={2000} />
      </Campo>
      {puedeInterno ? <Casilla name="interno" etiqueta={textos.etiquetas.interno} /> : null}
      <div>
        <Boton type="submit" variante="secundario" icono={<MessageSquarePlus className="size-5" />} cargando={enviando}>
          {textos.botones.comentar}
        </Boton>
      </div>
    </form>
  );
}
