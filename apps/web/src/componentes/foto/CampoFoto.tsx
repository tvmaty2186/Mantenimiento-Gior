'use client';

import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Campo, Entrada, textos } from '@gior/ui';
import { achicarFoto, reemplazarArchivo } from '@/lib/fotos';

/** Foto opcional al dar de alta un artículo o una herramienta (ADR 163): se achica sola y se ve antes de guardar. */
export function CampoFoto({ ayuda, error }: { ayuda: string; error?: string | undefined }) {
  const [vista, setVista] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {vista ? (
        // eslint-disable-next-line @next/next/no-img-element -- vista previa local
        <img src={vista} alt={textos.etiquetas.fotoLegajo} className="size-24 shrink-0 rounded border border-borde object-cover" />
      ) : (
        <span aria-hidden="true" className="inline-flex size-24 shrink-0 items-center justify-center rounded border border-borde bg-superficie">
          <ImageOff className="size-8 text-texto-2" />
        </span>
      )}
      <Campo etiqueta={textos.etiquetas.fotoLegajo} opcional ayuda={ayuda} error={aviso ?? error} className="min-w-0 flex-1 basis-56">
        <Entrada
          type="file"
          name="foto"
          accept="image/*"
          className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
          onChange={async (ev) => {
            const campo = ev.currentTarget;
            const original = campo.files?.[0];
            setAviso(null);
            if (!original) return setVista(null);
            const chica = await achicarFoto(original);
            const problema = !chica.type.startsWith('image/') ? textos.mensajes.fotoNoImagen : chica.size > TAMANO_MAXIMO_ARCHIVO ? textos.mensajes.fotoPesada : null;
            if (problema) {
              campo.value = '';
              setVista(null);
              setAviso(problema);
              return;
            }
            if (chica !== original) reemplazarArchivo(campo, chica);
            setVista(URL.createObjectURL(chica));
          }}
        />
      </Campo>
    </div>
  );
}
