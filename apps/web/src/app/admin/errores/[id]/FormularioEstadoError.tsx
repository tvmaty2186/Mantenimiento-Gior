'use client';

import { Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import type { GrupoError } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarEstadoError, type EstadoFormError } from '../acciones';
import { ESTADO_ERROR } from '../estados';

export function FormularioEstadoError({ grupo }: { grupo: GrupoError }) {
  const { estado, enviar, enviando } = useEnvio<EstadoFormError>(guardarEstadoError.bind(null, grupo.id, grupo.version), {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-col gap-5 p-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{estado.ok}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.estado} error={e.estado}>
          <Selector name="estado" defaultValue={grupo.estado}>
            {(Object.keys(ESTADO_ERROR) as Array<keyof typeof ESTADO_ERROR>).map((k) => (
              <option key={k} value={k}>
                {ESTADO_ERROR[k].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.issue} opcional error={e.issue}>
          <Entrada name="issue" inputMode="numeric" maxLength={10} autoComplete="off" defaultValue={grupo.issueNumero ?? ''} />
        </Campo>
      </div>
      <Campo etiqueta={textos.etiquetas.nota} opcional error={e.nota}>
        <AreaTexto name="nota" rows={3} maxLength={1000} defaultValue={grupo.nota ?? ''} />
      </Campo>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardarEstado}
        </Boton>
      </div>
    </form>
  );
}
