'use client';

import { useActionState } from 'react';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { ingresar, type EstadoIngreso } from './acciones';

export function FormularioIngreso() {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(ingresar, {});
  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.emailOUsuario} error={estado.errores?.email}>
        {/* React vacía el formulario al terminar: con la clave nueva, el usuario escrito vuelve a quedar (ADR 158). */}
        <Entrada key={estado.email ?? ''} name="email" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={estado.email} required />
      </Campo>
      <Campo etiqueta={textos.etiquetas.contrasena} error={estado.errores?.contrasena}>
        <Entrada name="contrasena" type="password" autoComplete="current-password" required />
      </Campo>
      <Boton type="submit" tamano="grande" anchoCompleto cargando={enviando}>
        {textos.botones.ingresar}
      </Boton>
      {/* No hay "recuperar contraseña" por mail: la da quien creó el usuario (ADR 181). */}
      <p className="text-sm text-texto-2">{textos.ayudas.olvideContrasena}</p>
    </form>
  );
}
