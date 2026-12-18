'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { ponerContrasena, type EstadoLegajo } from './legajo';

/**
 * Poner una contraseña nueva a una persona (ADR 112): quien tiene `usuarios.invitar` la escribe y se la pasa.
 * Mismos límites que el enlace para clave nueva (ADR 109): nunca a uno mismo ni a alguien con más poder.
 */
export function PonerContrasena({ usuarioId, usuario }: { usuarioId: string; usuario: string }) {
  const [abierto, setAbierto] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(ponerContrasena, {});
  if (estado.contrasenaPuesta) {
    return <Alerta tono="exito">{textos.mensajes.contrasenaPuesta.replace('{usuario}', usuario)}</Alerta>;
  }
  if (!abierto) {
    return (
      <div>
        <Boton variante="secundario" icono={<KeyRound className="size-5" />} onClick={() => setAbierto(true)}>
          {textos.botones.ponerContrasena}
        </Boton>
      </div>
    );
  }
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-col gap-4 p-5" aria-labelledby="poner-contrasena">
      <h2 id="poner-contrasena" className="text-xl font-semibold">{textos.titulos.ponerContrasena}</h2>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="usuarioId" value={usuarioId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nuevaContrasena} ayuda={textos.ayudas.contrasenaAlta} error={e.contrasena}>
          <Entrada name="contrasena" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
        </Campo>
        <Campo etiqueta={textos.etiquetas.repetirContrasena} error={e.repetir}>
          <Entrada name="repetir" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
        </Campo>
      </div>
      <GrupoBotones alinear="inicio">
        <Boton type="submit" icono={<KeyRound className="size-5" />} cargando={enviando}>
          {textos.botones.guardarContrasena}
        </Boton>
        <Boton variante="secundario" onClick={() => setAbierto(false)}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
