'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, Casilla, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarSeguimiento, type EstadoTecnico } from './acciones';

/**
 * Cómo se sigue al técnico por GPS (ADR 152): siempre (tilde "Seguir las 24 horas"), según sus turnos
 * publicados o, si no tiene turnos, con el horario de la empresa.
 */
export function SeguimientoTecnico({
  tecnicoId,
  seguir24h,
  conTurnos,
  editable,
}: {
  tecnicoId: string;
  seguir24h: boolean;
  conTurnos: boolean;
  editable: boolean;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoTecnico>(guardarSeguimiento, {});
  const como = seguir24h
    ? textos.ayudas.seguidoSiempre
    : conTurnos
      ? textos.ayudas.seguidoPorTurnos
      : textos.ayudas.seguidoHorarioEmpresa;
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.seguimientoGuardado}</Alerta> : null}
      <input type="hidden" name="id" value={tecnicoId} />
      <div>
        <p className="font-semibold">{textos.etiquetas.comoSeLoSigue}</p>
        <p className="text-texto-2" data-prueba="como-se-lo-sigue">{como}</p>
      </div>
      <Casilla
        name="seguir24h"
        value="si"
        etiqueta={textos.etiquetas.seguir24h}
        ayuda={textos.ayudas.seguir24hAyuda}
        defaultChecked={seguir24h}
        disabled={!editable}
      />
      {editable ? (
        <div>
          <Boton type="submit" cargando={enviando} icono={<Save className="size-5" />}>
            {textos.botones.guardarSeguimiento}
          </Boton>
        </div>
      ) : null}
    </form>
  );
}
