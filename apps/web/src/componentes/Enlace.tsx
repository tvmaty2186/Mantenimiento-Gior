import NextLink from 'next/link';
import type { ComponentProps } from 'react';

/**
 * Enlace del panel: igual a `next/link`, pero sin precargar la pantalla de destino (ADR 101).
 * Con la precarga, Inicio pedía unas 40 pantallas y Locales una por fila (nombre y lápiz): el servidor se saturaba y
 * el toque de la persona quedaba esperando atrás. `prefetch` se puede seguir pidiendo en un enlace puntual.
 */
export default function Enlace({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
