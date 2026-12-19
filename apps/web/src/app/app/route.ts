import { NextResponse } from 'next/server';
import { APK_EXPO, APK_GITHUB } from '@/lib/enlaces';

/** /app: enlace fijo para bajar la APK de técnicos (ADR 123). Va a GitHub si ya está publicada; si no, a Expo. */
export async function GET() {
  let destino = APK_EXPO;
  try {
    const r = await fetch(APK_GITHUB, { method: 'HEAD', redirect: 'manual', next: { revalidate: 3600 } });
    if (r.status >= 200 && r.status < 400) destino = APK_GITHUB;
  } catch {
    // Sin respuesta de GitHub: queda Expo.
  }
  return NextResponse.redirect(destino, 302);
}
