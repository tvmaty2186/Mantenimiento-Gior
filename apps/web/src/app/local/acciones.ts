'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  PRIORIDADES_REPORTE,
  MAX_VIDEOS_REPORTE,
  TAMANO_MAXIMO_ARCHIVO,
  TAMANO_MAXIMO_VIDEO,
  TIPOS_VIDEO,
  detectarTipoArchivo,
  rutaVideo,
  type TipoVideo,
  nombreArchivoSeguro,
  telefonoValido,
  tituloDelReporte,
} from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { erroresPorCampo, leer } from '@/lib/validacion';

const esquema = z.object({
  localId: z.string().min(1, 'Elegí el local.'),
  equipoId: z.string().transform((v) => v || null),
  areaId: z.string().transform((v) => v || null),
  objeto: z.string().trim().max(100, 'Usá hasta 100 caracteres.'),
  descripcion: z.string().trim().min(1, textos.reporte.contaQuePasa).max(4000, 'Usá hasta 4000 caracteres.'),
  // La elige el encargado (ADR 157); las preguntas de peligro, funciona y venta se sacaron (ADR 199).
  prioridad: z.enum(PRIORIDADES_REPORTE, 'Elegí la prioridad.'),
  contactoNombre: z.string().trim().max(120, 'Usá hasta 120 caracteres.').transform((v) => v || null),
  contactoTelefono: z
    .string()
    .trim()
    .refine((v) => !v || telefonoValido(v), textos.reporte.telefonoInvalido)
    .transform((v) => v || null),
  videos: z.array(z.enum(Object.keys(TIPOS_VIDEO) as [TipoVideo, ...TipoVideo[]])).max(MAX_VIDEOS_REPORTE, textos.mensajes.hastaDosVideos),
});

export interface EstadoReporte {
  mensaje?: string;
  errores?: Record<string, string>;
  /** El pedido ya se creó y faltan subir los videos directo a Storage (ADR 135). */
  creado?: { ticketId: string; rutas: string[]; fotosFallaron: boolean };
}

const CAMPOS = ['localId', 'equipoId', 'areaId', 'objeto', 'descripcion', 'prioridad', 'contactoNombre', 'contactoTelefono'] as const;

/**
 * El encargado reporta un problema desde el portal, todo en una sola pantalla (ADR 135, 157 y 181): equipo (de la lista o
 * escrito), especialidad, qué pasa, prioridad (Media de entrada), fotos y contacto. Solo hace falta escribir qué pasa.
 * El título se arma con el equipo y lo que escribió; la especialidad sale del equipo o de lo que eligió.
 * Las fotos (achicadas, hasta 4 MB) viajan con el formulario; los videos (hasta 30 MB) los sube después el navegador
 * directo a Storage, a las rutas que devuelve esta acción, y se registran con `registrarVideoReporte`.
 */
export async function reportarProblema(_previo: EstadoReporte, formulario: FormData): Promise<EstadoReporte> {
  const r = esquema.safeParse({
    ...leer(formulario, [...CAMPOS]),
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
  const prioridad = d.prioridad;
  const repo = await repositorio();
  const creado = await repo.crearTicket(empresa.id, {
    localId: d.localId,
    equipoId: d.equipoId,
    areaId: d.areaId,
    titulo: tituloDelReporte(d.objeto, d.descripcion),
    descripcion: d.descripcion,
    urgencia: prioridad,
    atencion: prioridad === 'urgente' ? 'inmediata' : 'programada',
    reporte: {
      sintomas: [],
      peligros: [],
      funciona: null,
      afectaVenta: null,
      desde: null,
      horario: null,
      horarioDetalle: null,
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
