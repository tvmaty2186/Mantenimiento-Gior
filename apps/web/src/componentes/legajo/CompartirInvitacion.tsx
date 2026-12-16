'use client';

import { useEffect, useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import { enlaceWhatsapp } from '@/lib/legajo';

/** Invitación por WhatsApp (ADR 093): el enlace listo para mandar (a su número o eligiendo el contacto) o copiar. */
export function CompartirInvitacion({
  enlace, nombre, telefono, usuario, claveNueva = false,
}: { enlace: string; nombre: string; telefono: string; usuario: string; claveNueva?: boolean }) {
  const [completo, setCompleto] = useState(enlace);
  const [copiado, setCopiado] = useState(false);
  // En la demo el enlace es relativo: se completa con la dirección del panel.
  useEffect(() => {
    if (enlace.startsWith('/')) setCompleto(`${window.location.origin}${enlace}`);
  }, [enlace]);
  const mensaje = claveNueva
    ? `Hola ${nombre}, entrá a este enlace para elegir una contraseña nueva del sistema de Mantenimiento: ${completo} . ` +
      `Tu usuario para entrar es ${usuario}.`
    : `Hola ${nombre}, te invitamos al sistema de Mantenimiento. ` +
      `Entrá a este enlace para elegir tu contraseña y completar tu legajo: ${completo} . ` +
      `Tu usuario para entrar es ${usuario}.`;
  return (
    <section aria-labelledby="invitacion-lista" className="hoja flex flex-col gap-4 p-5">
      <h2 id="invitacion-lista" className="text-xl font-semibold">{claveNueva ? textos.titulos.enlaceClaveNuevaListo : textos.titulos.invitacionLista}</h2>
      <Alerta tono="exito">{textos.mensajes.invitacionWhatsapp}</Alerta>
      <p className="break-all rounded-md border border-borde bg-superficie p-3 text-sm">{completo}</p>
      <GrupoBotones alinear="inicio">
        <a
          href={enlaceWhatsapp(telefono, mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md bg-[#15803d] px-4 font-semibold text-white hover:bg-[#166534] sm:min-h-10"
        >
          <MessageCircle aria-hidden="true" className="size-5" />
          {textos.botones.mandarWhatsapp}
        </a>
        <Boton
          variante="secundario"
          icono={<Copy className="size-5" />}
          onClick={async () => {
            await navigator.clipboard?.writeText(mensaje);
            setCopiado(true);
          }}
        >
          {copiado ? textos.botones.enlaceCopiado : textos.botones.copiarEnlace}
        </Boton>
      </GrupoBotones>
    </section>
  );
}
