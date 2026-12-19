import type { NextRequest } from 'next/server';
import { irAlAviso } from '@/componentes/avisos/ir';

/** Marca el aviso como leído y lleva a lo que avisa (solo enlaces dentro del sistema). */
export async function GET(_pedido: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return irAlAviso((await params).id);
}
