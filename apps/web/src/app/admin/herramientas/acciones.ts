'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { firmaValida, type Trazos } from '@gior/shared';
import {
  ESTADOS_DEVOLUCION,
  ESTADOS_HERRAMIENTA,
  repositorio,
  type DatosRecepcion,
  type EstadoDevolucion,
  type EstadoHerramienta,
} from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { desdeEntradaFechaHora } from '@/lib/fechas';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoHerramientaForm {
  mensaje?: string;
  errores?: Record<string, string>;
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
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  if (!id && !r.data.depositoId) return { errores: { depositoId: 'Elegí dónde se guarda.' }, mensaje: REVISA };
  const version = id ? Number(formulario.get('version')) : null;
  const res = await (await repositorio()).guardarHerramienta(emp, id, { ...r.data, codigo: r.data.codigo.toUpperCase() }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(res.datos.id)}?guardada=1`);
}

/** Firma: nombre y trazos, o la casilla "firmo escribiendo mi nombre". */
function leerFirma(formulario: FormData, errores: Record<string, string>): DatosRecepcion | null {
  const nombre = String(formulario.get('nombre') ?? '').trim();
  const firmaEscrita = formulario.get('firmaEscrita') === 'si';
  if (nombre.length < 2) errores.nombre = 'Escribí el nombre de quien firma.';
  if (nombre.length > 120) errores.nombre = 'Usá hasta 120 caracteres.';
  let trazos: unknown = null;
  if (!firmaEscrita) {
    try {
      const crudo = String(formulario.get('firma') ?? '');
      trazos = crudo ? JSON.parse(crudo) : null;
    } catch {
      trazos = null;
    }
    if (!firmaValida(trazos)) errores.firma = 'Dibujá la firma en el recuadro.';
  }
  return { nombre, firmaEscrita, firma: firmaEscrita ? null : (trazos as Trazos) };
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
  const firma = leerFirma(formulario, errores);
  if (Object.keys(errores).length > 0 || !firma) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).entregarHerramienta(emp, id, {
    tecnicoId, modalidad: modalidad as 'prestamo' | 'asignacion', vence: vence ?? null, motivo, firma,
  });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?entregada=1`);
}

export async function devolverHerramienta(
  id: string, asignacionId: string, _previo: EstadoHerramientaForm, formulario: FormData,
): Promise<EstadoHerramientaForm> {
  const errores: Record<string, string> = {};
  const estado = String(formulario.get('estadoDevolucion') ?? '') as EstadoDevolucion;
  if (!ESTADOS_DEVOLUCION.includes(estado)) errores.estadoDevolucion = 'Elegí cómo volvió.';
  const nota = String(formulario.get('nota') ?? '').trim().slice(0, 300) || null;
  if (estado !== 'ok' && !nota) errores.nota = 'Contá qué le pasó.';
  const firma = estado === 'no_devuelta' ? null : leerFirma(formulario, errores);
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).devolverHerramienta(emp, asignacionId, { estado, nota, firma });
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/herramientas');
  redirect(`/admin/herramientas/${encodeURIComponent(id)}?devuelta=1`);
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
