'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { textos } from '@gior/ui/textos';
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

/** Agregar un comentario al historial del pedido. */
export async function comentarSolicitud(id: string, _previo: EstadoSolicitudForm, formulario: FormData): Promise<EstadoSolicitudForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const comentario = String(formulario.get('comentario') ?? '').trim().slice(0, 500);
  if (!comentario) return { errores: { comentario: 'Escribí un comentario.' }, mensaje: 'Revisá los campos marcados.' };
  const res = await (await repositorio()).cambiarEstadoSolicitud(empresa.id, id, 'comentar', comentario, Number(formulario.get('version')));
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes');
  redirect(`/admin/solicitudes/${encodeURIComponent(id)}?actualizada=1`);
}

export interface EstadoPedidoForm extends EstadoSolicitudForm {
  /** Qué se hizo: la pantalla lo cuenta y la tarjeta cambia de lugar. */
  listo?: 'en_mano' | 'retiro' | 'aprobar' | 'a_compras' | 'a_panol' | 'rechazar' | 'cancelar';
  /** La entrega que se armó, para poder deshacerla. */
  entregaId?: string;
}

/**
 * Lo que se resuelve desde la tarjeta o la ficha de un pedido (ADR 169), sin cambiar de pantalla. "Entregar" sin nada más
 * entrega todo lo que falta, en mano; con el formulario "Otra forma" llegan cantidades, modo, lugar, depósito y nota.
 */
export async function resolverPedido(id: string, _previo: EstadoPedidoForm, formulario: FormData): Promise<EstadoPedidoForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const version = Number(formulario.get('version'));
  const accion = String(formulario.get('accion') ?? '');
  if (accion !== 'entregar') {
    if (!['aprobar', 'a_compras', 'a_panol', 'rechazar', 'cancelar'].includes(accion)) return { mensaje: 'Acción desconocida.' };
    const comentario = String(formulario.get('comentario') ?? '').trim().slice(0, 500) || null;
    if (accion === 'rechazar' && !comentario) return { errores: { comentario: 'Contá por qué lo rechazás.' } };
    const res = await repo.cambiarEstadoSolicitud(empresa.id, id, accion as AccionSolicitud, comentario, version);
    if (!res.ok) return { mensaje: res.mensaje };
    revalidatePath('/admin/solicitudes', 'layout');
    return { listo: accion as NonNullable<EstadoPedidoForm['listo']> };
  }
  const modo = formulario.get('modo') === 'retiro' ? 'retiro' : 'en_mano';
  // Cuánto sale de cada renglón (ADR 129): vacío o 0 = no sale ahora.
  const errores: Record<string, string> = {};
  const items: Array<{ itemId: string; cantidad: number }> = [];
  const renglones = formulario.getAll('itemId').map(String);
  for (const itemId of renglones) {
    const cantidad = Number(String(formulario.get(`cantidad-${itemId}`) ?? '').trim().replace(',', '.') || 0);
    if (!Number.isFinite(cantidad) || cantidad < 0) errores[`cantidad-${itemId}`] = 'Poné un número (0 si no sale).';
    else if (cantidad > 0) items.push({ itemId, cantidad: Math.round(cantidad * 100) / 100 });
  }
  if (Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá las cantidades.' };
  if (renglones.length > 0 && items.length === 0) return { mensaje: 'Poné cuánto sale de al menos un renglón.' };
  const res = await repo.prepararEntregaSolicitud(empresa.id, id, {
    modo, version, items: renglones.length > 0 ? items : null,
    sitioId: modo === 'retiro' ? String(formulario.get('sitioId') ?? '') || null : null,
    depositoId: String(formulario.get('depositoId') ?? '') || null,
    nota: String(formulario.get('nota') ?? '').trim().slice(0, 500) || null,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  if (formulario.get('restoACompras') === 'si') {
    const s = await repo.solicitud(empresa.id, id);
    if (s?.estado === 'en_panol') {
      const paso = await repo.cambiarEstadoSolicitud(empresa.id, id, 'a_compras', null, s.version);
      // La entrega ya está hecha: se dice qué faltó, sin perderla de vista.
      if (!paso.ok) {
        revalidatePath('/admin/solicitudes', 'layout');
        return { mensaje: `Se entregó, pero el resto no pasó a compras: ${paso.mensaje}` };
      }
    }
  }
  revalidatePath('/admin/solicitudes', 'layout');
  return { listo: modo, entregaId: res.datos.entregaId };
}

/** Mientras el técnico no firmó: la entrega se cancela, vuelve el stock y el pedido queda otra vez por resolver. */
export async function deshacerEntrega(entregaId: string, version: number | null, _previo: EstadoPedidoForm, _formulario: FormData): Promise<EstadoPedidoForm> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const actual = version ?? (await repo.entrega(empresa.id, entregaId))?.version;
  if (!actual) return { mensaje: 'No encontramos esa entrega.' };
  const res = await repo.cancelarEntrega(empresa.id, entregaId, textos.pedidos.seDeshizo, actual);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/solicitudes', 'layout');
  return {};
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
    id, nombre, categoria, areaId, requiereAprobacion: false,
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
