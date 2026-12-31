'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  ESTADOS_DEVOLUCION,
  ESTADOS_HERRAMIENTA,
  repositorio,
  type EstadoDevolucion,
  type EstadoHerramienta,
} from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { leerFoto } from '@/componentes/foto/servidor';
import { desdeEntradaFechaHora } from '@/lib/fechas';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';
import { firmaValida } from '@gior/shared';
import { textos } from '@gior/ui/textos';

export interface EstadoHerramientaForm {
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Mostrador (ADR 184): lo que devuelve la entrega de varias. */
export interface EstadoMostrador extends EstadoHerramientaForm {
  listo?: { cantidad: number; quien: string; firmada: boolean; vez: number };
}

function leerTrazos(formulario: FormData, campo: string) {
  try {
    const t = JSON.parse(String(formulario.get(campo) ?? '')) as unknown;
    return firmaValida(t) ? t : null;
  } catch {
    return null;
  }
}

const REVISA = 'Revisá los campos marcados.';

async function empresaId() {
  const { empresa } = await contexto();
  return empresa?.id ?? null;
}

const esquemaHerramienta = z.object({
  codigo: z.string().trim().regex(/^[A-Za-z0-9._-]{1,30}$/, 'Hasta 30 letras, números, punto, guion o guion bajo.'),
  nombre: z.string().trim().min(1, 'Escribí el nombre.').max(120, 'Usá hasta 120 caracteres.'),
  marca: textoOpcional(60, 'Marca'),
  nroSerie: textoOpcional(60, 'Número de serie'),
  notas: textoOpcional(500, 'Notas'),
  depositoId: z.string().transform((v) => v || null),
});

export async function guardarHerramienta(_previo: EstadoHerramientaForm, formulario: FormData): Promise<EstadoHerramientaForm> {
  const r = esquemaHerramienta.safeParse(leer(formulario, ['codigo', 'nombre', 'marca', 'nroSerie', 'notas', 'depositoId']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: REVISA };
  // La foto va solo en el alta (ADR 163); después se cambia en la ficha.
  const f = await leerFoto(formulario);
  if ('mensaje' in f) return { errores: { foto: f.mensaje }, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  if (!id && !r.data.depositoId) return { errores: { depositoId: 'Elegí dónde se guarda.' }, mensaje: REVISA };
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const res = await repo.guardarHerramienta(emp, id, { ...r.data, codigo: r.data.codigo.toUpperCase() }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  // La herramienta ya quedó creada: si la foto falla, se avisa en la ficha.
  const falloFoto = !id && f.foto ? !(await repo.subirArchivo(emp, 'herramienta', res.datos.id, f.foto)).ok : false;
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(res.datos.id)}?guardada=1${falloFoto ? '&foto=fallo' : ''}`);
}


export async function entregarHerramienta(id: string, _previo: EstadoHerramientaForm, formulario: FormData): Promise<EstadoHerramientaForm> {
  const errores: Record<string, string> = {};
  const tecnicoId = String(formulario.get('tecnicoId') ?? '');
  const modalidad = String(formulario.get('modalidad') ?? '');
  if (!tecnicoId) errores.tecnicoId = 'Elegí a quién se la das.';
  if (modalidad !== 'prestamo' && modalidad !== 'asignacion') errores.modalidad = 'Elegí asignación o préstamo.';
  const vence = modalidad === 'prestamo' ? desdeEntradaFechaHora(String(formulario.get('vence') ?? '')) : null;
  if (vence === undefined) errores.vence = 'Ingresá una fecha y hora válidas.';
  else if (vence && new Date(vence).getTime() <= Date.now()) errores.vence = 'Tiene que ser una fecha futura.';
  const motivo = String(formulario.get('motivo') ?? '').trim().slice(0, 300) || null;
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).entregarHerramienta(emp, id, {
    tecnicoId, modalidad: modalidad as 'prestamo' | 'asignacion', vence: vence ?? null, motivo,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?entregada=1`);
}

export async function devolverHerramienta(
  id: string, asignacionId: string, confirmada: boolean, _previo: EstadoHerramientaForm, formulario: FormData,
): Promise<EstadoHerramientaForm> {
  const errores: Record<string, string> = {};
  const estado = String(formulario.get('estadoDevolucion') ?? '') as EstadoDevolucion;
  if (!ESTADOS_DEVOLUCION.includes(estado)) errores.estadoDevolucion = textos.oficina.elegiComoVolvio + '.';
  const nota = String(formulario.get('nota') ?? '').trim().slice(0, 300) || null;
  if (ESTADOS_DEVOLUCION.includes(estado) && estado !== 'ok' && !nota) errores.nota = 'Contá qué le pasó.';
  // Con el técnico en el mostrador, firma ahí (ADR 184); si no, en su app (ADR 160).
  const firmaAqui = formulario.get('firmaAqui') === '1' && confirmada && estado !== 'no_devuelta';
  const firma = firmaAqui ? leerTrazos(formulario, 'firma') : null;
  if (firmaAqui && !firma) errores.firma = textos.oficina.faltaFirma;
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).devolverHerramienta(emp, asignacionId, { estado, nota, firma });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas', 'layout');
  const aviso = firma ? 'firmada' : confirmada && estado !== 'no_devuelta' ? 'firma' : '1';
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?devuelta=${aviso}&como=${estado}`);
}

export async function extenderPrestamo(
  id: string, asignacionId: string, _previo: EstadoHerramientaForm, formulario: FormData,
): Promise<EstadoHerramientaForm> {
  const vence = desdeEntradaFechaHora(String(formulario.get('vence') ?? ''));
  if (!vence) return { errores: { vence: 'Ingresá la nueva fecha y hora.' }, mensaje: REVISA };
  if (new Date(vence).getTime() <= Date.now()) return { errores: { vence: 'Tiene que ser una fecha futura.' }, mensaje: REVISA };
  const motivo = String(formulario.get('motivo') ?? '').trim().slice(0, 300) || null;
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).extenderPrestamo(emp, asignacionId, vence, motivo);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?extendido=1`);
}

