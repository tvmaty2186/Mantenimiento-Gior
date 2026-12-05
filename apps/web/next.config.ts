import type { NextConfig } from 'next';

// Cabeceras de seguridad (RNF-SEG-12). La política CSP con nonce se agrega al conectar Supabase.
const cabecerasSeguridad = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const config: NextConfig = {
  transpilePackages: ['@gior/ui', '@gior/shared'],
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: cabecerasSeguridad }];
  },
};

export default config;
