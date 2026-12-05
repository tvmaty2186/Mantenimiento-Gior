'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, Casilla, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarMisAvisos, type EstadoAvisos } from './acciones';

export interface GrupoFormulario {
  id: string;
  titulo: string;
  ayuda: string | null;
  avisos: Array<{ codigo: string; etiqueta: string; activo: boolean }>;
}

export function FormularioAvisos({ grupos }: { grupos: GrupoFormulario[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAvisos>(guardarMisAvisos, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {grupos.map((g) => (
          <fieldset key={g.id} className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 font-semibold">{g.titulo}</legend>
            {g.ayuda ? <p className="text-sm text-texto-2">{g.ayuda}</p> : null}
            {g.avisos.map((a) => (
              <Casilla key={a.codigo} name={a.codigo} value="si" etiqueta={a.etiqueta} defaultChecked={a.activo} />
            ))}
          </fieldset>
        ))}
      </div>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}