/** Contesta el pedido de más días (ADR 195). `dar` lo pone el botón que se tocó. */
export async function responderMasDias(
  id: string, asignacionId: string, _previo: EstadoHerramientaForm, formulario: FormData,
): Promise<EstadoHerramientaForm> {
  const dar = formulario.get('dar') === '1';
  const comentario = String(formulario.get('comentario') ?? '').trim().slice(0, 200) || null;
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).responderMasDias(emp, asignacionId, dar, comentario);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas', 'layout');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?${dar ? 'extendido' : 'negado'}=1`);
}

export async function cambiarEstadoHerramienta(
  id: string, version: number, _previo: EstadoHerramientaForm, formulario: FormData,
): Promise<EstadoHerramientaForm> {
  const estado = String(formulario.get('estado') ?? '') as EstadoHerramienta;
  if (!ESTADOS_HERRAMIENTA.includes(estado)) return { errores: { estado: 'Elegí el nuevo estado.' }, mensaje: REVISA };
  const comentario = String(formulario.get('comentario') ?? '').trim().slice(0, 300) || null;
  if (estado !== 'disponible' && !comentario) return { errores: { comentario: 'Contá el motivo.' }, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).cambiarEstadoHerramienta(emp, id, estado, comentario, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?estado=1`);
}

export async function moverHerramienta(
  id: string, version: number, _previo: EstadoHerramientaForm, formulario: FormData,
): Promise<EstadoHerramientaForm> {
  const depositoId = String(formulario.get('depositoId') ?? '');
  if (!depositoId) return { errores: { depositoId: 'Elegí el nuevo lugar.' }, mensaje: REVISA };
  const comentario = String(formulario.get('comentario') ?? '').trim().slice(0, 300) || null;
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).moverHerramienta(emp, id, depositoId, comentario, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?movida=1`);
}

/** Mostrador del pañol (ADR 184): varias herramientas a un técnico, con su firma ahí o en su app. Se queda en la pantalla. */
export async function entregarVarias(previo: EstadoMostrador, formulario: FormData): Promise<EstadoMostrador> {
  const errores: Record<string, string> = {};
  const tecnicoId = String(formulario.get('tecnicoId') ?? '');
  const herramientaIds = formulario.getAll('herramientaId').map(String).filter(Boolean);
  const modalidad = String(formulario.get('modalidad') ?? '');
  const firmaAqui = formulario.get('firmaModo') === 'aqui';
  if (!tecnicoId) errores.tecnicoId = textos.oficina.faltaTecnico;
  if (herramientaIds.length === 0) errores.herramientas = textos.oficina.faltaHerramientas;
  if (modalidad !== 'prestamo' && modalidad !== 'asignacion') errores.modalidad = 'Elegí asignación o préstamo.';
  const vence = modalidad === 'prestamo' ? desdeEntradaFechaHora(String(formulario.get('vence') ?? '')) : null;
  if (vence === undefined) errores.vence = 'Ingresá una fecha y hora válidas.';
  else if (vence && new Date(vence).getTime() <= Date.now()) errores.vence = 'Tiene que ser una fecha futura.';
  const firma = firmaAqui ? leerTrazos(formulario, 'firma') : null;
  if (firmaAqui && !firma) errores.firma = textos.oficina.faltaFirma;
  const motivo = String(formulario.get('motivo') ?? '').trim().slice(0, 300) || null;
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const res = await repo.entregarHerramientas(emp, { tecnicoId, herramientaIds, modalidad: modalidad as 'prestamo' | 'asignacion', vence: vence ?? null, motivo, firma });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas', 'layout');
  const quien = String(formulario.get('tecnicoNombre') ?? '').slice(0, 120);
  return { listo: { cantidad: res.datos.cantidad, quien, firmada: !!firma, vez: (previo.listo?.vez ?? 0) + 1 } };
}

/** Deshace una devolución mal registrada (ADR 184). */
export async function deshacerDevolucion(id: string, asignacionId: string, _previo: EstadoHerramientaForm, _formulario: FormData): Promise<EstadoHerramientaForm> {
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).deshacerDevolucion(emp, asignacionId);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas', 'layout');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?deshecha=1`);
}
