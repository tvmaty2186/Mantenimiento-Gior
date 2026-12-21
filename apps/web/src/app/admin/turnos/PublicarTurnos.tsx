'use client';

import { useState, useTransition } from 'react';
import { Send } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import type { EstadoPublicacionTurnos } from '@/lib/datos/tipos';
import { fechaHora } from '@/lib/fechas';
import { publicarTurnos } from './acciones';

/**
 * Publicar turnos (ADR 147): arriba de la planilla. Con cambios sin publicar, cartel amarillo con cuántos y el botón;
 * sin cambios, cuándo y quién publicó la última vez. Los técnicos ven solo lo publicado.
 */
export function PublicarTurnos({ estado }: { estado: EstadoPublicacionTurnos }) {
  const [pendiente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const publicar = () =>
    iniciar(async () => {
      setResultado(await publicarTurnos());
    });
  const ultima = estado.ultima
    ? textos.mensajes.turnosUltimaPublicacion
        .replace('{fecha}', fechaHora(estado.ultima))
        .replace('{quien}', estado.ultimaPor ?? '—')
    : null;

  return (
    <section aria-labelledby="publicar" className="flex flex-col gap-3">
      <h2 id="publicar" className="sr-only">
        {textos.titulos.publicarTurnos}
      </h2>
      {resultado ? <Alerta tono={resultado.ok ? 'exito' : 'peligro'}>{resultado.mensaje}</Alerta> : null}
      {estado.cambios > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-alerta bg-alerta-suave p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold">
              {(estado.cambios === 1 ? textos.mensajes.turnosSinPublicarUno : textos.mensajes.turnosSinPublicar)
                .replace('{n}', String(estado.cambios))
                .replace('{personas}', String(estado.personas))}
            </p>
            <p className="text-sm text-texto-2">{textos.ayudas.publicarTurnos}</p>
          </div>
          <Boton onClick={publicar} cargando={pendiente} icono={<Send className="size-5" />}>
            {textos.botones.publicarTurnos}
          </Boton>
        </div>
      ) : (
        <p className="text-sm text-texto-2">
          {textos.mensajes.turnosTodoPublicado}
          {ultima ? ` ${ultima}` : ''}
        </p>
      )}
    </section>
  );
}
