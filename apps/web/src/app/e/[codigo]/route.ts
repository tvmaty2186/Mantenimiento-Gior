import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { repositorio } from '@/lib/datos';
import { COOKIE_EMPRESA } from '@/lib/contexto';

/**
 * Destino del QR pegado en cada equipo: abre la ficha del equipo en su empresa.
 * Si no hay sesión, pasa por el ingreso. Si el usuario no puede ver el equipo, no revela que existe.
 */
export async function GET(pedido: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  // Misma dirección que usó la persona (para no perder la cookie de sesión al redirigir).
  const host = pedido.headers.get('host') ?? pedido.nextUrl.host;
  const protocolo = pedido.headers.get('x-forwarded-proto') ?? pedido.nextUrl.protocol.replace(':', '');
  const ir = (ruta: string) => NextResponse.redirect(new URL(ruta, `${protocolo}://${host}`));
  const repo = await repositorio();
  if (!(await repo.sesion())) return ir('/ingresar');
  const equipo = await repo.equipoPorQr(codigo);
  if (!equipo) return ir('/admin/equipos');
  (await cookies()).set(COOKIE_EMPRESA, equipo.empresaId, { httpOnly: true, sameSite: 'lax', path: '/' });
  return ir(`/admin/equipos/${equipo.id}`);
}
