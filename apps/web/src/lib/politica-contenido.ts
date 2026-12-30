/** Qué puede cargar y a dónde puede hablar el panel desde el navegador (RNF-SEG-12, ADR 185). */
export function politicaDeContenido(c: { marca: string; supabase?: string | undefined; teselas?: string | undefined; desarrollo?: boolean }): string {
  const origen = (url: string | undefined) => {
    try {
      return url ? new URL(url.replace(/\{[a-z]\}/g, 'x')).origin : null;
    } catch {
      return null;
    }
  };
  const base = origen(c.supabase);
  const mapa = origen(c.teselas) ?? 'https://tile.openstreetmap.org';
  const con = (...partes: Array<string | null>) => partes.filter(Boolean).join(' ');
  return [
    "default-src 'self'",
    con("script-src 'self'", `'nonce-${c.marca}'`, "'strict-dynamic'", c.desarrollo ? "'unsafe-eval'" : null),
    // Los mapas y las medidas calculadas ponen estilos en el elemento: no llevan marca.
    "style-src 'self' 'unsafe-inline'",
    con("img-src 'self' data: blob:", base, mapa),
    con("media-src 'self' blob:", base),
    "font-src 'self' data:",
    con("connect-src 'self' blob: data:", base, base?.replace(/^http/, 'ws') ?? null, c.desarrollo ? 'ws:' : null),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
