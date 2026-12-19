'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, Ventana, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { eliminarUsuario, type EstadoLegajo } from './legajo';

/**
 * Eliminar a una persona de la empresa (ADR 139), con confirmación. La cuenta no se borra: el historial la nombra.
 * Si tiene OT abiertas o herramientas a cargo, la base no deja y lo dice.
 */
export function EliminarUsuario({ usuarioId, nombre }: { usuarioId: string; nombre: string }) {
  const [abierta, setAbierta] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(eliminarUsuario, {});
  return (
    <div>
      <Boton variante="peligro" icono={<Trash2 className="size-5" />} onClick={() => setAbierta(true)}>
        {textos.botones.eliminarUsuario}
      </Boton>
      <Ventana abierta={abierta} titulo={textos.titulos.eliminarUsuario.replace('{nombre}', nombre)} alCerrar={() => setAbierta(false)}>
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <input type="hidden" name="usuarioId" value={usuarioId} />
          <p>{textos.mensajes.eliminarUsuario}</p>
          {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
          <GrupoBotones alinear="inicio">
            <Boton type="submit" variante="peligro" icono={<Trash2 className="size-5" />} cargando={enviando}>
              {textos.botones.eliminar}
            </Boton>
            <Boton variante="secundario" onClick={() => setAbierta(false)}>
              {textos.botones.cancelar}
            </Boton>
          </GrupoBotones>
        </form>
      </Ventana>
    </div>
  );
}
