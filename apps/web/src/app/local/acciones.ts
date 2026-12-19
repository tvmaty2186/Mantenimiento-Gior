'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  AFECTA_VENTA,
  DESDE_CUANDO,
  FUNCIONA,
  HORARIO_ACCESO,
  PELIGROS,
  SINTOMAS,
  TAMANO_MAXIMO_ARCHIVO,
  detectarTipoArchivo,
  nombreArchivoSeguro,
  normalizarCodigoQr,
  telefonoValido,
  tituloDelReporte,
  urgenciaDelReporte,
} from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { TEXTO_PELIGRO, TEXTO_SINTOMA } from '@/lib/reporte';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const lista = <T extends string>(valores: readonly T[]) =>
  z.array(z.enum(valores as unknown as [T, ...T[]])).transform((v) => [...new Set(v)]);

const esquema = z
  .object({
    localId: z.string().min(1, 'Elegí el local.'),
    equipoId: z.string().transform((v) => v || null),
    areaId: z.string().transform((v) => v || null),
    objeto: z.string().trim().min(1, textos.reporte.elegiTipo).max(100),
    sintomas: lista(SINTOMAS),
    peligros: lista(PELIGROS),
    descripcion: textoOpcional(4000, 'Descripción'),
    funciona: z.enum(FUNCIONA, { message: textos.reporte.respondeTodo }),
    afectaVenta: z.enum(AFECTA_VENTA, { message: textos.reporte.respondeTodo }),
    desde: z.enum(DESDE_CUANDO, { message: textos.reporte.respondeTodo }),
    horario: z.enum(HORARIO_ACCESO, { message: textos.reporte.elegiHorario }),
    horarioDetalle: z.string().trim().max(120, 'Usá hasta 120 caracteres.').transform((v) => v || null),
    contactoNombre: z.string().trim().min(1, textos.reporte.escribiNombre).max(120, 'Usá hasta 120 caracteres.'),
    contactoTelefono: z.string().trim().refine(telefonoValido, textos.reporte.telefonoInvalido),
  })
  .superRefine((d, ctx) => {
    if (!d.sintomas.length && !d.peligros.length) ctx.addIssue({ code: 'custom', path: ['sintomas'], message: textos.reporte.elegiSintoma });
    if (d.horario === 'otro' && !d.horarioDetalle) ctx.addIssue({ code: 'custom', path: ['horarioDetalle'], message: textos.reporte.escribiHorario });
  });

export interface EstadoReporte {
  mensaje?: string;
  errores?: Record<string, string>;
}

const CAMPOS = ['localId', 'equipoId', 'areaId', 'objeto', 'descripcion', 'funciona', 'afectaVenta', 'desde', 'horario',
  'horarioDetalle', 'contactoNombre', 'contactoTelefono'] as const;

/**
 * El encargado reporta un problema con el reporte guiado (ADR 131): dónde, qué pasa, cómo los afecta, fotos y contacto.
 * El título y la urgencia salen de las respuestas; la especialidad, del equipo o del tipo que eligió.
 */
export async function reportarProblema(_previo: EstadoReporte, formulario: FormData): Promise<EstadoReporte> {
  const r = esquema.safeParse({
    ...leer(formulario, [...CAMPOS]),
    sintomas: formulario.getAll('sintomas').map(String),
    peligros: formulario.getAll('peligros').map(String),
  });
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
  const d = r.data;
  const urgencia = urgenciaDelReporte(d);
  const repo = await repositorio();
  const creado = await repo.crearTicket(empresa.id, {
    localId: d.localId,
    equipoId: d.equipoId,
    areaId: d.areaId,
    titulo: tituloDelReporte(d.objeto, [
      ...d.peligros.map((p) => TEXTO_PELIGRO[p]),
      ...d.sintomas.map((x) => TEXTO_SINTOMA[x]),
    ]),
    descripcion: d.descripcion,
    urgencia,
    atencion: urgencia === 'urgente' ? 'inmediata' : 'programada',
    reporte: {
      sintomas: d.sintomas,
      peligros: d.peligros,
      funciona: d.funciona,
      afectaVenta: d.afectaVenta,
      desde: d.desde,
      horario: d.horario,
      horarioDetalle: d.horario === 'otro' ? d.horarioDetalle : null,
      contactoNombre: d.contactoNombre,
      contactoTelefono: d.contactoTelefono,
    },
  });
  if (!creado.ok) return { mensaje: creado.mensaje };
  let fallaron = false;
  for (const foto of fotos) {
    const s = await repo.subirArchivo(empresa.id, 'ticket', creado.datos.id, foto);
    if (!s.ok) fallaron = true;
  }
  revalidatePath('/local');
  revalidatePath('/admin/tickets');
  redirect(`/local/tickets/${creado.datos.id}?creado=1${fallaron ? '&fotos=0' : ''}`);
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
