import type { MetadataRoute } from 'next';

/** Para "Agregar a la pantalla de inicio" en el celular del encargado (ADR 068). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mantenimiento Gior',
    short_name: 'Mantenimiento',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    lang: 'es-AR',
    background_color: '#ffffff',
    theme_color: '#ffffff',
  };
}
