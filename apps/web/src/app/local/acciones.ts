'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect, RedirectType } from 'next/navigation';
import { z } from 'zod';
import { detectarTipoArchivo, nombreArchivoSeguro, normalizarCodigoQr, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio, PRIORIDADES_ORDEN, type PrioridadOrden } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const esquema = z.object({
  localId: z.string().min(1, 'Elegí el local.'),
  equipoId: z.string().transform((v) => v || null),
  titulo: z.string().trim().min(1, 'Contá en pocas palabras qué pasa.').max(120, 'Usá hasta 120 caracteres.'),
  descripcion: textoOpcional(4000, 'Descripción'),
  urgencia: z.enum(PRIORIDADES_ORDEN as [PrioridadOrden, ...PrioridadOrden[]], { message: 'Elegí la urgencia.' }),
});

export interface EstadoReporte {
  mensaje?: string;
  errores?: Record<string, string>;
}

/** El encargado reporta un problema con sus fotos (ADR 068). La especialidad la elige administración. */
export async function reportarProblema(_previo: EstadoReporte, formulario: FormData): Promise<EstadoReporte> {
  const r = esquema.safeParse(leer(formulario, ['localId', 'equipoId', 'titulo', 'descripcion', 'urgencia']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const elegidas = formulario.getAll('fotos').filter((f): f is File => f instanceof File && f.size > 0);
  if (elegidas.length > MAX_FOTOS_REPORTE) return { mensaje: textos.mensajes.hastaTresFotos };
  const fotos = [];
  for (const f of elegidas) {
    if (f.size > TAMANO_MAXIMO_ARCHIVO) return { mensaje: textos.mensajes.archivoPesado };
    const bytes = new Uint8Array(await f.arrayBuffer());
    const tipoMime = detectarTipoArchivo(bytes, f.name);
    if (!tipoMime?.startsWith('image/')) return { mensaje: textos.mensajes.archivoNoPermitido };
    fotos.push({ nombre: nombreArchivoSeguro(f.name), tipoMime, bytes, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const creado = await repo.crearTicket(empresa.id, {
    ...r.data,
    areaId: null,
    atencion: r.data.urgencia === 'urgente' ? 'inmediata' : 'programada',
  });
  if (!creado.ok) return { mensaje: creado.mensaje };
  let fallaron = false;
  for (const foto of fotos) {
    const s = await repo.subirArchivo(empresa.id, 'ticket', creado.datos.id, foto);
    if (!s.ok) fallaron = true;
  }
  revalidatePath('/local');
  revalidatePath('/admin/tickets');
  // Reemplaza el formulario en el historial: Volver desde el pedido lleva a Mi local, no al formulario vacío.
  redirect(`/local/tickets/${creado.datos.id}?creado=1${fallaron ? '&fotos=0' : ''}`, RedirectType.replace);
}

/** Lee el QR pegado en el equipo y devuelve cuál es, si es de la empresa (y la base dice que lo puede ver). */
export async function buscarEquipoQr(texto: string): Promise<{ equipoId?: string; mensaje?: string }> {
  const codigo = normalizarCodigoQr(texto);
  if (!codigo) return { mensaje: textos.mensajes.equipoNoEncontrado };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const equipo = await (await repositorio()).equipoPorQr(codigo);
  if (!equipo || equipo.empresaId !== empresa.id) return { mensaje: textos.mensajes.equipoNoEncontrado };
  return { equipoId: equipo.id };
}
