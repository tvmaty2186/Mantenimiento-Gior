'use client';

import { useEffect, useState } from 'react';
import { Copy, MessageCircle, Share2 } from 'lucide-react';
import { Boton, GrupoBotones, textos } from '@gior/ui';
import { enlaceWhatsapp } from '@/lib/legajo';
import { mensajeEnlace, RUTA_ENLACE, type TipoEnlace } from '@/lib/enlaces';

/** Un enlace con Mandar por WhatsApp, Compartir (si el equipo lo permite) y Copiar enlace (ADR 123). */
export function CompartirEnlace({ tipo, titulo, ayuda }: { tipo: TipoEnlace; titulo: string; ayuda: string }) {
  const [url, setUrl] = useState(RUTA_ENLACE[tipo]);
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    setUrl(`${window.location.origin}${RUTA_ENLACE[tipo]}`);
    setPuedeCompartir(typeof navigator.share === 'function');
  }, [tipo]);
  const mensaje = mensajeEnlace(tipo, url);
  const id = `enlace-${tipo}`;
  return (
    <section aria-labelledby={id} className="hoja flex min-w-0 flex-col gap-3 p-4 sm:p-5">
      <h2 id={id} className="text-xl font-semibold">{titulo}</h2>
      <p className="text-texto-2">{ayuda}</p>
      <p className="break-all rounded-md border border-borde bg-superficie p-3 text-sm" data-enlace={tipo}>{url}</p>
      <GrupoBotones alinear="inicio">
        <a
          href={enlaceWhatsapp('', mensaje)}
          aria-label={`${textos.botones.mandarWhatsapp}: ${titulo}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md bg-[#15803d] px-4 font-semibold text-white hover:bg-[#166534] sm:min-h-10"
        >
          <MessageCircle aria-hidden="true" className="size-5" />
          {textos.botones.whatsapp}
        </a>
        {puedeCompartir ? (
          <Boton
            variante="secundario"
            icono={<Share2 className="size-5" />}
            onClick={() => navigator.share({ title: titulo, text: mensaje }).catch(() => undefined)}
          >
            {textos.botones.compartir}
          </Boton>
        ) : null}
        <Boton
          variante="secundario"
          icono={<Copy className="size-5" />}
          onClick={async () => {
            await navigator.clipboard?.writeText(url);
            setCopiado(true);
          }}
        >
          {copiado ? textos.botones.enlaceCopiado : textos.botones.copiarEnlace}
        </Boton>
      </GrupoBotones>
    </section>
  );
}
