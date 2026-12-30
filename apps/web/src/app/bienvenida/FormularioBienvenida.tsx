'use client';

import { useEffect, useState } from 'react';
import { Alerta, Boton, Campo, Entrada, textos, clasesBoton } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { useEnvio } from '@/componentes/useEnvio';
import { definirContrasena, type EstadoBienvenida } from './acciones';

/** Los datos de la sesión vienen en el fragmento (#) del enlace del mail: nunca pasan por el servidor en la URL. */
function leerFragmento() {
  const p = new URLSearchParams(window.location.hash.slice(1));
  return { access: p.get('access_token') ?? '', refresh: p.get('refresh_token') ?? '', error: p.get('error') };
}

export function FormularioBienvenida() {
  const [tokens, setTokens] = useState<{ access: string; refresh: string; error: string | null } | null>(null);
  const { estado, enviar, enviando } = useEnvio<EstadoBienvenida>(definirContrasena, {});
  useEffect(() => {
    const t = leerFragmento();
    setTokens(t);
    // Se saca del historial para que no quede a la vista.
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  if (!tokens) return null;
  // Enlace vencido (ADR 184): que diga qué pasó y adónde ir, no solo el error.
  if (!tokens.access || !tokens.refresh || tokens.error) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">{textos.oficina.enlaceNoSirve}</h2>
        <Alerta tono="peligro">{textos.mensajes.enlaceInvalido}</Alerta>
        <p className="text-texto-2">{textos.oficina.enlaceNoSirveAyuda}</p>
        <Link href="/ingresar" className={clasesBoton({ variante: 'secundario', anchoCompleto: true })}>
          {textos.oficina.irAIngresar}
        </Link>
      </div>
    );
  }
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="access" value={tokens.access} />
      <input type="hidden" name="refresh" value={tokens.refresh} />
      <Campo etiqueta={textos.etiquetas.nuevaContrasena} error={e.contrasena}>
        <Entrada name="contrasena" type="password" autoComplete="new-password" minLength={8} required />
      </Campo>
      <Campo etiqueta={textos.etiquetas.repetirContrasena} error={e.repetir}>
        <Entrada name="repetir" type="password" autoComplete="new-password" minLength={8} required />
      </Campo>
      <Boton type="submit" tamano="grande" anchoCompleto cargando={enviando}>
        {textos.botones.guardarYEntrar}
      </Boton>
    </form>
  );
}
