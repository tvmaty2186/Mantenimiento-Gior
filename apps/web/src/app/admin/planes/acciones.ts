'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { FRECUENCIAS_PLAN, type FrecuenciaPlan } from '@gior/shared';
import { repositorio, PRIORIDADES_ORDEN, type PrioridadOrden } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { esDia } from '@/lib/fechas';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';
import { destinosPlan, MAX_PLANES_JUNTOS } from '@/lib/planes-varios';

const entero = (min: number, max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v);
      if (v === '' || !Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: 'custom', message: mensaje });
        return z.NEVER;
      }
      return n;
    });

const esquema = z.object({
  titulo: z.string().trim().min(1, 'Contá en pocas palabras qué hay que hacer.').max(120, 'Usá hasta 120 caracteres.'),
  descripcion: textoOpcional(4000, 'Descripción'),
  localId: z.string().min(1, 'Elegí el local.'),
  equipoId: z.string().transform((v) => v || null),
  areaId: z.string().transform((v) => v || null),
  formularioId: z.string().transform((v) => v || null),
  tecnicoId: z.string().transform((v) => v || null),
  prioridad: z.enum(PRIORIDADES_ORDEN as [PrioridadOrden, ...PrioridadOrden[]], { message: 'Elegí la prioridad.' }),
  frecuencia: z.enum(FRECUENCIAS_PLAN as unknown as [FrecuenciaPlan, ...FrecuenciaPlan[]], { message: 'Elegí la frecuencia.' }),
  cada: entero(1, 52, 'Poné un número del 1 al 52.'),
  fechaInicio: z.string().trim().refine(esDia, 'Ingresá la primera fecha.'),
  hora: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ingresá la hora (ej.: 09:00).'),
  anticipacionDias: entero(0, 60, 'Poné un número del 0 al 60.'),
  toleranciaDias: entero(0, 60, 'Poné un número del 0 al 60.'),
});

const CAMPOS = [
  'titulo', 'descripcion', 'localId', 'equipoId', 'areaId', 'formularioId', 'tecnicoId', 'prioridad', 'frecuencia', 'cada',
  'fechaInicio', 'hora', 'anticipacionDias', 'toleranciaDias',
] as const;

export interface EstadoPlan {
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function guardarPlan(_previo: EstadoPlan, formulario: FormData): Promise<EstadoPlan> {
  const r = esquema.safeParse(leer(formulario, CAMPOS));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const resultado = await repo.guardarPlan(empresa.id, id, { ...r.data, desdeRealizada: formulario.get('desdeRealizada') === 'si', activo: formulario.get('activo') === 'si' }, version);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/planes');
  redirect(`/admin/planes/${resultado.datos.id}?${id ? 'guardado' : 'creado'}=1`);
}

/**
 * Plan en varios locales (ADR 052): crea un plan por local, o por cada equipo del tipo elegido.
 * Los destinos se calculan acá con los datos del servidor (no se confía en el navegador).
 */
export async function crearPlanesVarios(_previo: EstadoPlan, formulario: FormData): Promise<EstadoPlan> {
  const r = esquema
    .omit({ localId: true, equipoId: true })
    .safeParse(leer(formulario, CAMPOS.filter((c) => c !== 'localId' && c !== 'equipoId')));
  const localesElegidos = formulario.getAll('locales').map(String).filter(Boolean);
  const errores = r.success ? {} : erroresPorCampo(r.error);
  if (localesElegidos.length === 0) errores.locales = 'Elegí al menos un local.';
  if (!r.success || localesElegidos.length === 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const [locales, equipos] = await Promise.all([repo.locales(empresa.id), repo.equipos(empresa.id)]);
  const activos = new Set(locales.filter((l) => l.activo).map((l) => l.id));
  const tipo = String(formulario.get('tipoEquipo') ?? '').trim() || null;
  const destinos = destinosPlan(localesElegidos.filter((id) => activos.has(id)), equipos, tipo);
  if (destinos.length === 0) return { errores: { tipoEquipo: 'No hay equipos de ese tipo en los locales elegidos.' }, mensaje: 'Revisá los campos marcados.' };
  if (destinos.length > MAX_PLANES_JUNTOS) return { mensaje: `Son ${destinos.length} planes: hacelo en partes de hasta ${MAX_PLANES_JUNTOS}.` };
  const activo = formulario.get('activo') === 'si';
  const resultado = await repo.crearPlanes(
    empresa.id,
    destinos.map((d) => ({ ...r.data, ...d, desdeRealizada: formulario.get('desdeRealizada') === 'si', activo })),
  );
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/planes');
  redirect(`/admin/planes?creados=${resultado.datos.creados}`);
}

/** Genera ahora las OT preventivas y vuelve a la lista con la cantidad creada. */
export async function generarPreventivas(_previo: EstadoPlan, _formulario: FormData): Promise<EstadoPlan> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const r = await repo.generarPreventivas(empresa.id);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/planes');
  revalidatePath('/admin/ordenes');
  redirect(`/admin/planes?generadas=${r.datos.creadas}`);
}
