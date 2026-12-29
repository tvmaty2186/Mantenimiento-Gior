'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { conParametros, volverSeguro } from '@/lib/volver';
import { z } from 'zod';
import { abrirBorrador, definicionInicial, validarDefinicion, type ProblemaDefinicion } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { repositorio, type DatosFormulario } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const esquemaDatos = z.object({
  nombre: z.string().trim().min(1, 'Ingresá el nombre del formulario.').max(120, 'Usá hasta 120 caracteres.'),
  descripcion: textoOpcional(500, 'Descripción'),
  areaId: z.string().transform((v) => v || null),
  uso: z.enum(['general', 'equipo', 'local']).default('general'),
  tiposEquipo: z
    .array(z.string().trim().min(1).max(60))
    .max(30, 'Elegí hasta 30 tipos de equipo.')
    .default([])
    .transform((v) => [...new Set(v)]),
}).superRefine((d, ctx) => {
  if (d.uso === 'equipo' && d.tiposEquipo.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['tiposEquipo'], message: 'Elegí al menos un tipo de equipo.' });
  }
});

export interface EstadoNuevoFormulario {
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function crearFormulario(_previo: EstadoNuevoFormulario, formulario: FormData): Promise<EstadoNuevoFormulario> {
  const r = esquemaDatos.safeParse(leer(formulario, ['nombre', 'descripcion', 'areaId']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.crearFormulario(empresa.id, r.data, definicionInicial());
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/formularios');
  const volver = volverSeguro(formulario.get('volver'));
  redirect(volver ? conParametros(`/admin/formularios/${resultado.datos.id}`, { volver }) : `/admin/formularios/${resultado.datos.id}`);
}

export type ResultadoAccion =
  | { ok: true; version?: number; numero?: number }
  | { ok: false; mensaje: string; errores?: Record<string, string>; problemas?: ProblemaDefinicion[] };

/** Guarda datos generales + borrador. La definición se vuelve a validar acá (nunca se confía en el navegador). */
export async function guardarFormulario(entrada: {
  id: string;
  version: number;
  datos: { nombre: string; descripcion: string; areaId: string; uso?: string; tiposEquipo?: string[] };
  definicion: unknown;
}): Promise<ResultadoAccion> {
  const d = esquemaDatos.safeParse(entrada.datos);
  if (!d.success) return { ok: false, mensaje: 'Revisá los datos generales.', errores: erroresPorCampo(d.error) };
  const def = validarDefinicion(entrada.definicion);
  if (!def.ok) return { ok: false, mensaje: 'Corregí lo marcado antes de guardar.', problemas: def.problemas };
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const datos: DatosFormulario = d.data;
  const r = await repo.guardarFormulario(empresa.id, entrada.id, datos, def.definicion, Number(entrada.version));
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/formularios');
  revalidatePath(`/admin/formularios/${entrada.id}`);
  return { ok: true, version: r.datos.version };
}

export async function publicarFormulario(id: string, version: number): Promise<ResultadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  // Lo guardado puede venir de una versión anterior del sistema: se valida de nuevo antes de congelarlo.
  const actual = await repo.formulario(empresa.id, id);
  if (!actual) return { ok: false, mensaje: 'No tenés permiso para publicar este formulario.' };
  // Lo que se guardó sin escribir cuenta como vacío: no se publica una "Pregunta sin título" (ADR 175).
  const def = validarDefinicion(abrirBorrador(actual.borrador));
  if (!def.ok) return { ok: false, mensaje: textos.editor.revisarParaPublicar, problemas: def.problemas };
  const r = await repo.publicarFormulario(empresa.id, id, Number(version));
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/formularios');
  revalidatePath(`/admin/formularios/${id}`);
  return { ok: true, numero: r.datos.numero };
}

export async function archivarFormulario(id: string, version: number, archivar: boolean): Promise<ResultadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const r = await repo.archivarFormulario(empresa.id, id, Number(version), archivar);
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/formularios');
  revalidatePath(`/admin/formularios/${id}`);
  return { ok: true };
}

export async function duplicarFormulario(id: string): Promise<ResultadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const origen = await repo.formulario(empresa.id, id);
  if (!origen) return { ok: false, mensaje: 'No se encontró el formulario.' };
  const nombre = `${origen.nombre} (copia)`.slice(0, 120);
  const r = await repo.crearFormulario(
    empresa.id,
    { nombre, descripcion: origen.descripcion, areaId: origen.areaId },
    origen.borrador,
  );
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/formularios');
  redirect(`/admin/formularios/${r.datos.id}`);
}
