import { describe, expect, it } from 'vitest';
import { politicaDeContenido } from './politica-contenido';

describe('política de contenido (ADR 186)', () => {
  const p = politicaDeContenido({ marca: 'abc', supabase: 'https://x.supabase.co/', teselas: 'https://mapas.ejemplo/{z}/{x}/{y}.png' });
  it('solo corren los scripts con la marca del pedido', () => {
    expect(p).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(p).not.toMatch(/script-src[^;]*unsafe/);
  });
  it('deja usar la base y los mapas configurados, y nada más', () => {
    expect(p).toContain("img-src 'self' data: blob: https://x.supabase.co https://mapas.ejemplo;");
    expect(p).toContain("connect-src 'self' blob: data: https://x.supabase.co wss://x.supabase.co;");
    expect(p).toContain("object-src 'none'");
  });
  it('sin configurar usa OpenStreetMap y no rompe con una dirección mala', () => {
    expect(politicaDeContenido({ marca: 'a', supabase: 'nada' })).toContain("img-src 'self' data: blob: https://tile.openstreetmap.org;");
  });
});
