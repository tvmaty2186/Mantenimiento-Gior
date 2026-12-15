'use client';

import { Bot, Check, MessageSquareReply, X } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, Insignia, textos } from '@gior/ui';
import type { PropuestaIa } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { ATENCION, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { aplicarPropuestaIa, descartarPropuestaIa, pedirPropuestaIa, type EstadoTicketForm } from './acciones';

function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Pone el borrador en el cuadro de la conversación para que la persona lo revise y lo mande. */
function usarComoRespuesta(texto: string) {
  const cuadro = document.querySelector<HTMLTextAreaElement>('textarea[data-respuesta-ticket]');
  if (!cuadro) return;
  cuadro.value = texto;
  cuadro.focus();
  cuadro.scrollIntoView({ block: 'center' });
}

/** Sección "Sugerencia de la IA" del ticket (ADR 099). */
export function SugerenciaIa({
  ticket,
  disponible,
  propuesta,
  recienPedida,
}: {
  ticket: { id: string; version: number };
  disponible: boolean;
  propuesta: PropuestaIa | null;
  recienPedida: boolean;
}) {
  const pedir = useEnvio<EstadoTicketForm>(pedirPropuestaIa, {});
  const aplicar = useEnvio<EstadoTicketForm>(aplicarPropuestaIa, {});
  const descartar = useEnvio<EstadoTicketForm>(descartarPropuestaIa, {});
  const mensaje = pedir.estado.mensaje ?? aplicar.estado.mensaje ?? descartar.estado.mensaje;
  const ocultos = (
    <>
      <input type="hidden" name="id" value={ticket.id} />
      <input type="hidden" name="version" value={ticket.version} />
      {propuesta ? <input type="hidden" name="propuesta" value={propuesta.id} /> : null}
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-texto-2">{textos.ayudas.sugerenciaIa}</p>
      {mensaje ? <Alerta tono="peligro">{mensaje}</Alerta> : null}
      {recienPedida && propuesta ? <Alerta tono="exito">{textos.mensajes.sugerenciaIaLista}</Alerta> : null}
      {!disponible ? <Alerta tono="info">{textos.mensajes.iaSinConfigurar}</Alerta> : null}

      {propuesta ? (
        <div className="flex flex-col gap-4 rounded-lg border border-borde p-4" data-testid="sugerencia-ia">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fila etiqueta={textos.etiquetas.especialidad}>{propuesta.areaNombre ?? '—'}</Fila>
            <Fila etiqueta={textos.etiquetas.urgencia}>
              {propuesta.urgencia ? <Insignia tono={PRIORIDAD_ORDEN[propuesta.urgencia].tono}>{PRIORIDAD_ORDEN[propuesta.urgencia].texto}</Insignia> : '—'}
            </Fila>
            <Fila etiqueta={textos.etiquetas.atencion}>{propuesta.atencion ? ATENCION[propuesta.atencion].texto : '—'}</Fila>
            <Fila etiqueta={textos.etiquetas.tecnicoSugerido}>{propuesta.tecnicoNombre ?? '—'}</Fila>
          </dl>
          <Fila etiqueta={textos.etiquetas.porQueLaIa}>{propuesta.justificacion}</Fila>
          {propuesta.tecnicoNombre ? <p className="text-sm text-texto-2">{textos.ayudas.tecnicoSugeridoIa}</p> : null}
          {propuesta.borrador ? (
            <div className="flex flex-col gap-2">
              <Fila etiqueta={textos.etiquetas.borradorRespuesta}>
                <p className="whitespace-pre-line">{propuesta.borrador}</p>
              </Fila>
              <div>
                <Boton
                  type="button"
                  variante="secundario"
                  icono={<MessageSquareReply className="size-5" />}
                  onClick={() => usarComoRespuesta(propuesta.borrador ?? '')}
                >
                  {textos.botones.usarComoRespuesta}
                </Boton>
              </div>
            </div>
          ) : null}
          <GrupoBotones>
            <form onSubmit={aplicar.enviar} noValidate>
              {ocultos}
              <Boton type="submit" icono={<Check className="size-5" />} cargando={aplicar.enviando}>
                {textos.botones.aplicarSugerencia}
              </Boton>
            </form>
            <form onSubmit={descartar.enviar} noValidate>
              {ocultos}
              <Boton type="submit" variante="secundario" icono={<X className="size-5" />} cargando={descartar.enviando}>
                {textos.botones.descartarSugerencia}
              </Boton>
            </form>
          </GrupoBotones>
        </div>
      ) : null}

      <form onSubmit={pedir.enviar} noValidate>
        {ocultos}
        <Boton type="submit" variante="secundario" icono={<Bot className="size-5" />} cargando={pedir.enviando} disabled={!disponible}>
          {textos.botones.pedirSugerencia}
        </Boton>
      </form>
    </div>
  );
}
