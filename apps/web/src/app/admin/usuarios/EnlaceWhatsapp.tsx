'use client';

import { MessageCircle } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { CompartirInvitacion } from '@/componentes/legajo/CompartirInvitacion';
import { useEnvio } from '@/componentes/useEnvio';
import { enlaceNuevo, type EstadoLegajo } from './legajo';

/**
 * Arma un enlace nuevo y lo deja listo para mandar por WhatsApp (ADR 093).
 * Para quien ya entró (ADR 109) es un enlace para elegir clave nueva: nadie más ve la clave.
 */
export function EnlaceWhatsapp({ usuarioId, claveNueva = false }: { usuarioId: string; claveNueva?: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(enlaceNuevo, {});
  if (estado.compartir) return <CompartirInvitacion {...estado.compartir} claveNueva={claveNueva} />;
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="usuarioId" value={usuarioId} />
      {claveNueva ? <p className="text-sm text-texto-2">{textos.mensajes.claveNuevaAyuda}</p> : null}
      <div>
        <Boton type="submit" variante="secundario" icono={<MessageCircle className="size-5" />} cargando={enviando}>
          {claveNueva ? textos.botones.enlaceClaveNueva : textos.botones.enlaceWhatsapp}
        </Boton>
      </div>
    </form>
  );
}
