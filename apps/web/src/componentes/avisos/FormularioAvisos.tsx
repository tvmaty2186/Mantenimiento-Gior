'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, Casilla, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarMisAvisos, type EstadoAvisos } from './acciones';

export interface GrupoFormulario {
  id: string;
  titulo: string;
  ayuda: string | null;
  avisos: Array<{ codigo: string; etiqueta: string; activo: boolean; siempre?: boolean }>;
}

export function FormularioAvisos({ grupos, volver }: { grupos: GrupoFormulario[]; volver: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAvisos>(guardarMisAvisos, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      <input type="hidden" name="volver" value={volver} />
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className={volver.startsWith('/local') ? 'flex flex-col gap-6' : 'grid gap-6 md:grid-cols-2 xl:grid-cols-3'}>
        {grupos.map((g) => (
          <fieldset key={g.id} className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 font-semibold">{g.titulo}</legend>
            {g.ayuda ? <p className="text-sm text-texto-2">{g.ayuda}</p> : null}
            {g.avisos.map((a) => (
              // Los de OT asignada no se pueden apagar (ADR 130): marcados y deshabilitados, con el motivo.
              <Casilla
                key={a.codigo}
                name={a.codigo}
                value="si"
                etiqueta={a.etiqueta}
                defaultChecked={a.siempre || a.activo}
                disabled={a.siempre}
                ayuda={a.siempre ? textos.ayudas.avisoSiempre : undefined}
              />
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
