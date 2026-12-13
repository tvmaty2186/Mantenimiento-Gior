'use server';

import { revalidatePath } from 'next/cache';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { diaDe, esDia, inicioDia } from '@/lib/fechas';

export type ResultadoMover = { ok: true } | { ok: false; mensaje: string };

/**
 * Mueve una OT a otro día desde la agenda (ADR 079): conserva la hora y corre el vencimiento lo mismo.
 * No cambia el técnico. La base revisa el permiso (`ordenes.crear` en el local) y la versión.
 */
export async function moverEnAgenda(id: string, dia: string): Promise<ResultadoMover> {
  if (!esDia(dia)) return { ok: false, mensaje: 'Elegí un día válido.' };
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const o = await repo.orden(empresa.id, id);
  if (!o || !o.programadaPara) return { ok: false, mensaje: 'No se encontró la OT.' };
  const antes = diaDe(o.programadaPara);
  if (antes === dia) return { ok: true };
  // Argentina no tiene horario de verano: correr días enteros conserva la hora.
  const delta = Date.parse(inicioDia(dia)) - Date.parse(inicioDia(antes));
  const correr = (iso: string | null) => (iso ? new Date(Date.parse(iso) + delta).toISOString() : null);
  const r = await repo.guardarOrden(
    empresa.id,
    id,
    {
      titulo: o.titulo,
      descripcion: o.descripcion,
      prioridad: o.prioridad,
      areaId: o.areaId,
      programadaPara: correr(o.programadaPara),
      venceEn: correr(o.venceEn),
      atencion: o.atencion,
    },
    o.version,
  );
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/agenda');
  revalidatePath(`/admin/ordenes/${id}`);
  return { ok: true };
}
