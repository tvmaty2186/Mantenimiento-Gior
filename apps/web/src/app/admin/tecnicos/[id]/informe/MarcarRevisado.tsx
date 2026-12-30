'use client';

import { CheckCheck } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { revisarInforme, type EstadoRevision } from './acciones';

/** Formulario corto para dar el informe por revisado, con comentario opcional (ADR 183). */
export function MarcarRevisado({ tecnico, fecha }: { tecnico: string; fecha: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoRevision>(revisarInforme, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="tecnico" value={tecnico} />
      <input type="hidden" name="fecha" value={fecha} />
      <Campo etiqueta={textos.etiquetas.comentarioRevision} opcional ayuda={textos.ayudas.revisarInforme}>
        <AreaTexto name="comentario" maxLength={500} rows={2} />
      </Campo>
      <div>
        <Boton type="submit" icono={<CheckCheck className="size-5" />} cargando={enviando}>
          {textos.botones.marcarRevisado}
        </Boton>
      </div>
    </form>
  );
}
