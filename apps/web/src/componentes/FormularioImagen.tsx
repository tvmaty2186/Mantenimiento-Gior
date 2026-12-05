'use client';

import { useState } from 'react';
import { ImageUp } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, textos } from '@gior/ui';
import { useEnvio } from './useEnvio';

export interface EstadoImagen {
  mensaje?: string;
}

const MAXIMO_IMAGEN = 1024 * 1024;

/** Subir o quitar una imagen de marca (logo de empresa o imagen de local, ADR 040). */
export function FormularioImagen({
  accion,
  conImagen,
}: {
  accion: (previo: EstadoImagen, datos: FormData) => Promise<EstadoImagen>;
  conImagen: boolean;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoImagen>(accion, {});
  const [aviso, setAviso] = useState<string | null>(null);
  const error = aviso ?? estado.mensaje;
  return (
    <form
      onSubmit={(ev) => {
        const imagen = new FormData(ev.currentTarget).get('imagen');
        if (imagen instanceof File && imagen.size > MAXIMO_IMAGEN) {
          ev.preventDefault();
          setAviso(textos.mensajes.imagenPesada);
          return;
        }
        setAviso(null);
        enviar(ev);
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.imagenNueva} ayuda={textos.ayudas.imagenNueva}>
        <Entrada
          type="file"
          name="imagen"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
          onChange={() => setAviso(null)}
        />
      </Campo>
      {conImagen ? <Casilla name="quitar" value="si" etiqueta={textos.etiquetas.quitarImagen} /> : null}
      <div>
        <Boton type="submit" icono={<ImageUp className="size-5" />} cargando={enviando}>
          {textos.botones.guardarImagen}
        </Boton>
      </div>
    </form>
  );
}
