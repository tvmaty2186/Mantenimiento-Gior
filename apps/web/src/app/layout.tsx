import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './globals.css';
import { marcaActual } from '@/lib/marca';
import { ReporteErrores } from '@/componentes/ReporteErrores';

/** El nombre y el logo del sistema los elige el superadministrador (ADR 039). */
export async function generateMetadata(): Promise<Metadata> {
  const marca = await marcaActual();
  return {
    title: { default: marca.nombre, template: `%s · ${marca.nombre}` },
    description: 'Gestión de mantenimiento para locales gastronómicos',
    ...(marca.logoUrl ? { icons: { icon: marca.logoUrl } } : {}),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1220' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Cada página se arma con la marca de su pedido (política de contenido, ADR 186): armada de antemano no funcionaría.
  await connection();
  return (
    <html lang="es-AR">
      <body className="min-h-dvh bg-superficie text-texto antialiased">
        <ReporteErrores />
        {children}
      </body>
    </html>
  );
}
