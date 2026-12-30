'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { CATEGORIAS_ARTICULO, TIPOS_DEPOSITO, repositorio, type CategoriaArticulo, type TipoDeposito } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { leerFoto } from '@/componentes/foto/servidor';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoStock {
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Número con coma o punto, hasta dos decimales. */
const cantidad = (min: number, mensaje: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v.replace(',', '.'));
      if (v === '' || !Number.isFinite(n) || n < min || n > 9_999_999 || Math.round(n * 100) / 100 !== n) {
        ctx.addIssue({ code: 'custom', message: mensaje });
        return z.NEVER;
      }
      return n;
    });

const esquemaArticulo = z.object({
  codigo: z
    .string()
    .trim()
    .min(1, 'Falta el código.')
    .regex(/^[A-Za-z0-9._-]{1,30}$/, 'Usá letras, números, punto o guion (hasta 30), sin espacios.'),
  nombre: z.string().trim().min(1, 'Poné el nombre del artículo.').max(120, 'Usá hasta 120 caracteres.'),
  categoria: z.enum(CATEGORIAS_ARTICULO as unknown as [CategoriaArticulo, ...CategoriaArticulo[]], { message: 'Elegí la categoría.' }),
  unidad: z.string().trim().min(1, 'Poné la unidad (ej.: u, m, caja).').max(12, 'Usá hasta 12 caracteres.'),
  marca: textoOpcional(60, 'Marca'),
  descripcion: textoOpcional(1000, 'Descripción'),
  stockMinimo: cantidad(0, 'Poné un número de 0 en adelante (hasta 2 decimales).'),
  reposicionDias: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d{1,4}$/.test(v) && Number(v) >= 1 && Number(v) <= 3650), 'Poné un número de días entre 1 y 3650, o dejalo vacío.')
    .transform((v) => (v === '' ? null : Number(v))),
});

