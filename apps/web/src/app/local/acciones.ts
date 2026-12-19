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
  MAX_VIDEOS_REPORTE,
  TAMANO_MAXIMO_ARCHIVO,
  TAMANO_MAXIMO_VIDEO,
  TIPOS_VIDEO,
  detectarTipoArchivo,
  rutaVideo,
  type TipoVideo,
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

/** Una respuesta de opciones que se puede dejar sin contestar (ADR 135): vacía = null. */
const opcional = <T extends string>(valores: readonly T[]) =>
  z.union([z.literal('').transform(() => null), z.enum(valores as unknown as [T, ...T[]])]);

const esquema = z
  .object({
    localId: z.string().min(1, 'Elegí el local.'),
    equipoId: z.string().transform((v) => v || null),
    areaId: z.string().transform((v) => v || null),
    objeto: z.string().trim().max(100).transform((v) => v || textos.reporte.otroProblema),
    sintomas: lista(SINTOMAS),
    peligros: lista(PELIGROS),
    descripcion: textoOpcional(4000, 'Descripción'),
    funciona: opcional(FUNCIONA),
    afectaVenta: opcional(AFECTA_VENTA),
    desde: opcional(DESDE_CUANDO),
    horario: opcional(HORARIO_ACCESO),
    horarioDetalle: z.string().trim().max(120, 'Usá hasta 120 caracteres.').transform((v) => v || null),
    contactoNombre: z.string().trim().max(120, 'Usá hasta 120 caracteres.').transform((v) => v || null),
    contactoTelefono: z
      .string()
      .trim()
      .refine((v) => !v || telefonoValido(v), textos.reporte.telefonoInvalido)
      .transform((v) => v || null),
    videos: z.array(z.enum(Object.keys(TIPOS_VIDEO) as [TipoVideo, ...TipoVideo[]])).max(MAX_VIDEOS_REPORTE, textos.mensajes.hastaDosVideos),
  })
  .superRefine((d, ctx) => {
    // Lo único obligatorio: contar qué pasa, con una opción o escrito (ADR 135).
    if (!d.sintomas.length && !d.peligros.length && !d.descripcion) {
      ctx.addIssue({ code: 'custom', path: ['sintomas'], message: textos.reporte.contaQuePasa });
    }
  });

export interface EstadoReporte {
  mensaje?: string;
  errores?: Record<string, string>;
  /** El pedido ya se creó y faltan subir los videos directo a Storage (ADR 135). */
  creado?: { ticketId: string; rutas: string[]; fotosFallaron: boolean };
}

const CAMPOS = ['localId', 'equipoId', 'areaId', 'objeto', 'descripcion', 'funciona', 'afectaVenta', 'desde', 'horario',
  'horarioDetalle', 'contactoNombre', 'contactoTelefono'] as const;

/**
 * El encargado reporta un problema desde el portal, todo en una sola pantalla (ADR 131 y 135): dónde, qué pasa,
 * cómo los afecta, fotos, videos, horario y contacto. Solo hace falta contar qué pasa.
 * El título y la urgencia salen de las respuestas; la especialidad, del equipo o del tipo que eligió.
 * Las fotos (achicadas, hasta 4 MB) viajan con el formulario; los videos (hasta 30 MB) los sube después el navegador
 * directo a Storage, a las rutas que devuelve esta acción, y se registran con `registrarVideoReporte`.
 */
export async function reportarProblema(_previo: EstadoReporte, formulario: FormData): Promise<EstadoReporte> {
  const r = esquema.safeParse({
    ...leer(formulario, [...CAMPOS]),
    sintomas: formulario.getAll('sintomas').map(String),
    peligros: formulario.getAll('peligros').map(String),
    videos: formulario.getAll('videos').map(String),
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
  if (d.videos.length) {
    const rutas = d.videos.map((tipo) => rutaVideo(empresa.id, creado.datos.id, tipo, crypto.randomUUID()));
    return { creado: { ticketId: creado.datos.id, rutas, fotosFallaron: fallaron } };
  }
  redirect(`/local/tickets/${creado.datos.id}?creado=1${fallaron ? '&fotos=0' : ''}`);
}

const esquemaVideo = z.object({
  ruta: z.string().min(1).max(300),
  nombre: z.string().transform(nombreArchivoSeguro),
  tipoMime: z.enum(Object.keys(TIPOS_VIDEO) as [TipoVideo, ...TipoVideo[]]),
  tamano: z.number().int().min(1).max(TAMANO_MAXIMO_VIDEO),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Registra en el pedido un video que el navegador ya subió directo a Storage (ADR 135). */
export async function registrarVideoReporte(ticketId: string, video: z.input<typeof esquemaVideo>): Promise<{ ok: boolean }> {
  const v = esquemaVideo.safeParse(video);
  const { empresa } = await contexto();
  if (!v.success || !empresa) return { ok: false };
  const r = await (await repositorio()).registrarVideo(empresa.id, ticketId, v.data);
  revalidatePath(`/local/tickets/${ticketId}`);
  revalidatePath(`/admin/tickets/${ticketId}`);
  return { ok: r.ok };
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
