'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { ACEPTA_ARCHIVOS, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { subirArchivoDocumento, type EstadoSubida } from './accionesArchivos';

/** Subir un archivo nuevo al documento. El tamaño se revisa antes de enviar; el tipo, en el servidor. */
export function SubirArchivo({ documentoId }: { documentoId: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSubida>(subirArchivoDocumento.bind(null, documentoId), {});
  const [aviso, setAviso] = useState<string | null>(null);
  const error = aviso ?? estado.mensaje;
  return (
    <form
      onSubmit={(ev) => {
        const archivo = new FormData(ev.currentTarget).get('archivo');
        const problema =
          !(archivo instanceof File) || archivo.size === 0
            ? textos.mensajes.elegiArchivoSubir
            : archivo.size > TAMANO_MAXIMO_ARCHIVO
              ? textos.mensajes.archivoPesado
              : null;
        setAviso(problema);
        if (problema) {
          ev.preventDefault();
          return;
        }
        enviar(ev);
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.archivoNuevo} ayuda={textos.ayudas.archivos}>
        <Entrada
          type="file"
          name="archivo"
          accept={ACEPTA_ARCHIVOS}
          className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
          onChange={() => setAviso(null)}
        />
      </Campo>
      <div>
        <Boton type="submit" icono={<Upload className="size-5" />} cargando={enviando}>
          {textos.botones.subirArchivo}
        </Boton>
      </div>
    </form>
  );
}
