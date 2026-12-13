'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { firmaValida } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { CATEGORIAS_ARTICULO, repositorio, type CategoriaArticulo } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoEntrega {
  mensaje?: string;
  errores?: Record<string, string>;
}

const renglon = z.object({
  articuloId: z.string().transform((v) => v || null),
  descripcion: textoOpcional(120, 'Descripción'),
  categoria: z.enum(CATEGORIAS_ARTICULO as unknown as [CategoriaArticulo, ...CategoriaArticulo[]]).catch('otro'),
  cantidad: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v.replace(',', '.'));
      if (v === '' || !Number.isFinite(n) || n <= 0 || n > 9_999_999 || Math.round(n * 100) / 100 !== n) {
        ctx.addIssue({ code: 'custom', message: 'Poné una cantidad mayor que cero.' });
        return z.NEVER;
      }
      return n;
    }),
});

const esquema = z.object({
  tecnicoId: z.string().min(1, 'Elegí el técnico.'),
  sitioId: z.string().min(1, 'Elegí dónde retira.'),
  nota: textoOpcional(500, 'Nota'),
});

// En mano (ADR 083): sin sitio; el depósito solo si la empresa lleva el stock (lo valida la base).
const esquemaEnMano = z.object({
  tecnicoId: z.string().min(1, 'Elegí el técnico.'),
  depositoId: z.string().transform((v) => v || null),
  nota: textoOpcional(500, 'Nota'),
});

/** Lee los renglones del formulario (articuloId-0, descripcion-0, ...). Los vacíos se ignoran. */
function leerRenglones(formulario: FormData) {
  const errores: Record<string, string> = {};
  const items: Array<z.infer<typeof renglon>> = [];
  const indices = formulario.getAll('renglon').map(String);
  for (const i of indices) {
    const crudo = {
      articuloId: String(formulario.get(`articuloId-${i}`) ?? ''),
      descripcion: String(formulario.get(`descripcion-${i}`) ?? ''),
      categoria: String(formulario.get(`categoria-${i}`) ?? 'otro'),
      cantidad: String(formulario.get(`cantidad-${i}`) ?? ''),
    };
    if (!crudo.articuloId && !crudo.descripcion.trim() && !crudo.cantidad.trim()) continue;
    const r = renglon.safeParse(crudo);
    if (!r.success) {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(r.error))) errores[`${campo}-${i}`] = mensaje;
      continue;
    }
    if (!r.data.articuloId && !r.data.descripcion) {
      errores[`descripcion-${i}`] = 'Elegí un artículo o escribí qué es.';
      continue;
    }
    items.push(r.data);
  }
  return { items, errores };
}

export async function guardarEntrega(_previo: EstadoEntrega, formulario: FormData): Promise<EstadoEntrega> {
  if (formulario.get('modo') === 'en_mano' && !formulario.get('id')) return entregarEnMano(formulario);
  const r = esquema.safeParse(leer(formulario, ['tecnicoId', 'sitioId', 'nota']));
  const { items, errores } = leerRenglones(formulario);
  if (!r.success || Object.keys(errores).length > 0) {
    return { errores: { ...(r.success ? {} : erroresPorCampo(r.error)), ...errores }, mensaje: 'Revisá los campos marcados.' };
  }
  if (items.length === 0) return { mensaje: 'Cargá al menos una cosa para entregar.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const res = await repo.guardarEntrega(empresa.id, id, { ...r.data, items }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/entregas');
  redirect(`/admin/entregas/${res.datos.id}?${id ? 'guardado' : 'creado'}=1`);
}

async function entregarEnMano(formulario: FormData): Promise<EstadoEntrega> {
  const r = esquemaEnMano.safeParse(leer(formulario, ['tecnicoId', 'depositoId', 'nota']));
  const { items, errores } = leerRenglones(formulario);
  if (!r.success || Object.keys(errores).length > 0) {
    return { errores: { ...(r.success ? {} : erroresPorCampo(r.error)), ...errores }, mensaje: 'Revisá los campos marcados.' };
  }
  if (items.length === 0) return { mensaje: 'Cargá al menos una cosa para entregar.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).registrarEntregaEnMano(empresa.id, { ...r.data, items });
  if (!res.ok) {
    return res.mensaje.includes('depósito') && !r.data.depositoId
      ? { errores: { depositoId: res.mensaje }, mensaje: 'Revisá los campos marcados.' }
      : { mensaje: res.mensaje };
  }
  revalidatePath('/admin/entregas');
  redirect(`/admin/entregas/${res.datos.id}?enMano=1`);
}

/** El técnico confirma que recibió la entrega en mano y firma (ADR 083). */
export async function confirmarEntrega(id: string, _previo: EstadoEntrega, formulario: FormData): Promise<EstadoEntrega> {
  let trazos: unknown = null;
  try {
    trazos = JSON.parse(String(formulario.get('firma') ?? '')) as unknown;
  } catch {
    trazos = null;
  }
  if (!firmaValida(trazos)) return { errores: { firma: 'Dibujá tu firma en el recuadro.' }, mensaje: 'Falta tu firma.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).confirmarEntrega(empresa.id, id, trazos as never);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/entregas');
  redirect(`/admin/entregas/${id}?confirmada=1`);
}

/** El técnico avisa que no recibió la entrega: se cancela y vuelve el stock. */
export async function rechazarEntrega(id: string, _previo: EstadoEntrega, formulario: FormData): Promise<EstadoEntrega> {
  const motivo = String(formulario.get('motivo') ?? '').trim();
  if (motivo.length < 3) return { errores: { motivo: textos.mensajes.contaQuePaso } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).rechazarEntrega(empresa.id, id, motivo.slice(0, 250));
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/entregas');
  redirect(`/admin/entregas/${id}?rechazada=1`);
}

const esquemaRecepcion = z
  .object({
    nombre: z.string().trim().min(2, 'Escribí el nombre de quien recibe.').max(120, 'Usá hasta 120 caracteres.'),
    firmaEscrita: z.string().transform((v) => v === 'si'),
    firma: z.string(),
  })
  .transform((d, ctx) => {
    let trazos: unknown = null;
    if (!d.firmaEscrita) {
      try {
        trazos = d.firma ? JSON.parse(d.firma) : null;
      } catch {
        trazos = null;
      }
      if (!firmaValida(trazos)) ctx.addIssue({ code: 'custom', path: ['firma'], message: 'Dibujá la firma en el recuadro.' });
    }
    return { nombre: d.nombre, firmaEscrita: d.firmaEscrita, firma: d.firmaEscrita ? null : (trazos as never) };
  });

export async function registrarEntrega(id: string, _previo: EstadoEntrega, formulario: FormData): Promise<EstadoEntrega> {
  const r = esquemaRecepcion.safeParse(leer(formulario, ['nombre', 'firmaEscrita', 'firma']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).entregar(empresa.id, id, r.data);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/entregas');
  redirect(`/admin/entregas/${id}?entregada=1`);
}

export async function cancelarEntrega(id: string, version: number, _previo: EstadoEntrega, formulario: FormData): Promise<EstadoEntrega> {
  const motivo = String(formulario.get('motivo') ?? '').trim();
  if (motivo.length < 3) return { errores: { motivo: 'Contá por qué se cancela.' } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).cancelarEntrega(empresa.id, id, motivo.slice(0, 300), version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/entregas');
  redirect(`/admin/entregas/${id}`);
}
