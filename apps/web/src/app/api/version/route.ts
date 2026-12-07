import { VERSION_PANEL } from '@/lib/version';

// Siempre fresca: el panel compara esta versión con la que tiene cargada (ADR 064).
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ version: VERSION_PANEL }, { headers: { 'Cache-Control': 'no-store' } });
}
