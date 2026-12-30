import { join } from 'node:path';
import type { NextConfig } from 'next';
import { actualizarManual } from './src/lib/manual/generar';

// Ayuda siempre sale con el manual del mismo commit (ADR 173).
actualizarManual(join(process.cwd(), '../../docs/manual'), join(process.cwd(), 'src/lib/manual/manual.json'));

// Cabeceras de seguridad (RNF-SEG-12). La política de contenido (CSP) va en src/proxy.ts: lleva una marca por pedido.
const cabecerasSeguridad = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

// Versión del panel (ADR 064): el commit publicado en Vercel o la hora del build local.
const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? `local-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}`;

const config: NextConfig = {
  env: { NEXT_PUBLIC_GIOR_VERSION: version },
  transpilePackages: ['@gior/ui', '@gior/shared'],
  poweredByHeader: false,
  // Archivos de hasta 4 MB (ADR 038) más lo que agrega el formulario. Vercel acepta hasta 4,5 MB por pedido.
  experimental: { serverActions: { bodySizeLimit: '4.4mb' } },
  async headers() {
    return [{ source: '/:path*', headers: cabecerasSeguridad }];
  },
};

export default config;
