import { z } from 'zod';

/** Texto opcional: recorta espacios y guarda null si queda vacío. */
export const textoOpcional = (max: number, nombre: string) =>
  z
    .string()
    .trim()
    .max(max, `${nombre}: usá hasta ${max} caracteres.`)
    .transform((v) => (v === '' ? null : v));

/** Número decimal opcional (acepta coma o punto). */
export const decimalOpcional = (min: number, max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === '') return null;
      const n = Number(v.replace(',', '.'));
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: mensaje });
        return z.NEVER;
      }
      return n;
    });

export const fechaOpcional = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Ingresá una fecha válida.')
  .transform((v) => (v === '' ? null : v));

/** Lee los campos de un formulario como textos (los vacíos como ''). */
export function leer(formulario: FormData, campos: readonly string[]) {
  return Object.fromEntries(campos.map((c) => [c, String(formulario.get(c) ?? '')]));
}

/** Primer error de cada campo, para mostrar debajo del campo. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    Object.entries(error.flatten().fieldErrors).map(([k, v]) => [k, (v as string[] | undefined)?.[0] ?? '']),
  );
}
