'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { CATEGORIAS_SOLICITUD, repositorio, type AccionSolicitud, type CategoriaSolicitud } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, textoOpcional } from '@/lib/validacion';

export interface EstadoSolicitudForm {
  mensaje?: string;
  errores?: Record<string, string>;
}

const renglon = z.object({
  articuloId: z.string().transform((v) => v || null),
  descripcion: textoOpcional(120, 'Descripción'),
  talle: textoOpcional(10, 'Talle'),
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
  categoria: z.enum(CATEGORIAS_SOLICITUD as unknown as [CategoriaSolicitud, ...CategoriaSolicitud[]], { message: 'Elegí qué tipo de pedido es.' }),
  paraId: z.string().transform((v) => v || null),
  localId: z.string().transform((v) => v || null),
  motivo: textoOpcional(500, 'Motivo'),
});

export async function crearSolicitud(_previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const errores: Record<string, string> = {};
  const r = esquema.safeParse({
    categoria: formulario.get('categoria') ?? '', paraId: formulario.get('paraId') ?? '',
    localId: formulario.get('localId') ?? '', motivo: formulario.get('motivo') ?? '',
  });
  if (!r.success) Object.assign(errores, erroresPorCampo(r.error));
  const items: Array<z.infer<typeof renglon>> = [];
  for (const i of formulario.getAll('renglon').map(String)) {
    const crudo = {
      articuloId: String(formulario.get(`articuloId-${i}`) ?? ''), descripcion: String(formulario.get(`descripcion-${i}`) ?? ''),
      talle: String(formulario.get(`talle-${i}`) ?? ''), cantidad: String(formulario.get(`cantidad-${i}`) ?? ''),
    };
    if (!crudo.articuloId && !crudo.descripcion.trim() && !crudo.cantidad.trim()) continue;
    const x = renglon.safeParse(crudo);
    if (!x.success) {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(x.error))) errores[`${campo}-${i}`] = mensaje;
      continue;
    }
    if (!x.data.articuloId && !x.data.descripcion) {
      errores[`descripcion-${i}`] = 'Elegí un artículo o escribí qué es.';
      continue;
    }
    items.push(x.data);
  }
  if (items.length === 0 && Object.keys(errores).length === 0) return { mensaje: 'Cargá al menos un renglón.' };
  if (!r.success || Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const res = await (await repositorio()).crearSolicitud(empresa.id, {
    ...r.data, urgente: formulario.get('urgente') === 'si', items,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  redirect(`/admin/solicitudes/${encodeURIComponent(res.datos.id)}?creada=1`);
}

const ACCIONES: AccionSolicitud[] = ['aprobar', 'rechazar', 'cancelar', 'a_compras', 'a_panol', 'comentar'];

export async function accionSolicitud(id: string, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const accion = String(formulario.get('accion') ?? '') as AccionSolicitud;
  if (!ACCIONES.includes(accion)) return { mensaje: 'Acción desconocida.' };
  const comentario = String(formulario.get('comentario') ?? '').trim().slice(0, 500) || null;
  if (['rechazar', 'a_compras', 'comentar'].includes(accion) && !comentario) {
    return { errores: { comentario: 'Escribí un comentario.' }, mensaje: 'Revisá los campos marcados.' };
  }
  const res = await (await repositorio()).cambiarEstadoSolicitud(empresa.id, id, accion, comentario, Number(formulario.get('version')));
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  redirect(`/admin/solicitudes/${encodeURIComponent(id)}?actualizada=1`);
}

export async function prepararEntrega(id: string, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const sitioId = String(formulario.get('sitioId') ?? '');
  if (!sitioId) return { errores: { sitioId: 'Elegí dónde retira.' }, mensaje: 'Revisá los campos marcados.' };
  const nota = String(formulario.get('nota') ?? '').trim().slice(0, 500) || null;
  const res = await (await repositorio()).prepararEntregaSolicitud(empresa.id, id, sitioId, nota, Number(formulario.get('version')));
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  redirect(`/admin/solicitudes/${encodeURIComponent(id)}?preparada=1`);
}
