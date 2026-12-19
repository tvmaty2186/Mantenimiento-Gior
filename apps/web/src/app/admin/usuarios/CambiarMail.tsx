'use client';

import { useState } from 'react';
import { AtSign } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { cambiarMail, type EstadoLegajo } from './legajo';

/**
 * Cambiar el mail de una persona (ADR 139): quien edita usuarios, con los límites de ADR 116.
 * Vacío: queda sin mail y entra con su nombre de usuario.
 */
export function CambiarMail({ usuarioId, mail }: { usuarioId: string; mail: string }) {
  const [abierto, setAbierto] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(cambiarMail, {});
  if (estado.mailCambiado) return <Alerta tono="exito">{textos.mensajes.mailCambiado}</Alerta>;
  if (!abierto) {
    return (
      <div>
        <Boton variante="secundario" icono={<AtSign className="size-5" />} onClick={() => setAbierto(true)}>
          {textos.botones.cambiarMail}
        </Boton>
      </div>
    );
  }
  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-col gap-4 p-5" aria-labelledby="cambiar-mail">
      <h2 id="cambiar-mail" className="text-xl font-semibold">{textos.titulos.cambiarMail}</h2>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="usuarioId" value={usuarioId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nuevoMail} ayuda={textos.ayudas.mailVacio} error={estado.errores?.email}>
          <Entrada name="email" type="email" autoComplete="off" inputMode="email" maxLength={254} defaultValue={mail} />
        </Campo>
      </div>
      <GrupoBotones alinear="inicio">
        <Boton type="submit" icono={<AtSign className="size-5" />} cargando={enviando}>
          {textos.botones.guardarMail}
        </Boton>
        <Boton variante="secundario" onClick={() => setAbierto(false)}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
