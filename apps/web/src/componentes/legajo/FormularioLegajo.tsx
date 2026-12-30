'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import type { Legajo } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarLegajo, type EstadoLegajo } from '@/app/admin/usuarios/legajo';
import { CamposLegajo } from './CamposLegajo';

/** Ver y cambiar el legajo (la persona en "Mi legajo" o quien edita usuarios en su ficha). */
export function FormularioLegajo({
  legajo,
  modo,
  volver,
  sectores,
  editable = true,
}: {
  legajo: Legajo;
  modo: 'editar' | 'propio' | 'local';
  volver: string;
  sectores: string[];
  editable?: boolean;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(guardarLegajo, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="usuarioId" value={legajo.usuarioId} />
      <input type="hidden" name="version" value={legajo.version} />
      <input type="hidden" name="volver" value={volver} />
      <input type="hidden" name="emailAnterior" value={legajo.email} />
      <fieldset disabled={!editable} className="contents">
        <CamposLegajo modo={modo} valores={legajo} errores={estado.errores} sectores={sectores} />
      </fieldset>
      {editable ? (
        <div>
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardarLegajo}
          </Boton>
        </div>
      ) : null}
    </form>
  );
}
