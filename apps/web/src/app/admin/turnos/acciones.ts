'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import { TIPOS_TURNO, type TipoTurno } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { desdeEntradaFechaHora, diaDe, diaCorto, esDia, lunesDe } from '@/lib/fechas';
import { TIPO_TURNO } from '@/componentes/estados';
import { horarioTurno } from '@/lib/turnos';
import type { DatosTurno } from '@/lib/datos/tipos';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const DIA_MS = 24 * 3600_000;
const MAX_REPETICIONES = 62;

const fechaHora = (mensaje: string) =>
  z.string().transform((v, ctx) => {
    const r = desdeEntradaFechaHora(v);
    if (!r) {
      ctx.addIssue({ code: 'custom', message: mensaje });
      return z.NEVER;
    }
    return r;
  });

const esquema = z
  .object({
    usuarioId: z.string().min(1, 'Elegí la persona.'),
    tipo: z.enum(TIPOS_TURNO as unknown as [TipoTurno, ...TipoTurno[]], { message: 'Elegí el tipo de turno.' }),
    inicio: fechaHora('Ingresá cuándo empieza.'),
    fin: fechaHora('Ingresá cuándo termina.'),
    areaId: z.string().transform((v) => v || null),
    nota: textoOpcional(300, 'Nota'),
    soloSemana: z.string().transform((v) => v === 'si'),
    repetirHasta: z
      .string()
      .trim()
      .refine((v) => v === '' || esDia(v), 'Ingresá una fecha válida.')
      .transform((v) => v || null),
  })
  .superRefine((d, ctx) => {
    if (d.fin <= d.inicio) ctx.addIssue({ code: 'custom', path: ['fin'], message: 'Tiene que terminar después de empezar.' });
    if (d.repetirHasta) {
      const dias = Math.round((Date.parse(`${d.repetirHasta}T00:00:00Z`) - Date.parse(`${diaDe(d.inicio)}T00:00:00Z`)) / DIA_MS);
      if (dias < 0) ctx.addIssue({ code: 'custom', path: ['repetirHasta'], message: 'Tiene que ser después del primer día.' });
      if (dias > MAX_REPETICIONES) ctx.addIssue({ code: 'custom', path: ['repetirHasta'], message: 'Se puede repetir hasta 62 días.' });
    }
  });

const CAMPOS = ['usuarioId', 'tipo', 'inicio', 'fin', 'areaId', 'nota', 'repetirHasta', 'soloSemana'] as const;

export interface EstadoTurno {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

/**
 * Si el horario se pisa con otro turno, dice con cuál (pedido de la prueba con usuario inexperto).
 * Si no encuentra cuál, devuelve el mensaje del repositorio tal cual.
 */
async function conCualSePisa(
  repo: Awaited<ReturnType<typeof repositorio>>,
  empresaId: string,
  id: string | null,
  datos: DatosTurno,
  mensaje: string,
): Promise<string> {
  if (!mensaje.includes('se pisa')) return mensaje;
  const otros = await repo.turnos(empresaId, datos.inicio, datos.fin, datos.usuarioId);
  const otro = otros.find((t) => t.id !== id && t.inicio < datos.fin && t.fin > datos.inicio);
  return otro ? `Ese horario se pisa con ${TIPO_TURNO[otro.tipo].texto.toLowerCase()} (${horarioTurno(otro)}).` : mensaje;
}

const esFinDeSemana = (dia: string) => [0, 6].includes(new Date(`${dia}T00:00:00Z`).getUTCDay());
const mas = (iso: string, dias: number) => new Date(Date.parse(iso) + dias * DIA_MS).toISOString();

/** Crea uno o varios turnos (uno por día si se pide repetir) o modifica uno. */
export async function guardarTurno(_previo: EstadoTurno, formulario: FormData): Promise<EstadoTurno> {
  const r = esquema.safeParse(leer(formulario, CAMPOS));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const { repetirHasta, soloSemana, ...datos } = r.data;
  const repo = await repositorio();
  const semana = lunesDe(diaDe(datos.inicio));

  if (id) {
    const resultado = await repo.guardarTurno(empresa.id, id, datos, Number(formulario.get('version')));
    if (!resultado.ok) return { mensaje: await conCualSePisa(repo, empresa.id, id, datos, resultado.mensaje) };
  } else {
    const dias = repetirHasta
      ? Math.round((Date.parse(`${repetirHasta}T00:00:00Z`) - Date.parse(`${diaDe(datos.inicio)}T00:00:00Z`)) / DIA_MS)
      : 0;
    const saltear = (k: number) => soloSemana && dias > 0 && esFinDeSemana(diaDe(mas(datos.inicio, k)));
    let cargados = 0;
    for (let k = 0; k <= dias; k++) {
      if (saltear(k)) continue;
      const copia = { ...datos, inicio: mas(datos.inicio, k), fin: mas(datos.fin, k) };
      const resultado = await repo.guardarTurno(empresa.id, null, copia, null);
      if (!resultado.ok) {
        resultado.mensaje = await conCualSePisa(repo, empresa.id, null, copia, resultado.mensaje);
        if (cargados > 0) revalidatePath('/admin/turnos', 'layout');
        return {
          mensaje: cargados === 0 ? resultado.mensaje : `Se cargaron ${cargados} turnos. El del ${diaCorto(diaDe(copia.inicio))} no: ${resultado.mensaje}`,
        };
      }
      cargados++;
    }
    if (cargados === 0) return { errores: { repetirHasta: 'Todos esos días son sábado o domingo.' }, mensaje: 'Revisá los campos marcados.' };
  }
  revalidatePath('/admin/turnos', 'layout');
  revalidatePath('/admin/tecnicos');
  redirect(`/admin/turnos/semana?semana=${semana}&guardado=1`);
}

export async function borrarTurno(_previo: EstadoTurno, formulario: FormData): Promise<EstadoTurno> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '');
  const semana = String(formulario.get('semana') ?? '');
  const repo = await repositorio();
  const resultado = await repo.borrarTurno(empresa.id, id);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/turnos', 'layout');
  redirect(`/admin/turnos/semana?${esDia(semana) ? `semana=${semana}&` : ''}borrado=1`);
}

