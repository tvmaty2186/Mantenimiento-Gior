'use client';

import { useState } from 'react';
import { Camera, Loader2, Upload } from 'lucide-react';
import { ACEPTA_ARCHIVOS, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { achicarFoto, reemplazarArchivo } from '@/lib/fotos';
import { subirArchivoEntidad, type EstadoSubidaEntidad } from './acciones';

/** Subir una foto (se achica en el celular) o un archivo a un ticket o una OT. */
export function SubirArchivoEntidad({ entidad, entidadId, portal = false }: { entidad: 'ticket' | 'orden' | 'solicitud'; entidadId: string; portal?: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSubidaEntidad>(subirArchivoEntidad.bind(null, entidad, entidadId), {});
  const [aviso, setAviso] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const error = aviso ?? estado.mensaje;
  if (portal) {
    // En el portal, como al reportar: un toque en "Agregar foto" y se sube sola (ADR 181).
    return (
      <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
        {error ? <Alerta tono="peligro">{error}</Alerta> : null}
        <input type="hidden" name="volver" value="local" />
        <label aria-busy={enviando || preparando || undefined} className="inline-flex min-h-14 w-full aria-busy:pointer-events-none cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-borde px-4 text-lg font-semibold text-marca hover:bg-superficie-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foco">
          {enviando || preparando ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <Camera aria-hidden="true" className="size-5" />}
          {textos.botones.agregarFoto}
          <input
            type="file"
            name="archivo"
            accept="image/*"
            className="sr-only"
            data-prueba="agregar-foto-pedido"
            onChange={async (ev) => {
              setAviso(null);
              const campo = ev.target;
              const original = campo.files?.[0];
              if (!original) return;
              setPreparando(true);
              const chica = await achicarFoto(original);
              setPreparando(false);
              if (chica.size > TAMANO_MAXIMO_ARCHIVO) {
                setAviso(textos.mensajes.archivoPesado);
                campo.value = '';
                return;
              }
              if (chica !== original) reemplazarArchivo(campo, chica);
              campo.form?.requestSubmit();
            }}
          />
        </label>
      </form>
    );
  }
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
      {portal ? <input type="hidden" name="volver" value="local" /> : null}
      <Campo etiqueta={textos.etiquetas.fotoOArchivo} ayuda={textos.ayudas.fotosArchivos}>
        <Entrada
          type="file"
          name="archivo"
          accept={ACEPTA_ARCHIVOS}
          className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
          onChange={async (ev) => {
            setAviso(null);
            const campo = ev.target;
            const original = campo.files?.[0];
            if (!original) return;
            setPreparando(true);
            const chica = await achicarFoto(original);
            if (chica !== original) reemplazarArchivo(campo, chica);
            setPreparando(false);
          }}
        />
      </Campo>
      <div>
        <Boton type="submit" icono={<Upload className="size-5" />} cargando={enviando || preparando}>
          {textos.botones.subirFotoArchivo}
        </Boton>
      </div>
    </form>
  );
}
