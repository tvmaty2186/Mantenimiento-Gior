'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { CATEGORIAS_DOCUMENTO, type CategoriaDocumento } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { CATEGORIA_DOCUMENTO } from '@/componentes/estados';
import { erroresPorCampo, fechaOpcional, leer, textoOpcional } from '@/lib/validacion';

const esquema = z
  .object({
    nombre: z.string().trim().min(1, 'Poné el nombre del documento.').max(120, 'Usá hasta 120 caracteres.'),
    categoria: z.enum(CATEGORIAS_DOCUMENTO as unknown as [CategoriaDocumento, ...CategoriaDocumento[]], {
      message: 'Elegí la categoría.',
    }),
    localId: z.string().transform((v) => v || null),
    equipoId: z.string().transform((v) => v || null),
    vehiculoId: z.string().transform((v) => v || null),
    numero: textoOpcional(60, 'Número'),
    emitidoEn: fechaOpcional,
    venceEn: fechaOpcional,
    avisoDias: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const n = Number(v);
        if (v === '' || !Number.isInteger(n) || n < 0 || n > 365) {
          ctx.addIssue({ code: 'custom', message: 'Poné un número del 0 al 365.' });
          return z.NEVER;
        }
        return n;
      }),
    enlace: textoOpcional(500, 'Enlace').refine((v) => v === null || /^https:\/\/\S+$/.test(v), 'El enlace tiene que empezar con https://'),
    notas: textoOpcional(2000, 'Notas'),
  })
  .refine((d) => !d.venceEn || !d.emitidoEn || d.venceEn >= d.emitidoEn, {
    path: ['venceEn'],
    message: 'Tiene que vencer después de la fecha de emisión.',
  });

const CAMPOS = ['nombre', 'categoria', 'localId', 'equipoId', 'vehiculoId', 'numero', 'emitidoEn', 'venceEn', 'avisoDias', 'enlace', 'notas'] as const;

export interface EstadoDocumentoForm {
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function guardarDocumento(_previo: EstadoDocumentoForm, formulario: FormData): Promise<EstadoDocumentoForm> {
  const cargado = leer(formulario, CAMPOS);
  // El papel de un vehículo se llama como su categoría si no se escribe otro nombre (ADR 174).
  if (cargado.vehiculoId && !cargado.nombre?.trim()) cargado.nombre = CATEGORIA_DOCUMENTO[cargado.categoria as CategoriaDocumento] ?? '';
  const r = esquema.safeParse(cargado);
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const resultado = await repo.guardarDocumento(empresa.id, id, { ...r.data, ...(r.data.vehiculoId ? { localId: null, equipoId: null } : {}), activo: formulario.get('activo') === 'si' }, version);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/documentos');
  revalidatePath('/admin/vehiculos/[id]', 'page');
  redirect(`/admin/documentos/${resultado.datos.id}?${id ? 'guardado' : 'creado'}=1`);
}
