'use client';

import { useEffect, useRef } from 'react';
import { KeyRound } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { cambiarContrasena, type EstadoContrasena } from './acciones-contrasena';

/** Cambiar contraseña sin salir (antes había que usar "¿Olvidaste tu contraseña?"). */
export function FormularioContrasena() {
  const { estado, enviar, enviando } = useEnvio<EstadoContrasena>(cambiarContrasena, {});
  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado.ok) formulario.current?.reset();
  }, [estado]);
  const e = estado.errores ?? {};
  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="flex max-w-md flex-col gap-4">
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.contrasenaCambiada}</Alerta> : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.contrasenaActual} error={e.actual}>
        <Entrada name="actual" type="password" autoComplete="current-password" required />
      </Campo>
      <Campo etiqueta={textos.etiquetas.nuevaContrasena} error={e.contrasena}>
        <Entrada name="contrasena" type="password" autoComplete="new-password" minLength={8} required />
      </Campo>
      <Campo etiqueta={textos.etiquetas.repetirContrasena} error={e.repetir}>
        <Entrada name="repetir" type="password" autoComplete="new-password" minLength={8} required />
      </Campo>
      <div>
        <Boton type="submit" variante="secundario" icono={<KeyRound className="size-5" />} cargando={enviando}>
          {textos.botones.cambiarContrasena}
        </Boton>
      </div>
    </form>
  );
}
