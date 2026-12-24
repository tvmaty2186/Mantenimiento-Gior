import { MessageCircle } from 'lucide-react';
import { textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { enlaceWhatsapp } from '@/lib/legajo';

/** Abre WhatsApp con la persona y el mensaje empezado: "Hola Tomás, te escribo de Palermo…" (ADR 157). */
export function BotonWhatsapp({ nombre, telefono, mensaje }: { nombre: string; telefono: string; mensaje: string }) {
  return (
    <BotonEnlace
      href={enlaceWhatsapp(telefono, mensaje.replace('{nombre}', nombre.split(' ')[0] ?? nombre))}
      variante="secundario"
      externo
      icono={<MessageCircle className="size-5" />}
      etiquetaAccesible={`${textos.portal.whatsapp}: ${nombre}`}
    >
      {textos.portal.whatsapp}
    </BotonEnlace>
  );
}