/** Planilla del mes (ADR 092): pone la ficha en el día de la persona (null = deja la celda vacía). */
export async function asignarFicha(usuarioId: string, fecha: string, fichaId: string | null): Promise<{ ok: boolean; mensaje?: string }> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  if (!esDia(fecha) || !usuarioId) return { ok: false, mensaje: 'Día no válido.' };
  const repo = await repositorio();
  const r = await repo.asignarFichaTurno(empresa.id, usuarioId, fecha, fichaId);
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/turnos', 'layout');
  revalidatePath('/admin/tecnicos');
  return { ok: true };
}

const hora = z
  .string()
  .trim()
  .refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Ingresá una hora válida.')
  .transform((v) => v || null);

const esquemaFicha = z
  .object({
    nombre: z.string().trim().min(1, 'Escribí el nombre.').max(40, 'Hasta 40 letras.'),
    sigla: z.string().trim().min(1, 'Escribí la sigla.').max(5, 'Hasta 5 letras.'),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Elegí un color.').transform((v) => v.toLowerCase()),
    tipo: z.enum(TIPOS_TURNO as unknown as [TipoTurno, ...TipoTurno[]], { message: 'Elegí el tipo.' }),
    todoElDia: z.string().optional(),
    horaDesde: hora,
    horaHasta: hora,
    activo: z.string().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.todoElDia) return;
    if (!d.horaDesde) ctx.addIssue({ code: 'custom', path: ['horaDesde'], message: 'Ingresá desde qué hora.' });
    if (!d.horaHasta) ctx.addIssue({ code: 'custom', path: ['horaHasta'], message: 'Ingresá hasta qué hora.' });
    if (d.horaDesde && d.horaDesde === d.horaHasta) ctx.addIssue({ code: 'custom', path: ['horaHasta'], message: 'Tiene que ser otra hora.' });
  });

export interface EstadoFicha {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Alta o cambio de una ficha de turno (nombre, sigla, color, tipo y horario). */
export async function guardarFicha(_previo: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const r = esquemaFicha.safeParse(leer(formulario, ['nombre', 'sigla', 'color', 'tipo', 'todoElDia', 'horaDesde', 'horaHasta', 'activo'] as const));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const d = r.data;
  const repo = await repositorio();
  const resultado = await repo.guardarFichaTurno(
    empresa.id,
    id,
    {
      nombre: d.nombre,
      sigla: d.sigla.toUpperCase(),
      color: d.color,
      tipo: d.tipo,
      horaDesde: d.todoElDia ? null : d.horaDesde,
      horaHasta: d.todoElDia ? null : d.horaHasta,
      activo: id ? Boolean(d.activo) : true,
    },
    id ? Number(formulario.get('version')) : null,
  );
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/turnos', 'layout');
  redirect('/admin/turnos/fichas?guardado=1');
}

/** Publicar turnos (ADR 147): los técnicos ven el borrador y, a quien le cambió algo, le llega un aviso. */
export async function publicarTurnos(): Promise<{ ok: boolean; mensaje: string }> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const r = await repo.publicarTurnos(empresa.id);
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  revalidatePath('/admin/turnos', 'layout');
  revalidatePath('/admin/tecnicos');
  const n = r.datos.personas;
  return {
    ok: true,
    mensaje: n === 0 ? 'Listo. Se publicaron los turnos.' : n === 1 ? 'Listo. Se publicaron los turnos y se avisó a 1 persona.' : `Listo. Se publicaron los turnos y se avisó a ${n} personas.`,
  };
}