export async function guardarArticulo(_previo: EstadoStock, formulario: FormData): Promise<EstadoStock> {
  const r = esquemaArticulo.safeParse(leer(formulario, ['codigo', 'nombre', 'categoria', 'unidad', 'marca', 'descripcion', 'stockMinimo', 'reposicionDias']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  // La foto va solo en el alta (ADR 163); después se cambia en la ficha.
  const f = await leerFoto(formulario);
  if ('mensaje' in f) return { errores: { foto: f.mensaje }, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const res = await repo.guardarArticulo(empresa.id, id, { ...r.data, activo: formulario.get('activo') === 'si' }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  // El artículo ya quedó creado: si la foto falla, se avisa en la ficha.
  const falloFoto = !id && f.foto ? !(await repo.subirArchivo(empresa.id, 'articulo', res.datos.id, f.foto)).ok : false;
  revalidatePath('/admin/stock');
  redirect(`/admin/stock/articulos/${res.datos.id}?${id ? 'guardado' : 'creado'}=1${falloFoto ? '&foto=fallo' : ''}`);
}

const esquemaDeposito = z
  .object({
    nombre: z.string().trim().min(1, 'Poné el nombre del depósito.').max(80, 'Usá hasta 80 caracteres.'),
    tipo: z.enum(TIPOS_DEPOSITO as unknown as [TipoDeposito, ...TipoDeposito[]], { message: 'Elegí el tipo.' }),
    tecnicoId: z.string().transform((v) => v || null),
    sitioId: z.string().transform((v) => v || null),
  })
  .transform((d) => ({
    ...d,
    tecnicoId: d.tipo === 'movil_tecnico' ? d.tecnicoId : null,
    sitioId: d.tipo === 'movil_tecnico' ? null : d.sitioId,
  }))
  .refine((d) => d.tipo !== 'movil_tecnico' || d.tecnicoId, { path: ['tecnicoId'], message: 'Elegí el técnico a cargo.' });

export async function guardarDeposito(_previo: EstadoStock, formulario: FormData): Promise<EstadoStock> {
  const r = esquemaDeposito.safeParse(leer(formulario, ['nombre', 'tipo', 'tecnicoId', 'sitioId']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const res = await repo.guardarDeposito(empresa.id, id, { ...r.data, activo: formulario.get('activo') === 'si' }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/stock');
  redirect('/admin/stock/depositos?guardado=1');
}

const esquemaMovimiento = z
  .object({
    tipo: z.enum(['ingreso', 'egreso', 'ajuste', 'transferencia'], { message: 'Elegí el tipo de movimiento.' }),
    articuloId: z.string().min(1, 'Elegí el artículo.'),
    depositoId: z.string().min(1, 'Elegí el depósito.'),
    cantidad: cantidad(0, 'Poné una cantidad mayor que cero (hasta 2 decimales).'),
    destinoId: z.string().transform((v) => v || null),
    otId: z.string().transform((v) => v || null),
    motivo: textoOpcional(300, 'Motivo'),
  })
  .superRefine((d, ctx) => {
    if (d.tipo !== 'ajuste' && d.cantidad === 0) {
      ctx.addIssue({ code: 'custom', path: ['cantidad'], message: 'Poné una cantidad mayor que cero (hasta 2 decimales).' });
    }
    if (d.tipo === 'transferencia' && (!d.destinoId || d.destinoId === d.depositoId)) {
      ctx.addIssue({ code: 'custom', path: ['destinoId'], message: 'Elegí otro depósito como destino.' });
    }
    if (d.tipo === 'ajuste' && !d.motivo) ctx.addIssue({ code: 'custom', path: ['motivo'], message: 'Contá el motivo del ajuste.' });
  })
  .transform((d) => ({ ...d, destinoId: d.tipo === 'transferencia' ? d.destinoId : null, otId: d.tipo === 'egreso' ? d.otId : null }));

export async function moverStock(_previo: EstadoStock, formulario: FormData): Promise<EstadoStock> {
  const r = esquemaMovimiento.safeParse(leer(formulario, ['tipo', 'articuloId', 'depositoId', 'cantidad', 'destinoId', 'otId', 'motivo']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const res = await repo.moverStock(empresa.id, r.data);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/stock');
  if (r.data.otId) {
    revalidatePath(`/admin/ordenes/${r.data.otId}`);
    redirect(`/admin/ordenes/${r.data.otId}?repuesto=1`);
  }
  redirect(`/admin/stock/articulos/${r.data.articuloId}?${res.datos.grupoId ? 'movimiento' : 'sinCambios'}=1`);
}

/** Movimiento con varios renglones (ADR 184). */
export interface EstadoMovimientos extends EstadoStock {
  listo?: { renglones: number; hechos: number; vez: number };
}

const MAL_CANTIDAD = 'Poné una cantidad mayor que cero (hasta 2 decimales).';

/**
 * Un remito o un recuento con varios artículos, todo o nada (ADR 184). Si vino desde la ficha de un artículo (un solo
 * renglón) vuelve a la ficha; si es un egreso a una OT, a la OT; si no, se queda en la pantalla para registrar otro.
 */
export async function moverStockVarios(previo: EstadoMovimientos, formulario: FormData): Promise<EstadoMovimientos> {
  const errores: Record<string, string> = {};
  const tipo = String(formulario.get('tipo') ?? '');
  if (!['ingreso', 'egreso', 'ajuste', 'transferencia'].includes(tipo)) errores.tipo = 'Elegí el tipo de movimiento.';
  const depositoId = String(formulario.get('depositoId') ?? '');
  if (!depositoId) errores.depositoId = 'Elegí el depósito.';
  const destinoId = tipo === 'transferencia' ? String(formulario.get('destinoId') ?? '') || null : null;
  if (tipo === 'transferencia' && (!destinoId || destinoId === depositoId)) errores.destinoId = 'Elegí otro depósito como destino.';
  const otId = tipo === 'egreso' ? String(formulario.get('otId') ?? '') || null : null;
  const motivo = String(formulario.get('motivo') ?? '').trim().slice(0, 300) || null;
  if (tipo === 'ajuste' && !motivo) errores.motivo = 'Contá el motivo del ajuste.';
  const renglones: Array<{ articuloId: string; cantidad: number }> = [];
  const claves = formulario.getAll('renglon').map(String);
  claves.forEach((k) => {
    const articuloId = String(formulario.get(`articuloId-${k}`) ?? '');
    const texto = String(formulario.get(`cantidad-${k}`) ?? '').trim();
    // Un renglón vacío al final no cuenta.
    if (!articuloId && !texto && claves.length > 1) return;
    if (!articuloId) errores[`articulo-${k}`] = 'Elegí el artículo.';
    const n = Number(texto.replace(',', '.'));
    if (texto === '' || !Number.isFinite(n) || n < 0 || (tipo !== 'ajuste' && n === 0) || n > 9_999_999 || Math.round(n * 100) / 100 !== n) {
      errores[`cantidad-${k}`] = MAL_CANTIDAD;
    }
    if (articuloId && renglones.some((r) => r.articuloId === articuloId)) errores[`articulo-${k}`] = 'Ya está en otro renglón.';
    renglones.push({ articuloId, cantidad: n });
  });
  if (renglones.length === 0) errores.renglones = 'Agregá al menos un artículo.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const res = await repo.moverStockVarios(empresa.id, {
    tipo: tipo as 'ingreso' | 'egreso' | 'ajuste' | 'transferencia', depositoId, destinoId, otId, motivo, renglones,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/stock', 'layout');
  if (otId) {
    revalidatePath(`/admin/ordenes/${otId}`);
    redirect(`/admin/ordenes/${otId}?repuesto=1`);
  }
  // Un solo artículo: a su ficha, donde se ve cómo quedó (como antes). Varios: la pantalla queda lista para otro.
  if (renglones.length === 1) {
    redirect(`/admin/stock/articulos/${renglones[0]!.articuloId}?${res.datos.hechos ? 'movimiento' : 'sinCambios'}=1`);
  }
  return { listo: { renglones: renglones.length, hechos: res.datos.hechos, vez: (previo.listo?.vez ?? 0) + 1 } };
}
