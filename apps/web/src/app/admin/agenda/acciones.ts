'use server';

import { revalidatePath } from 'next/cache';
import { puede } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { diaDe, esDia, inicioDia } from '@/lib/fechas';

export type ResultadoMover = { ok: true; programada: boolean } | { ok: false; mensaje: string };

/** Hora en que queda una OT sin fecha cuando se la pone en un día (ADR 127). */
const HORA_SIN_FECHA = '09:00';

/**
 * Mueve una OT a otro día desde el almanaque (ADR 079 y 127): conserva la hora y corre el vencimiento lo mismo.
 * Si no tenía fecha, queda ese día a las 09:00 (el vencimiento no cambia). No cambia el técnico.
 * Pide `agenda.editar` u `ordenes.crear`; la base revisa además el permiso de editar la OT en su local y la versión.
 */
export async function moverEnAgenda(id: string, dia: string): Promise<ResultadoMover> {
  if (!esDia(dia)) return { ok: false, mensaje: 'Elegí un día válido.' };
  const { empresa, permisos } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  if (!puede(permisos, 'agenda.editar', 'locales_asignados') && !puede(permisos, 'ordenes.crear', 'locales_asignados')) {
    return { ok: false, mensaje: 'No tenés permiso para cambiar la agenda.' };
  }
  const repo = await repositorio();
  const o = await repo.orden(empresa.id, id);
  if (!o) return { ok: false, mensaje: 'No se encontró la OT.' };
  let programadaPara: string;
  let venceEn = o.venceEn;
  if (o.programadaPara) {
    const antes = diaDe(o.programadaPara);
    if (antes === dia) return { ok: true, programada: false };
    // Argentina no tiene horario de verano: correr días enteros conserva la hora.
    const delta = Date.parse(inicioDia(dia)) - Date.parse(inicioDia(antes));
    programadaPara = new Date(Date.parse(o.programadaPara) + delta).toISOString();
    venceEn = o.venceEn ? new Date(Date.parse(o.venceEn) + delta).toISOString() : null;
  } else {
    programadaPara = inicioDia(dia, HORA_SIN_FECHA);
  }
  const r = await repo.guardarOrden(
    empresa.id,
    id,
    {
      titulo: o.titulo,
      descripcion: o.descripcion,
      prioridad: o.prioridad,
      areaId: o.areaId,
      programadaPara,
      venceEn,
      atencion: o.atencion,
    },
    o.version,
  );
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/agenda');
  revalidatePath(`/admin/ordenes/${id}`);
  return { ok: true, programada: !o.programadaPara };
}
