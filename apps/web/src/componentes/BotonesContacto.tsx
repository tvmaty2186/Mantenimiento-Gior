import { MessageCircle, Phone } from 'lucide-react';
import { clasesBoton, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { enlaceWhatsapp } from '@/lib/legajo';

/** Llamar y WhatsApp con el mensaje empezado, para contactar a un proveedor (ADR 164). */
export function BotonesContacto({ nombre, telefono, mensaje }: { nombre: string; telefono: string; mensaje: string }) {
  return (
    <>
      <a href={`tel:${telefono.replace(/[^\d+]/g, '')}`} className={clasesBoton({ variante: 'secundario' })} aria-label={`${textos.portal.llamar}: ${nombre}`}>
        <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">
          <Phone className="size-5" />
        </span>
        <span>{textos.portal.llamar}</span>
      </a>
      <BotonEnlace href={enlaceWhatsapp(telefono, mensaje)} externo variante="secundario" icono={<MessageCircle className="size-5" />} etiquetaAccesible={`${textos.portal.whatsapp}: ${nombre}`}>
        {textos.portal.whatsapp}
      </BotonEnlace>
    </>
  );
}
