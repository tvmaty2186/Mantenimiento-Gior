'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { CATEGORIAS_SOLICITUD, repositorio, type AccionSolicitud, type CategoriaSolicitud, type DatosSolicitud, type FuncionAreaSolicitud } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { desdeEntradaFechaHora } from '@/lib/fechas';
import { erroresPorCampo, textoOpcional } from '@/lib/validacion';

export interface EstadoSolicitudForm {
  mensaje?: string;
  errores?: Record<string, string>;
  /** Configuración: se guardó (el formulario muestra el aviso y se limpia). */
  guardado?: boolean;
}

const renglon = z.object({
  articuloId: z.string().transform((v) => v || null),
  descripcion: textoOpcional(120, 'Descripción u observaciones'),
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
  tipoId: z.string().min(1, 'Elegí qué tipo de pedido es.'),
  paraId: z.string().transform((v) => v || null),
  localId: z.string().transform((v) => v || null),
  motivo: textoOpcional(500, 'Motivo'),
});

export async function crearSolicitud(_previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const errores: Record<string, string> = {};
  const r = esquema.safeParse({
    tipoId: formulario.get('tipoId') ?? '', paraId: formulario.get('paraId') ?? '',
    localId: formulario.get('localId') ?? '', motivo: formulario.get('motivo') ?? '',
  });
  if (!r.success) Object.assign(errores, erroresPorCampo(r.error));
  const items: DatosSolicitud['items'] = [];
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
    // Con un artículo, lo escrito son observaciones: el nombre lo pone el catálogo (ADR 167).
    const { descripcion, ...resto } = x.data;
    items.push(resto.articuloId ? { ...resto, descripcion: null, observaciones: descripcion } : { ...resto, descripcion, observaciones: null });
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
  const modo = formulario.get('modo') === 'en_mano' ? 'en_mano' : 'retiro';
  const sitioId = String(formulario.get('sitioId') ?? '') || null;
  const depositoId = String(formulario.get('depositoId') ?? '') || null;
  const errores: Record<string, string> = {};
  if (modo === 'retiro' && !sitioId) errores.sitioId = 'Elegí dónde retira.';
  if (formulario.get('pideDeposito') === 'si' && !depositoId) errores.depositoId = 'Elegí de qué depósito sale.';
  // Cuánto sale de cada renglón (ADR 129): vacío o 0 = no sale ahora.
  const items: Array<{ itemId: string; cantidad: number }> = [];
  for (const itemId of formulario.getAll('itemId').map(String)) {
    const texto = String(formulario.get(`cantidad-${itemId}`) ?? '').trim().replace(',', '.');
    const cantidad = texto === '' ? 0 : Number(texto);
    if (!Number.isFinite(cantidad) || cantidad < 0) errores[`cantidad-${itemId}`] = 'Poné un número (0 si no sale).';
    else if (cantidad > 0) items.push({ itemId, cantidad: Math.round(cantidad * 100) / 100 });
  }
  if (Object.keys(errores).length === 0 && formulario.getAll('itemId').length > 0 && items.length === 0) {
    return { mensaje: 'Poné cuánto sale de al menos un renglón.' };
  }
  if (Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const nota = String(formulario.get('nota') ?? '').trim().slice(0, 500) || null;
  const res = await (await repositorio()).prepararEntregaSolicitud(empresa.id, id, {
    modo, sitioId: modo === 'retiro' ? sitioId : null, depositoId, nota, version: Number(formulario.get('version')),
    items: formulario.getAll('itemId').length > 0 ? items : null,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  redirect(`/admin/solicitudes/${encodeURIComponent(id)}?preparada=1`);
}

export async function derivarSolicitud(id: string, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const areaId = String(formulario.get('areaId') ?? '');
  if (!areaId) return { errores: { areaId: 'Elegí el área.' }, mensaje: 'Revisá los campos marcados.' };
  const comentario = String(formulario.get('comentarioArea') ?? '').trim().slice(0, 500) || null;
  const res = await (await repositorio()).derivarSolicitud(empresa.id, id, areaId, comentario, Number(formulario.get('version')));
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  redirect(`/admin/solicitudes/${encodeURIComponent(id)}?actualizada=1`);
}

// ---- Tipos de pedido y áreas (ADR 096), en /admin/solicitudes/configuracion.

export async function guardarAreaSolicitud(id: string | null, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const nombre = String(formulario.get('nombre') ?? '').trim();
  if (!nombre || nombre.length > 60) return { errores: { nombre: 'Escribí el nombre (hasta 60 letras).' }, mensaje: 'Revisá los campos marcados.' };
  const funcion: FuncionAreaSolicitud = formulario.get('funcion') === 'compras' ? 'compras' : 'entrega';
  const version = formulario.get('version');
  const res = await (await repositorio()).guardarAreaSolicitud(empresa.id, {
    id, nombre, funcion, activo: id ? formulario.get('activo') === 'si' : true,
    miembros: formulario.getAll('miembros').map(String).filter(Boolean), version: version ? Number(version) : null,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes/configuracion');
  return { guardado: true };
}

export async function guardarTipoSolicitud(id: string | null, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const errores: Record<string, string> = {};
  const nombre = String(formulario.get('nombre') ?? '').trim();
  if (!nombre || nombre.length > 60) errores.nombre = 'Escribí el nombre (hasta 60 letras).';
  const categoria = String(formulario.get('categoria') ?? '') as CategoriaSolicitud;
  if (!CATEGORIAS_SOLICITUD.includes(categoria)) errores.categoria = 'Elegí la categoría.';
  const areaId = String(formulario.get('areaId') ?? '');
  if (!areaId) errores.areaId = 'Elegí el área.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const version = formulario.get('version');
  const res = await (await repositorio()).guardarTipoSolicitud(empresa.id, {
    id, nombre, categoria, areaId, requiereAprobacion: formulario.get('requiereAprobacion') === 'si',
    requiereLocal: formulario.get('requiereLocal') === 'si', activo: id ? formulario.get('activo') === 'si' : true,
    version: version ? Number(version) : null,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes/configuracion');
  return { guardado: true };
}

/** El pañol entrega una herramienta disponible a quien es la solicitud (ADR 097). */
export async function entregarHerramientaSolicitud(id: string, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const errores: Record<string, string> = {};
  const herramientaId = String(formulario.get('herramientaId') ?? '');
  const modalidad = String(formulario.get('modalidad') ?? '');
  if (!herramientaId) errores.herramientaId = 'Elegí la herramienta.';
  if (modalidad !== 'prestamo' && modalidad !== 'asignacion') errores.modalidad = 'Elegí asignación o préstamo.';
  const vence = modalidad === 'prestamo' ? desdeEntradaFechaHora(String(formulario.get('vence') ?? '')) : null;
  if (vence === undefined) errores.vence = 'Ingresá una fecha y hora válidas.';
  else if (vence && new Date(vence).getTime() <= Date.now()) errores.vence = 'Tiene que ser una fecha futura.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const res = await (await repositorio()).entregarHerramientaSolicitud(empresa.id, id, {
    herramientaId, modalidad: modalidad as 'prestamo' | 'asignacion', vence: vence ?? null, version: Number(formulario.get('version')),
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  revalidatePath('/admin/herramientas');
  redirect(`/admin/solicitudes/${encodeURIComponent(id)}?herramienta=1`);
}
