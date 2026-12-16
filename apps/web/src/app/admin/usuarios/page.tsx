import { redirect } from 'next/navigation';

/**
 * Usuarios y Personal eran la misma lista con otras columnas (informe de prueba del 15/12): quedó una sola
 * pantalla, Personal (ADR 103). Esta dirección sigue andando y lleva allá con el mismo aviso.
 */
export default async function PaginaUsuarios({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) p.set(k, v);
  const resto = p.toString();
  redirect(`/admin/personal${resto ? `?${resto}` : ''}`);
}
