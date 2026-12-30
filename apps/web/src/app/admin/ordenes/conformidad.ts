'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { firmaValida } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoConformidad {
  mensaje?: string;
  errores?: Record<string, string>;
}

const esquema = z
  .object({
    nombre: z.string().trim().min(2, 'Escribí el nombre de quien firma.').max(120, 'Usá hasta 120 caracteres.'),
    cargo: textoOpcional(80, 'Cargo'),
    conforme: z.enum(['si', 'no'], { message: 'Elegí si quedó bien.' }),
    calificacion: z
      .string()
      .transform((v) => (v === '' ? null : Number(v)))
      .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 5), 'Elegí de 1 a 5.'),
    comentario: textoOpcional(1000, 'Comentario'),
    firmaEscrita: z.string().transform((v) => v === 'si'),
    firma: z.string(),
  })
  .superRefine((d, ctx) => {
    if (d.conforme === 'no' && (d.comentario ?? '').length < 3) {
      ctx.addIssue({ code: 'custom', path: ['comentario'], message: 'Contá qué quedó mal.' });
    }
    if (!d.firmaEscrita) {
      let trazos: unknown = null;
      try {
        trazos = d.firma ? JSON.parse(d.firma) : null;
      } catch {
        trazos = null;
      }
      if (!firmaValida(trazos)) ctx.addIssue({ code: 'custom', path: ['firma'], message: 'Dibujá la firma en el recuadro.' });
    }
  });

const CAMPOS = ['nombre', 'cargo', 'conforme', 'calificacion', 'comentario', 'firmaEscrita', 'firma'] as const;

/** Firma la conformidad de la OT y vuelve a la pantalla desde la que se firmó (ticket u OT). */
export async function firmarConformidad(
  ordenId: string,
  volverA: string,
  _previo: EstadoConformidad,
  formulario: FormData,
): Promise<EstadoConformidad> {
  const r = esquema.safeParse(leer(formulario, CAMPOS));
  if (!r.success) {
    // Se dice qué falta ("Dibujá la firma en el recuadro."), no solo "revisá" (ADR 181).
    const errores = erroresPorCampo(r.error);
    return { errores, mensaje: Object.values(errores)[0] ?? 'Revisá los campos marcados.' };
  }
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const d = r.data;
  const repo = await repositorio();
  const resultado = await repo.firmarConformidad(empresa.id, ordenId, {
    nombre: d.nombre,
    cargo: d.cargo,
    conforme: d.conforme === 'si',
    calificacion: d.calificacion,
    comentario: d.comentario,
    firma: d.firmaEscrita ? null : JSON.parse(d.firma),
    firmaEscrita: d.firmaEscrita,
  });
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  // Solo se vuelve a pantallas del panel.
  const destino = /^\/(admin\/(ordenes|tickets)|local\/tickets)\/[\w-]+$/.test(volverA) ? volverA : `/admin/ordenes/${ordenId}`;
  revalidatePath(destino);
  redirect(`${destino}?conformidad=1`);
}
